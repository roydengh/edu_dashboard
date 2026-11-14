// The identity seam: every caller resolves "who is calling" through here.
// Plain module (deliberately NOT "use server") so server actions, route handlers,
// and tests all cross the same interface. See ADR-0001 for the identity model.

import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { randomUUID, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { AsyncLocalStorage } from "async_hooks";
import { db } from "@my-better-t-app/db";
import { teachers, teacherSessions, studentSessions, students } from "@my-better-t-app/db/schema";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

export const TEACHER_COOKIE = "teacher_session";
export const STUDENT_COOKIE = "student_session";
export const DEVICE_COOKIE = "device_session";
// Pre-rename device cookie name. Read once more for migration, then cleared —
// "session_id" is on GLOSSARY.md's avoid-list.
const LEGACY_DEVICE_COOKIE = "session_id";

const TEACHER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (ADR-0001)
const STUDENT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours, unchanged
const DEVICE_TTL_SECONDS = 60 * 60 * 24; // 24 hours, unchanged

// ---------------------------------------------------------------------------
// Cookie store adapter — tests inject an in-memory store; app code uses the
// real one from next/headers by default.
// ---------------------------------------------------------------------------

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "lax" | "strict" | "none";
  maxAge?: number;
  path?: string;
}

export interface CookieStore {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: CookieOptions): void;
  delete(name: string): void;
}

async function store(storeOverride?: CookieStore): Promise<CookieStore> {
  if (storeOverride) return storeOverride;
  return (await cookies()) as unknown as CookieStore;
}

/** In-memory CookieStore for tests — the second adapter that makes the seam real. */
export function createMemoryStore(): CookieStore {
  const jar = new Map<string, string>();
  return {
    get: (name) => (jar.has(name) ? { value: jar.get(name)! } : undefined),
    set: (name, value) => {
      jar.set(name, value);
    },
    delete: (name) => {
      jar.delete(name);
    },
  };
}

// ---------------------------------------------------------------------------
// Identity shapes
// ---------------------------------------------------------------------------

export type Teacher = { id: string; username: string; name: string };
export type StudentIdentity = {
  id: string;
  username: string;
  studentNumber: string;
  grade: string;
  stream: string;
};
export type Identity =
  | { kind: "teacher"; teacher: Teacher }
  | { kind: "student"; student: StudentIdentity };

// ---------------------------------------------------------------------------
// Password hashing (scrypt from Node's crypto — no new dependencies)
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

// ---------------------------------------------------------------------------
// Session rows + cookie mechanics — the only place cookie names/TTLs live
// ---------------------------------------------------------------------------

async function loadTeacherByToken(token: string): Promise<Teacher | null> {
  const rows = await db
    .select({
      sessionId: teacherSessions.id,
      expiresAt: teacherSessions.expiresAt,
      teacherId: teachers.id,
      username: teachers.username,
      name: teachers.name,
    })
    .from(teacherSessions)
    .innerJoin(teachers, eq(teacherSessions.teacherId, teachers.id))
    .where(eq(teacherSessions.sessionToken, token))
    .limit(1);

  if (rows.length === 0) return null;
  const row = rows[0];
  if (new Date(row.expiresAt) < new Date()) {
    await db.delete(teacherSessions).where(eq(teacherSessions.id, row.sessionId));
    return null;
  }
  return { id: row.teacherId, username: row.username, name: row.name };
}

export async function startTeacherSession(teacherId: string, storeOverride?: CookieStore): Promise<void> {
  const s = await store(storeOverride);
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + TEACHER_TTL_MS);
  await db.insert(teacherSessions).values({
    id: randomUUID(),
    teacherId,
    sessionToken: token,
    expiresAt,
    createdAt: new Date(),
  });
  s.set(TEACHER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: TEACHER_TTL_MS / 1000,
    path: "/",
  });
}

