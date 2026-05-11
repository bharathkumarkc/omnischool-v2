/**
 * OmniSchool seed.
 *
 * Idempotent: re-running won't duplicate data. Uses `upsert` where possible
 * and `findFirst` + `create` otherwise. Run with:
 *
 *   pnpm db:seed
 *
 * After it finishes, the printed credentials let you log into the admin UI
 * and the FlutterFlow app.
 */

import { PrismaClient, Role, LeadState, LeadSource } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  console.log("→ Creating school…");
  const school = await prisma.school.upsert({
    where: { slug: "greenfield-high" },
    create: {
      name: "Greenfield High School",
      slug: "greenfield-high",
      country: "IN", currency: "INR", timezone: "Asia/Kolkata",
    },
    update: {},
  });

  console.log("→ Creating users + roles…");
  const passwordHash = await argon2.hash("password123");

  const admin = await upsertUser({
    schoolId: school.id,
    email: "admin@greenfield.test",
    phone: "+919812345001",
    fullName: "Asha Admin",
    passwordHash,
    roles: ["SCHOOL_ADMIN", "SUPER_ADMIN"],
  });

  const head = await upsertUser({
    schoolId: school.id,
    email: "head@greenfield.test",
    phone: "+919812345002",
    fullName: "Hari Head",
    passwordHash,
    roles: ["ACADEMIC_HEAD"],
  });

  const counsellor = await upsertUser({
    schoolId: school.id,
    email: "counsellor@greenfield.test",
    phone: "+919812345003",
    fullName: "Cassie Counsellor",
    passwordHash,
    roles: ["ADMISSION_COUNSELLOR"],
  });

  const instructor = await upsertUser({
    schoolId: school.id,
    email: "teacher@greenfield.test",
    phone: "+919812345004",
    fullName: "Indra Instructor",
    passwordHash,
    roles: ["INSTRUCTOR"],
  });

  const transport = await upsertUser({
    schoolId: school.id,
    email: "transport@greenfield.test",
    phone: "+919812345005",
    fullName: "Tara Transport",
    passwordHash,
    roles: ["TRANSPORT_MANAGER"],
  });

  const parent = await upsertUser({
    schoolId: school.id,
    email: "parent@greenfield.test",
    phone: "+919812345010",
    fullName: "Priya Parent",
    passwordHash,
    roles: ["PARENT"],
  });

  const studentUser = await upsertUser({
    schoolId: school.id,
    email: "student@greenfield.test",
    phone: "+919812345020",
    fullName: "Sam Student",
    passwordHash,
    roles: ["STUDENT"],
  });

  console.log("→ Creating academic year + term…");
  const term = await prisma.academicTerm.upsert({
    where: { schoolId_name_academicYear: { schoolId: school.id, name: "Term 1", academicYear: "2026-2027" } },
    create: {
      schoolId: school.id,
      name: "Term 1",
      academicYear: "2026-2027",
      startsOn: new Date("2026-06-01"),
      endsOn:   new Date("2026-10-15"),
      isCurrent: true,
    },
    update: { isCurrent: true },
  });

  console.log("→ Creating courses…");
  const courses = await Promise.all(
    [
      { code: "MATH-9",  name: "Mathematics 9",            isElective: false },
      { code: "PHYS-9",  name: "Physics 9",                 isElective: false },
      { code: "ENG-9",   name: "English 9",                 isElective: false },
      { code: "MATH-10", name: "Mathematics 10",            isElective: false },
      { code: "PHYS-10", name: "Physics 10",                isElective: false },
      { code: "CS-10",   name: "Computer Science (Elective)", isElective: true },
      { code: "ECO-10",  name: "Economics (Elective)",      isElective: true },
    ].map((c) =>
      prisma.course.upsert({
        where: { schoolId_code: { schoolId: school.id, code: c.code } },
        create: { schoolId: school.id, ...c, curriculum: "CBSE" },
        update: {},
      }),
    ),
  );
  const byCode = Object.fromEntries(courses.map((c) => [c.code, c]));

  console.log("→ Creating course-dependency graph (CS-10 needs MATH-9 + PHYS-9)…");
  await prisma.courseGraph.upsert({
    where: { courseId: byCode["CS-10"]!.id },
    create: {
      schoolId: school.id,
      courseId: byCode["CS-10"]!.id,
      isActive: true,
    },
    update: {},
  });
  await prisma.coursePrerequisite.deleteMany({ where: { courseId: byCode["CS-10"]!.id } });
  await prisma.coursePrerequisite.createMany({
    data: [
      { courseId: byCode["CS-10"]!.id, prerequisiteId: byCode["MATH-9"]!.id, kind: "PREREQUISITE", minGradeLetter: "B2", isStrict: true },
      { courseId: byCode["CS-10"]!.id, prerequisiteId: byCode["PHYS-9"]!.id, kind: "PREREQUISITE", minGradeLetter: "C1", isStrict: false },
    ],
  });
  await prisma.courseGraph.upsert({
    where: { courseId: byCode["MATH-10"]!.id },
    create: { schoolId: school.id, courseId: byCode["MATH-10"]!.id, isActive: true },
    update: {},
  });
  await prisma.coursePrerequisite.deleteMany({ where: { courseId: byCode["MATH-10"]!.id } });
  await prisma.coursePrerequisite.create({
    data: { courseId: byCode["MATH-10"]!.id, prerequisiteId: byCode["MATH-9"]!.id, kind: "PREREQUISITE", isStrict: true },
  });

  console.log("→ Creating students + guardian links…");
  const student1 = await upsertStudent(school.id, "2026-00001", "Sam Student", studentUser.id);
  const student2 = await upsertStudent(school.id, "2026-00002", "Riya Roy", null);
  const student3 = await upsertStudent(school.id, "2026-00003", "Veer Verma", null);

  for (const s of [student1, student2]) {
    const link = await prisma.studentGuardian.findUnique({
      where: { studentId_userId: { studentId: s.id, userId: parent.id } },
    });
    if (!link) {
      await prisma.studentGuardian.create({
        data: { studentId: s.id, userId: parent.id, relation: "Mother", isPrimary: true },
      });
    }
  }

  console.log("→ Seeding gradebook (Sam's transcripts so eligibility works)…");
  await ensureGradebook(school.id, student1.id, byCode["MATH-9"]!.id, term.id, instructor.id,
    { rawMarks: 78, maxMarks: 100, gradeLetter: "B1", gradePoint: 8, status: "PUBLISHED" });
  await ensureGradebook(school.id, student1.id, byCode["PHYS-9"]!.id, term.id, instructor.id,
    { rawMarks: 62, maxMarks: 100, gradeLetter: "B2", gradePoint: 7, status: "PUBLISHED" });

  console.log("→ Creating vehicle + route + stops…");
  const vehicle = await prisma.vehicle.upsert({
    where: { schoolId_registration: { schoolId: school.id, registration: "KA-01-AB-1234" } },
    create: {
      schoolId: school.id, registration: "KA-01-AB-1234",
      capacity: 35, make: "Tata", model: "Starbus",
    },
    update: {},
  });
  const route = await prisma.route.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "Route A — North" } },
    create: { schoolId: school.id, name: "Route A — North" },
    update: {},
  });

  const stops = await Promise.all([
    upsertStop(school.id, "Indiranagar Stop", 12.9716, 77.6411),
    upsertStop(school.id, "Domlur Stop",      12.9606, 77.6386),
    upsertStop(school.id, "School Gate",      12.9756, 77.6101),
  ]);
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i]!;
    await prisma.routeStop.upsert({
      where: { routeId_sequence: { routeId: route.id, sequence: i + 1 } },
      create: { routeId: route.id, stopId: stop.id, sequence: i + 1 },
      update: { stopId: stop.id },
    });
  }
  await prisma.busSubscription.upsert({
    where: { studentId_vehicleId: { studentId: student1.id, vehicleId: vehicle.id } },
    create: { studentId: student1.id, vehicleId: vehicle.id, isActive: true },
    update: { isActive: true },
  });

  console.log("→ Creating one admission lead per non-terminal state…");
  const seedStates: { name: string; state: LeadState; source: LeadSource; score: number }[] = [
    { name: "Aarav Apte",   state: "INQUIRY",              source: "REFERRAL",       score: 30 },
    { name: "Bina Bose",    state: "TOUR_SCHEDULED",       source: "WEBSITE",        score: 35 },
    { name: "Chirag Cha",   state: "TOUR_COMPLETED",       source: "WALK_IN",        score: 40 },
    { name: "Diya Desai",   state: "APPLICATION_SUBMITTED",source: "REFERRAL",       score: 55 },
    { name: "Esha Eshwar",  state: "DOCUMENTS_VERIFIED",   source: "EDUCATION_FAIR", score: 60 },
    { name: "Farhan Faiz",  state: "INTERVIEW_SCHEDULED",  source: "SCHOOL_APP",     score: 65 },
    { name: "Gita Gupta",   state: "INTERVIEW_COMPLETED",  source: "REFERRAL",       score: 80 },
    { name: "Hari Hegde",   state: "OFFER_MADE",           source: "REFERRAL",       score: 90 },
    { name: "Ira Iyer",     state: "WAITLISTED",           source: "WEBSITE",        score: 45 },
  ];
  for (const s of seedStates) {
    const existing = await prisma.admissionLead.findFirst({
      where: { schoolId: school.id, leadName: s.name },
    });
    if (existing) continue;
    await prisma.admissionLead.create({
      data: {
        schoolId: school.id,
        leadName: s.name,
        guardianName: `${s.name.split(" ")[0]}'s parent`,
        phone: "+91" + (9810000000 + Math.floor(Math.random() * 1_000_000)).toString(),
        email: `${s.name.split(" ")[0].toLowerCase()}@example.in`,
        targetGrade: "9",
        academicYear: "2026-2027",
        state: s.state,
        source: s.source,
        score: s.score,
        ownerUserId: counsellor.id,
        siblingsAlreadyEnrolled: Math.random() > 0.7 ? 1 : 0,
      },
    });
  }

  console.log("→ Creating lesson plan + doubt…");
  const plan = await prisma.lessonPlan.findFirst({
    where: { schoolId: school.id, title: "Photosynthesis intro" },
  });
  if (!plan) {
    await prisma.lessonPlan.create({
      data: {
        schoolId: school.id,
        title: "Photosynthesis intro",
        instructorId: instructor.id,
        courseId: byCode["PHYS-9"]!.id,
        topic: "Photosynthesis",
        gradeLevel: "9",
        durationMinutes: 45,
        learningObjectives: "Define photosynthesis; identify light & dark reactions.",
      },
    });
  }

  const doubt = await prisma.doubt.findFirst({
    where: { schoolId: school.id, question: { contains: "chlorophyll" } },
  });
  if (!doubt) {
    await prisma.doubt.create({
      data: {
        schoolId: school.id,
        studentId: student1.id,
        authorUserId: studentUser.id,
        courseId: byCode["PHYS-9"]!.id,
        topic: "Photosynthesis",
        question: "Why is chlorophyll green and not, say, red?",
        priority: "MEDIUM",
        status: "OPEN",
      },
    });
  }

  console.log("\n✓ Seed complete.\n");
  console.log("Sign in to the admin UI with:");
  console.log("  admin@greenfield.test   / password123  (SCHOOL_ADMIN)");
  console.log("  head@greenfield.test    / password123  (ACADEMIC_HEAD)");
  console.log("  counsellor@greenfield.test / password123  (ADMISSION_COUNSELLOR)");
  console.log("  teacher@greenfield.test / password123  (INSTRUCTOR)");
  console.log("  transport@greenfield.test / password123  (TRANSPORT_MANAGER)");
  console.log("\nMobile (OTP login uses phone numbers):");
  console.log("  parent@greenfield.test  / +919812345010  / password123");
  console.log("  student@greenfield.test / +919812345020 / password123");
}

