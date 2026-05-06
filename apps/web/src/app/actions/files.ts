"use server";

import { eq, isNull, and, or, sql, desc } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { files, downloadLogs, folders, sharedFiles } from "@my-better-t-app/db/schema";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";

export async function getFiles(folderId: string | null) {
  if (folderId === null) {
    return db.select().from(files).where(isNull(files.folderId)).orderBy(files.name);
  }
  return db.select().from(files).where(eq(files.folderId, folderId)).orderBy(files.name);
}

export async function getFilesForStudent(folderId: string | null, studentUsername: string) {
  const folderCondition = folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId);
  return db.select().from(files).where(and(folderCondition, or(eq(files.uploadedBy, studentUsername), isNull(files.uploadedBy)))).orderBy(desc(files.createdAt));
}

export async function getFilesWithSubmissionCount(folderId: string | null) {
  const result = await db
    .select({
      id: files.id,
      name: files.name,
      originalName: files.originalName,
      mimeType: files.mimeType,
      size: files.size,
      folderId: files.folderId,
      uploadedBy: files.uploadedBy,
      description: files.description,
      createdAt: files.createdAt,
      submissionCount: sql<number>`count(${downloadLogs.id})`,
    })
    .from(files)
    .leftJoin(downloadLogs, eq(files.id, downloadLogs.fileId))
    .where(folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId))
    .groupBy(files.id)
    .orderBy(files.name);

  return result;
}

export async function createFileEntry(
  id: string,
  name: string,
  originalName: string,
  mimeType: string,
  size: number,
  folderId: string | null,
  uploadedBy: string | null,
  grade: string | null = null,
  stream: string | null = null,
  description: string | null = null,
) {
  await db.insert(files).values({
    id,
    name,
    originalName,
    mimeType,
    size,
    folderId,
    uploadedBy,
    description,
    createdAt: new Date(),
  });

  const isStudent = uploadedBy !== null;
  const eventType = isStudent ? "submission" : "upload";

  let folderPath = "";
  if (folderId) {
    const folder = await db.select().from(folders).where(eq(folders.id, folderId)).get();
    if (folder) {
      folderPath = folder.name;
      if (folder.parentId) {
        const parentFolder = await db.select().from(folders).where(eq(folders.id, folder.parentId)).get();
        if (parentFolder) {
          folderPath = `${parentFolder.name} / ${folderPath}`;
        }
      }
    }
  }

  await logActivity(
    eventType,
    isStudent ? "student" : "teacher",
    uploadedBy,
    {
      fileId: id,
      fileName: originalName,
      filePath: folderPath,
    },
    grade,
    stream,
  );

  return { id };
}

export async function deleteFile(id: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };
  const file = await db.select().from(files).where(eq(files.id, id)).get();
  if (!file) return { success: false, error: "File not found" };

  await db.delete(downloadLogs).where(eq(downloadLogs.fileId, id));
  await db.delete(files).where(eq(files.id, id));

  if (file.sharedFileId) {
    const sharedFile = await db.select().from(sharedFiles).where(eq(sharedFiles.id, file.sharedFileId)).get();
    if (sharedFile) {
      const newCount = Math.max(0, sharedFile.referenceCount - 1);
      if (newCount === 0) {
        await db.delete(sharedFiles).where(eq(sharedFiles.id, file.sharedFileId));
        try {
          const fs = await import("fs/promises");
          const path = await import("path");
          const uploadsDir = path.join(process.cwd(), "uploads");
          await fs.unlink(path.join(uploadsDir, sharedFile.name));
        } catch {}
      } else {
        await db
          .update(sharedFiles)
          .set({ referenceCount: newCount })
          .where(eq(sharedFiles.id, file.sharedFileId));
      }
    }
  } else {
    try {
      const fs = await import("fs/promises");
      const path = await import("path");
      const uploadsDir = path.join(process.cwd(), "uploads");
      await fs.unlink(path.join(uploadsDir, file.name));
    } catch {}
  }

  await logActivity(
    "file_deleted",
    "teacher",
    "Teacher",
    {
      fileId: id,
      fileName: file.originalName,
    },
  );

  return { success: true };
}

export async function checkAndRecordDownload(fileId: string) {
  const cookieStore = await cookies();
  let sessionId = cookieStore.get("session_id")?.value;
  let shouldSetCookie = false;

  if (!sessionId) {
    sessionId = randomUUID();
    shouldSetCookie = true;
  }

  const existing = await db
    .select()
    .from(downloadLogs)
    .where(and(eq(downloadLogs.fileId, fileId), eq(downloadLogs.sessionId, sessionId)));

  if (existing.length > 0) {
    // Set cookie if we generated a new session ID, even if download is not allowed
    if (shouldSetCookie) {
      cookieStore.set("session_id", sessionId, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 24, // 24 hours
      });
    }
    return { allowed: false, sessionId, reason: "already_downloaded" };
  }

  await db.insert(downloadLogs).values({
    id: randomUUID(),
    fileId,
    sessionId,
    downloadedAt: new Date(),
  });

  // Set cookie if we generated a new session ID
  if (shouldSetCookie) {
    cookieStore.set("session_id", sessionId, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
    });
  }

  const file = await db.select().from(files).where(eq(files.id, fileId)).get();
  if (file) {
    await logActivity(
      "download",
      "student",
      sessionId,
      {
        fileId,
        fileName: file.originalName,
      },
    );
  }

  return { allowed: true, sessionId };
}

export async function recordDownload(fileId: string, sessionId: string) {
  await db.insert(downloadLogs).values({
    id: randomUUID(),
    fileId,
    sessionId,
    downloadedAt: new Date(),
  });
  return { success: true };
}
