"use server";

import { eq, and, desc, inArray, isNull, isNotNull, sql } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { sharedFiles, files, folders, streams, streamSubjects, students, downloadLogs } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { teacherAction, teacherQuery } from "@/lib/identity";
import { blob, interpretStoredName } from "@/lib/classroom-blob";
import { logActivity } from "./activity";

export type StreamInfo = {
  id: string;
  key: string;
  name: string;
  studentCount: number;
  subjectFolderId: string | null;
};

export const getGradesForDistribution = teacherQuery(async (): Promise<string[]> => {
  const allStreams = await db.select().from(streams);
  const grades = [...new Set(allStreams.map((s) => s.grade))];
  return grades.sort();
}, []);

export const getSubjectsForGrade = teacherQuery(async (_teacher, grade: string): Promise<string[]> => {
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
}, []);

export const getStreamsWithSubject = teacherQuery(async (_teacher, grade: string, subject: string): Promise<StreamInfo[]> => {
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
}, []);

export const getSubFoldersForSubject = teacherQuery(async (_teacher, grade: string, subject: string): Promise<string[]> => {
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
}, []);

export const distributeFile = teacherAction(
  async (
    _teacher,
    physicalFileName: string,
    originalName: string,
    mimeType: string,
    size: number,
    grade: string,
    subject: string,
    description?: string,
    subFolder?: string,
    tags?: string,
    category?: string,
    dueDate?: Date | null,
  ): Promise<{ success: boolean; error?: string; distributedCount?: number; targetStreams?: string[] }> => {
    const streamInfos = await getStreamsWithSubject(grade, subject);
  if (streamInfos.length === 0) {
    return { success: false, error: "No streams found with this subject" };
  }

    const sharedFileId = randomUUID();
    await db.insert(sharedFiles).values({
      id: sharedFileId,
      name: physicalFileName,
      originalName,
      mimeType,
      size,
      grade,
      subject,
      description: description?.trim() || null,
      tags: tags || null,
      category: category || null,
      dueDate: dueDate || null,
      referenceCount: streamInfos.length,
      createdAt: new Date(),
    });

    const targetStreamKeys = streamInfos.map((s) => s.key);

    let subjectFolderId = streamInfos.find((s) => s.subjectFolderId)?.subjectFolderId;
    if (!subjectFolderId) {
      const existingFolders = await db
        .select()
        .from(folders)
        .where(and(eq(folders.grade, grade), isNull(folders.parentId)));
      const match = existingFolders.find((f) => f.name === subject);
      if (match) {
        subjectFolderId = match.id;
      } else {
        const newFolderId = randomUUID();
        await db.insert(folders).values({
          id: newFolderId,
          name: subject,
          parentId: null,
          grade,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        subjectFolderId = newFolderId;
      }
    }

    let targetFolderId = subjectFolderId;

    if (subFolder) {
      const [existingSubFolder] = await db
        .select()
        .from(folders)
        .where(and(eq(folders.parentId, subjectFolderId), eq(folders.name, subFolder)));

      if (existingSubFolder) {
        targetFolderId = existingSubFolder.id;
      } else {
        const newSubFolderId = randomUUID();
        await db.insert(folders).values({
          id: newSubFolderId,
          name: subFolder,
          parentId: subjectFolderId,
          grade,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        targetFolderId = newSubFolderId;
      }
    }

    const fileId = randomUUID();
    await db.insert(files).values({
      id: fileId,
      name: physicalFileName,
      originalName,
      mimeType,
      size,
      folderId: targetFolderId,
      uploadedBy: null,
      description: description?.trim() || null,
      sharedFileId,
      createdAt: new Date(),
    });

    const distributedCount = streamInfos.length;

    await logActivity("file_distributed", {
      metadata: {
        sharedFileId,
        fileName: originalName,
        grade,
        subject,
        distributedCount,
        targetStreamKeys,
      },
      grade,
    });

    return { success: true, distributedCount, targetStreams: targetStreamKeys };
  },
);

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
  referenceCount: number;
  createdAt: Date;
};

export const getDistributedFiles = teacherQuery(async (_teacher, grade?: string): Promise<DistributedFile[]> => {
  if (grade) {
    return db.select().from(sharedFiles).where(eq(sharedFiles.grade, grade)).orderBy(desc(sharedFiles.createdAt));
  }
  return db.select().from(sharedFiles).orderBy(desc(sharedFiles.createdAt));
}, []);

export const deleteDistributedFile = teacherAction(async (_teacher, sharedFileId: string): Promise<{ success: boolean; error?: string }> => {
  const [sharedFile] = await db.select().from(sharedFiles).where(eq(sharedFiles.id, sharedFileId));
  if (!sharedFile) return { success: false, error: "Shared file not found" };

  const linkedFiles = await db.select().from(files).where(eq(files.sharedFileId, sharedFileId));
  const linkedIds = linkedFiles.map((f) => f.id);

  if (linkedIds.length > 0) {
    await db.delete(downloadLogs).where(inArray(downloadLogs.fileId, linkedIds));
    await db.delete(files).where(inArray(files.id, linkedIds));
  }

  await db.delete(sharedFiles).where(eq(sharedFiles.id, sharedFileId));

  // The Assignment owns the Stored file: deleting it is the one place the
  // shared blob is removed.
  await blob.remove({ kind: "shared", name: interpretStoredName("shared", sharedFile.name) });

  await logActivity("distributed_file_deleted", {
    metadata: {
      sharedFileId,
      fileName: sharedFile.originalName,
      grade: sharedFile.grade,
      subject: sharedFile.subject,
      deletedReferences: linkedFiles.length,
    },
    grade: sharedFile.grade,
  });

  return { success: true };
});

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

export const getAssignmentSubmissions = teacherQuery(async (): Promise<AssignmentSubmission[]> => {
  const assignments = await db
    .select()
    .from(sharedFiles)
    .where(and(isNotNull(sharedFiles.category), isNotNull(sharedFiles.dueDate)))
    .orderBy(desc(sharedFiles.dueDate));

  if (assignments.length === 0) return [];

  const allStreams = await db.select().from(streams);
  const allStreamSubjects = await db.select().from(streamSubjects);
  const allStudents = await db.select().from(students);

  const results: AssignmentSubmission[] = [];

  for (const assignment of assignments) {
    const linkedFiles = await db
      .select()
      .from(files)
      .where(eq(files.sharedFileId, assignment.id))
      .limit(1);

    let targetFolderId: string | null = null;

    if (linkedFiles[0]?.folderId) {
        const [folder] = await db
          .select()
          .from(folders)
          .where(eq(folders.id, linkedFiles[0].folderId));

      if (folder) {
        targetFolderId = folder.id;
      }
    }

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

      const studentSubmissions: SubmissionStudent[] = [];

      let submittedCount = 0;

      if (targetFolderId) {
        const uploads = await db
          .select({ uploadedBy: files.uploadedBy })
          .from(files)
          .where(
            and(
              eq(files.folderId, targetFolderId),
              sql`${files.uploadedBy} IS NOT NULL`
            )
          );

        const submittedUsernames = new Set(
          uploads.map((u) => u.uploadedBy).filter(Boolean) as string[]
        );

        for (const student of streamStudents) {
          const submitted = submittedUsernames.has(student.username);
          if (submitted) submittedCount++;
          studentSubmissions.push({
            username: student.username,
            submitted,
          });
        }
      } else {
        for (const student of streamStudents) {
          studentSubmissions.push({
            username: student.username,
            submitted: false,
          });
        }
      }

      streamData.push({
        streamKey: stream.key,
        streamName: stream.name,
        streamIcon: stream.icon,
        totalStudents: streamStudents.length,
        submittedCount,
        students: studentSubmissions,
      });
    }

    const totalStudents = streamData.reduce((sum, s) => sum + s.totalStudents, 0);
    const totalSubmitted = streamData.reduce((sum, s) => sum + s.submittedCount, 0);
    const isPastDue = assignment.dueDate ? new Date() > new Date(assignment.dueDate) : false;
    const allSubmitted = totalStudents > 0 && totalSubmitted >= totalStudents;

    let closedReason: string | null = null;
    if (assignment.closed) {
      closedReason = "Manually closed";
    } else if (allSubmitted) {
      closedReason = "All students submitted";
      await db
        .update(sharedFiles)
        .set({ closed: true })
        .where(eq(sharedFiles.id, assignment.id));
    } else if (isPastDue) {
      closedReason = "Due date passed";
      await db
        .update(sharedFiles)
        .set({ closed: true })
        .where(eq(sharedFiles.id, assignment.id));
    }

    results.push({
      sharedFileId: assignment.id,
      fileName: assignment.originalName,
      subject: assignment.subject,
      grade: assignment.grade,
      description: assignment.description,
      category: assignment.category,
      dueDate: assignment.dueDate,
      closed: assignment.closed || allSubmitted || isPastDue,
      closedReason,
      distributedAt: assignment.createdAt,
      streams: streamData,
    });
  }

  return results;
}, []);

export type FolderAssignmentStatus = {
  isClosed: boolean;
  reason: string | null;
  dueDate: Date | null;
  assignmentName: string | null;
};

export async function checkFolderAssignmentStatus(folderId: string | null): Promise<FolderAssignmentStatus> {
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

  if (assignment.closed) {
    return { isClosed: true, reason: "Project closed", dueDate: assignment.dueDate, assignmentName: assignment.originalName };
  }

  const isPastDue = new Date() > new Date(assignment.dueDate);
  if (isPastDue) {
    await db
      .update(sharedFiles)
      .set({ closed: true })
      .where(eq(sharedFiles.id, assignment.id));
    return { isClosed: true, reason: "Due date passed", dueDate: assignment.dueDate, assignmentName: assignment.originalName };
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
  const totalStudents = allStudents.filter(
    (st) => st.grade === assignment.grade && relevantStreams.some((s) => s.key === st.stream)
  ).length;

  if (totalStudents > 0) {
    const uploads = await db
      .select({ uploadedBy: files.uploadedBy })
      .from(files)
      .where(
        and(
          eq(files.folderId, folderId),
          sql`${files.uploadedBy} IS NOT NULL`
        )
      );

    if (uploads.length >= totalStudents) {
      await db
        .update(sharedFiles)
        .set({ closed: true })
        .where(eq(sharedFiles.id, assignment.id));
      return { isClosed: true, reason: "All students submitted", dueDate: assignment.dueDate, assignmentName: assignment.originalName };
    }
  }

  return { isClosed: false, reason: null, dueDate: assignment.dueDate, assignmentName: assignment.originalName };
}
