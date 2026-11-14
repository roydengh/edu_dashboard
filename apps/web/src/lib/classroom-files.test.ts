// Pure tests for the classroom-files module core: upload policy and the
// Assignment closed rule. No DB, no disk.

import { describe, test, expect } from "bun:test";
import {
  CLASSROOM_UPLOAD_POLICY,
  TEACHER_UPLOAD_POLICY,
  validateUpload,
  resolveAssignmentState,
  studentCanAccess,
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
