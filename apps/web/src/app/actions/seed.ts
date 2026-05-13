"use server";

import { db } from "@my-better-t-app/db";
import {
  folders, files, downloadLogs, dismissedAnnouncements, streams, streamSubjects,
  messageVotes, chatAttachments, chatMessages, chatRooms,
  studentSessions, students, performanceMarks, performanceUploads,
  sharedFiles, teacherFiles, teacherFolders, announcements,
} from "@my-better-t-app/db/schema";
import { eq, isNull, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { rm, mkdir } from "fs/promises";
import { join } from "path";

import { SUBJECTS } from "./subjects";

const SUBFOLDERS = ["Homeworks", "Assignments", "Projects"];
const GRADES = ["10", "11", "12"];

export async function seedSubjectFolders() {
  const existingRootFolders = await db
    .select()
    .from(folders)
    .where(isNull(folders.parentId));

  if (existingRootFolders.length > 0) {
    return {
      success: false,
      error: "Folders already exist. Clear all folders before seeding.",
      count: existingRootFolders.length,
    };
  }

  for (const grade of GRADES) {
    for (const subject of SUBJECTS) {
      const subjectId = randomUUID();
      await db.insert(folders).values({
        id: subjectId,
        name: subject,
        parentId: null,
        grade: grade,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      for (const sub of SUBFOLDERS) {
        await db.insert(folders).values({
          id: randomUUID(),
          name: sub,
          parentId: subjectId,
          grade: grade,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }
  }

  return {
    success: true,
    grades: GRADES.length,
    subjects: SUBJECTS.length,
    subfolders: GRADES.length * SUBJECTS.length * SUBFOLDERS.length,
    total: GRADES.length * SUBJECTS.length * (SUBFOLDERS.length + 1),
  };
}

export async function clearAllFolders() {
  await db.delete(messageVotes);
  await db.delete(chatAttachments);
  await db.delete(chatMessages);
  await db.delete(chatRooms);
  await db.delete(studentSessions);
  await db.delete(students);
  await db.delete(performanceMarks);
  await db.delete(performanceUploads);
  await db.delete(downloadLogs);
  await db.delete(files);
  await db.delete(sharedFiles);
  await db.delete(teacherFiles);
  await db.delete(teacherFolders);
  await db.delete(streamSubjects);
  await db.delete(streams);
  await db.delete(folders);
  await db.delete(dismissedAnnouncements);
  await db.delete(announcements);

  const uploadDirs = [
    join(process.cwd(), "uploads"),
    join(process.cwd(), "uploads", "teacher"),
    join(process.cwd(), "uploads", "shared"),
  ];
  for (const dir of uploadDirs) {
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
  }

  return { success: true };
}

export async function seedIfEmpty() {
  const existing = await db
    .select({ id: folders.id })
    .from(folders)
    .where(isNull(folders.parentId))
    .limit(1);

  if (existing.length > 0) return { seeded: false };

  return seedSubjectFolders().then((result) => ({
    seeded: result.success ?? false,
    ...result,
  }));
}

export async function getFolderStats() {
  const rootCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(folders)
    .where(isNull(folders.parentId));

  return { rootFolders: rootCount[0].count };
}
