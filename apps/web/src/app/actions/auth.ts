"use server";

import { cookies } from "next/headers";
import { logActivity } from "./activity";
import { db } from "@my-better-t-app/db";
import { students, studentSessions } from "@my-better-t-app/db/schema";
import { eq, or } from "drizzle-orm";
import { randomUUID } from "crypto";

const TEACHER_PASSCODE = process.env.TEACHER_PASSCODE || "1234";
const COOKIE_NAME = "teacher_auth";
const STUDENT_COOKIE_NAME = "student_session";

export async function loginTeacher(passcode: string) {
  if (passcode === TEACHER_PASSCODE) {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, "authenticated", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 5,
      path: "/",
    });

    await logActivity("teacher_login", "teacher", "Teacher", {
      details: "Teacher logged in successfully",
    });

    return { success: true };
  }
  return { success: false, error: "Invalid passcode" };
}

export async function logoutTeacher() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  return { success: true };
}

export async function checkTeacherAuth() {
  const cookieStore = await cookies();
  const auth = cookieStore.get(COOKIE_NAME);
  return auth?.value === "authenticated";
}

export async function loginStudent(identifier: string) {
  if (!identifier.trim()) {
    return { success: false, error: "Please enter your username or student number" };
  }

  const student = await db
    .select()
    .from(students)
    .where(
      or(eq(students.username, identifier.trim()), eq(students.studentNumber, identifier.trim()))
    )
    .limit(1);

  if (student.length === 0) {
    return { success: false, error: "Student not found. Check with your teacher." };
  }

  const s = student[0];
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

  await db.insert(studentSessions).values({
    id: randomUUID(),
    studentId: s.id,
    sessionToken: token,
    expiresAt,
    createdAt: new Date(),
  });

  const cookieStore = await cookies();
  cookieStore.set(STUDENT_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 2,
    path: "/",
  });

  await logActivity("student_login", "student", s.username, {
    studentId: s.id,
  }, s.grade, s.stream);

  return {
    success: true,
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
  const cookieStore = await cookies();
  const token = cookieStore.get(STUDENT_COOKIE_NAME)?.value;

  if (token) {
    try {
      await db.delete(studentSessions).where(eq(studentSessions.sessionToken, token));
    } catch {}
  }

  cookieStore.delete(STUDENT_COOKIE_NAME);
  return { success: true };
}

export async function getStudentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(STUDENT_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await db
    .select({
      id: studentSessions.id,
      studentId: studentSessions.studentId,
      expiresAt: studentSessions.expiresAt,
      username: students.username,
      studentNumber: students.studentNumber,
      grade: students.grade,
      stream: students.stream,
    })
    .from(studentSessions)
    .innerJoin(students, eq(studentSessions.studentId, students.id))
    .where(eq(studentSessions.sessionToken, token))
    .limit(1);

  if (session.length === 0) return null;

  const s = session[0];
  if (new Date(s.expiresAt) < new Date()) {
    await db.delete(studentSessions).where(eq(studentSessions.id, s.id));
    const cs = await cookies();
    cs.delete(STUDENT_COOKIE_NAME);
    return null;
  }

  return {
    id: s.studentId,
    username: s.username,
    studentNumber: s.studentNumber,
    grade: s.grade,
    stream: s.stream,
  };
}

export async function checkStudentAuth() {
  const session = await getStudentSession();
  return session !== null;
}
