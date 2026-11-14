"use server";

// RPC adapter for the identity module (apps/web/src/lib/identity.ts).
// All cookie/session mechanics live there; this file only exposes the flows
// a browser needs to call. See ADR-0001 for the identity model.

import { db } from "@my-better-t-app/db";
import { teachers, students } from "@my-better-t-app/db/schema";
import { eq, or } from "drizzle-orm";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity-log";
import {
  getCurrentTeacher,
  getCurrentStudent,
  verifyPassword,
  hashPassword,
  startTeacherSession,
  endTeacherSession,
  startStudentSession,
  endStudentSession,
  runAs,
  type Teacher,
  type StudentIdentity,
} from "@/lib/identity";

/** Page-level identity for teacher layouts/pages. */
export async function getTeacherSession(): Promise<Teacher | null> {
  return getCurrentTeacher();
}

/** Page-level identity for student pages. */
export async function getStudentSession(): Promise<StudentIdentity | null> {
  return getCurrentStudent();
}

/** True while no teacher account exists — the first-run setup window. */
export async function getAuthSetupStatus(): Promise<{ needsSetup: boolean }> {
  const existing = await db.select({ id: teachers.id }).from(teachers).limit(1);
  return { needsSetup: existing.length === 0 };
}

export async function setupFirstTeacher(name: string, username: string, password: string) {
  const existing = await db.select({ id: teachers.id }).from(teachers).limit(1);
  if (existing.length > 0) {
    return { success: false as const, error: "A teacher account already exists. Please sign in." };
  }

  if (!name.trim()) return { success: false as const, error: "Name is required" };
  if (!username.trim()) return { success: false as const, error: "Username is required" };
  if (password.length < 6) return { success: false as const, error: "Password must be at least 6 characters" };

  const duplicate = await db
    .select({ id: teachers.id })
    .from(teachers)
    .where(eq(teachers.username, username.trim()))
    .limit(1);
  if (duplicate.length > 0) {
    return { success: false as const, error: `Username "${username.trim()}" is taken` };
  }

  const passwordHash = await hashPassword(password);
  const [teacher] = await db
    .insert(teachers)
    .values({
      id: randomUUID(),
      username: username.trim(),
      name: name.trim(),
      passwordHash,
      createdAt: new Date(),
    })
    .returning();

  await startTeacherSession(teacher.id);
  await runAs(
    { kind: "teacher", teacher: { id: teacher.id, username: teacher.username, name: teacher.name } },
    () => logActivity("teacher_created", { metadata: { details: "First teacher account created" } }),
  );

  return { success: true as const };
}

export async function loginTeacher(username: string, password: string) {
  if (!username.trim() || !password) {
    return { success: false as const, error: "Username and password are required" };
  }

  const [teacher] = await db
    .select()
    .from(teachers)
    .where(eq(teachers.username, username.trim()))
    .limit(1);

  if (!teacher || !(await verifyPassword(password, teacher.passwordHash))) {
    return { success: false as const, error: "Invalid username or password" };
  }

  await startTeacherSession(teacher.id);
  await runAs(
    { kind: "teacher", teacher: { id: teacher.id, username: teacher.username, name: teacher.name } },
    () => logActivity("teacher_login", { metadata: { details: "Teacher logged in successfully" } }),
  );

  return { success: true as const };
}

export async function logoutTeacher() {
  await endTeacherSession();
  return { success: true as const };
}

export async function loginStudent(identifier: string) {
  if (!identifier.trim()) {
    return { success: false as const, error: "Please enter your username or student number" };
  }

  const student = await db
    .select()
    .from(students)
    .where(
      or(eq(students.username, identifier.trim()), eq(students.studentNumber, identifier.trim()))
    )
    .limit(1);

  if (student.length === 0) {
    return { success: false as const, error: "Student not found. Check with your teacher." };
  }

  const s = student[0];

  await startStudentSession(s.id);

  await runAs(
    {
      kind: "student",
      student: {
        id: s.id,
        username: s.username,
        studentNumber: s.studentNumber,
        grade: s.grade,
        stream: s.stream,
      },
    },
    () => logActivity("student_login", { metadata: { studentId: s.id }, grade: s.grade, stream: s.stream }),
  );

  return {
    success: true as const,
    student: {
      id: s.id,
      username: s.username,
      studentNumber: s.studentNumber,
      grade: s.grade,
      stream: s.stream,
    },
  };
}

export async function logoutStudent() {
  await endStudentSession();
  return { success: true as const };
}
