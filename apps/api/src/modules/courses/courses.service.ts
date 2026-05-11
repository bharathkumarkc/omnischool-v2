import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from "@nestjs/common";
import Redis from "ioredis";
import { PrismaService } from "../../prisma/prisma.service";
import { UpsertGraphDto } from "./dto";
import { hasCycle, topologicalPath, meetsMinimum, type Adjacency } from "./dag";

const CACHE_KEY = "omnischool:course_graph";
const CACHE_TTL_S = 300;

@Injectable()
export class CoursesService {
  private readonly redis: Redis;
  constructor(private readonly prisma: PrismaService) {
    this.redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
  }

  async upsertGraph(schoolId: string, dto: UpsertGraphDto) {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId }, select: { schoolId: true },
    });
    if (!course || course.schoolId !== schoolId) {
      throw new ForbiddenException("Course does not belong to this school.");
    }

    // Cycle check using the persisted graph + the in-flight edges.
    const adj = await this.loadAdjacency(schoolId, /*excludeCourseId*/ dto.courseId);
    const incoming = (dto.prerequisites ?? [])
      .filter(p => (p.kind ?? "PREREQUISITE") === "PREREQUISITE")
      .map(p => p.prerequisiteId);
    if (incoming.includes(dto.courseId)) {
      throw new BadRequestException("Course cannot depend on itself.");
    }
    adj.set(dto.courseId, incoming);
    if (hasCycle(adj, dto.courseId)) {
      throw new BadRequestException(
        `Cycle detected: ${dto.courseId} transitively depends on itself.`,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const graph = await tx.courseGraph.upsert({
        where: { courseId: dto.courseId },
        create: {
          courseId: dto.courseId, schoolId,
          isActive: dto.isActive ?? true,
          allowOverride: dto.allowOverride ?? false,
          notes: dto.notes ?? null,
        },
        update: {
          isActive: dto.isActive ?? undefined,
          allowOverride: dto.allowOverride ?? undefined,
          notes: dto.notes ?? undefined,
        },
      });
      // Replace prereq edges (simpler than diff).
      await tx.coursePrerequisite.deleteMany({ where: { courseId: dto.courseId } });
      for (const p of dto.prerequisites ?? []) {
        await tx.coursePrerequisite.create({
          data: {
            courseId: dto.courseId,
            prerequisiteId: p.prerequisiteId,
            kind: p.kind ?? "PREREQUISITE",
            minGradeLetter: p.minGradeLetter ?? null,
            minGradePoint: p.minGradePoint ?? null,
            isStrict: p.isStrict ?? true,
            rationale: p.rationale ?? null,
          },
        });
      }
      return graph;
    });

    await this.invalidateCache(schoolId);
    return result;
  }

  async snapshot(schoolId: string): Promise<{
    adjOut: Record<string, string[]>;
    adjIn:  Record<string, string[]>;
  }> {
    const cacheKey = `${CACHE_KEY}:${schoolId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const rows = await this.prisma.coursePrerequisite.findMany({
      where: { course: { schoolId }, kind: "PREREQUISITE" },
      select: { courseId: true, prerequisiteId: true },
    });
    const adjOut: Record<string, string[]> = {};
    const adjIn:  Record<string, string[]> = {};
    for (const r of rows) {
      (adjOut[r.courseId] ??= []).push(r.prerequisiteId);
      (adjIn[r.courseId] ??= []).push(r.prerequisiteId);
    }
    const snap = { adjOut, adjIn };
    await this.redis.setex(cacheKey, CACHE_TTL_S, JSON.stringify(snap));
    return snap;
  }

  async studyPath(schoolId: string, courseId: string): Promise<string[]> {
    const snap = await this.snapshot(schoolId);
    const adjIn: Adjacency = new Map();
    for (const [child, parents] of Object.entries(snap.adjIn)) {
      adjIn.set(child, parents);
    }
    if (!adjIn.has(courseId)) return [courseId];
    return topologicalPath(adjIn, courseId);
  }

  async checkEligibility(schoolId: string, courseId: string, studentId: string) {
    const exists = await this.prisma.courseGraph.findUnique({
      where: { courseId }, select: { schoolId: true },
    });
    if (!exists) {
      return { ok: true, missing: [], failedMinimum: [], note: "No prereq graph defined." };
    }
    if (exists.schoolId !== schoolId) throw new ForbiddenException("Cross-tenant access denied.");

    const prereqs = await this.prisma.coursePrerequisite.findMany({
      where: { courseId, kind: "PREREQUISITE" },
    });
    const grades = await this.studentGradeIndex(studentId);

    const missing: string[] = [];
    const failed: Array<{
      courseId: string; gotLetter: string | null; gotPoint: number | null;
      requireLetter: string | null; requirePoint: number | null; isStrict: boolean;
    }> = [];

    for (const p of prereqs) {
      const got = grades.get(p.prerequisiteId);
      if (!got) { missing.push(p.prerequisiteId); continue; }
      const ok = meetsMinimum(
        { letter: got.letter, point: got.point },
        { letter: p.minGradeLetter, point: p.minGradePoint != null ? Number(p.minGradePoint) : null },
      );
      if (!ok) {
        failed.push({
          courseId: p.prerequisiteId,
          gotLetter: got.letter, gotPoint: got.point,
          requireLetter: p.minGradeLetter, requirePoint: p.minGradePoint != null ? Number(p.minGradePoint) : null,
          isStrict: p.isStrict,
        });
      }
    }
    const blocking = failed.filter(f => f.isStrict);
    return { ok: missing.length === 0 && blocking.length === 0, missing, failedMinimum: failed };
  }

  // ---- internals ---------------------------------------------------------

  private async loadAdjacency(schoolId: string, excludeCourseId?: string): Promise<Adjacency> {
    const rows = await this.prisma.coursePrerequisite.findMany({
      where: {
        course: { schoolId },
        kind: "PREREQUISITE",
        ...(excludeCourseId ? { NOT: { courseId: excludeCourseId } } : {}),
      },
      select: { courseId: true, prerequisiteId: true },
    });
    const adj: Adjacency = new Map();
    for (const r of rows) {
      if (!adj.has(r.courseId)) adj.set(r.courseId, []);
      adj.get(r.courseId)!.push(r.prerequisiteId);
    }
    return adj;
  }

  private async studentGradeIndex(studentId: string) {
    const rows = await this.prisma.gradebook.findMany({
      where: { studentId, status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      select: { courseId: true, gradeLetter: true, gradePoint: true, percentage: true },
    });
    const m = new Map<string, { letter: string | null; point: number | null; percentage: number }>();
    for (const r of rows) {
      if (m.has(r.courseId)) continue;
      m.set(r.courseId, {
        letter: r.gradeLetter,
        point: r.gradePoint,
        percentage: r.percentage,
      });
    }
    return m;
  }

  private async invalidateCache(schoolId: string) {
    await this.redis.del(`${CACHE_KEY}:${schoolId}`);
  }
}
