// Identity module tests. Pure tests run anywhere; DB-backed tests run against
// the dev database (bun test from apps/web auto-loads .env) and skip
// gracefully when it is unreachable. See ADR-0001 for the identity model.

import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { randomUUID } from "crypto";
import { eq, like, sql } from "drizzle-orm";
import {
  createMemoryStore,
  hashPassword,
  verifyPassword,
  getCurrentTeacher,
  getCurrentStudent,
  getIdentity,
  startTeacherSession,
  endTeacherSession,
  startStudentSession,
  getOrCreateDeviceSessionId,
  runTeacherAction,
  runTeacherQuery,
  currentIdentity,
  DEVICE_COOKIE,
  TEACHER_COOKIE,
} from "./identity";
import { db } from "@my-better-t-app/db";
import { teachers, students, teacherSessions } from "@my-better-t-app/db/schema";

const TEST_USERNAME_PREFIX = "zz-identity-test-";

async function countSessionRows(token: string): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(teacherSessions)
    .where(eq(teacherSessions.sessionToken, token));
  return rows[0].n;
}

describe("identity — pure surface", () => {
  test("hashPassword / verifyPassword roundtrip", async () => {
    const stored = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("correct horse battery staple", stored)).toBe(true);
  });

  test("verifyPassword rejects wrong passwords and malformed hashes", async () => {
    const stored = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("wrong password", stored)).toBe(false);
    expect(await verifyPassword("anything", "md5:not-a-real-hash")).toBe(false);
    expect(await verifyPassword("anything", "garbage")).toBe(false);
  });

  test("getCurrentTeacher with an empty store returns null", async () => {
    expect(await getCurrentTeacher(createMemoryStore())).toBeNull();
  });

  test("device session mints once per store and sets the cookie", async () => {
    const store = createMemoryStore();
    const first = await getOrCreateDeviceSessionId(store);
    const second = await getOrCreateDeviceSessionId(store);
    expect(second).toBe(first);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(store.get(DEVICE_COOKIE)?.value).toBe(first);
  });

  test("device session adopts a legacy session_id cookie under the new name", async () => {
    const store = createMemoryStore();
    // The literal is deliberate: "session_id" is the pre-rename cookie name
    // this migration must keep honoring.
    store.set("session_id", "dc3f1c9e-8a2b-4c7d-9e0f-1a2b3c4d5e6f");
    const sessionId = await getOrCreateDeviceSessionId(store);
    expect(sessionId).toBe("dc3f1c9e-8a2b-4c7d-9e0f-1a2b3c4d5e6f");
    expect(store.get(DEVICE_COOKIE)?.value).toBe(sessionId);
    expect(store.get("session_id")).toBeUndefined();
  });

  test("device session prefers the current cookie and clears the legacy one when both exist", async () => {
    const store = createMemoryStore();
    store.set("session_id", "legacy-value");
    store.set(DEVICE_COOKIE, "current-value");
    const sessionId = await getOrCreateDeviceSessionId(store);
    expect(sessionId).toBe("current-value");
    expect(store.get("session_id")).toBeUndefined();
  });

  test("unauthorized mutation maps to the one error shape", async () => {
    let handlerRan = false;
    const result = await runTeacherAction(
      null,
      async () => {
        handlerRan = true;
        return { success: true };
      },
      [],
    );
    expect(result).toEqual({ success: false, error: "Unauthorized" });
    expect(handlerRan).toBe(false);
  });

  test("unauthorized query maps to the caller's fallback", async () => {
    const fallback = [{ id: "sentinel" }];
    const result = await runTeacherQuery(null, async () => [], [], fallback);
    expect(result).toBe(fallback);
  });

  test("authorized handler runs inside the attribution context", async () => {
    const teacher = { id: "t-1", username: "teacher-a", name: "Teacher A" };
    const result = await runTeacherAction(
      teacher,
      async (t) => ({
        success: true as const,
        saw: t.username,
        context: currentIdentity()?.kind ?? null,
      }),
      [],
    );
    expect(result).toEqual({ success: true, saw: "teacher-a", context: "teacher" });
  });

  test("authorized query runs the handler", async () => {
    const teacher = { id: "t-1", username: "teacher-a", name: "Teacher A" };
    const result = await runTeacherQuery(teacher, async (t) => t.name, [], "fallback");
    expect(result).toBe("Teacher A");
  });
});

// DB-backed tests — skipped (with a notice) when Postgres is unreachable.
let dbUp = false;
try {
  await db.execute(sql`select 1`);
  dbUp = true;
} catch {
  console.warn("DATABASE_URL unreachable — skipping DB-backed identity tests");
}
const describeDb = dbUp ? describe : describe.skip;

describeDb("identity — sessions vs Postgres", () => {
  let teacherId: string;
  let studentId: string;

  beforeAll(async () => {
    teacherId = randomUUID();
    studentId = randomUUID();
    await db.insert(teachers).values({
      id: teacherId,
      username: `${TEST_USERNAME_PREFIX}teacher`,
      name: "Test Teacher",
      passwordHash: await hashPassword("test-password-12345"),
    });
    await db.insert(students).values({
      id: studentId,
      username: `${TEST_USERNAME_PREFIX}student`,
      studentNumber: `T${Date.now()}`,
      grade: "10",
      stream: "A",
    });
  });

  afterAll(async () => {
    await db.delete(teachers).where(like(teachers.username, `${TEST_USERNAME_PREFIX}%`));
    await db.delete(students).where(like(students.username, `${TEST_USERNAME_PREFIX}%`));
  });

  test("startTeacherSession → getCurrentTeacher roundtrip", async () => {
    const store = createMemoryStore();
    await startTeacherSession(teacherId, store);
    const teacher = await getCurrentTeacher(store);
    expect(teacher).toMatchObject({ id: teacherId, username: `${TEST_USERNAME_PREFIX}teacher` });
  });

  test("expired teacher sessions are deleted, not returned", async () => {
    const store = createMemoryStore();
    await startTeacherSession(teacherId, store);
    const token = store.get(TEACHER_COOKIE)!.value;
    await db
      .update(teacherSessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(teacherSessions.sessionToken, token));
    expect(await getCurrentTeacher(store)).toBeNull();
    expect(await countSessionRows(token)).toBe(0);
  });

  test("endTeacherSession clears the cookie and the session row", async () => {
    const store = createMemoryStore();
    await startTeacherSession(teacherId, store);
    const token = store.get(TEACHER_COOKIE)!.value;
    await endTeacherSession(store);
    expect(store.get(TEACHER_COOKIE)).toBeUndefined();
    expect(await countSessionRows(token)).toBe(0);
  });

  test("startStudentSession → getCurrentStudent roundtrip", async () => {
    const store = createMemoryStore();
    await startStudentSession(studentId, store);
    const student = await getCurrentStudent(store);
    expect(student).toMatchObject({
      id: studentId,
      username: `${TEST_USERNAME_PREFIX}student`,
      grade: "10",
      stream: "A",
    });
  });

  test("getIdentity prefers teacher and falls back to student", async () => {
    const teacherStore = createMemoryStore();
    await startTeacherSession(teacherId, teacherStore);
    expect((await getIdentity(teacherStore))?.kind).toBe("teacher");

    const studentStore = createMemoryStore();
    await startStudentSession(studentId, studentStore);
    expect((await getIdentity(studentStore))?.kind).toBe("student");

    expect(await getIdentity(createMemoryStore())).toBeNull();
  });
});
