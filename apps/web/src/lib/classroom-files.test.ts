// Tests for the classroom-files module core: upload policy and the Assignment
// closed rule are pure; the deletion paths run against the dev database and
// pin the issue-#7 rule — a deletion takes its download_logs rows with it, so
// the ledger never dangles against a deleted file.

import { describe, test, expect, afterAll } from "bun:test";
import { randomUUID } from "crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import {
  files,
  downloadLogs,
  folders,
  sharedFiles,
  submissions,
  activityLogs,
} from "@my-better-t-app/db/schema";
import {
  CLASSROOM_UPLOAD_POLICY,
  TEACHER_UPLOAD_POLICY,
  validateUpload,
  resolveAssignmentState,
  studentCanAccess,
  deleteFileEntry,
  deleteDistributed,
  deleteFilesInFolder,
} from "./classroom-files";

describe("validateUpload", () => {
  const classroomFile = { size: 1024, type: "application/pdf" };

  test("accepts a valid file under both policies", () => {
    expect(validateUpload(classroomFile, CLASSROOM_UPLOAD_POLICY)).toEqual({ ok: true });
    expect(validateUpload({ size: 90 * 1024 * 1024, type: "application/pdf" }, TEACHER_UPLOAD_POLICY)).toEqual({
      ok: true,
    });
  });

  test("enforces each policy's size limit at the exact boundary", () => {
    const atLimit = { size: CLASSROOM_UPLOAD_POLICY.maxSizeBytes, type: "application/pdf" };
    expect(validateUpload(atLimit, CLASSROOM_UPLOAD_POLICY)).toEqual({ ok: true });
    const overLimit = { size: CLASSROOM_UPLOAD_POLICY.maxSizeBytes + 1, type: "application/pdf" };
    expect(validateUpload(overLimit, CLASSROOM_UPLOAD_POLICY)).toEqual({ ok: false, reason: "too_large" });
  });

  test("rejects types outside the list, case-insensitively", () => {
    expect(validateUpload({ size: 1, type: "APPLICATION/PDF" }, CLASSROOM_UPLOAD_POLICY)).toEqual({ ok: true });
    expect(validateUpload({ size: 1, type: "application/x-msdownload" }, CLASSROOM_UPLOAD_POLICY)).toEqual({
      ok: false,
      reason: "bad_type",
    });
    expect(validateUpload({ size: 1, type: "" }, CLASSROOM_UPLOAD_POLICY)).toEqual({
      ok: false,
      reason: "bad_type",
    });
  });

  test("the two policies share one MIME list", () => {
    expect(CLASSROOM_UPLOAD_POLICY.mimeTypes).toBe(TEACHER_UPLOAD_POLICY.mimeTypes);
  });
});

describe("studentCanAccess", () => {
  test("teacher material is public", () => {
    expect(studentCanAccess(null, "student042")).toBe(true);
  });

  test("a student may access their own work", () => {
    expect(studentCanAccess("student042", "student042")).toBe(true);
  });

  test("another student's work is off limits", () => {
    expect(studentCanAccess("student041", "student042")).toBe(false);
  });
});

describe("resolveAssignmentState", () => {
  const open = { manuallyClosed: false, dueDate: null as Date | null };
  const now = new Date("2026-11-14T12:00:00Z");

  test("an open assignment with no due date stays open", () => {
    expect(resolveAssignmentState(open, new Set(), 30, now)).toEqual({ closed: false, closedReason: null });
  });

  test("manual close wins over every other reason", () => {
    const state = resolveAssignmentState(
      { manuallyClosed: true, dueDate: new Date("2020-01-01") },
      new Set(),
      0,
      now,
    );
    expect(state).toEqual({ closed: true, closedReason: "Manually closed" });
  });

  test("all submitted closes with the distinct-submitter rule", () => {
    const state = resolveAssignmentState(open, new Set(["ana", "ben"]), 2, now);
    expect(state).toEqual({ closed: true, closedReason: "All students submitted" });
  });

  test("a student submitting twice counts once", () => {
    // Two upload rows from the same student must NOT close a 2-student stream.
    const state = resolveAssignmentState(open, new Set(["ana", "ana"]), 2, now);
    expect(state).toEqual({ closed: false, closedReason: null });
  });

  test("past due closes, exactly at the boundary it does not", () => {
    const dueDate = new Date("2026-11-14T12:00:00Z");
    expect(resolveAssignmentState({ ...open, dueDate }, new Set(), 30, new Date(dueDate.getTime() + 1))).toEqual({
      closed: true,
      closedReason: "Due date passed",
    });
    expect(resolveAssignmentState({ ...open, dueDate }, new Set(), 30, dueDate)).toEqual({
      closed: false,
      closedReason: null,
    });
  });

  test("an empty stream never auto-closes", () => {
    expect(resolveAssignmentState(open, new Set(), 0, now)).toEqual({ closed: false, closedReason: null });
  });

  test("over-submission still closes (submissions >= enrolled)", () => {
    const state = resolveAssignmentState(open, new Set(["ana", "ben", "cy"]), 2, now);
    expect(state).toEqual({ closed: true, closedReason: "All students submitted" });
  });
});

