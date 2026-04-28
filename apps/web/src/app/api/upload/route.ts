import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { eq } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { folders } from "@my-better-t-app/db/schema";
import { createFileEntry } from "@/app/actions/files";
import { checkTeacherAuth } from "@/app/actions/auth";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  // Documents
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  // Images
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  // Archives
  "application/zip",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
  // Code files
  "text/javascript",
  "application/javascript",
  "text/html",
  "text/css",
  "application/json",
  "text/xml",
  "application/xml",
];

async function folderHasChildren(folderId: string): Promise<boolean> {
  const children = await db.select({ id: folders.id }).from(folders).where(eq(folders.parentId, folderId)).limit(1);
  return children.length > 0;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const folderId = (formData.get("folderId") as string) || null;
    const studentName = (formData.get("studentName") as string) || null;
    const uploaderRole = (formData.get("uploaderRole") as string) || null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File too large (max 50MB)" }, { status: 413 });
    }

    // Validate file type
    const fileType = file.type.toLowerCase();
    if (!ALLOWED_FILE_TYPES.includes(fileType)) {
      return NextResponse.json(
        {
          error: "Invalid file type. Allowed types: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV, JPEG, PNG, GIF, WebP, ZIP, RAR, 7Z, and code files",
        },
        { status: 415 }
      );
    }

    if (uploaderRole === "teacher") {
      const isAuth = await checkTeacherAuth();
      if (!isAuth) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    if (uploaderRole === "student" && folderId) {
      if (!studentName || studentName.trim().length < 1 || studentName.trim().length > 100) {
        return NextResponse.json({ error: "Student name is required (1-100 characters)" }, { status: 400 });
      }
      const hasChildren = await folderHasChildren(folderId);
      if (hasChildren) {
        return NextResponse.json(
          { error: "Students can only upload files into subfolders (Homeworks, Assignments, or Projects)" },
          { status: 403 },
        );
      }
    }

    const ext = file.name.split(".").pop() || "";
    const storedName = `${randomUUID()}.${ext}`;
    const uploadsDir = join(process.cwd(), "uploads");

    await mkdir(uploadsDir, { recursive: true });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(join(uploadsDir, storedName), buffer);

    const id = randomUUID();
    const grade = formData.get("grade") as string | null;
    const stream = formData.get("stream") as string | null;

    await createFileEntry(
      id,
      storedName,
      file.name,
      file.type || "application/octet-stream",
      file.size,
      folderId,
      studentName,
      grade,
      stream,
    );

    return NextResponse.json({ id, name: storedName, originalName: file.name });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
