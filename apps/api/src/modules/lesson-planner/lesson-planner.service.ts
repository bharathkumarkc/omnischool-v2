import {
  ForbiddenException, Injectable, Logger, NotFoundException,
} from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import type { LessonPlan, Prisma } from "@omnischool/database";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateLessonPlanDto } from "./dto";
import { buildPrompt } from "./prompt-builder";
import { invokeLlm } from "./providers";

export const LESSON_QUEUE = "lesson-plans";

@Injectable()
export class LessonPlannerService {
  private readonly log = new Logger("LessonPlannerService");

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(LESSON_QUEUE) private readonly queue: Queue,
  ) {}

  async create(schoolId: string, dto: CreateLessonPlanDto): Promise<LessonPlan> {
    await this.assertCourseInSchool(schoolId, dto.courseId);
    return this.prisma.lessonPlan.create({
      data: {
        schoolId,
        title: dto.title,
        instructorId: dto.instructorId,
        courseId: dto.courseId,
        topic: dto.topic,
        gradeLevel: dto.gradeLevel,
        curriculum: dto.curriculum ?? "CBSE",
        durationMinutes: dto.durationMinutes ?? 45,
        subtopics: dto.subtopics ?? null,
        learningObjectives: dto.learningObjectives ?? null,
        prerequisites: dto.prerequisites ?? null,
        language: dto.language ?? "English",
        tone: dto.tone ?? "Friendly",
        modelProvider: dto.modelProvider ?? "ANTHROPIC",
        modelName: dto.modelName ?? "claude-opus-4-7",
        temperature: dto.temperature ?? 0.4,
        promptSeed: dto.promptSeed ?? null,
        includeAssessment: dto.includeAssessment ?? true,
        includeHomework: dto.includeHomework ?? true,
      },
    });
  }

  async list(schoolId: string, filters: { instructorId?: string; courseId?: string; status?: string }) {
    return this.prisma.lessonPlan.findMany({
      where: { schoolId, ...filters as any },
      orderBy: { updatedAt: "desc" },
    });
  }

  async getOne(schoolId: string, id: string): Promise<LessonPlan> {
    const lp = await this.requireOwn(schoolId, id);
    return lp;
  }

  /** Mobile app: only published + shared plans. */
  async listPublishedForCourse(schoolId: string, courseId: string) {
    return this.prisma.lessonPlan.findMany({
      where: { schoolId, courseId, isPublished: true, sharedWithStudents: true },
      select: {
        id: true, title: true, topic: true, gradeLevel: true,
        durationMinutes: true, planMarkdown: true, generatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async queueGeneration(schoolId: string, id: string): Promise<{ jobId: string }> {
    await this.requireOwn(schoolId, id);
    await this.prisma.lessonPlan.update({
      where: { id }, data: { status: "QUEUED", lastError: null },
    });
    const job = await this.queue.add("generate", { schoolId, planId: id }, {
      attempts: 2, backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: 50, removeOnFail: 100,
    });
    return { jobId: job.id ?? "" };
  }

  /** Worker entry-point. Synchronous; called from the BullMQ processor. */
  async runGeneration(planId: string): Promise<void> {
    const plan = await this.prisma.lessonPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException("Plan vanished mid-generation.");
    await this.prisma.lessonPlan.update({
      where: { id: planId }, data: { status: "GENERATING" },
    });
    try {
      const prompt = buildPrompt(plan);
      const out = await invokeLlm(
        plan.modelProvider, plan.modelName, Number(plan.temperature), prompt,
      );
      const planJson: Record<string, unknown> = {
        schema_version: 1, topic: plan.topic, grade_level: plan.gradeLevel,
        duration_minutes: plan.durationMinutes, ...out.plan,
      };
      await this.prisma.lessonPlan.update({
        where: { id: planId },
        data: {
          status: "GENERATED",
          planMarkdown: out.markdown,
          planJson: planJson as Prisma.InputJsonValue,
          tokenUsage: (out.usage ?? {}) as Prisma.InputJsonValue,
          generatedAt: new Date(),
          lastError: null,
        },
      });
    } catch (e) {
      this.log.error(`generation failed: ${(e as Error).message}`);
      await this.prisma.lessonPlan.update({
        where: { id: planId },
        data: { status: "FAILED", lastError: (e as Error).message.slice(0, 500) },
      });
      throw e;
    }
  }

  async approve(schoolId: string, id: string): Promise<LessonPlan> {
    const lp = await this.requireOwn(schoolId, id);
    if (lp.status !== "GENERATED") {
      throw new ForbiddenException(`Cannot approve from ${lp.status}`);
    }
    return this.prisma.lessonPlan.update({
      where: { id }, data: { status: "APPROVED" },
    });
  }

  async publish(schoolId: string, id: string, sharedWithStudents = true): Promise<LessonPlan> {
    const lp = await this.requireOwn(schoolId, id);
    if (lp.status !== "APPROVED" && lp.status !== "GENERATED") {
      throw new ForbiddenException("Only generated/approved plans can be published.");
    }
    return this.prisma.lessonPlan.update({
      where: { id },
      data: { status: "PUBLISHED", isPublished: true, sharedWithStudents },
    });
  }

  // ---- Internals ---------------------------------------------------------

  private async requireOwn(schoolId: string, id: string): Promise<LessonPlan> {
    const lp = await this.prisma.lessonPlan.findUnique({ where: { id } });
    if (!lp) throw new NotFoundException("Lesson plan not found.");
    if (lp.schoolId !== schoolId) throw new ForbiddenException("Cross-tenant access denied.");
    return lp;
  }

  private async assertCourseInSchool(schoolId: string, courseId: string): Promise<void> {
    const c = await this.prisma.course.findUnique({
      where: { id: courseId }, select: { schoolId: true },
    });
    if (!c || c.schoolId !== schoolId) {
      throw new ForbiddenException("Course does not belong to this school.");
    }
  }
}
