"use server";

import { eq, isNull, and, like, or, desc } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { teacherFiles, teacherFolders } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { teacherAction, teacherQuery } from "@/lib/identity";
import { logActivity } from "./activity";

export const getTeacherFolders = teacherQuery(
  async (_teacher, parentId?: string | null) => {
    if (!parentId) {
      return db.select().from(teacherFolders).where(isNull(teacherFolders.parentId)).orderBy(teacherFolders.name);
    }
    return db.select().from(teacherFolders).where(eq(teacherFolders.parentId, parentId)).orderBy(teacherFolders.name);
  },
  [],
);

export const getAllTeacherFolders = teacherQuery(async () => {
  return db.select().from(teacherFolders).orderBy(teacherFolders.name);
}, []);

export const createTeacherFolder = teacherAction(async (_teacher, name: string, parentId?: string | null, description?: string) => {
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

  await logActivity("teacher_folder_created", {
    metadata: {
      folderId: id,
      folderName: name.trim(),
      parentId,
    },
  });

  return { success: true, id };
});

export const renameTeacherFolder = teacherAction(async (_teacher, id: string, name: string, description?: string) => {
  await db
    .update(teacherFolders)
    .set({
      name: name.trim(),
      description: description !== undefined ? description?.trim() || null : undefined,
      updatedAt: new Date(),
    })
    .where(eq(teacherFolders.id, id));

  return { success: true };
});

async function deleteTeacherFolderInner(id: string) {
  const [folder] = await db.select().from(teacherFolders).where(eq(teacherFolders.id, id));
  if (!folder) return { success: false, error: "Folder not found" };

  const childFolders = await db.select().from(teacherFolders).where(eq(teacherFolders.parentId, id));
  for (const child of childFolders) {
    await deleteTeacherFolderInner(child.id);
  }

  const filesInFolder = await db.select().from(teacherFiles).where(eq(teacherFiles.folderId, id));
  for (const file of filesInFolder) {
    await deleteTeacherFileInner(file.id);
  }

  await db.delete(teacherFolders).where(eq(teacherFolders.id, id));

  await logActivity("teacher_folder_deleted", {
    metadata: {
      folderId: id,
      folderName: folder.name,
    },
  });

  return { success: true };
}

export const deleteTeacherFolder = teacherAction(async (_teacher, id: string) => deleteTeacherFolderInner(id));

export const getTeacherFiles = teacherQuery(
  async (_teacher, folderId?: string | null) => {
    if (!folderId) {
      return db.select().from(teacherFiles).where(isNull(teacherFiles.folderId)).orderBy(desc(teacherFiles.createdAt));
    }
    return db.select().from(teacherFiles).where(eq(teacherFiles.folderId, folderId)).orderBy(desc(teacherFiles.createdAt));
  },
  [],
);

export const searchTeacherFiles = teacherQuery(
  async (_teacher, query: string) => {
    if (!query.trim()) return getTeacherFiles();

    const pattern = `%${query.trim()}%`;
    return db
      .select()
      .from(teacherFiles)
      .where(or(like(teacherFiles.name, pattern), like(teacherFiles.originalName, pattern), like(teacherFiles.description, pattern), like(teacherFiles.tags, pattern)))
      .orderBy(desc(teacherFiles.createdAt));
  },
  [],
);

export const uploadTeacherFile = teacherAction(
  async (
    _teacher,
    id: string,
    name: string,
    originalName: string,
    mimeType: string,
    size: number,
    folderId: string | null,
    description?: string,
    tags?: string,
  ) => {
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

    await logActivity("teacher_file_uploaded", {
      metadata: {
        fileId: id,
        fileName: originalName,
        folderId,
      },
    });

    return { id };
  },
);

async function deleteTeacherFileInner(id: string) {
  const [file] = await db.select().from(teacherFiles).where(eq(teacherFiles.id, id));
  if (!file) return { success: false, error: "File not found" };

  await db.delete(teacherFiles).where(eq(teacherFiles.id, id));

  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const uploadsDir = path.join(process.cwd(), "uploads", "teacher");
    await fs.unlink(path.join(uploadsDir, file.name));
  } catch {}

  await logActivity("teacher_file_deleted", {
    metadata: {
      fileId: id,
      fileName: file.originalName,
    },
  });

  return { success: true };
}

export const deleteTeacherFile = teacherAction(async (_teacher, id: string) => deleteTeacherFileInner(id));

export const updateTeacherFile = teacherAction(async (_teacher, id: string, updates: { description?: string; tags?: string }) => {
  const setValues: Record<string, unknown> = { updatedAt: new Date() };
  if (updates.description !== undefined) setValues.description = updates.description?.trim() || null;
  if (updates.tags !== undefined) setValues.tags = updates.tags?.trim() || null;

  await db.update(teacherFiles).set(setValues).where(eq(teacherFiles.id, id));

  return { success: true };
});

export const getTeacherFileCount = teacherQuery(async () => {
  const result = await db.select().from(teacherFiles);
  return result.length;
}, 0);

export const getTeacherFolderCount = teacherQuery(async () => {
  const result = await db.select().from(teacherFolders);
  return result.length;
}, 0);
