import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { copyFile } from "fs/promises";
import { checkTeacherAuth } from "@/app/actions/auth";
import { distributeFile } from "@/app/actions/sharedFiles";
import { db } from "@my-better-t-app/db";
import { teacherFiles } from "@my-better-t-app/db/schema";
import { eq } from "drizzle-orm";

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/zip",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
  "text/javascript",
  "application/javascript",
  "text/html",
  "text/css",
  "application/json",
  "text/xml",
  "application/xml",
];

export async function POST(request: NextRequest) {
  try {
    const isAuth = await checkTeacherAuth();
    if (!isAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const grade = formData.get("grade") as string;
    const subject = formData.get("subject") as string;
    const sourceType = formData.get("sourceType") as string;
    const description = (formData.get("description") as string) || undefined;
    const subFolder = (formData.get("subFolder") as string) || undefined;
    const clientTags = (formData.get("tags") as string) || undefined;
    const category = (formData.get("category") as string) || undefined;
    const dueDateStr = formData.get("dueDate") as string | null;
    const dueDate = dueDateStr ? new Date(dueDateStr + "T23:59:59") : undefined;

    if (!grade || !subject) {
      return NextResponse.json({ error: "Grade and subject are required" }, { status: 400 });
    }

    let physicalFileName: string;
    let originalName: string;
    let mimeType: string;
    let size: number;
    let fileTags: string | undefined;

    if (sourceType === "upload") {
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: "File too large (max 100MB)" }, { status: 413 });
      }

      const fileType = file.type.toLowerCase();
      if (!ALLOWED_FILE_TYPES.includes(fileType)) {
        return NextResponse.json({ error: "Invalid file type" }, { status: 415 });
      }

      const ext = file.name.split(".").pop() || "";
      const storedName = `${randomUUID()}.${ext}`;
      const uploadsDir = join(process.cwd(), "uploads", "shared");

      await mkdir(uploadsDir, { recursive: true });

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      await writeFile(join(uploadsDir, storedName), buffer);

      physicalFileName = `shared/${storedName}`;
      originalName = file.name;
      mimeType = file.type || "application/octet-stream";
      size = file.size;
      fileTags = clientTags;
    } else if (sourceType === "myfiles") {
      const sourceFileId = formData.get("sourceFileId") as string;
      const sourceFileName = formData.get("sourceFileName") as string;
      const sourceOriginalName = formData.get("sourceOriginalName") as string;
      const sourceMimeType = formData.get("sourceMimeType") as string;
      const sourceFileSize = parseInt(formData.get("sourceFileSize") as string, 10);

      if (!sourceFileId || !sourceFileName || !sourceOriginalName) {
        return NextResponse.json({ error: "Source file information is required" }, { status: 400 });
      }

      const teacherFile = await db.select().from(teacherFiles).where(eq(teacherFiles.id, sourceFileId)).get();
      if (teacherFile?.tags) {
        fileTags = teacherFile.tags;
      } else if (clientTags) {
        fileTags = clientTags;
      }

      const ext = sourceOriginalName.split(".").pop() || "";
      const storedName = `${randomUUID()}.${ext}`;
      const uploadsDir = join(process.cwd(), "uploads", "shared");

      await mkdir(uploadsDir, { recursive: true });

      const sourcePath = join(process.cwd(), "uploads", "teacher", sourceFileName);
      await copyFile(sourcePath, join(uploadsDir, storedName));

      physicalFileName = `shared/${storedName}`;
      originalName = sourceOriginalName;
      mimeType = sourceMimeType;
      size = sourceFileSize;
    } else {
      return NextResponse.json({ error: "Invalid source type" }, { status: 400 });
    }

    const result = await distributeFile(
      physicalFileName,
      originalName,
      mimeType,
      size,
      grade,
      subject,
      description,
      subFolder,
      fileTags,
      category,
      dueDate,
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      distributedCount: result.distributedCount,
      targetStreams: result.targetStreams,
    });
  } catch (error) {
    console.error("Distribute file error:", error);
    return NextResponse.json({ error: "Distribution failed" }, { status: 500 });
  }
}
