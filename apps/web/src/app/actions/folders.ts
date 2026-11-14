"use server";

import { eq, isNull, and } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { folders, files } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { teacherAction } from "@/lib/identity";
import { deleteFilesInFolder } from "@/lib/classroom-files";
import { logActivity } from "@/lib/activity-log";

export async function getFolders(parentId: string | null, grade?: string) {
  if (parentId === null) {
    if (grade) {
      return db.select().from(folders).where(and(isNull(folders.parentId), eq(folders.grade, grade))).orderBy(folders.name);
    }
    return db.select().from(folders).where(isNull(folders.parentId)).orderBy(folders.name);
  }
  if (grade) {
    return db.select().from(folders).where(and(eq(folders.parentId, parentId), eq(folders.grade, grade))).orderBy(folders.name);
  }
  return db.select().from(folders).where(eq(folders.parentId, parentId)).orderBy(folders.name);
}

export const createFolder = teacherAction(async (_teacher, name: string, parentId: string | null, grade?: string) => {
  const id = randomUUID();

  let folderGrade = grade;
  if (!folderGrade && parentId) {
    const [parent] = await db.select().from(folders).where(eq(folders.id, parentId));
    if (parent) {
      folderGrade = parent.grade;
    }
  }

  if (!folderGrade) {
    return { success: false, error: "Grade is required" };
  }

  await db.insert(folders).values({
    id,
    name,
    parentId: parentId || null,
    grade: folderGrade,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  let parentName = "";
  if (parentId) {
    const [parent] = await db.select().from(folders).where(eq(folders.id, parentId));
    if (parent) {
      parentName = parent.name;
    }
  }

  await logActivity("folder_created", {
    metadata: {
      folderId: id,
      folderName: name,
      parentId,
      parentName,
    },
  });

  return { success: true, id, name };
});

export const renameFolder = teacherAction(async (_teacher, id: string, name: string) => {
  await db.update(folders).set({ name, updatedAt: new Date() }).where(eq(folders.id, id));
  return { success: true };
});

export const deleteFolder = teacherAction(async (_teacher, id: string) => {
  const [folder] = await db.select().from(folders).where(eq(folders.id, id));
  if (!folder) return { success: false, error: "Folder not found" };

  const childFolders = await db.select().from(folders).where(eq(folders.parentId, id));
  for (const child of childFolders) {
    await deleteFolder(child.id);
  }

  await deleteFilesInFolder(id);
  await db.delete(folders).where(eq(folders.id, id));

  await logActivity("folder_deleted", {
    metadata: {
      folderId: id,
      folderName: folder.name,
      parentId: folder.parentId,
    },
  });

  return { success: true };
});
