// The classroom file pipeline: distribution → submission → closure, plus the
// upload/download plumbing it shares. Plain module (deliberately NOT "use
// server") so actions, route handlers, and tests all cross the same interface.
// actions/classroom-files.ts is the thin RPC adapter; api routes keep only
// multipart parsing and binary streaming. Domain terms follow GLOSSARY.md:
// Distributed file, Assignment, Submission, Stored file.

import { randomUUID } from "crypto";
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import {
  files,
  downloadLogs,
  folders,
  sharedFiles,
  submissions,
  teacherFiles,
  streams,
  streamSubjects,
  students,
} from "@my-better-t-app/db/schema";
import { getOrCreateDeviceSessionId, type StudentIdentity } from "@/lib/identity";
import { blob, interpretStoredName, type BlobRef } from "@/lib/classroom-blob";
import { logActivity } from "@/lib/activity-log";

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
// Stored-file naming — server-generated names; location comes from the kind.
// ---------------------------------------------------------------------------

function sanitizeFilename(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}

function fileExtension(originalName: string): string {
  return originalName.split(".").pop() || "";
}

/** Opaque stored name for teacher/material files. */
export function mintStoredName(originalName: string): string {
  return `${randomUUID()}.${fileExtension(originalName)}`;
}

/** Stored name for a student's Submission: who, when, and a short uuid. */
function mintStudentStoredName(student: StudentIdentity, originalName: string): string {
  const cleanUsername = sanitizeFilename(student.username);
  const cleanStudentNumber = student.studentNumber
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  const date = new Date().toISOString().split("T")[0];
  const uuid = randomUUID().split("-")[0];
  return `${cleanUsername}_${cleanStudentNumber}_${date}_${uuid}.${fileExtension(originalName)}`;
}

function studentDisplayName(student: StudentIdentity, originalName: string): string {
  return `${sanitizeFilename(student.username)}_${student.studentNumber.toUpperCase()}_${originalName}`;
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

// Any handle a db.transaction hands its callback shares the db's surface —
// deletion helpers accept either so their row-deletes run inside one tx.
type DbExec = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Drop the Submissions belonging to a deleted file row. Deletion paths pass
 * their transaction handle so the rows die with the file. */
export async function deleteSubmissionsForFile(fileId: string, exec: DbExec = db): Promise<void> {
  await exec.delete(submissions).where(eq(submissions.fileId, fileId));
}

/** Drop every Submission of a deleted Assignment. Same executor rule. */
export async function deleteSubmissionsForAssignment(assignmentId: string, exec: DbExec = db): Promise<void> {
  await exec.delete(submissions).where(eq(submissions.assignmentId, assignmentId));
}

// ---------------------------------------------------------------------------
// Classroom files — teacher material and student work in the classroom
// folder tree, one physical root (uploads/).
// ---------------------------------------------------------------------------

type ClassroomFileInput = {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  folderId: string | null;
  uploadedBy: string | null;
  grade?: string | null;
  stream?: string | null;
  description?: string | null;
};

async function insertClassroomFile(input: ClassroomFileInput): Promise<void> {
  await db.insert(files).values({
    id: input.id,
    name: input.name,
    originalName: input.originalName,
    mimeType: input.mimeType,
    size: input.size,
    folderId: input.folderId,
    uploadedBy: input.uploadedBy,
    description: input.description ?? null,
    createdAt: new Date(),
  });

  let folderPath = "";
  if (input.folderId) {
    const [folder] = await db.select().from(folders).where(eq(folders.id, input.folderId));
    if (folder) {
      folderPath = folder.name;
      if (folder.parentId) {
        const [parentFolder] = await db.select().from(folders).where(eq(folders.id, folder.parentId));
        if (parentFolder) {
          folderPath = `${parentFolder.name} / ${folderPath}`;
        }
      }
    }
  }

  await logActivity(input.uploadedBy !== null ? "submission" : "upload", {
    userRole: input.uploadedBy !== null ? "student" : undefined,
    userId: input.uploadedBy ?? undefined,
    metadata: { fileId: input.id, fileName: input.originalName, filePath: folderPath },
    grade: input.grade ?? undefined,
    stream: input.stream ?? undefined,
  });
}

export async function classroomFiles(folderId: string | null) {
  if (folderId === null) {
    return db.select().from(files).where(isNull(files.folderId)).orderBy(files.name);
  }
  return db.select().from(files).where(eq(files.folderId, folderId)).orderBy(files.name);
}

/** The student access rule over classroom files: teacher material is public;
 * a student's own work is the only student work they may touch. `uploadedBy`
 * carries the owning student's username exactly as submitWork wrote it —
 * never a display name. */
export function studentCanAccess(uploadedBy: string | null, studentUsername: string): boolean {
  return uploadedBy === null || uploadedBy === studentUsername;
}

export async function studentFiles(studentUsername: string, folderId: string | null) {
  const folderCondition = folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId);
  // studentCanAccess in SQL form: teacher material plus the student's own work.
  return db
    .select()
    .from(files)
    .where(and(folderCondition, or(eq(files.uploadedBy, studentUsername), isNull(files.uploadedBy))))
    .orderBy(desc(files.createdAt));
}

