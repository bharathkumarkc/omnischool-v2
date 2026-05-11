import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { Curriculum, Gradebook, Prisma } from "@omnischool/database";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateGradebookDto, UpdateGradebookDto } from "./dto";
import { gradeFor } from "./grade-bands";

@Injectable()
export class GradebookService {
  constructor(private readonly prisma: PrismaService) {}

  async create(schoolId: string, evaluatorId: string, dto: CreateGradebookDto): Promise<Gradebook> {
    this.validateMarksEnvelope(dto.rawMarks, dto.maxMarks, dto.components);

    // Tenant safety: confirm the student + course belong to this school.
    await this.assertSchoolOwns(schoolId, dto.studentId, dto.courseId);

    const percentage = (dto.rawMarks / dto.maxMarks) * 100;
    const band = gradeFor(dto.curriculum, percentage);

    return this.prisma.gradebook.create({
      data: {
        schoolId,
        studentId:   dto.studentId,
        courseId:    dto.courseId,
        termId:      dto.termId,
        curriculum:  dto.curriculum,
        rawMarks:    dto.rawMarks,
        maxMarks:    dto.maxMarks,
        weightage:   dto.weightage ?? 100,
        percentage:  Math.round(percentage * 100) / 100,
        gradeLetter: band.letter,
        gradePoint:  band.point,
        ibBand:      band.ibBand,
        components:  (dto.components ?? null) as Prisma.InputJsonValue,
        remarks:     dto.remarks ?? null,
        evaluatorId,
      },
    });
  }

  async update(schoolId: string, id: string, dto: UpdateGradebookDto): Promise<Gradebook> {
    const existing = await this.requireOwn(schoolId, id);
    if (existing.status === "PUBLISHED") {
      throw new ForbiddenException("Cannot edit a published gradebook entry. Amend instead.");
    }
    const raw = dto.rawMarks ?? existing.rawMarks;
    const max = dto.maxMarks ?? existing.maxMarks;
    this.validateMarksEnvelope(raw, max, dto.components);

    const percentage = (raw / max) * 100;
    const band = gradeFor(existing.curriculum as Curriculum, percentage);

    return this.prisma.gradebook.update({
      where: { id },
      data: {
        rawMarks:    raw,
        maxMarks:    max,
        weightage:   dto.weightage ?? existing.weightage,
        components:  (dto.components ?? existing.components ?? undefined) as Prisma.InputJsonValue,
        remarks:     dto.remarks ?? existing.remarks,
        percentage:  Math.round(percentage * 100) / 100,
        gradeLetter: band.letter,
        gradePoint:  band.point,
        ibBand:      band.ibBand,
      },
    });
  }

  async submit(schoolId: string, id: string): Promise<Gradebook> {
    const existing = await this.requireOwn(schoolId, id);
    if (existing.status !== "DRAFT") {
      throw new BadRequestException(`Cannot submit from status ${existing.status}.`);
    }
    return this.prisma.gradebook.update({
      where: { id },
      data: { status: "SUBMITTED" },
    });
  }

  async publish(schoolId: string, id: string): Promise<Gradebook> {
    const existing = await this.requireOwn(schoolId, id);
    if (existing.status !== "SUBMITTED") {
      throw new BadRequestException(`Cannot publish from status ${existing.status}.`);
    }
    return this.prisma.gradebook.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
  }

  /** Mobile read: all published grades for a student, optional term filter. */
  async listForStudent(schoolId: string, studentId: string, termId?: string) {
    return this.prisma.gradebook.findMany({
      where: {
        schoolId,
        studentId,
        status: "PUBLISHED",
        ...(termId ? { termId } : {}),
      },
      include: { course: { select: { code: true, name: true } } },
      orderBy: [{ termId: "asc" }, { courseId: "asc" }],
    });
  }

  /** Bulk read for an admin term roster export. */
  async listForTerm(schoolId: string, termId: string) {
    return this.prisma.gradebook.findMany({
      where: { schoolId, termId },
      include: {
        student: { select: { studentNumber: true, fullName: true } },
        course:  { select: { code: true, name: true } },
      },
      orderBy: [{ student: { fullName: "asc" } }, { course: { code: "asc" } }],
    });
  }

  // ---- internals ---------------------------------------------------------

  private validateMarksEnvelope(
    raw: number, max: number,
    components?: Record<string, { raw: number; max: number }> | null,
  ): void {
    if (max <= 0) throw new BadRequestException("Max marks must be > 0.");
    if (raw < 0) throw new BadRequestException("Raw marks cannot be negative.");
    if (raw > max) throw new BadRequestException(`Raw marks (${raw}) exceed max (${max}).`);

    if (components) {
      let sum = 0;
      for (const [key, c] of Object.entries(components)) {
        if (!c || typeof c !== "object" || c.max <= 0 || c.raw < 0 || c.raw > c.max) {
          throw new BadRequestException(`Component '${key}' has invalid raw/max values.`);
        }
        sum += c.raw;
      }
      if (sum && Math.abs(sum - raw) > 0.5) {
        throw new BadRequestException(
          `Sum of component raw (${sum}) must match rawMarks (${raw}).`,
        );
      }
    }
  }

  private async requireOwn(schoolId: string, id: string): Promise<Gradebook> {
    const gb = await this.prisma.gradebook.findUnique({ where: { id } });
    if (!gb) throw new NotFoundException("Gradebook entry not found.");
    if (gb.schoolId !== schoolId) {
      throw new ForbiddenException("Cross-tenant access denied.");
    }
    return gb;
  }

  private async assertSchoolOwns(schoolId: string, studentId: string, courseId: string) {
    const [student, course] = await Promise.all([
      this.prisma.student.findUnique({ where: { id: studentId }, select: { schoolId: true } }),
      this.prisma.course.findUnique({ where: { id: courseId }, select: { schoolId: true } }),
    ]);
    if (!student || student.schoolId !== schoolId) {
      throw new ForbiddenException("Student does not belong to this school.");
    }
    if (!course || course.schoolId !== schoolId) {
      throw new ForbiddenException("Course does not belong to this school.");
    }
  }
}
