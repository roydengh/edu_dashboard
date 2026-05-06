"use server";

import { eq, isNull, and } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { folders, files, downloadLogs } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { unlink } from "fs/promises";
import { join } from "path";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";

const SUBJECT_SUBFOLDERS = ["Homeworks", "Assignments", "Projects"];

export async function createSubjectFoldersForStream(
  _streamId: string,
  grade: string,
  subjectNames: string[]
) {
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

export async function getAllFolders() {
  return db.select().from(folders).orderBy(folders.name);
}

export async function createFolder(name: string, parentId: string | null, grade?: string) {
  if (!(await checkTeacherAuth())) return { error: "Unauthorized" };
  const id = randomUUID();
  
  let folderGrade = grade;
  if (!folderGrade && parentId) {
    const parent = await db.select().from(folders).where(eq(folders.id, parentId)).get();
    if (parent) {
      folderGrade = parent.grade;
    }
  }
  
  if (!folderGrade) {
    return { error: "Grade is required" };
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
    const parent = await db.select().from(folders).where(eq(folders.id, parentId)).get();
    if (parent) {
      parentName = parent.name;
    }
  }

  await logActivity(
    "folder_created",
    "teacher",
    "Teacher",
    {
      folderId: id,
      folderName: name,
      parentId,
      parentName,
    },
  );

  return { id, name };
}

export async function renameFolder(id: string, name: string) {
  if (!(await checkTeacherAuth())) return { error: "Unauthorized" };
  await db.update(folders).set({ name, updatedAt: new Date() }).where(eq(folders.id, id));
  return { success: true };
}

async function deleteFilesInFolder(folderId: string) {
  const filesInFolder = await db.select().from(files).where(eq(files.folderId, folderId));
  const uploadsDir = join(process.cwd(), "uploads");

  for (const file of filesInFolder) {
    await db.delete(downloadLogs).where(eq(downloadLogs.fileId, file.id));
    await db.delete(files).where(eq(files.id, file.id));
    try {
      await unlink(join(uploadsDir, file.name));
    } catch {
      // File may already be deleted
    }
  }
}

export async function deleteFolder(id: string) {
  if (!(await checkTeacherAuth())) return { error: "Unauthorized" };

  const folder = await db.select().from(folders).where(eq(folders.id, id)).get();
  if (!folder) return { error: "Folder not found" };

  const childFolders = await db.select().from(folders).where(eq(folders.parentId, id));
  for (const child of childFolders) {
    await deleteFolder(child.id);
  }

  await deleteFilesInFolder(id);
  await db.delete(folders).where(eq(folders.id, id));

  await logActivity(
    "folder_deleted",
    "teacher",
    "Teacher",
    {
      folderId: id,
      folderName: folder.name,
      parentId: folder.parentId,
    },
  );

  return { success: true };
}