export async function classroomFilesWithDownloadCount(folderId: string | null) {
  const result = await db
    .select({
      id: files.id,
      name: files.name,
      originalName: files.originalName,
      mimeType: files.mimeType,
      size: files.size,
      folderId: files.folderId,
      uploadedBy: files.uploadedBy,
      description: files.description,
      createdAt: files.createdAt,
      downloadCount: sql<number>`count(${downloadLogs.id})`,
    })
    .from(files)
    .leftJoin(downloadLogs, eq(files.id, downloadLogs.fileId))
    .where(folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId))
    .groupBy(files.id)
    .orderBy(files.name);

  return result;
}

/** The row half of removing one file — ledger rows, Submissions, file row in
 * one transaction, so a failure can never strand download_logs rows pointing
 * at a deleted file. The rule lives here, once; every files-row deletion goes
 * through it. */
async function deleteFileRows(id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(downloadLogs).where(eq(downloadLogs.fileId, id));
    await deleteSubmissionsForFile(id, tx);
    await tx.delete(files).where(eq(files.id, id));
  });
}

export async function deleteFileEntry(id: string): Promise<{ success: boolean; error?: string }> {
  const [file] = await db.select().from(files).where(eq(files.id, id));
  if (!file) return { success: false, error: "File not found" };

  // The ledger dies with the file row: one transaction, so a failure can never
  // strand download_logs rows pointing at a deleted file.
  await deleteFileRows(id);

  // Ownership rule: a distributed copy is a reference, not the owner — the
  // Stored file belongs to the Assignment and outlives any single copy. Only
  // an owning upload row removes its bytes.
  if (!file.sharedFileId) {
    await blob.remove({ kind: "classroom", name: file.name });
  }

  await logActivity("file_deleted", {
    metadata: {
      fileId: id,
      fileName: file.originalName,
    },
  });

  return { success: true };
}

/** The deleteFolder cascade: every file row in a folder takes its ledger rows
 * and Submissions with it (deleteFileRows, one transaction per file). Bytes
 * follow the same ownership rule as deleteFileEntry. */
export async function deleteFilesInFolder(folderId: string): Promise<void> {
  const filesInFolder = await db.select().from(files).where(eq(files.folderId, folderId));

  for (const file of filesInFolder) {
    await deleteFileRows(file.id);
    // Only the row that owns the Stored file unlinks it; distributed copies
    // reference the shared blob and must not destroy it for other streams.
    if (!file.sharedFileId) {
      await blob.remove({ kind: "classroom", name: file.name });
    }
  }
}

// ---------------------------------------------------------------------------
// Uploads — the two classroom upload paths behind api/upload.
// ---------------------------------------------------------------------------

