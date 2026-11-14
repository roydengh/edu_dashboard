import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { getCurrentTeacher } from "@/lib/identity";
import { uploadTeacherFile } from "@/app/actions/teacherFiles";
import { TEACHER_UPLOAD_POLICY, validateUpload } from "@/lib/classroom-files";

export async function POST(request: NextRequest) {
  try {
    const teacher = await getCurrentTeacher();
    if (!teacher) {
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

    const uploadCheck = validateUpload(file, TEACHER_UPLOAD_POLICY);
    if (!uploadCheck.ok) {
      if (uploadCheck.reason === "too_large") {
        return NextResponse.json({ error: "File too large (max 100MB)" }, { status: 413 });
      }
      return NextResponse.json({ error: "Invalid file type" }, { status: 415 });
    }

    const ext = file.name.split(".").pop() || "";
    const storedName = `${randomUUID()}.${ext}`;
    const uploadsDir = join(process.cwd(), "uploads", "teacher");

    await mkdir(uploadsDir, { recursive: true });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(join(uploadsDir, storedName), buffer);

    const id = randomUUID();
    const description = rawDescription?.trim() || undefined;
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
