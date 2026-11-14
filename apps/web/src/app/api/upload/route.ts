import { NextRequest, NextResponse } from "next/server";
import { getCurrentTeacher, getCurrentStudent, runAs } from "@/lib/identity";
import {
  CLASSROOM_UPLOAD_POLICY,
  submitWork,
  uploadClassroomMaterial,
  validateUpload,
} from "@/lib/classroom-files";

// Thin adapter: multipart parsing + auth + status mapping. The upload rules
// (policy, leaf-folder, closed gate, storage, Submission row) live in
// lib/classroom-files.
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const folderId = (formData.get("folderId") as string) || null;
    const grade = (formData.get("grade") as string) || null;
    const stream = (formData.get("stream") as string) || null;
    const uploaderRole = (formData.get("uploaderRole") as string) || null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const uploadCheck = validateUpload(file, CLASSROOM_UPLOAD_POLICY);
    if (!uploadCheck.ok) {
      if (uploadCheck.reason === "too_large") {
        return NextResponse.json({ error: "File too large (max 50MB)" }, { status: 413 });
      }
      return NextResponse.json(
        {
          error: "Invalid file type. Allowed types: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV, JPEG, PNG, GIF, WebP, ZIP, RAR, 7Z, and code files",
        },
        { status: 415 }
      );
    }

    if (uploaderRole === "student") {
      const student = await getCurrentStudent();
      if (!student || !student.username || !student.studentNumber) {
        return NextResponse.json({ error: "Student session not found. Please login again." }, { status: 401 });
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      const result = await submitWork(student, file, bytes, { folderId, grade, stream });
      if (!result.ok) {
        if (result.reason === "closed") {
          return NextResponse.json(
            { error: "Submissions are closed for this project. The due date has passed." },
            { status: 403 },
          );
        }
        return NextResponse.json(
          { error: "Students can only upload files into subfolders (Homeworks, Assignments, or Projects)" },
          { status: 403 },
        );
      }
      return NextResponse.json({ id: result.id, name: result.name, originalName: result.originalName });
    }

    if (uploaderRole === "teacher") {
      const teacher = await getCurrentTeacher();
      if (!teacher) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      // Attribution context so the activity log stamps who uploaded.
      const result = await runAs({ kind: "teacher", teacher }, () =>
        uploadClassroomMaterial(file, bytes, { folderId, grade, stream }),
      );
      return NextResponse.json({ id: result.id, name: result.name, originalName: result.originalName });
    }

    return NextResponse.json({ error: "Invalid uploader role" }, { status: 400 });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