export type SubmitWorkResult =
  | { ok: true; id: string; name: string; originalName: string }
  | { ok: false; reason: "closed" | "folder_has_children" };

/** A student's Submission into a classroom folder. Enforces the leaf-folder
 * rule and the Assignment's closed/past-due gate, stores the bytes, records
 * the file row and the Submission row. The student is the server-resolved
 * identity — never a client-supplied name. */
export async function submitWork(
  student: StudentIdentity,
  file: { name: string; type: string; size: number },
  bytes: Uint8Array,
  opts: { folderId: string | null; grade: string | null; stream: string | null },
): Promise<SubmitWorkResult> {
  let assignment: Awaited<ReturnType<typeof folderAssignment>> = null;
  if (opts.folderId) {
    const children = await db.select({ id: folders.id }).from(folders).where(eq(folders.parentId, opts.folderId)).limit(1);
    if (children.length > 0) {
      return { ok: false, reason: "folder_has_children" };
    }

    assignment = await folderAssignment(opts.folderId);
    if (assignment) {
      const isPastDue = assignment.dueDate ? new Date() > new Date(assignment.dueDate) : false;
      if (assignment.closed || isPastDue) {
        return { ok: false, reason: "closed" };
      }
    }
  }

  const storedName = mintStudentStoredName(student, file.name);
  const displayName = studentDisplayName(student, file.name);
  await blob.put({ kind: "classroom", name: storedName }, bytes);

  const id = randomUUID();
  const now = new Date();
  const description = `Submitted on ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}`;

  await insertClassroomFile({
    id,
    name: storedName,
    originalName: displayName,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    folderId: opts.folderId,
    uploadedBy: student.username,
    grade: opts.grade,
    stream: opts.stream,
    description,
  });

  if (assignment) {
    await recordSubmission(assignment.id, student.username, id);
  }

  return { ok: true, id, name: storedName, originalName: displayName };
}

/** Teacher material placed directly in a classroom folder (no Assignment). */
export async function uploadClassroomMaterial(
  file: { name: string; type: string; size: number },
  bytes: Uint8Array,
  opts: { folderId: string | null; grade: string | null; stream: string | null },
): Promise<{ id: string; name: string; originalName: string }> {
  const storedName = mintStoredName(file.name);
  await blob.put({ kind: "classroom", name: storedName }, bytes);

  const id = randomUUID();
  const now = new Date();
  const description = `Submitted on ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}`;

  await insertClassroomFile({
    id,
    name: storedName,
    originalName: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
    folderId: opts.folderId,
    uploadedBy: null,
    grade: opts.grade,
    stream: opts.stream,
    description,
  });

  return { id, name: storedName, originalName: file.name };
}

// ---------------------------------------------------------------------------
// Distribution — a Stored file made available to a grade + subject, with its
// Assignment lifecycle (category + dueDate) when students submit against it.
// ---------------------------------------------------------------------------

export type StreamInfo = {
  id: string;
  key: string;
  name: string;
  studentCount: number;
  subjectFolderId: string | null;
};

export async function gradesForDistribution(): Promise<string[]> {
  const allStreams = await db.select().from(streams);
  const grades = [...new Set(allStreams.map((s) => s.grade))];
  return grades.sort();
}

export async function subjectsForGrade(grade: string): Promise<string[]> {
  const gradeStreams = await db.select().from(streams).where(eq(streams.grade, grade));
  const streamIds = gradeStreams.map((s) => s.id);
  if (streamIds.length === 0) return [];

  const allSubjects = await db.select().from(streamSubjects);
  const subjects = [...new Set(
    allSubjects
      .filter((s) => streamIds.includes(s.streamId))
      .map((s) => s.subjectName)
  )];
  return subjects.sort();
}

