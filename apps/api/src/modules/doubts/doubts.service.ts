import {
  BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException,
} from "@nestjs/common";
import Redis from "ioredis";
import type { Doubt, DoubtStatus } from "@omnischool/database";

import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { RealtimeService } from "../realtime/realtime.service";

import {
  CreateDoubtDto, CreateResponseDto, TransitionDoubtDto,
  AcceptAnswerDto, EscalateDto, ListDoubtsQuery,
} from "./dto";
import { canTransition } from "./state-graph";

const STALE_ANSWERED_DAYS = 7;

@Injectable()
export class DoubtsService {
  private readonly log = new Logger("DoubtsService");
  private readonly redis: Redis;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeService,
  ) {
    this.redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
  }

  // ---- Create ------------------------------------------------------------

  async create(schoolId: string, authorUserId: string, dto: CreateDoubtDto): Promise<Doubt> {
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      select: { schoolId: true, userId: true, fullName: true },
    });
    if (!student || student.schoolId !== schoolId) {
      throw new ForbiddenException("Student does not belong to this school.");
    }

    const doubt = await this.prisma.doubt.create({
      data: {
        schoolId,
        studentId: dto.studentId,
        authorUserId,
        classGroupId: dto.classGroupId ?? null,
        courseId: dto.courseId ?? null,
        topic: dto.topic ?? null,
        question: dto.question,
        attachmentUrl: dto.attachmentUrl ?? null,
        attachmentKind: dto.attachmentKind ?? null,
        isAnonymous: dto.isAnonymous ?? false,
        priority: dto.priority ?? "MEDIUM",
        tags: dto.tags ?? [],
        status: "OPEN",
      },
    });

    if (doubt.classGroupId) {
      this.realtime.emitDoubtNew(doubt.classGroupId, this.publicView(doubt, student.fullName));
    }
    await this.notifyClassInstructors(doubt, student.fullName).catch(e =>
      this.log.warn(`notifyClassInstructors failed: ${(e as Error).message}`));

    return doubt;
  }

  // ---- Read --------------------------------------------------------------

  async list(schoolId: string, query: ListDoubtsQuery, limit = 100) {
    return this.prisma.doubt.findMany({
      where: {
        schoolId,
        ...(query.classGroupId ? { classGroupId: query.classGroupId } : {}),
        ...(query.courseId ? { courseId: query.courseId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
      take: limit,
      include: {
        student: { select: { fullName: true } },
        course:  { select: { code: true, name: true } },
      },
    });
  }

  async getOne(schoolId: string, id: string) {
    const doubt = await this.requireOwn(schoolId, id);
    const responses = await this.prisma.doubtResponse.findMany({
      where: { doubtId: id },
      orderBy: { createdAt: "asc" },
      include: { responder: { select: { fullName: true, avatarUrl: true } } },
    });
    return { ...doubt, responses };
  }

  // ---- Replies -----------------------------------------------------------

  async addResponse(
    schoolId: string, responderId: string, doubtId: string, dto: CreateResponseDto,
  ) {
    const doubt = await this.requireOwn(schoolId, doubtId);
    if (doubt.status === "CLOSED") {
      throw new BadRequestException("Doubt is closed.");
    }

    const isInstructor = await this.userIsInstructor(responderId, doubt.classGroupId);

    const response = await this.prisma.doubtResponse.create({
      data: {
        doubtId,
        responderId,
        body: dto.body,
        attachmentUrl: dto.attachmentUrl ?? null,
        isInstructor,
      },
    });

    const patch: Partial<Doubt> = {};
    if (!doubt.firstResponseAt) patch.firstResponseAt = new Date();
    if (doubt.status === "OPEN") patch.status = "IN_REVIEW";

    let updated = doubt;
    if (Object.keys(patch).length) {
      updated = await this.prisma.doubt.update({
        where: { id: doubtId },
        data: patch,
      });
    }

    this.realtime.emitDoubtReply(doubtId, doubt.classGroupId, {
      doubtId, response: { ...response, body: response.body },
      status: updated.status,
    });

    return { doubt: updated, response };
  }

  async acceptAnswer(schoolId: string, userId: string, doubtId: string, dto: AcceptAnswerDto) {
    const existing = await this.requireOwn(schoolId, doubtId);
    if (!canTransition(existing.status, "ANSWERED")) {
      throw new BadRequestException(`Cannot accept answer from status ${existing.status}.`);
    }
    const updated = await this.prisma.doubt.update({
      where: { id: doubtId },
      data: {
        acceptedAnswer: dto.answer,
        status: "ANSWERED",
        resolvedById: userId,
        resolvedAt: new Date(),
      },
    });
    if (dto.responseId) {
      await this.prisma.doubtResponse.update({
        where: { id: dto.responseId },
        data: { isAcceptedAnswer: true },
      });
    }
    this.realtime.emitDoubtUpdate(updated.classGroupId, updated.id, this.publicView(updated, null));
    await this.notifyDoubtResolved(updated);
    return updated;
  }

  async transition(schoolId: string, doubtId: string, dto: TransitionDoubtDto): Promise<Doubt> {
    const existing = await this.requireOwn(schoolId, doubtId);
    if (!canTransition(existing.status, dto.toStatus)) {
      throw new BadRequestException(
        `Illegal transition ${existing.status} -> ${dto.toStatus}.`,
      );
    }
    const updated = await this.prisma.doubt.update({
      where: { id: doubtId },
      data: {
        status: dto.toStatus,
        resolvedAt: dto.toStatus === "CLOSED" ? new Date() : existing.resolvedAt,
      },
    });
    this.realtime.emitDoubtUpdate(updated.classGroupId, updated.id, this.publicView(updated, null));
    return updated;
  }

  async escalate(schoolId: string, doubtId: string, dto: EscalateDto): Promise<Doubt> {
    const existing = await this.requireOwn(schoolId, doubtId);
    if (!canTransition(existing.status, "ESCALATED")) {
      throw new BadRequestException(`Cannot escalate from ${existing.status}`);
    }
    const updated = await this.prisma.doubt.update({
      where: { id: doubtId },
      data: {
        status: "ESCALATED",
        priority: existing.priority === "LOW" || existing.priority === "MEDIUM"
          ? "HIGH" : existing.priority,
      },
    });
    this.realtime.emitDoubtUpdate(updated.classGroupId, updated.id, this.publicView(updated, null));
    await this.notifyEscalation(updated, dto.reason ?? null);
    return updated;
  }

  /** One vote per user per doubt — persisted in Redis (ephemeral, no PII). */
  async upvote(schoolId: string, userId: string, doubtId: string): Promise<number> {
    const existing = await this.requireOwn(schoolId, doubtId);
    const key = `omnischool:doubt:vote:${doubtId}:${userId}`;
    const already = await this.redis.get(key);
    if (already) return existing.upvoteCount;

    await this.redis.set(key, "1", "EX", 60 * 60 * 24 * 365);
    const updated = await this.prisma.doubt.update({
      where: { id: doubtId },
      data: { upvoteCount: { increment: 1 } },
    });
    this.realtime.emitDoubtUpdate(updated.classGroupId, doubtId, {
      id: doubtId, upvoteCount: updated.upvoteCount,
    });
    return updated.upvoteCount;
  }

  // ---- Scheduler hook ----------------------------------------------------

  async autoCloseStaleAnswered(): Promise<number> {
    const cutoff = new Date(Date.now() - STALE_ANSWERED_DAYS * 86_400_000);
    const stale = await this.prisma.doubt.findMany({
      where: { status: "ANSWERED", updatedAt: { lt: cutoff } },
      select: { id: true, schoolId: true, classGroupId: true },
    });
    if (!stale.length) return 0;
    await this.prisma.doubt.updateMany({
      where: { id: { in: stale.map(d => d.id) } },
      data: { status: "CLOSED", resolvedAt: new Date() },
    });
    for (const d of stale) {
      this.realtime.emitDoubtUpdate(d.classGroupId, d.id, { id: d.id, status: "CLOSED" });
    }
    this.log.log(`Auto-closed ${stale.length} stale ANSWERED doubt(s).`);
    return stale.length;
  }

  // ---- Internals ---------------------------------------------------------

  private publicView(doubt: Doubt, studentNameOverride: string | null) {
    return {
      id: doubt.id,
      status: doubt.status,
      classGroupId: doubt.classGroupId,
      courseId: doubt.courseId,
      topic: doubt.topic,
      isAnonymous: doubt.isAnonymous,
      studentName: doubt.isAnonymous ? null : studentNameOverride,
      upvoteCount: doubt.upvoteCount,
      isPinned: doubt.isPinned,
      priority: doubt.priority,
    };
  }

  private async requireOwn(schoolId: string, id: string): Promise<Doubt> {
    const d = await this.prisma.doubt.findUnique({ where: { id } });
    if (!d) throw new NotFoundException("Doubt not found.");
    if (d.schoolId !== schoolId) throw new ForbiddenException("Cross-tenant access denied.");
    return d;
  }

  private async userIsInstructor(userId: string, _classGroupId: string | null): Promise<boolean> {
    // TODO: when ClassGroupInstructor pivot is modelled, switch to a precise
    // membership check. For now, role-based suffices.
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { roles: { select: { role: true } } },
    });
    if (!u) return false;
    return u.roles.some(r =>
      ["INSTRUCTOR", "ACADEMIC_HEAD", "SCHOOL_ADMIN"].includes(r.role));
  }

  private async notifyClassInstructors(doubt: Doubt, studentName: string): Promise<void> {
    if (!doubt.classGroupId) return;
    const instructors = await this.prisma.user.findMany({
      where: {
        schoolId: doubt.schoolId,
        roles: { some: { role: { in: ["INSTRUCTOR", "ACADEMIC_HEAD"] } } },
      },
      select: { id: true },
      take: 50,
    });
    if (!instructors.length) return;
    await this.notifications.sendToUsers({
      userIds: instructors.map(u => u.id),
      schoolId: doubt.schoolId,
      kind: "DOUBT_NEW",
      title: doubt.topic ? `New doubt: ${doubt.topic}` : "New doubt",
      body: `${doubt.isAnonymous ? "A student" : studentName} asked a question`,
      data: { doubtId: doubt.id, classGroupId: doubt.classGroupId },
    });
  }

  private async notifyDoubtResolved(doubt: Doubt): Promise<void> {
    await this.notifications.sendToUsers({
      userIds: [doubt.authorUserId],
      schoolId: doubt.schoolId,
      kind: "DOUBT_RESOLVED",
      title: "Doubt answered",
      body: doubt.acceptedAnswer?.slice(0, 140) ?? "An instructor accepted an answer.",
      data: { doubtId: doubt.id },
    });
  }

  private async notifyEscalation(doubt: Doubt, reason: string | null): Promise<void> {
    const heads = await this.prisma.user.findMany({
      where: {
        schoolId: doubt.schoolId,
        roles: { some: { role: "ACADEMIC_HEAD" } },
      },
      select: { id: true },
      take: 50,
    });
    if (!heads.length) return;
    await this.notifications.sendToUsers({
      userIds: heads.map(u => u.id),
      schoolId: doubt.schoolId,
      kind: "DOUBT_NEW",
      title: "Doubt escalated",
      body: (reason ?? "Instructor needs help resolving this doubt").slice(0, 140),
      data: { doubtId: doubt.id, escalated: true },
    });
  }
}
