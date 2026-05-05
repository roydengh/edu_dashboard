import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { checkTeacherAuth } from "@/app/actions/auth";
import { uploadTeacherFile } from "@/app/actions/teacherFiles";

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
    const file = formData.get("file") as File | null;
    const folderId = (formData.get("folderId") as string) || null;
    const rawDescription = (formData.get("description") as string) || undefined;
    const tags = (formData.get("tags") as string) || undefined;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File too large (max 100MB)" }, { status: 413 });
    }

    const fileType = file.type.toLowerCase();
    if (!ALLOWED_FILE_TYPES.includes(fileType)) {
      return NextResponse.json(
        { error: "Invalid file type" },
        { status: 415 }
      );
    }

    const ext = file.name.split(".").pop() || "";
    const storedName = `${randomUUID()}.${ext}`;
    const uploadsDir = join(process.cwd(), "uploads", "teacher");

    await mkdir(uploadsDir, { recursive: true });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(join(uploadsDir, storedName), buffer);

    const id = randomUUID();
    const now = new Date();
    const description = rawDescription?.trim()
      || `Submitted on ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}`;
    await uploadTeacherFile(
      id,
      storedName,
      file.name,
      file.type || "application/octet-stream",
      file.size,
      folderId,
      description,
      tags,
    );

    return NextResponse.json({ id, name: storedName, originalName: file.name });
  } catch (error) {
    console.error("Teacher upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