export async function streamsWithSubject(grade: string, subject: string): Promise<StreamInfo[]> {
  const gradeStreams = await db.select().from(streams).where(eq(streams.grade, grade));
  const streamIds = gradeStreams.map((s) => s.id);

  const allSubjects = await db.select().from(streamSubjects);
  const streamIdsWithSubject = allSubjects
    .filter((s) => streamIds.includes(s.streamId) && s.subjectName === subject)
    .map((s) => s.streamId);

  const result: StreamInfo[] = [];
  for (const streamId of streamIdsWithSubject) {
    const stream = gradeStreams.find((s) => s.id === streamId);
    if (!stream) continue;

    const streamStudents = await db
      .select()
      .from(students)
      .where(and(eq(students.grade, grade), eq(students.stream, stream.key)));

    const subjectFolder = await db
      .select()
      .from(folders)
      .where(and(eq(folders.grade, grade), isNull(folders.parentId)));

    const matchingFolder = subjectFolder.find((f) => f.name === subject);

    result.push({
      id: stream.id,
      key: stream.key,
      name: stream.name,
      studentCount: streamStudents.length,
      subjectFolderId: matchingFolder?.id ?? null,
    });
  }

  return result;
}

export async function subFoldersForSubject(grade: string, subject: string): Promise<string[]> {
  const [subjectFolder] = await db
    .select()
    .from(folders)
    .where(and(eq(folders.grade, grade), isNull(folders.parentId), eq(folders.name, subject)));

  if (!subjectFolder) return [];

  const subFoldersList = await db
    .select()
    .from(folders)
    .where(eq(folders.parentId, subjectFolder.id));

  return subFoldersList.map((f) => f.name);
}

export type DistributeInput =
  | { sourceType: "upload"; physicalName: string; originalName: string; mimeType: string; size: number }
  | { sourceType: "myfiles"; sourceFileId: string; physicalName: string; originalName: string; mimeType: string; size: number };

