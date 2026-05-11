import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class MobileService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve "my student" for the calling user. Parents pick which child up-front. */
  async myProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, fullName: true, email: true, phone: true,
        avatarUrl: true, language: true, schoolId: true,
        roles: { select: { role: true } },
        studentRecord: { select: { id: true, fullName: true, studentNumber: true } },
        guardianLinks: {
          select: {
            relation: true, isPrimary: true,
            student: {
              select: { id: true, fullName: true, studentNumber: true, imageUrl: true },
            },
          },
        },
      },
    });
    if (!user) throw new NotFoundException("User not found.");
    return {
      user: { ...user, roles: user.roles.map(r => r.role) },
      isStudent: Boolean(user.studentRecord),
      isParent: user.guardianLinks.length > 0,
      children: user.guardianLinks.map(g => ({ ...g.student, relation: g.relation, isPrimary: g.isPrimary })),
    };
  }

  /** One-shot home screen aggregation. */
  async homeDashboard(schoolId: string, userId: string, studentId?: string) {
    const sid = studentId ?? await this.resolveDefaultStudentId(userId);
    await this.assertCanRead(userId, sid);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [todayAtt, pendingAgg, unread, latestGrade, nextClass] = await Promise.all([
      this.prisma.attendance.findUnique({
        where: { studentId_date: { studentId: sid, date: today } },
        select: { status: true, note: true },
      }),
      this.prisma.feeInvoice.aggregate({
        where: { studentId: sid, status: { in: ["PENDING", "OVERDUE"] } },
        _sum: { outstanding: true },
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.gradebook.findFirst({
        where: { studentId: sid, status: "PUBLISHED" },
        orderBy: { updatedAt: "desc" },
        select: {
          gradeLetter: true, ibBand: true, percentage: true,
          course: { select: { code: true, name: true } },
        },
      }),
      // No `Course Schedule` model in schema yet — placeholder.
      Promise.resolve(null),
    ]);

    return {
      schoolId,
      studentId: sid,
      todayAttendance: todayAtt,
      pendingFeesTotal: pendingAgg._sum.outstanding?.toString() ?? "0",
      unreadNotifications: unread,
      latestGrade,
      nextClass,
    };
  }

  async attendanceHistory(userId: string, studentId: string, from: string, to: string) {
    await this.assertCanRead(userId, studentId);
    return this.prisma.attendance.findMany({
      where: { studentId, date: { gte: new Date(from), lte: new Date(to) } },
      orderBy: { date: "desc" },
      take: 200,
    });
  }

  async attendanceSummary(userId: string, studentId: string, from: string, to: string) {
    await this.assertCanRead(userId, studentId);
    const grouped = await this.prisma.attendance.groupBy({
      by: ["status"],
      _count: { _all: true },
      where: { studentId, date: { gte: new Date(from), lte: new Date(to) } },
    });
    const counts: Record<string, number> = {};
    let total = 0;
    for (const g of grouped) { counts[g.status] = g._count._all; total += g._count._all; }
    const present = counts.PRESENT ?? 0;
    return {
      studentId, from, to, counts, totalDays: total, presentDays: present,
      percentage: total ? Math.round((present / total) * 10000) / 100 : 0,
    };
  }

  async pendingFees(userId: string, studentId: string) {
    await this.assertCanRead(userId, studentId);
    return this.prisma.feeInvoice.findMany({
      where: { studentId, status: { in: ["PENDING", "OVERDUE"] } },
      orderBy: { dueDate: "asc" },
    });
  }

  async paidFees(userId: string, studentId: string, limit = 50) {
    await this.assertCanRead(userId, studentId);
    return this.prisma.feeInvoice.findMany({
      where: { studentId, status: "PAID" },
      orderBy: { dueDate: "desc" },
      take: limit,
    });
  }

  async listNotifications(userId: string, unreadOnly: boolean, limit = 50) {
    return this.prisma.notification.findMany({
      where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  async markRead(userId: string, ids: string[]) {
    if (!ids.length) return { updated: 0 };
    const r = await this.prisma.notification.updateMany({
      where: { userId, id: { in: ids } },
      data: { readAt: new Date() },
    });
    return { updated: r.count };
  }

  async announcements(_schoolId: string, _limit = 20) {
    // No Announcement model in v2 schema yet — return empty rather than 404 so
    // the home dashboard doesn't blow up.
    return [];
  }

  // ---- Access control ----------------------------------------------------

  private async resolveDefaultStudentId(userId: string): Promise<string> {
    const me = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        studentRecord: { select: { id: true } },
        guardianLinks: {
          where: { isPrimary: true }, take: 1,
          select: { studentId: true },
        },
      },
    });
    const sid = me?.studentRecord?.id ?? me?.guardianLinks[0]?.studentId;
    if (!sid) throw new NotFoundException("No student linked to this user.");
    return sid;
  }

  private async assertCanRead(userId: string, studentId: string): Promise<void> {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { userId: true, guardians: { select: { userId: true } } },
    });
    if (!student) throw new NotFoundException("Student not found.");
    if (student.userId === userId) return;
    if (student.guardians.some(g => g.userId === userId)) return;

    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { roles: { select: { role: true } } },
    });
    const privileged = ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACADEMIC_HEAD", "INSTRUCTOR", "ADMISSION_COUNSELLOR"];
    if (u?.roles.some(r => privileged.includes(r.role))) return;
    throw new ForbiddenException("You cannot access this student's record.");
  }
}
