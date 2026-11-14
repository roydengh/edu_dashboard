"use server";

// Thin RPC adapter for the classroom file pipeline. The implementation lives
// in lib/classroom-files.ts (plain module); this file only wraps it in the
// identity seam's auth/error shapes (ADR-0001). api routes call the module
// directly for multipart parsing and binary streaming.

import {
  studentQuery,
  teacherAction,
  teacherQuery,
} from "@/lib/identity";
import {
  assignmentForFolder,
  assignmentSubmissions,
  classroomFiles,
  classroomFilesWithDownloadCount,
  deleteDistributed,
  deleteFileEntry,
  distributedFiles,
  distribute,
  gradesForDistribution,
  streamsWithSubject,
  studentFiles,
  subjectsForGrade,
  subFoldersForSubject,
  closeAssignment,
  reopenAssignment,
} from "@/lib/classroom-files";

// ---------------------------------------------------------------------------
// Distribution support queries (teacher)
// ---------------------------------------------------------------------------

export const getGradesForDistribution = teacherQuery(() => gradesForDistribution(), []);

export const getSubjectsForGrade = teacherQuery((_teacher, grade: string) => subjectsForGrade(grade), []);

export const getStreamsWithSubject = teacherQuery(
  (_teacher, grade: string, subject: string) => streamsWithSubject(grade, subject),
  [],
);

export const getSubFoldersForSubject = teacherQuery(
  (_teacher, grade: string, subject: string) => subFoldersForSubject(grade, subject),
  [],
);

// ---------------------------------------------------------------------------
// Distribution + Assignment lifecycle (teacher)
// ---------------------------------------------------------------------------

export const distributeFile = teacherAction(
  async (_teacher, ...args: Parameters<typeof distribute>) => distribute(...args),
);

export const getDistributedFiles = teacherQuery((_teacher, grade?: string) => distributedFiles(grade), []);

export const deleteDistributedFile = teacherAction((_teacher, sharedFileId: string) => deleteDistributed(sharedFileId));

export const getAssignmentSubmissions = teacherQuery(() => assignmentSubmissions(), []);

export const closeAssignmentAction = teacherAction((_teacher, assignmentId: string) => closeAssignment(assignmentId));

export const reopenAssignmentAction = teacherAction((_teacher, assignmentId: string) => reopenAssignment(assignmentId));

// ---------------------------------------------------------------------------
// Classroom files (teacher)
// ---------------------------------------------------------------------------

export const getFiles = teacherQuery((_teacher, folderId: string | null) => classroomFiles(folderId), []);

export const getFilesWithSubmissionCount = teacherQuery(
  (_teacher, folderId: string | null) => classroomFilesWithDownloadCount(folderId),
  [],
);

export const deleteFile = teacherAction((_teacher, id: string) => deleteFileEntry(id));

// ---------------------------------------------------------------------------
// Student-facing reads
// ---------------------------------------------------------------------------

export const getStudentFiles = studentQuery(
  (student, folderId: string | null) => studentFiles(student.username, folderId),
  [],
);

export const getAssignmentForFolder = studentQuery(
  (_student, folderId: string | null) => assignmentForFolder(folderId),
  null,
);

export type {
  AssignmentSubmission,
  AssignmentState,
  AssignmentClosedReason,
  DistributedFile,
  FolderAssignmentStatus,
  StreamInfo,
  SubmissionStream,
  SubmissionStudent,
} from "@/lib/classroom-files";