// ---- helpers --------------------------------------------------------------

async function upsertUser(input: {
  schoolId: string; email: string; phone: string; fullName: string;
  passwordHash: string; roles: Role[];
}) {
  const user = await prisma.user.upsert({
    where: { email: input.email },
    create: {
      schoolId: input.schoolId, email: input.email, phone: input.phone,
      fullName: input.fullName, passwordHash: input.passwordHash, isActive: true,
    },
    update: { phone: input.phone, fullName: input.fullName, passwordHash: input.passwordHash },
  });
  for (const role of input.roles) {
    await prisma.userRole.upsert({
      where: { userId_role: { userId: user.id, role } },
      create: { userId: user.id, role },
      update: {},
    });
  }
  return user;
}

async function upsertStudent(schoolId: string, studentNumber: string, fullName: string, userId: string | null) {
  return prisma.student.upsert({
    where: { schoolId_studentNumber: { schoolId, studentNumber } },
    create: { schoolId, studentNumber, fullName, userId: userId ?? undefined },
    update: { fullName, userId: userId ?? null },
  });
}

async function upsertStop(schoolId: string, name: string, latitude: number, longitude: number) {
  const existing = await prisma.busStop.findFirst({ where: { schoolId, name } });
  if (existing) {
    return prisma.busStop.update({
      where: { id: existing.id }, data: { latitude, longitude },
    });
  }
  return prisma.busStop.create({ data: { schoolId, name, latitude, longitude } });
}

async function ensureGradebook(
  schoolId: string, studentId: string, courseId: string, termId: string, evaluatorId: string,
  data: {
    rawMarks: number; maxMarks: number;
    gradeLetter: string; gradePoint: number;
    status: "DRAFT" | "SUBMITTED" | "PUBLISHED";
  },
) {
  await prisma.gradebook.upsert({
    where: { studentId_courseId_termId: { studentId, courseId, termId } },
    create: {
      schoolId, studentId, courseId, termId, evaluatorId,
      curriculum: "CBSE",
      rawMarks: data.rawMarks, maxMarks: data.maxMarks,
      percentage: Math.round((data.rawMarks / data.maxMarks) * 10000) / 100,
      gradeLetter: data.gradeLetter, gradePoint: data.gradePoint,
      status: data.status,
      publishedAt: data.status === "PUBLISHED" ? new Date() : null,
    },
    update: { status: data.status },
  });
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