export async function distribute(
  input: DistributeInput,
  opts: {
    grade: string;
    subject: string;
    description?: string;
    subFolder?: string;
    tags?: string;
    category?: string;
    dueDate?: Date | null;
  },
): Promise<{ success: boolean; error?: string; distributedCount?: number; targetStreams?: string[] }> {
  const streamInfos = await streamsWithSubject(opts.grade, opts.subject);
  if (streamInfos.length === 0) {
    return { success: false, error: "No streams found with this subject" };
  }

  let fileTags: string | null = null;
  if (input.sourceType === "myfiles") {
    const [teacherFile] = await db.select().from(teacherFiles).where(eq(teacherFiles.id, input.sourceFileId));
    if (teacherFile?.tags) {
      fileTags = teacherFile.tags;
    } else if (opts.tags) {
      fileTags = opts.tags;
    }
  } else if (opts.tags) {
    fileTags = opts.tags;
  }

  const sharedFileId = randomUUID();
  await db.insert(sharedFiles).values({
    id: sharedFileId,
    name: input.physicalName,
    originalName: input.originalName,
    mimeType: input.mimeType,
    size: input.size,
    grade: opts.grade,
    subject: opts.subject,
    description: opts.description?.trim() || null,
    tags: fileTags,
    category: opts.category || null,
    dueDate: opts.dueDate || null,
    createdAt: new Date(),
  });

  const targetStreamKeys = streamInfos.map((s) => s.key);

  let subjectFolderId = streamInfos.find((s) => s.subjectFolderId)?.subjectFolderId;
  if (!subjectFolderId) {
    const existingFolders = await db
      .select()
      .from(folders)
      .where(and(eq(folders.grade, opts.grade), isNull(folders.parentId)));
    const match = existingFolders.find((f) => f.name === opts.subject);
    if (match) {
      subjectFolderId = match.id;
    } else {
      const newFolderId = randomUUID();
      await db.insert(folders).values({
        id: newFolderId,
        name: opts.subject,
        parentId: null,
        grade: opts.grade,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      subjectFolderId = newFolderId;
    }
  }

  let targetFolderId = subjectFolderId;

  if (opts.subFolder) {
    const [existingSubFolder] = await db
      .select()
      .from(folders)
      .where(and(eq(folders.parentId, subjectFolderId), eq(folders.name, opts.subFolder)));

    if (existingSubFolder) {
      targetFolderId = existingSubFolder.id;
    } else {
      const newSubFolderId = randomUUID();
      await db.insert(folders).values({
        id: newSubFolderId,
        name: opts.subFolder,
        parentId: subjectFolderId,
        grade: opts.grade,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      targetFolderId = newSubFolderId;
    }
  }

  const fileId = randomUUID();
  await db.insert(files).values({
    id: fileId,
    name: input.physicalName,
    originalName: input.originalName,
    mimeType: input.mimeType,
    size: input.size,
    folderId: targetFolderId,
    uploadedBy: null,
    description: opts.description?.trim() || null,
    sharedFileId,
    createdAt: new Date(),
  });

  await logActivity("file_distributed", {
    metadata: {
      sharedFileId,
      fileName: input.originalName,
      subject: opts.subject,
      distributedCount: streamInfos.length,
      targetStreamKeys,
    },
    grade: opts.grade,
  });

  return { success: true, distributedCount: streamInfos.length, targetStreams: targetStreamKeys };
}

export type DistributedFile = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  grade: string;
  subject: string;
  description: string | null;
  category: string | null;
  dueDate: Date | null;
  createdAt: Date;
};

export async function distributedFiles(grade?: string): Promise<DistributedFile[]> {
  if (grade) {
    return db.select().from(sharedFiles).where(eq(sharedFiles.grade, grade)).orderBy(desc(sharedFiles.createdAt));
  }
  return db.select().from(sharedFiles).orderBy(desc(sharedFiles.createdAt));
}

export async function deleteDistributed(sharedFileId: string): Promise<{ success: boolean; error?: string }> {
  const [sharedFile] = await db.select().from(sharedFiles).where(eq(sharedFiles.id, sharedFileId));
  if (!sharedFile) return { success: false, error: "Shared file not found" };

  const linkedFiles = await db.select().from(files).where(eq(files.sharedFileId, sharedFileId));
  const linkedIds = linkedFiles.map((f) => f.id);

  // Rows go in one transaction: every copy's ledger rows, the copies, their
  // Submissions, and the Assignment row itself.
  await db.transaction(async (tx) => {
    if (linkedIds.length > 0) {
      await tx.delete(downloadLogs).where(inArray(downloadLogs.fileId, linkedIds));
      await tx.delete(files).where(inArray(files.id, linkedIds));
    }
    await deleteSubmissionsForAssignment(sharedFileId, tx);
    await tx.delete(sharedFiles).where(eq(sharedFiles.id, sharedFileId));
  });

  // The Assignment owns the Stored file: deleting it is the one place the
  // shared blob is removed.
  await blob.remove({ kind: "shared", name: interpretStoredName("shared", sharedFile.name) });

  await logActivity("distributed_file_deleted", {
    metadata: {
      sharedFileId,
      fileName: sharedFile.originalName,
      subject: sharedFile.subject,
      deletedReferences: linkedFiles.length,
    },
    grade: sharedFile.grade,
  });

  return { success: true };
}

// ---------------------------------------------------------------------------
// The Assignment view — submission tracking and the folder's Assignment gate.
// ---------------------------------------------------------------------------

export type SubmissionStudent = {
  username: string;
  submitted: boolean;
};

export type SubmissionStream = {
  streamKey: string;
  streamName: string;
  streamIcon: string;
  totalStudents: number;
  submittedCount: number;
  students: SubmissionStudent[];
};

export type AssignmentSubmission = {
  sharedFileId: string;
  fileName: string;
  subject: string;
  grade: string;
  description: string | null;
  category: string | null;
  dueDate: Date | null;
  closed: boolean;
  closedReason: string | null;
  distributedAt: Date;
  streams: SubmissionStream[];
};

/** The Assignment row (category + dueDate present) gating a classroom folder,
 * or null when the folder is not part of an Assignment. */
async function folderAssignment(folderId: string | null) {
  if (!folderId) return null;
  const distributedFile = await db
    .select()
    .from(files)
    .where(and(eq(files.folderId, folderId), isNotNull(files.sharedFileId)))
    .limit(1);
  if (!distributedFile[0]?.sharedFileId) return null;

  const [assignment] = await db
    .select()
    .from(sharedFiles)
    .where(eq(sharedFiles.id, distributedFile[0].sharedFileId));
  if (!assignment || !assignment.category || !assignment.dueDate) return null;
  return assignment;
}

export async function assignmentSubmissions(): Promise<AssignmentSubmission[]> {
  const assignments = await db
    .select()
    .from(sharedFiles)
    .where(and(isNotNull(sharedFiles.category), isNotNull(sharedFiles.dueDate)))
    .orderBy(desc(sharedFiles.dueDate));

  if (assignments.length === 0) return [];

  const allStreams = await db.select().from(streams);
  const allStreamSubjects = await db.select().from(streamSubjects);
  const allStudents = await db.select().from(students);
  const allSubmissions = await db.select().from(submissions);

  const results: AssignmentSubmission[] = [];

  for (const assignment of assignments) {
    const submissionUsernames = new Set(
      allSubmissions
        .filter((s) => s.assignmentId === assignment.id)
        .map((s) => s.studentUsername)
    );

    const gradeStreams = allStreams.filter((s) => s.grade === assignment.grade);
    const streamIdsWithSubject = new Set(
      allStreamSubjects
        .filter(
          (ss) =>
            gradeStreams.map((s) => s.id).includes(ss.streamId) &&
            ss.subjectName === assignment.subject
        )
        .map((ss) => ss.streamId)
    );

    const relevantStreams = gradeStreams.filter((s) => streamIdsWithSubject.has(s.id));

    const streamData: SubmissionStream[] = [];

    for (const stream of relevantStreams) {
      const streamStudents = allStudents.filter(
        (st) => st.grade === assignment.grade && st.stream === stream.key
      );

      const studentSubmissions: SubmissionStudent[] = streamStudents.map((student) => ({
        username: student.username,
        submitted: submissionUsernames.has(student.username),
      }));

      streamData.push({
        streamKey: stream.key,
        streamName: stream.name,
        streamIcon: stream.icon,
        totalStudents: streamStudents.length,
        submittedCount: studentSubmissions.filter((s) => s.submitted).length,
        students: studentSubmissions,
      });
    }

    const totalStudents = streamData.reduce((sum, s) => sum + s.totalStudents, 0);
    // The closed rule is derived, never written: `closed` records only a
    // teacher's manual close (see resolveAssignmentState).
    const state = resolveAssignmentState(
      { manuallyClosed: assignment.closed, dueDate: assignment.dueDate },
      submissionUsernames,
      totalStudents,
      new Date(),
    );

    results.push({
      sharedFileId: assignment.id,
      fileName: assignment.originalName,
      subject: assignment.subject,
      grade: assignment.grade,
      description: assignment.description,
      category: assignment.category,
      dueDate: assignment.dueDate,
      closed: state.closed,
      closedReason: state.closedReason,
      distributedAt: assignment.createdAt,
      streams: streamData,
    });
  }

  return results;
}

export type FolderAssignmentStatus = {
  isClosed: boolean;
  reason: string | null;
  dueDate: Date | null;
  assignmentName: string | null;
};

export async function assignmentForFolder(folderId: string | null): Promise<FolderAssignmentStatus> {
  if (!folderId) {
    return { isClosed: false, reason: null, dueDate: null, assignmentName: null };
  }

  const distributedFile = await db
    .select()
    .from(files)
    .where(and(eq(files.folderId, folderId), isNotNull(files.sharedFileId)))
    .limit(1);

  if (!distributedFile[0]?.sharedFileId) {
    return { isClosed: false, reason: null, dueDate: null, assignmentName: null };
  }

  const [assignment] = await db
    .select()
    .from(sharedFiles)
    .where(eq(sharedFiles.id, distributedFile[0].sharedFileId));

  if (!assignment) {
    return { isClosed: false, reason: null, dueDate: null, assignmentName: null };
  }

  if (!assignment.category || !assignment.dueDate) {
    return { isClosed: false, reason: null, dueDate: assignment.dueDate, assignmentName: assignment.originalName };
  }

  const allStreams = await db.select().from(streams);
  const allStreamSubjects = await db.select().from(streamSubjects);
  const allStudents = await db.select().from(students);

  const gradeStreams = allStreams.filter((s) => s.grade === assignment.grade);
  const streamIdsWithSubject = new Set(
    allStreamSubjects
      .filter((ss) =>
        gradeStreams.map((s) => s.id).includes(ss.streamId) &&
        ss.subjectName === assignment.subject
      )
      .map((ss) => ss.streamId)
  );

  const relevantStreams = gradeStreams.filter((s) => streamIdsWithSubject.has(s.id));
  const enrolledCount = allStudents.filter(
    (st) => st.grade === assignment.grade && relevantStreams.some((s) => s.key === st.stream)
  ).length;

  const submissionRows = await db
    .select({ studentUsername: submissions.studentUsername })
    .from(submissions)
    .where(eq(submissions.assignmentId, assignment.id));

  const state = resolveAssignmentState(
    { manuallyClosed: assignment.closed, dueDate: assignment.dueDate },
    new Set(submissionRows.map((r) => r.studentUsername)),
    enrolledCount,
    new Date(),
  );

  return {
    isClosed: state.closed,
    reason: state.closedReason,
    dueDate: assignment.dueDate,
    assignmentName: assignment.originalName,
  };
}

/** The Assignment id gating a classroom folder — the id the bulk download
 * route consumes — or null when the folder carries no Assignment. Same
 * resolution the student gate and submitWork use. */
export async function assignmentIdForFolder(folderId: string | null): Promise<string | null> {
  return (await folderAssignment(folderId))?.id ?? null;
}

/** Manual close: the one persisted transition of the Assignment lifecycle. */
export async function closeAssignment(assignmentId: string): Promise<{ success: boolean; error?: string }> {
  const [assignment] = await db.select().from(sharedFiles).where(eq(sharedFiles.id, assignmentId));
  if (!assignment) return { success: false, error: "Assignment not found" };

  await db.update(sharedFiles).set({ closed: true }).where(eq(sharedFiles.id, assignmentId));
  return { success: true };
}

export async function reopenAssignment(assignmentId: string): Promise<{ success: boolean; error?: string }> {
  const [assignment] = await db.select().from(sharedFiles).where(eq(sharedFiles.id, assignmentId));
  if (!assignment) return { success: false, error: "Assignment not found" };

  await db.update(sharedFiles).set({ closed: false }).where(eq(sharedFiles.id, assignmentId));
  return { success: true };
}

// ---------------------------------------------------------------------------
// Downloads — lookup + Stored-file read for the two download routes.
// ---------------------------------------------------------------------------

export type FileForDownload = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy: string | null;
  blobRef: BlobRef;
};

export async function getFileForDownload(fileId: string): Promise<FileForDownload | null> {
  const [file] = await db.select().from(files).where(eq(files.id, fileId));
  if (!file) return null;
  // Distributed copies reference the Assignment's Stored file; their own name
  // column may still carry the legacy "shared/" prefix.
  const blobRef: BlobRef = file.sharedFileId
    ? { kind: "shared", name: interpretStoredName("shared", file.name) }
    : { kind: "classroom", name: file.name };
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    size: file.size,
    uploadedBy: file.uploadedBy,
    blobRef,
  };
}

export async function getTeacherFileForDownload(fileId: string): Promise<FileForDownload | null> {
  const [file] = await db.select().from(teacherFiles).where(eq(teacherFiles.id, fileId));
  if (!file) return null;
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    size: file.size,
    uploadedBy: null,
    blobRef: { kind: "teacher", name: file.name },
  };
}