export async function endTeacherSession(storeOverride?: CookieStore): Promise<void> {
  const s = await store(storeOverride);
  const token = s.get(TEACHER_COOKIE)?.value;
  if (token) {
    try {
      await db.delete(teacherSessions).where(eq(teacherSessions.sessionToken, token));
    } catch {}
  }
  s.delete(TEACHER_COOKIE);
}

export async function startStudentSession(studentId: string, storeOverride?: CookieStore): Promise<void> {
  const s = await store(storeOverride);
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + STUDENT_TTL_MS);
  await db.insert(studentSessions).values({
    id: randomUUID(),
    studentId,
    sessionToken: token,
    expiresAt,
    createdAt: new Date(),
  });
  s.set(STUDENT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: STUDENT_TTL_MS / 1000,
    path: "/",
  });
}

export async function endStudentSession(storeOverride?: CookieStore): Promise<void> {
  const s = await store(storeOverride);
  const token = s.get(STUDENT_COOKIE)?.value;
  if (token) {
    try {
      await db.delete(studentSessions).where(eq(studentSessions.sessionToken, token));
    } catch {}
  }
  s.delete(STUDENT_COOKIE);
}

// ---------------------------------------------------------------------------
// Resolution — the interface every action, route, and page crosses
// ---------------------------------------------------------------------------

export async function getCurrentTeacher(storeOverride?: CookieStore): Promise<Teacher | null> {
  const s = await store(storeOverride);
  const token = s.get(TEACHER_COOKIE)?.value;
  if (!token) return null;
  return loadTeacherByToken(token);
}

