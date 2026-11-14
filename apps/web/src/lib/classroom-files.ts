// The classroom file pipeline: distribution → submission → closure, plus the
// upload plumbing it shares. Plain module (deliberately NOT "use server") so
// actions, route handlers, and tests all cross the same interface. Domain
// terms here follow GLOSSARY.md: Distributed file, Assignment, Submission,
// Stored file.

import { eq } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { submissions } from "@my-better-t-app/db/schema";

// ---------------------------------------------------------------------------
// Upload policy — one MIME list, named size limits. Routes map a rejection
// reason to an HTTP status; nothing else re-derives what counts as valid.
// ---------------------------------------------------------------------------

export type UploadPolicy = {
  maxSizeBytes: number;
  mimeTypes: readonly string[];
};

const UPLOAD_MIME_TYPES: readonly string[] = [
  // Documents
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  // Images
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  // Archives
  "application/zip",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
  // Code files
  "text/javascript",
  "application/javascript",
  "text/html",
  "text/css",
  "application/json",
  "text/xml",
  "application/xml",
];

/** Classroom folders (teacher material + student submissions). */
export const CLASSROOM_UPLOAD_POLICY: UploadPolicy = {
  maxSizeBytes: 50 * 1024 * 1024,
  mimeTypes: UPLOAD_MIME_TYPES,
};

/** My Files and shared distributions. */
export const TEACHER_UPLOAD_POLICY: UploadPolicy = {
  maxSizeBytes: 100 * 1024 * 1024,
  mimeTypes: UPLOAD_MIME_TYPES,
};

export type UploadRejectionReason = "too_large" | "bad_type";

export type UploadCheck = { ok: true } | { ok: false; reason: UploadRejectionReason };

export function validateUpload(
  file: { size: number; type: string },
  policy: UploadPolicy,
): UploadCheck {
  if (file.size > policy.maxSizeBytes) return { ok: false, reason: "too_large" };
  if (!policy.mimeTypes.includes(file.type.toLowerCase())) return { ok: false, reason: "bad_type" };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// The Assignment lifecycle. The closed rule lives here, once: `sharedFiles.
// closed` records only a teacher's manual close; past-due and all-submitted
// are derived at read time. Callers stop writing the column from getters.
// ---------------------------------------------------------------------------

export type AssignmentClosedReason =
  | "Manually closed"
  | "All students submitted"
  | "Due date passed";

export type AssignmentState = {
  closed: boolean;
  closedReason: AssignmentClosedReason | null;
};

export function resolveAssignmentState(
  assignment: { manuallyClosed: boolean; dueDate: Date | null },
  submittedUsernames: ReadonlySet<string>,
  enrolledCount: number,
  now: Date,
): AssignmentState {
  if (assignment.manuallyClosed) {
    return { closed: true, closedReason: "Manually closed" };
  }
  if (enrolledCount > 0 && submittedUsernames.size >= enrolledCount) {
    return { closed: true, closedReason: "All students submitted" };
  }
  if (assignment.dueDate && now > assignment.dueDate) {
    return { closed: true, closedReason: "Due date passed" };
  }
  return { closed: false, closedReason: null };
}

// ---------------------------------------------------------------------------
// Submissions — one row per uploaded Submission (GLOSSARY.md). Recording and
// cleanup live here so dashboards and delete paths never re-derive who
// submitted by scraping file rows.
// ---------------------------------------------------------------------------

/** Record one Submission: a re-upload inserts a second row (each upload is
 * its own submission); closure counts distinct studentUsernames. */
export async function recordSubmission(
  assignmentId: string,
  studentUsername: string,
  fileId: string,
): Promise<void> {
  await db.insert(submissions).values({ assignmentId, studentUsername, fileId });
}

/** Drop the Submissions belonging to a deleted file row. */
export async function deleteSubmissionsForFile(fileId: string): Promise<void> {
  await db.delete(submissions).where(eq(submissions.fileId, fileId));
}

/** Drop every Submission of a deleted Assignment. */
export async function deleteSubmissionsForAssignment(assignmentId: string): Promise<void> {
  await db.delete(submissions).where(eq(submissions.assignmentId, assignmentId));
}
