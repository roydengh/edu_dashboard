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
  streams,
  streamSubjects,
  students,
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
  latestSubmissionsForDownload,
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

// Pins the bulk-download set resolution (issue #3): the route reads only this
// seam, so stream scoping, the latest-submission-per-student rule, and the
// not-found reasons must all hold here — and no download_logs row may ever be
// written by a read that never calls claimDownload.
describeDb("latestSubmissionsForDownload (bulk zip set)", () => {
  const BULK_PREFIX = "zz-bulk-download-test-";

  afterAll(async () => {
    await db.delete(submissions).where(like(submissions.studentUsername, `${BULK_PREFIX}%`));
    await db.delete(files).where(like(files.originalName, `${BULK_PREFIX}%`));
    await db.delete(students).where(like(students.username, `${BULK_PREFIX}%`));
    await db.delete(streamSubjects).where(
      inArray(streamSubjects.streamId, (await db.select({ id: streams.id }).from(streams).where(like(streams.name, `${BULK_PREFIX}%`))).map((s) => s.id)),
    );
    await db.delete(streams).where(like(streams.name, `${BULK_PREFIX}%`));
    await db.delete(sharedFiles).where(like(sharedFiles.originalName, `${BULK_PREFIX}%`));
  });

  // One Assignment ("Mathematics", Grade 10) over two streams, each with its
  // students; submissions land as file rows owned by the submitting student.
  const assignmentId = `${BULK_PREFIX}tracker`;
  const streamAId = `${BULK_PREFIX}stream-a`;
  const streamBId = `${BULK_PREFIX}stream-b`;
  const userA = `${BULK_PREFIX}ana`;
  const userB = `${BULK_PREFIX}ben`;

  async function seedScenario() {
    await db.insert(sharedFiles).values({
      id: assignmentId,
      name: `${BULK_PREFIX}stored-tracker`,
      originalName: `${BULK_PREFIX}assignment.pdf`,
      mimeType: "application/pdf",
      size: 1,
      grade: "10",
      subject: `${BULK_PREFIX}subject`,
      category: "Assignments",
      dueDate: new Date("2026-12-01"),
      createdAt: new Date(),
    });
    for (const [id, key] of [[streamAId, "A"], [streamBId, "B"]] as const) {
      await db.insert(streams).values({
        id,
        key,
        name: `${BULK_PREFIX}${key}`,
        icon: "Beaker",
        grade: "10",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await db.insert(streamSubjects).values({ id: randomUUID(), streamId: id, subjectName: `${BULK_PREFIX}subject` });
    }
    for (const [username, number, stream] of [
      [userA, `${BULK_PREFIX}AN1`, "A"],
      [userB, `${BULK_PREFIX}BN1`, "B"],
    ] as const) {
      await db.insert(students).values({
        id: randomUUID(),
        username,
        studentNumber: number,
        grade: "10",
        stream,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  const insertSubmission = async (username: string, originalName: string, submittedAt: Date) => {
    const fileId = randomUUID();
    await db.insert(files).values({
      id: fileId,
      name: `${BULK_PREFIX}stored-${fileId}`,
      originalName,
      mimeType: "application/pdf",
      size: 1,
      folderId: null,
      uploadedBy: username,
    });
    await db.insert(submissions).values({
      id: randomUUID(),
      assignmentId,
      studentUsername: username,
      fileId,
      submittedAt,
    });
    return fileId;
  };

  test("resolves every stream's submitted students when scoped to all", async () => {
    await seedScenario();
    await insertSubmission(userA, `${BULK_PREFIX}ana-work.pdf`, new Date("2026-11-01T10:00:00Z"));
    await insertSubmission(userB, `${BULK_PREFIX}ben-work.pdf`, new Date("2026-11-01T11:00:00Z"));

    const result = await latestSubmissionsForDownload(assignmentId, "all");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fileName).toBe(`${BULK_PREFIX}assignment.pdf`);
    expect(result.submissions).toHaveLength(2);
    expect(result.submissions.map((s) => s.studentUsername).sort()).toEqual([userA, userB].sort());
    for (const entry of result.submissions) {
      expect(entry.blobRef).toEqual({ kind: "classroom", name: expect.stringContaining(BULK_PREFIX) });
      expect(entry.originalName.endsWith(".pdf")).toBe(true);
    }
  });

  test("scoping to one stream excludes the other streams' submissions", async () => {
    const result = await latestSubmissionsForDownload(assignmentId, "A");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.submissions).toHaveLength(1);
    expect(result.submissions[0].studentUsername).toBe(userA);
  });

  test("a re-upload keeps only the latest Submission per student", async () => {
    await insertSubmission(userA, `${BULK_PREFIX}ana-old.pdf`, new Date("2026-11-02T10:00:00Z"));
    await insertSubmission(userA, `${BULK_PREFIX}ana-new.pdf`, new Date("2026-11-03T10:00:00Z"));

    const result = await latestSubmissionsForDownload(assignmentId, "all");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ana = result.submissions.filter((s) => s.studentUsername === userA);
    expect(ana).toHaveLength(1);
    expect(ana[0].originalName).toBe(`${BULK_PREFIX}ana-new.pdf`);
  });

  test("an unknown assignment and an off-subject stream are rejected", async () => {
    expect(await latestSubmissionsForDownload(`${BULK_PREFIX}missing`, "all")).toEqual({
      ok: false,
      reason: "assignment_not_found",
    });
    // Stream B exists for the grade but the Assignment is scoped by subject —
    // a stream key that no stream of this Assignment carries is not found.
    expect(await latestSubmissionsForDownload(assignmentId, "Z")).toEqual({ ok: false, reason: "stream_not_found" });
  });

  test("the bulk read never touches the download ledger", async () => {
    const before = await db.select().from(downloadLogs);
    await latestSubmissionsForDownload(assignmentId, "all");
    const after = await db.select().from(downloadLogs);
    expect(after.length).toBe(before.length);
  });
});
