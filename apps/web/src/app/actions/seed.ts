"use server";

import { db } from "@my-better-t-app/db";
import { folders, files } from "@my-better-t-app/db/schema";
import { eq, isNull, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export const SUBJECTS = [
  "Accounting",
  "Agricultural Sciences",
  "Afrikaans First Additional Language",
  "Business Studies",
  "Computer Applications Technology",
  "Consumer Studies",
  "Dance Studies",
  "Design",
  "Dramatic Arts",
  "Economics",
  "Electrical Technology",
  "English Home Language",
  "Geography",
  "History",
  "Hospitality Studies",
  "Information Technology",
  "Life Orientation",
  "Life Sciences",
  "Mathematical Literacy",
  "Mathematics",
  "Mechanical Technology",
  "Music",
  "Physical Sciences",
  "Religious Studies",
  "Tourism",
  "Visual Arts",
];

const SUBFOLDERS = ["Homeworks", "Assignments", "Projects"];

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

  for (const subject of SUBJECTS) {
    const subjectId = randomUUID();
    await db.insert(folders).values({
      id: subjectId,
      name: subject,
      parentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    for (const sub of SUBFOLDERS) {
      await db.insert(folders).values({
        id: randomUUID(),
        name: sub,
        parentId: subjectId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  return {
    success: true,
    subjects: SUBJECTS.length,
    subfolders: SUBJECTS.length * SUBFOLDERS.length,
    total: SUBJECTS.length + SUBJECTS.length * SUBFOLDERS.length,
  };
}

export async function clearAllFolders() {
  await db.delete(files);
  await db.delete(folders);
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