export function readStoredFile(ref: BlobRef): Promise<Buffer> {
  return blob.get(ref);
}

/** Download-once per device session, with tracking. Route-facing wrapper of
 * the download log — not part of the RPC surface. */
export async function claimDownload(fileId: string): Promise<{ allowed: boolean; reason: string | null }> {
  const sessionId = await getOrCreateDeviceSessionId();

  const existing = await db
    .select()
    .from(downloadLogs)
    .where(and(eq(downloadLogs.fileId, fileId), eq(downloadLogs.sessionId, sessionId)));

  if (existing.length > 0) {
    return { allowed: false, reason: "already_downloaded" };
  }

  await db.insert(downloadLogs).values({
    id: randomUUID(),
    fileId,
    sessionId,
    downloadedAt: new Date(),
  });

  const [file] = await db.select().from(files).where(eq(files.id, fileId));
  if (file) {
    await logActivity("download", {
      userRole: "student",
      userId: sessionId,
      metadata: {
        fileId,
        fileName: file.originalName,
      },
    });
  }

  return { allowed: true, reason: null };
}

// ---------------------------------------------------------------------------
// Teacher bulk export — the submission set behind the download-combined zip.
// A teacher export must not consume students' download-once claims, so this
// resolution never calls claimDownload and never writes download_logs rows;
// it reads rows and Stored-file refs only.
// ---------------------------------------------------------------------------

