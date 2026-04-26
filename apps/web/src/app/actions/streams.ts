"use server";

import { db } from "@my-better-t-app/db";
import { streams, streamSubjects } from "@my-better-t-app/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";

export type StreamWithSubjects = {
  id: string;
  key: string;
  name: string;
  icon: string;
  subjects: string[];
  createdAt: Date;
  updatedAt: Date;
};

export async function getStreams(): Promise<StreamWithSubjects[]> {
  const allStreams = await db.select().from(streams).orderBy(streams.key);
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
    subjects: subjectsByStreamId.get(stream.id) ?? [],
    createdAt: stream.createdAt,
    updatedAt: stream.updatedAt,
  }));
}

export async function createStream(key: string, name: string, icon: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };
  const existing = await db.select().from(streams).where(eq(streams.key, key)).limit(1);
  if (existing.length > 0) {
    return { success: false, error: `Stream with key "${key}" already exists` };
  }
  const id = randomUUID();
  await db.insert(streams).values({
    id,
    key,
    name,
    icon,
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
    },
  );

  return { success: true, id };
}

export async function deleteStream(streamId: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const stream = await db.select().from(streams).where(eq(streams.id, streamId)).get();
  if (!stream) return { success: false, error: "Stream not found" };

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

export async function seedDefaultStreams() {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const existing = await db.select().from(streams).limit(1);
  if (existing.length > 0) {
    return { success: false, error: "Streams already exist. Delete existing streams first." };
  }

  const defaults: { key: string; name: string; icon: string; subjects: string[] }[] = [
    {
      key: "A",
      name: "Science",
      icon: "Beaker",
      subjects: [
        "Mathematics",
        "Physical Sciences",
        "Life Sciences",
        "English Home Language",
        "Afrikaans First Additional Language",
        "Life Orientation",
      ],
    },
    {
      key: "B",
      name: "Commerce",
      icon: "Briefcase",
      subjects: [
        "Accounting",
        "Business Studies",
        "Economics",
        "Mathematical Literacy",
        "English Home Language",
        "Afrikaans First Additional Language",
        "Life Orientation",
      ],
    },
    {
      key: "C",
      name: "Social Sciences",
      icon: "Globe",
      subjects: [
        "History",
        "Geography",
        "Religious Studies",
        "Mathematical Literacy",
        "English Home Language",
        "Afrikaans First Additional Language",
        "Life Orientation",
      ],
    },
    {
      key: "D",
      name: "Arts & Technical",
      icon: "Palette",
      subjects: [
        "Visual Arts",
        "Music",
        "Dance Studies",
        "Dramatic Arts",
        "Design",
        "Consumer Studies",
        "Hospitality Studies",
        "Tourism",
        "English Home Language",
        "Afrikaans First Additional Language",
        "Life Orientation",
      ],
    },
  ];

  for (const def of defaults) {
    const streamId = randomUUID();
    await db.insert(streams).values({
      id: streamId,
      key: def.key,
      name: def.name,
      icon: def.icon,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    for (const subject of def.subjects) {
      await db.insert(streamSubjects).values({
        id: randomUUID(),
        streamId,
        subjectName: subject,
        createdAt: new Date(),
      });
    }
  }

  return { success: true, count: defaults.length };
}
