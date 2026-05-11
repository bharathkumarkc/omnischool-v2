import {
  BadRequestException, ForbiddenException, Injectable,
  Logger, NotFoundException,
} from "@nestjs/common";
import type {
  AdmissionLead, ActivityChannel, LeadSource, LeadState,
} from "@omnischool/database";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

import {
  STATE_GRAPH, SOURCE_QUALITY, canTransition, isTerminalState, slaDeadline,
} from "./state-graph";
import {
  CreateLeadDto, TransitionLeadDto, MakeOfferDto, EnrollLeadDto,
  RejectLeadDto, ScheduleInterviewDto, RecordInterviewDto, UpdateLeadDto,
  ListLeadsQuery,
} from "./dto";

@Injectable()
export class AdmissionsService {
  private readonly log = new Logger("AdmissionsService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---- CRUD --------------------------------------------------------------

  async create(schoolId: string, actorUserId: string, dto: CreateLeadDto): Promise<AdmissionLead> {
    const lead = await this.prisma.admissionLead.create({
      data: {
        schoolId,
        leadName: dto.leadName,
        guardianName: dto.guardianName,
        phone: dto.phone,
        email: dto.email ?? null,
        targetGrade: dto.targetGrade,
        academicYear: dto.academicYear,
        source: dto.source ?? "OTHER",
        campaign: dto.campaign ?? null,
        ownerUserId: dto.ownerUserId ?? null,
        previousSchool: dto.previousSchool ?? null,
        siblingsAlreadyEnrolled: dto.siblingsAlreadyEnrolled ?? 0,
        notes: dto.notes ?? null,
        state: "INQUIRY",
        score: this.computeScore({
          state: "INQUIRY",
          source: dto.source ?? "OTHER",
          siblingsAlreadyEnrolled: dto.siblingsAlreadyEnrolled ?? 0,
          documentsVerified: false,
          interviewScore: null,
        }),
        nextActionDue: slaDeadline(new Date(), "INQUIRY"),
      },
    });
    await this.recordActivity({
      leadId: lead.id, actorUserId, fromState: null,
      toState: "INQUIRY", channel: "DESK", note: "Lead created",
    });
    return lead;
  }

  async update(schoolId: string, id: string, dto: UpdateLeadDto): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        ownerUserId:        dto.ownerUserId        ?? existing.ownerUserId,
        documentsVerified:  dto.documentsVerified  ?? existing.documentsVerified,
        applicationFormUrl: dto.applicationFormUrl ?? existing.applicationFormUrl,
        idProofUrl:         dto.idProofUrl         ?? existing.idProofUrl,
        reportCardUrl:      dto.reportCardUrl      ?? existing.reportCardUrl,
        nextAction:         dto.nextAction         ?? existing.nextAction,
        nextActionDue:      dto.nextActionDue ? new Date(dto.nextActionDue) : existing.nextActionDue,
        notes:              dto.notes              ?? existing.notes,
      },
    });
    return this.refreshScore(updated);
  }

  async list(schoolId: string, query: ListLeadsQuery, options?: { slaBreached?: boolean }) {
    return this.prisma.admissionLead.findMany({
      where: {
        schoolId,
        ...(query.state ? { state: query.state } : {}),
        ...(query.ownerUserId ? { ownerUserId: query.ownerUserId } : {}),
        ...(query.targetGrade ? { targetGrade: query.targetGrade } : {}),
        ...(query.academicYear ? { academicYear: query.academicYear } : {}),
        ...(options?.slaBreached !== undefined ? { slaBreached: options.slaBreached } : {}),
      },
      orderBy: [{ score: "desc" }, { updatedAt: "desc" }],
    });
  }

  async getOne(schoolId: string, id: string) {
    const lead = await this.requireOwn(schoolId, id);
    const activity = await this.prisma.admissionActivity.findMany({
      where: { leadId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { ...lead, activityLog: activity };
  }

  // ---- State transitions -------------------------------------------------

  async transition(
    schoolId: string, actorUserId: string, id: string, dto: TransitionLeadDto,
  ): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, dto.toState)) {
      throw new BadRequestException(
        `Illegal transition ${existing.state} -> ${dto.toState}`,
      );
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        previousState: existing.state,
        state: dto.toState,
        isTerminal: isTerminalState(dto.toState),
        slaBreached: false,
        nextActionDue: slaDeadline(new Date(), dto.toState),
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId,
      fromState: existing.state, toState: dto.toState,
      channel: dto.channel ?? "DESK", note: dto.note ?? null,
    });
    await this.dispatchTransitionNotification(updated, existing.state, dto.toState);
    return this.refreshScore(updated);
  }

  async makeOffer(schoolId: string, actorUserId: string, id: string, dto: MakeOfferDto): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, "OFFER_MADE")) {
      throw new BadRequestException(`Cannot make offer from ${existing.state}`);
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        offerAmount: dto.amount,
        offerSentAt: new Date(),
        previousState: existing.state,
        state: "OFFER_MADE",
        isTerminal: false,
        slaBreached: false,
        nextActionDue: slaDeadline(new Date(), "OFFER_MADE"),
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "OFFER_MADE",
      channel: "DESK", note: dto.note ?? `Offer of ${dto.amount} sent`,
    });
    await this.dispatchTransitionNotification(updated, existing.state, "OFFER_MADE");
    return this.refreshScore(updated);
  }

  async acceptOffer(schoolId: string, actorUserId: string, id: string): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    if (existing.state !== "OFFER_MADE") {
      throw new BadRequestException("Lead is not in OFFER_MADE state.");
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        offerAcceptedAt: new Date(),
        previousState: existing.state,
        state: "OFFER_ACCEPTED",
        isTerminal: false,
        slaBreached: false,
        nextActionDue: slaDeadline(new Date(), "OFFER_ACCEPTED"),
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "OFFER_ACCEPTED",
      channel: "DESK", note: "Offer accepted by guardian",
    });
    await this.dispatchTransitionNotification(updated, existing.state, "OFFER_ACCEPTED");
    return this.refreshScore(updated);
  }

  async enrol(schoolId: string, actorUserId: string, id: string, dto: EnrollLeadDto): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, "ENROLLED")) {
      throw new BadRequestException(`Cannot enrol from ${existing.state}`);
    }

    let studentId = dto.existingStudentId;
    if (!studentId) {
      const studentNumber = await this.nextStudentNumber(schoolId);
      const student = await this.prisma.student.create({
        data: {
          schoolId, studentNumber,
          fullName: existing.leadName,
          metadata: { fromLead: existing.id },
        },
      });
      studentId = student.id;
    } else {
      const own = await this.prisma.student.findUnique({
        where: { id: studentId }, select: { schoolId: true },
      });
      if (!own || own.schoolId !== schoolId) {
        throw new ForbiddenException("Student does not belong to this school.");
      }
    }

    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        enrolledStudentId: studentId,
        enrolledAt: new Date(),
        previousState: existing.state,
        state: "ENROLLED",
        isTerminal: true,
        nextActionDue: null,
        slaBreached: false,
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "ENROLLED",
      channel: "DESK", note: `Enrolled as ${studentId}`,
    });
    await this.dispatchTransitionNotification(updated, existing.state, "ENROLLED");
    return this.refreshScore(updated);
  }

  async reject(schoolId: string, actorUserId: string, id: string, dto: RejectLeadDto): Promise<AdmissionLead> {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, "REJECTED")) {
      throw new BadRequestException(`Cannot reject from ${existing.state}`);
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        rejectionReason: dto.reason,
        previousState: existing.state,
        state: "REJECTED",
        isTerminal: true,
        nextActionDue: null,
        slaBreached: false,
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "REJECTED",
      channel: "DESK", note: dto.reason,
    });
    await this.dispatchTransitionNotification(updated, existing.state, "REJECTED");
    return this.refreshScore(updated);
  }

  async scheduleInterview(schoolId: string, actorUserId: string, id: string, dto: ScheduleInterviewDto) {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, "INTERVIEW_SCHEDULED")) {
      throw new BadRequestException(`Cannot schedule interview from ${existing.state}`);
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        interviewAt: new Date(dto.interviewAt),
        interviewerId: dto.interviewerId ?? null,
        previousState: existing.state,
        state: "INTERVIEW_SCHEDULED",
        slaBreached: false,
        nextActionDue: slaDeadline(new Date(), "INTERVIEW_SCHEDULED"),
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "INTERVIEW_SCHEDULED",
      channel: "DESK", note: `Interview at ${dto.interviewAt}`,
    });
    return this.refreshScore(updated);
  }

  async recordInterview(schoolId: string, actorUserId: string, id: string, dto: RecordInterviewDto) {
    const existing = await this.requireOwn(schoolId, id);
    if (!canTransition(existing.state, "INTERVIEW_COMPLETED")) {
      throw new BadRequestException(`Cannot record interview from ${existing.state}`);
    }
    const updated = await this.prisma.admissionLead.update({
      where: { id },
      data: {
        interviewScore: dto.interviewScore,
        interviewRemarks: dto.interviewRemarks ?? null,
        previousState: existing.state,
        state: "INTERVIEW_COMPLETED",
        slaBreached: false,
        nextActionDue: slaDeadline(new Date(), "INTERVIEW_COMPLETED"),
      },
    });
    await this.recordActivity({
      leadId: id, actorUserId, fromState: existing.state, toState: "INTERVIEW_COMPLETED",
      channel: "DESK", note: `Interview score ${dto.interviewScore}`,
    });
    return this.refreshScore(updated);
  }

  // ---- Scheduler hook (hourly) ------------------------------------------

  async sweepSlaBreaches(): Promise<number> {
    const now = new Date();
    const breaches = await this.prisma.admissionLead.findMany({
      where: {
        isTerminal: false,
        slaBreached: false,
        nextActionDue: { lt: now },
      },
      select: { id: true, schoolId: true, ownerUserId: true, leadName: true, state: true },
    });
    if (!breaches.length) return 0;

    await this.prisma.admissionLead.updateMany({
      where: { id: { in: breaches.map(b => b.id) } },
      data: { slaBreached: true },
    });

    for (const b of breaches) {
      if (!b.ownerUserId) continue;
      await this.notifications.sendToUsers({
        userIds: [b.ownerUserId],
        schoolId: b.schoolId,
        kind: "ADMISSION_SLA",
        title: "SLA breached",
        body: `${b.leadName} stuck at ${b.state} past its due time`,
        data: { leadId: b.id, state: b.state },
      });
    }
    this.log.log(`Flagged ${breaches.length} SLA breach(es)`);
    return breaches.length;
  }

  // ---- Helpers -----------------------------------------------------------

  private async requireOwn(schoolId: string, id: string): Promise<AdmissionLead> {
    const lead = await this.prisma.admissionLead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException("Lead not found.");
    if (lead.schoolId !== schoolId) {
      throw new ForbiddenException("Cross-tenant access denied.");
    }
    return lead;
  }

  private async refreshScore(lead: AdmissionLead): Promise<AdmissionLead> {
    const score = this.computeScore({
      state: lead.state,
      source: lead.source,
      siblingsAlreadyEnrolled: lead.siblingsAlreadyEnrolled,
      documentsVerified: lead.documentsVerified,
      interviewScore: lead.interviewScore != null ? Number(lead.interviewScore) : null,
    });
    if (score === lead.score) return lead;
    return this.prisma.admissionLead.update({ where: { id: lead.id }, data: { score } });
  }

  private computeScore(input: {
    state: LeadState;
    source: LeadSource;
    siblingsAlreadyEnrolled: number;
    documentsVerified: boolean;
    interviewScore: number | null;
  }): number {
    let score = STATE_GRAPH[input.state].score;
    score += SOURCE_QUALITY[input.source] ?? 0;
    score += Math.min(input.siblingsAlreadyEnrolled, 3) * 8;
    if (input.documentsVerified) score += 5;
    if (input.interviewScore != null && input.interviewScore >= 7) score += 10;
    return Math.min(score, 100);
  }

  private async recordActivity(input: {
    leadId: string;
    actorUserId: string;
    fromState: LeadState | null;
    toState: LeadState | null;
    channel: ActivityChannel;
    note: string | null;
  }): Promise<void> {
    await this.prisma.admissionActivity.create({
      data: {
        leadId: input.leadId,
        actorUserId: input.actorUserId,
        fromState: input.fromState,
        toState: input.toState,
        channel: input.channel,
        note: input.note,
      },
    });
  }

  private async dispatchTransitionNotification(
    lead: AdmissionLead, from: LeadState, to: LeadState,
  ): Promise<void> {
    const audience: string[] = [];
    if (lead.ownerUserId) audience.push(lead.ownerUserId);
    if (lead.email) {
      const u = await this.prisma.user.findUnique({
        where: { email: lead.email.toLowerCase() }, select: { id: true },
      });
      if (u) audience.push(u.id);
    }
    if (!audience.length) return;
    await this.notifications.sendToUsers({
      userIds: audience,
      schoolId: lead.schoolId,
      kind: "ADMISSION_STATE",
      title: `Admission update: ${lead.leadName}`,
      body: `${from} → ${to}`,
      data: { leadId: lead.id, from, to },
    });
  }

  private async nextStudentNumber(schoolId: string): Promise<string> {
    const count = await this.prisma.student.count({ where: { schoolId } });
    const seq = String(count + 1).padStart(5, "0");
    const year = new Date().getFullYear();
    return `${year}-${seq}`;
  }
}