export type SubmissionForDownload = {
  studentUsername: string;
  originalName: string;
  blobRef: BlobRef;
};

export type BulkDownloadSet =
  | { ok: true; fileName: string; grade: string; subject: string; submissions: SubmissionForDownload[] }
  | { ok: false; reason: "assignment_not_found" | "stream_not_found" };

/** Resolve the zip set for one Assignment (`assignmentId` is the shared_files
 * row id recordSubmission writes into submissions.assignment_id — the route's
 * trackerId param), scoped to one stream key or "all". Stream scope and
 * enrollment come from assignmentSubmissions — one source of truth for which
 * streams carry the subject; on a re-upload only the student's latest
 * Submission enters the set. */
export async function latestSubmissionsForDownload(
  assignmentId: string,
  streamKey: string,
): Promise<BulkDownloadSet> {
  const assignment = (await assignmentSubmissions()).find((a) => a.sharedFileId === assignmentId);
  if (!assignment) return { ok: false, reason: "assignment_not_found" };

  const scopedStreams =
    streamKey === "all" ? assignment.streams : assignment.streams.filter((s) => s.streamKey === streamKey);
  if (scopedStreams.length === 0) return { ok: false, reason: "stream_not_found" };

  const usernames = new Set(
    scopedStreams.flatMap((s) => s.students.filter((st) => st.submitted).map((st) => st.username)),
  );

  // Newest row first, so the first hit per student is their latest Submission.
  const rows = await db
    .select()
    .from(submissions)
    .where(eq(submissions.assignmentId, assignmentId))
    .orderBy(desc(submissions.submittedAt));

  const latest = new Map<string, string>();
  for (const row of rows) {
    if (!usernames.has(row.studentUsername) || latest.has(row.studentUsername)) continue;
    latest.set(row.studentUsername, row.fileId);
  }

  const entries: SubmissionForDownload[] = [];
  for (const [username, fileId] of latest) {
    const file = await getFileForDownload(fileId);
    if (!file) continue;
    entries.push({
      studentUsername: username,
      originalName: file.originalName,
      blobRef: file.blobRef,
    });
  }

  return {
    ok: true,
    fileName: assignment.fileName,
    grade: assignment.grade,
    subject: assignment.subject,
    submissions: entries,
  };
}
