// Attribution writer tests. resolveAttribution is pure; the DB-backed tests
// run against the dev database (bun test from apps/web auto-loads .env) and
// skip gracefully when it is unreachable.

import { describe, test, expect, afterAll } from "bun:test";
import { eq, like, sql } from "drizzle-orm";
import type { ActivityMetadata } from "./activity-utils";
import { resolveAttribution, logActivity } from "./activity-log";
import { runAs } from "./identity";
import { db } from "@my-better-t-app/db";
import { activityLogs } from "@my-better-t-app/db/schema";

const teacher = { id: "t-1", username: "teacher-a", name: "Teacher A" };
const student = {
  id: "s-1",
  username: "student-a",
  studentNumber: "S1",
  grade: "10",
  stream: "A",
};

describe("resolveAttribution", () => {
  test("a teacher identity stamps teacher + username", () => {
    expect(resolveAttribution({ kind: "teacher", teacher })).toEqual({
      userRole: "teacher",
      userId: "teacher-a",
    });
  });

  test("a student identity stamps student + username", () => {
    expect(resolveAttribution({ kind: "student", student })).toEqual({
      userRole: "student",
      userId: "student-a",
    });
  });

  test("no identity and no options is an anonymous student event", () => {
    expect(resolveAttribution(null)).toEqual({ userRole: "student", userId: null });
  });

  test("explicit options override the identity context", () => {
    expect(
      resolveAttribution({ kind: "teacher", teacher }, { userRole: "system", userId: "device-1" }),
    ).toEqual({ userRole: "system", userId: "device-1" });
  });

  test("device flows pass userId without an identity", () => {
    expect(resolveAttribution(null, { userRole: "student", userId: "session-1" })).toEqual({
      userRole: "student",
      userId: "session-1",
    });
  });
});

// DB-backed — skipped (with a notice) when Postgres is unreachable.
let dbUp = false;
try {
  await db.execute(sql`select 1`);
  dbUp = true;
} catch {
  console.warn("DATABASE_URL unreachable — skipping DB-backed activity writer tests");
}
const describeDb = dbUp ? describe : describe.skip;

const TEST_USER_PREFIX = "zz-activity-test-";

describeDb("logActivity — writes what the feed reads", () => {
  afterAll(async () => {
    await db.delete(activityLogs).where(like(activityLogs.userId, `${TEST_USER_PREFIX}%`));
  });

  test("inside runAs, the event carries the identity's Attribution", async () => {
    await runAs({ kind: "teacher", teacher: { ...teacher, username: `${TEST_USER_PREFIX}teacher` } }, () =>
      logActivity("teacher_login", { metadata: { details: "test login" } }),
    );

    const [row] = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userId, `${TEST_USER_PREFIX}teacher`));
    expect(row).toMatchObject({ eventType: "teacher_login", userRole: "teacher", grade: null, stream: null });
    expect(JSON.parse(row.metadata)).toEqual({ details: "test login" });
  });

  test("grade and stream land in their columns, not the metadata", async () => {
    const userId = `${TEST_USER_PREFIX}student-created`;
    await logActivity("student_created", {
      userRole: "teacher",
      userId,
      metadata: { studentId: "s-9", username: "new-kid" },
      grade: "11",
      stream: "B",
    });

    const [row] = await db.select().from(activityLogs).where(eq(activityLogs.userId, userId));
    expect(row).toMatchObject({ eventType: "student_created", grade: "11", stream: "B" });
    expect(JSON.parse(row.metadata)).toEqual({ studentId: "s-9", username: "new-kid" });
  });

  test("device flows write their explicit identity", async () => {
    const userId = `${TEST_USER_PREFIX}device`;
    await logActivity("download", {
      userRole: "student",
      userId,
      metadata: { fileId: "f-1", fileName: "worksheet.pdf" },
    });

    const [row] = await db.select().from(activityLogs).where(eq(activityLogs.userId, userId));
    expect(row).toMatchObject({ eventType: "download", userRole: "student" });
  });

  test("logging never fails the caller, even when serialization does", async () => {
    const userId = `${TEST_USER_PREFIX}circular`;
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    await expect(
      logActivity("teacher_login", {
        userRole: "teacher",
        userId,
        metadata: circular as unknown as ActivityMetadata,
      }),
    ).resolves.toBeUndefined();

    const rows = await db.select().from(activityLogs).where(eq(activityLogs.userId, userId));
    expect(rows).toHaveLength(0);
  });
});