// DB-backed — skipped (with a notice) when Postgres is unreachable.
let dbUp = false;
try {
  await db.execute(sql`select 1`);
  dbUp = true;
} catch {
  console.warn("DATABASE_URL unreachable — skipping DB-backed file-deletion tests");
}
const describeDb = dbUp ? describe : describe.skip;

// Every row the tests create carries the prefix, so the afterAll sweep removes
// them (and the activity entries the deletions log) even on failure.
const TEST_PREFIX = "zz-download-ledger-test-";

describeDb("deletion takes its download_logs rows with it", () => {
  afterAll(async () => {
    await db.delete(downloadLogs).where(like(downloadLogs.sessionId, `${TEST_PREFIX}%`));
    await db.delete(submissions).where(like(submissions.studentUsername, `${TEST_PREFIX}%`));
    await db.delete(files).where(like(files.originalName, `${TEST_PREFIX}%`));
    await db.delete(sharedFiles).where(like(sharedFiles.originalName, `${TEST_PREFIX}%`));
    await db.delete(folders).where(like(folders.name, `${TEST_PREFIX}%`));
    await db.delete(activityLogs).where(like(activityLogs.metadata, `%${TEST_PREFIX}%`));
  });

  const insertFile = (id: string, overrides: Partial<typeof files.$inferInsert> = {}) =>
    db.insert(files).values({
      id,
      name: `${TEST_PREFIX}stored-${id}`,
      originalName: `${TEST_PREFIX}original-${id}`,
      mimeType: "application/pdf",
      size: 1,
      folderId: null,
      uploadedBy: null,
      ...overrides,
    });

  const insertLedgerRow = (fileId: string) =>
    db.insert(downloadLogs).values({
      id: randomUUID(),
      fileId,
      sessionId: `${TEST_PREFIX}device-${fileId}`,
      downloadedAt: new Date(),
    });

  test("deleteFileEntry removes the file, its ledger rows, and its Submissions", async () => {
    const fileId = randomUUID();
    await insertFile(fileId);
    await insertLedgerRow(fileId);
    await db.insert(submissions).values({
      id: randomUUID(),
      assignmentId: randomUUID(),
      studentUsername: `${TEST_PREFIX}student`,
      fileId,
      submittedAt: new Date(),
    });

    expect(await deleteFileEntry(fileId)).toEqual({ success: true });

    expect(await db.select().from(files).where(eq(files.id, fileId))).toHaveLength(0);
    expect(await db.select().from(downloadLogs).where(eq(downloadLogs.fileId, fileId))).toHaveLength(0);
    expect(await db.select().from(submissions).where(eq(submissions.fileId, fileId))).toHaveLength(0);
  });

  test("deleteDistributed removes the Assignment, every copy's ledger rows, and the Submissions", async () => {
    const assignmentId = randomUUID();
    const copyA = randomUUID();
    const copyB = randomUUID();
    await db.insert(sharedFiles).values({
      id: assignmentId,
      name: `${TEST_PREFIX}shared-${assignmentId}`,
      originalName: `${TEST_PREFIX}assignment-${assignmentId}`,
      mimeType: "application/pdf",
      size: 1,
      grade: "10",
      subject: `${TEST_PREFIX}subject`,
      createdAt: new Date(),
    });
    for (const id of [copyA, copyB]) {
      await insertFile(id, { sharedFileId: assignmentId });
      await insertLedgerRow(id);
    }
    await db.insert(submissions).values({
      id: randomUUID(),
      assignmentId,
      studentUsername: `${TEST_PREFIX}student`,
      fileId: copyA,
      submittedAt: new Date(),
    });

    expect(await deleteDistributed(assignmentId)).toEqual({ success: true });

    expect(await db.select().from(sharedFiles).where(eq(sharedFiles.id, assignmentId))).toHaveLength(0);
    expect(await db.select().from(files).where(eq(files.sharedFileId, assignmentId))).toHaveLength(0);
    expect(
      await db.select().from(downloadLogs).where(inArray(downloadLogs.fileId, [copyA, copyB])),
    ).toHaveLength(0);
    expect(await db.select().from(submissions).where(eq(submissions.assignmentId, assignmentId))).toHaveLength(0);
  });

  test("deleteFilesInFolder removes each file's ledger rows and Submissions with it", async () => {
    const folderId = randomUUID();
    const fileA = randomUUID();
    const fileB = randomUUID();
    await db.insert(folders).values({
      id: folderId,
      name: `${TEST_PREFIX}folder-${folderId}`,
      parentId: null,
      grade: "10",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    for (const id of [fileA, fileB]) {
      await insertFile(id, { folderId });
      await insertLedgerRow(id);
    }
    await db.insert(submissions).values({
      id: randomUUID(),
      assignmentId: randomUUID(),
      studentUsername: `${TEST_PREFIX}student`,
      fileId: fileA,
      submittedAt: new Date(),
    });

    await deleteFilesInFolder(folderId);

    expect(await db.select().from(files).where(inArray(files.id, [fileA, fileB]))).toHaveLength(0);
    expect(
      await db.select().from(downloadLogs).where(inArray(downloadLogs.fileId, [fileA, fileB])),
    ).toHaveLength(0);
    expect(await db.select().from(submissions).where(inArray(submissions.fileId, [fileA, fileB]))).toHaveLength(0);
  });
});
