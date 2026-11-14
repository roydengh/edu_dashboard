// The Folder skeleton (GLOSSARY.md: Seed): the grade × subject ×
// Homeworks/Assignments/Projects structure every grade starts from.
// streams.ts ensures it per stream; the db:seed script seeds all grades.
// Plain module (like classroom-files) so actions and scripts share one
// interface — previously this loop existed twice, in actions/folders.ts and
// the deleted actions/seed.ts.

import { and, eq, isNull } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { folders } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { SUBJECTS } from "@/app/actions/subjects";

export const GRADES = ["10", "11", "12"];
export const SUBJECT_SUBFOLDERS = ["Homeworks", "Assignments", "Projects"];

/** Idempotent: create each subject folder (grade-scoped) and its subfolders when missing. */
export async function ensureSubjectFolders(grade: string, subjectNames: string[]) {
  for (const subjectName of subjectNames) {
    const existing = await db
      .select()
      .from(folders)
      .where(and(isNull(folders.parentId), eq(folders.name, subjectName), eq(folders.grade, grade)))
      .limit(1);

    let subjectFolderId: string;
    if (existing.length > 0) {
      subjectFolderId = existing[0].id;
    } else {
      subjectFolderId = randomUUID();
      await db.insert(folders).values({
        id: subjectFolderId,
        name: subjectName,
        parentId: null,
        grade,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    for (const subName of SUBJECT_SUBFOLDERS) {
      const existingSub = await db
        .select()
        .from(folders)
        .where(and(eq(folders.parentId, subjectFolderId), eq(folders.name, subName)))
        .limit(1);

      if (existingSub.length === 0) {
        await db.insert(folders).values({
          id: randomUUID(),
          name: subName,
          parentId: subjectFolderId,
          grade,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }
  }
}

/**
 * Seed every grade with the full subject skeleton. Refuses when any root
 * folder exists — seeding merges nothing into an already-set-up classroom;
 * run the Reset first.
 */
export async function seedSubjectFolders() {
  const existingRootFolders = await db
    .select()
    .from(folders)
    .where(isNull(folders.parentId))
    .limit(1);

  if (existingRootFolders.length > 0) {
    return {
      success: false as const,
      error: "Folders already exist. Run the Reset (bun run db:reset) before seeding.",
    };
  }

  for (const grade of GRADES) {
    await ensureSubjectFolders(grade, SUBJECTS);
  }

  return { success: true as const, grades: GRADES.length, subjects: SUBJECTS.length };
}
