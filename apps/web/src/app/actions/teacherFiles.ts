"use server";

import { eq, isNull, and, like, or, desc } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { teacherFiles, teacherFolders } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";

export async function getTeacherFolders(parentId?: string | null) {
  if (!(await checkTeacherAuth())) return [];

  if (!parentId) {
    return db.select().from(teacherFolders).where(isNull(teacherFolders.parentId)).orderBy(teacherFolders.name);
  }
  return db.select().from(teacherFolders).where(eq(teacherFolders.parentId, parentId)).orderBy(teacherFolders.name);
}

export async function getAllTeacherFolders() {
  if (!(await checkTeacherAuth())) return [];
  return db.select().from(teacherFolders).orderBy(teacherFolders.name);
}

export async function createTeacherFolder(name: string, parentId?: string | null, description?: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };
  if (!name.trim()) return { success: false, error: "Name is required" };

  const id = randomUUID();
  await db.insert(teacherFolders).values({
    id,
    name: name.trim(),
    parentId: parentId || null,
    description: description?.trim() || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await logActivity("teacher_folder_created", "teacher", "Teacher", {
    folderId: id,
    folderName: name.trim(),
    parentId,
  });

  return { success: true, id };
}

export async function renameTeacherFolder(id: string, name: string, description?: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  await db
    .update(teacherFolders)
    .set({
      name: name.trim(),
      description: description !== undefined ? description?.trim() || null : undefined,
      updatedAt: new Date(),
    })
    .where(eq(teacherFolders.id, id));

  return { success: true };
}

export async function deleteTeacherFolder(id: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const folder = await db.select().from(teacherFolders).where(eq(teacherFolders.id, id)).get();
  if (!folder) return { success: false, error: "Folder not found" };

  const childFolders = await db.select().from(teacherFolders).where(eq(teacherFolders.parentId, id));
  for (const child of childFolders) {
    await deleteTeacherFolder(child.id);
  }

  const filesInFolder = await db.select().from(teacherFiles).where(eq(teacherFiles.folderId, id));
  for (const file of filesInFolder) {
    await deleteTeacherFile(file.id);
  }

  await db.delete(teacherFolders).where(eq(teacherFolders.id, id));

  await logActivity("teacher_folder_deleted", "teacher", "Teacher", {
    folderId: id,
    folderName: folder.name,
  });

  return { success: true };
}

export async function getTeacherFiles(folderId?: string | null) {
  if (!(await checkTeacherAuth())) return [];

  if (!folderId) {
    return db.select().from(teacherFiles).where(isNull(teacherFiles.folderId)).orderBy(desc(teacherFiles.createdAt));
  }
  return db.select().from(teacherFiles).where(eq(teacherFiles.folderId, folderId)).orderBy(desc(teacherFiles.createdAt));
}

export async function searchTeacherFiles(query: string) {
  if (!(await checkTeacherAuth())) return [];
  if (!query.trim()) return getTeacherFiles();

  const pattern = `%${query.trim()}%`;
  return db
    .select()
    .from(teacherFiles)
    .where(or(like(teacherFiles.name, pattern), like(teacherFiles.originalName, pattern), like(teacherFiles.description, pattern), like(teacherFiles.tags, pattern)))
    .orderBy(desc(teacherFiles.createdAt));
}

export async function uploadTeacherFile(
  id: string,
  name: string,
  originalName: string,
  mimeType: string,
  size: number,
  folderId: string | null,
  description?: string,
  tags?: string,
) {
  await db.insert(teacherFiles).values({
    id,
    name,
    originalName,
    mimeType,
    size,
    folderId,
    description: description?.trim() || null,
    tags: tags?.trim() || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await logActivity("teacher_file_uploaded", "teacher", "Teacher", {
    fileId: id,
    fileName: originalName,
    folderId,
  });

  return { id };
}

export async function deleteTeacherFile(id: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const file = await db.select().from(teacherFiles).where(eq(teacherFiles.id, id)).get();
  if (!file) return { success: false, error: "File not found" };

  await db.delete(teacherFiles).where(eq(teacherFiles.id, id));

  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const uploadsDir = path.join(process.cwd(), "uploads", "teacher");
    await fs.unlink(path.join(uploadsDir, file.name));
  } catch {}

  await logActivity("teacher_file_deleted", "teacher", "Teacher", {
    fileId: id,
    fileName: file.originalName,
  });

  return { success: true };
}

export async function updateTeacherFile(id: string, updates: { description?: string; tags?: string }) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const setValues: Record<string, unknown> = { updatedAt: new Date() };
  if (updates.description !== undefined) setValues.description = updates.description?.trim() || null;
  if (updates.tags !== undefined) setValues.tags = updates.tags?.trim() || null;

  await db.update(teacherFiles).set(setValues).where(eq(teacherFiles.id, id));

  return { success: true };
}

export async function getTeacherFileCount() {
  if (!(await checkTeacherAuth())) return 0;
  const result = await db.select().from(teacherFiles);
  return result.length;
}

export async function getTeacherFolderCount() {
  if (!(await checkTeacherAuth())) return 0;
  const result = await db.select().from(teacherFolders);
  return result.length;
}
