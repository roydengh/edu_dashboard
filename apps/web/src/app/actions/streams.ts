"use server";

import { db } from "@my-better-t-app/db";
import { streams, streamSubjects, students } from "@my-better-t-app/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { teacherAction } from "@/lib/identity";
import { logActivity } from "./activity";
import { createSubjectFoldersForStream } from "./folders";
import { STREAM_MAPPINGS, DEFAULT_SUBJECTS, STREAM_KEYS, STREAM_DEFAULT_SUBJECTS } from "@/lib/stream-mappings";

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

export const createStream = teacherAction(async (_teacher, key: string, name: string, icon: string, grade: string) => {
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

  await logActivity("stream_created", {
    metadata: {
      streamId: id,
      streamKey: key,
      streamName: name,
      grade,
    },
  });

  return { success: true, id };
});

export const deleteStream = teacherAction(async (_teacher, streamId: string) => {
  const [stream] = await db.select().from(streams).where(eq(streams.id, streamId));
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

  await logActivity("stream_deleted", {
    metadata: {
      streamId,
      streamKey: stream.key,
      streamName: stream.name,
    },
  });

  return { success: true };
});

export const duplicateStream = teacherAction(async (_teacher, streamId: string, targetGrade: string, newName?: string) => {
  const [sourceStream] = await db.select().from(streams).where(eq(streams.id, streamId));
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

  if (subjects.length > 0) {
    const subjectNames = subjects.map((s) => s.subjectName);
    await createSubjectFoldersForStream(newStreamId, targetGrade, subjectNames);
  }

  await logActivity("stream_duplicated", {
    metadata: {
      sourceStreamId: streamId,
      newStreamId,
      streamKey: sourceStream.key,
      fromGrade: sourceStream.grade,
      toGrade: targetGrade,
    },
  });

  return { success: true, id: newStreamId };
});

export const createMultipleStreams = teacherAction(async (_teacher, grade: string, streamKeys: string[]) => {
  const validKeys = streamKeys.filter((k) => STREAM_KEYS.includes(k as typeof STREAM_KEYS[number]));
  if (validKeys.length === 0) {
    return { success: false as const, error: "No valid stream keys selected" };
  }

  const existingStreams = await db.select().from(streams).where(eq(streams.grade, grade));
  const existingKeys = new Set(existingStreams.map((s) => s.key));

  const keysToCreate = validKeys.filter((k) => !existingKeys.has(k));
  if (keysToCreate.length === 0) {
    return { success: false as const, error: `All selected streams already exist in Grade ${grade}`, alreadyExist: validKeys };
  }

  const created: string[] = [];
  for (const key of keysToCreate) {
    const mapping = STREAM_MAPPINGS[key];
    if (!mapping) continue;

    const id = randomUUID();
    await db.insert(streams).values({
      id,
      key,
      name: mapping.name,
      icon: mapping.icon,
      grade,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    for (const subjectName of DEFAULT_SUBJECTS) {
      await db.insert(streamSubjects).values({
        id: randomUUID(),
        streamId: id,
        subjectName,
        createdAt: new Date(),
      });
    }

    const extraSubjects = STREAM_DEFAULT_SUBJECTS[key] ?? [];
    for (const subjectName of extraSubjects) {
      await db.insert(streamSubjects).values({
        id: randomUUID(),
        streamId: id,
        subjectName,
        createdAt: new Date(),
      });
    }

    await createSubjectFoldersForStream(id, grade, [...DEFAULT_SUBJECTS, ...extraSubjects]);

    await logActivity("stream_created", {
      metadata: { streamId: id, streamKey: key, streamName: mapping.name, grade },
    });

    created.push(key);
  }

  const skipped = validKeys.filter((k) => existingKeys.has(k));

  return {
    success: true as const,
    created,
    skipped,
    grade,
  };
});

export const updateStreamDetails = teacherAction(async (_teacher, streamId: string, name: string, icon: string) => {
  const [stream] = await db.select().from(streams).where(eq(streams.id, streamId));
  if (!stream) return { success: false, error: "Stream not found" };

  await db
    .update(streams)
    .set({ name, icon, updatedAt: new Date() })
    .where(eq(streams.id, streamId));

  await logActivity("stream_updated", {
    metadata: { streamId, streamKey: stream.key, oldName: stream.name, newName: name, newIcon: icon },
  });

  return { success: true };
});

export const addSubjectToStream = teacherAction(async (_teacher, streamId: string, subjectName: string) => {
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

  const [stream] = await db.select().from(streams).where(eq(streams.id, streamId));
  if (stream) {
    await createSubjectFoldersForStream(streamId, stream.grade, [subjectName]);
  }

  return { success: true };
});

export const bulkAddSubjectsToStream = teacherAction(async (_teacher, streamId: string, subjectNames: string[]) => {
  const existing = await db
    .select()
    .from(streamSubjects)
    .where(eq(streamSubjects.streamId, streamId));

  const existingNames = new Set(existing.map((s) => s.subjectName));
  let addedCount = 0;
  const skippedSubjects: string[] = [];
  const newlyAdded: string[] = [];

  for (const subjectName of subjectNames) {
    if (existingNames.has(subjectName)) {
      skippedSubjects.push(subjectName);
      continue;
    }
    await db.insert(streamSubjects).values({
      id: randomUUID(),
      streamId,
      subjectName,
      createdAt: new Date(),
    });
    addedCount++;
    newlyAdded.push(subjectName);
  }

  if (newlyAdded.length > 0) {
    const [stream] = await db.select().from(streams).where(eq(streams.id, streamId));
    if (stream) {
      await createSubjectFoldersForStream(streamId, stream.grade, newlyAdded);
    }
  }

  return { success: true, addedCount, skippedSubjects };
});

export const removeSubjectFromStream = teacherAction(async (_teacher, streamId: string, subjectName: string) => {
  await db
    .delete(streamSubjects)
    .where(and(eq(streamSubjects.streamId, streamId), eq(streamSubjects.subjectName, subjectName)));
  return { success: true };
});

export const bulkCopySubjectsToStreams = teacherAction(async (_teacher, sourceStreamId: string, targetStreamIds: string[]) => {
  const [sourceStream] = await db.select().from(streams).where(eq(streams.id, sourceStreamId));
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
    const [targetStream] = await db.select().from(streams).where(eq(streams.id, targetId));
    if (!targetStream) continue;

    let addedCount = 0;
    const newlyAdded: string[] = [];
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
        newlyAdded.push(subject.subjectName);
      }
    }

    if (newlyAdded.length > 0) {
      await createSubjectFoldersForStream(targetId, targetStream.grade, newlyAdded);
    }

    if (addedCount > 0) {
      copiedCount++;
      await logActivity("subjects_copied", {
        metadata: {
          sourceStreamId,
          sourceStreamKey: sourceStream.key,
          sourceStreamName: sourceStream.name,
          targetStreamId: targetId,
          targetStreamKey: targetStream.key,
          targetStreamName: targetStream.name,
          subjectCount: addedCount,
        },
      });
    }
  }

  return { success: true, copiedCount };
});