export async function getCurrentStudent(storeOverride?: CookieStore): Promise<StudentIdentity | null> {
  const s = await store(storeOverride);
  const token = s.get(STUDENT_COOKIE)?.value;
  if (!token) return null;

  const session = await db
    .select({
      sessionId: studentSessions.id,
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
  const row = session[0];
  if (new Date(row.expiresAt) < new Date()) {
    await db.delete(studentSessions).where(eq(studentSessions.id, row.sessionId));
    s.delete(STUDENT_COOKIE);
    return null;
  }
  return {
    id: row.studentId,
    username: row.username,
    studentNumber: row.studentNumber,
    grade: row.grade,
    stream: row.stream,
  };
}

export async function getIdentity(storeOverride?: CookieStore): Promise<Identity | null> {
  const teacher = await getCurrentTeacher(storeOverride);
  if (teacher) return { kind: "teacher", teacher };
  const student = await getCurrentStudent(storeOverride);
  if (student) return { kind: "student", student };
  return null;
}

/**
 * Anonymous per-browser identifier ("Device session" in GLOSSARY.md) used for
 * announcement dismissal dedup and download-once tracking. Mints and sets the
 * cookie when absent; a device still carrying the pre-rename session_id cookie
 * is migrated to the new name. This is identity plumbing, not authentication.
 */
export async function getOrCreateDeviceSessionId(storeOverride?: CookieStore): Promise<string> {
  const s = await store(storeOverride);
  // Migration: a device carrying the pre-rename cookie keeps its identity —
  // adopt the old value under the new name and clear the old cookie, so
  // dismissal/download state keyed by the value survives the rename.
  const legacy = s.get(LEGACY_DEVICE_COOKIE)?.value;
  if (legacy) s.delete(LEGACY_DEVICE_COOKIE);
  const current = s.get(DEVICE_COOKIE)?.value;
  if (current) return current;
  const sessionId = legacy ?? randomUUID();
  s.set(DEVICE_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: DEVICE_TTL_SECONDS,
    path: "/",
  });
  return sessionId;
}

// ---------------------------------------------------------------------------
// Attribution context — wrappers run handlers inside this so logActivity can
// stamp "who did this" without call sites passing identity by hand.
// ---------------------------------------------------------------------------

const identityStorage = new AsyncLocalStorage<Identity>();

export async function runAs<T>(identity: Identity, fn: () => Promise<T>): Promise<T> {
  return identityStorage.run(identity, fn);
}

export function currentIdentity(): Identity | null {
  return identityStorage.getStore() ?? null;
}

// ---------------------------------------------------------------------------
// Action wrappers — the one place auth failure is mapped to a result shape.
// Mutations: { success: false, error: "Unauthorized" }
// Queries:   the caller's empty-value fallback (reads-are-empty policy)
// ---------------------------------------------------------------------------

export type MutationResult = { success: boolean; error?: string };

/**
 * Wraps a teacher-only mutation. On auth failure it returns
 * { success: false, error: "Unauthorized" } — the same shape every mutation
 * returns for its own failure paths. The declared return type intersects the
 * handler's R with { success; error? } so callers can read result.success and
 * result.error without narrowing (matching the pre-wrapper call-site style).
 */
// Wrapper cores — internal seams used by their own tests, so wrapper behavior
// (error shapes, attribution context) is testable without a request scope.

export async function runTeacherAction<A extends unknown[], R>(
  teacher: Teacher | null,
  handler: (teacher: Teacher, ...args: A) => Promise<R>,
  args: A,
): Promise<R & MutationResult> {
  if (!teacher) {
    return { success: false, error: "Unauthorized" } as R & MutationResult;
  }
  return runAs({ kind: "teacher", teacher }, () => handler(teacher, ...args)) as Promise<
    R & MutationResult
  >;
}

export async function runTeacherQuery<A extends unknown[], R>(
  teacher: Teacher | null,
  handler: (teacher: Teacher, ...args: A) => Promise<R>,
  args: A,
  fallback: R,
): Promise<R> {
  if (!teacher) return fallback;
  return runAs({ kind: "teacher", teacher }, () => handler(teacher, ...args));
}

export function teacherAction<A extends unknown[], R>(
  handler: (teacher: Teacher, ...args: A) => Promise<R>,
): (...args: A) => Promise<R & MutationResult> {
  return async (...args: A) => {
    const teacher = await getCurrentTeacher();
    return runTeacherAction(teacher, handler, args);
  };
}

export function teacherQuery<A extends unknown[], R>(
  handler: (teacher: Teacher, ...args: A) => Promise<R>,
  fallback: R,
): (...args: A) => Promise<R> {
  return async (...args: A) => {
    const teacher = await getCurrentTeacher();
    return runTeacherQuery(teacher, handler, args, fallback);
  };
}

// Student-facing wrappers — same one error shape, same attribution context.

export async function runStudentAction<A extends unknown[], R>(
  student: StudentIdentity | null,
  handler: (student: StudentIdentity, ...args: A) => Promise<R>,
  args: A,
): Promise<R & MutationResult> {
  if (!student) {
    return { success: false, error: "Unauthorized" } as R & MutationResult;
  }
  return runAs({ kind: "student", student }, () => handler(student, ...args)) as Promise<
    R & MutationResult
  >;
}

export async function runStudentQuery<A extends unknown[], R>(
  student: StudentIdentity | null,
  handler: (student: StudentIdentity, ...args: A) => Promise<R>,
  args: A,
  fallback: R,
): Promise<R> {
  if (!student) return fallback;
  return runAs({ kind: "student", student }, () => handler(student, ...args));
}

export function studentAction<A extends unknown[], R>(
  handler: (student: StudentIdentity, ...args: A) => Promise<R>,
): (...args: A) => Promise<R & MutationResult> {
  return async (...args: A) => {
    const student = await getCurrentStudent();
    return runStudentAction(student, handler, args);
  };
}

export function studentQuery<A extends unknown[], R>(
  handler: (student: StudentIdentity, ...args: A) => Promise<R>,
  fallback: R,
): (...args: A) => Promise<R> {
  return async (...args: A) => {
    const student = await getCurrentStudent();
    return runStudentQuery(student, handler, args, fallback);
  };
}
