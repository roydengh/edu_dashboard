"use server";

import { db } from "@my-better-t-app/db";
import { streams, streamSubjects, students } from "@my-better-t-app/db/schema";
import { eq, and, count } from "drizzle-orm";
import { randomUUID } from "crypto";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";

export type StreamWithSubjects = {
  id: string;
  key: string;
  name: string;
  icon: string;
  grade: string;
  subjects: string[];
  createdAt: Date;
  updatedAt: Date;
};

export async function getStreams(grade?: string): Promise<StreamWithSubjects[]> {
  const allStreams = grade
    ? await db.select().from(streams).where(eq(streams.grade, grade)).orderBy(streams.key)
    : await db.select().from(streams).orderBy(streams.grade, streams.key);

  const allSubjects = await db.select().from(streamSubjects);

  const subjectsByStreamId = new Map<string, string[]>();
  for (const s of allSubjects) {
    const list = subjectsByStreamId.get(s.streamId) ?? [];
    list.push(s.subjectName);
    subjectsByStreamId.set(s.streamId, list);
  }

  return allStreams.map((stream) => ({
    id: stream.id,
    key: stream.key,
    name: stream.name,
    icon: stream.icon,
    grade: stream.grade,
    subjects: subjectsByStreamId.get(stream.id) ?? [],
    createdAt: stream.createdAt,
    updatedAt: stream.updatedAt,
  }));
}

export async function createStream(key: string, name: string, icon: string, grade: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const existing = await db.select().from(streams)
    .where(and(eq(streams.key, key), eq(streams.grade, grade)))
    .limit(1);

  if (existing.length > 0) {
    return { success: false, error: `Stream with key "${key}" already exists in Grade ${grade}` };
  }

  const id = randomUUID();
  await db.insert(streams).values({
    id,
    key,
    name,
    icon,
    grade,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await logActivity(
    "stream_created",
    "teacher",
    "Teacher",
    {
      streamId: id,
      streamKey: key,
      streamName: name,
      grade,
    },
  );

  return { success: true, id };
}

export async function deleteStream(streamId: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const stream = await db.select().from(streams).where(eq(streams.id, streamId)).get();
  if (!stream) return { success: false, error: "Stream not found" };

  const assignedStudents = await db
    .select({ count: students.id })
    .from(students)
    .where(and(eq(students.grade, stream.grade), eq(students.stream, stream.key)));

  if (assignedStudents.length > 0) {
    return { success: false, error: `Cannot delete: ${assignedStudents.length} student(s) are assigned to this stream. Reassign or delete them first.` };
  }

  await db.delete(streamSubjects).where(eq(streamSubjects.streamId, streamId));
  await db.delete(streams).where(eq(streams.id, streamId));

  await logActivity(
    "stream_deleted",
    "teacher",
    "Teacher",
    {
      streamId,
      streamKey: stream.key,
      streamName: stream.name,
    },
  );

  return { success: true };
}

export async function duplicateStream(streamId: string, targetGrade: string, newName?: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const sourceStream = await db.select().from(streams).where(eq(streams.id, streamId)).get();
  if (!sourceStream) return { success: false, error: "Stream not found" };

  const existing = await db.select().from(streams)
    .where(and(eq(streams.key, sourceStream.key), eq(streams.grade, targetGrade)))
    .limit(1);

  if (existing.length > 0) {
    return { success: false, error: `Stream with key "${sourceStream.key}" already exists in Grade ${targetGrade}` };
  }

  const newStreamId = randomUUID();
  await db.insert(streams).values({
    id: newStreamId,
    key: sourceStream.key,
    name: newName || sourceStream.name,
    icon: sourceStream.icon,
    grade: targetGrade,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const subjects = await db.select().from(streamSubjects).where(eq(streamSubjects.streamId, streamId));
  for (const subject of subjects) {
    await db.insert(streamSubjects).values({
      id: randomUUID(),
      streamId: newStreamId,
      subjectName: subject.subjectName,
      createdAt: new Date(),
    });
  }

  await logActivity(
    "stream_duplicated",
    "teacher",
    "Teacher",
    {
      sourceStreamId: streamId,
      newStreamId,
      streamKey: sourceStream.key,
      fromGrade: sourceStream.grade,
      toGrade: targetGrade,
    },
  );

  return { success: true, id: newStreamId };
}

export async function addSubjectToStream(streamId: string, subjectName: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };
  const existing = await db
    .select()
    .from(streamSubjects)
    .where(and(eq(streamSubjects.streamId, streamId), eq(streamSubjects.subjectName, subjectName)))
    .limit(1);
  if (existing.length > 0) {
    return { success: false, error: `"${subjectName}" is already assigned to this stream` };
  }
  const id = randomUUID();
  await db.insert(streamSubjects).values({
    id,
    streamId,
    subjectName,
    createdAt: new Date(),
  });
  return { success: true };
}

export async function removeSubjectFromStream(streamId: string, subjectName: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };
  await db
    .delete(streamSubjects)
    .where(and(eq(streamSubjects.streamId, streamId), eq(streamSubjects.subjectName, subjectName)));
  return { success: true };
}

export async function bulkCopySubjectsToStreams(sourceStreamId: string, targetStreamIds: string[]) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const sourceStream = await db.select().from(streams).where(eq(streams.id, sourceStreamId)).get();
  if (!sourceStream) return { success: false, error: "Source stream not found" };

  const sourceSubjects = await db
    .select()
    .from(streamSubjects)
    .where(eq(streamSubjects.streamId, sourceStreamId));

  if (sourceSubjects.length === 0) {
    return { success: false, error: "Source stream has no subjects to copy" };
  }

  let copiedCount = 0;

  for (const targetId of targetStreamIds) {
    const targetStream = await db.select().from(streams).where(eq(streams.id, targetId)).get();
    if (!targetStream) continue;

    let addedCount = 0;
    for (const subject of sourceSubjects) {
      const existing = await db
        .select()
        .from(streamSubjects)
        .where(
          and(eq(streamSubjects.streamId, targetId), eq(streamSubjects.subjectName, subject.subjectName))
        )
        .limit(1);

      if (existing.length === 0) {
        await db.insert(streamSubjects).values({
          id: randomUUID(),
          streamId: targetId,
          subjectName: subject.subjectName,
          createdAt: new Date(),
        });
        addedCount++;
      }
    }

    if (addedCount > 0) {
      copiedCount++;
      await logActivity(
        "subjects_copied",
        "teacher",
        "Teacher",
        {
          sourceStreamId,
          sourceStreamKey: sourceStream.key,
          sourceStreamName: sourceStream.name,
          targetStreamId: targetId,
          targetStreamKey: targetStream.key,
          targetStreamName: targetStream.name,
          subjectCount: addedCount,
        }
      );
    }
  }

  return { success: true, copiedCount };
}
