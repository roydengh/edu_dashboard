import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { eq, and, isNotNull } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { folders, files, sharedFiles } from "@my-better-t-app/db/schema";
import { createFileEntry } from "@/app/actions/files";
import { checkTeacherAuth, getStudentSession } from "@/app/actions/auth";

function sanitizeFilename(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}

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

    let studentSession: Awaited<ReturnType<typeof getStudentSession>> = null;
    if (uploaderRole === "student") {
      studentSession = await getStudentSession();
      if (!studentSession) {
        return NextResponse.json({ error: "Student session not found. Please login again." }, { status: 401 });
      }
      if (!studentSession.username || !studentSession.studentNumber) {
        return NextResponse.json({ error: "Student information not available. Please login again." }, { status: 401 });
      }
      if (folderId) {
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

        const distributedFile = await db
          .select()
          .from(files)
          .where(and(eq(files.folderId, folderId), isNotNull(files.sharedFileId)))
          .limit(1);

        if (distributedFile[0]?.sharedFileId) {
          const [assignment] = await db
            .select()
            .from(sharedFiles)
            .where(eq(sharedFiles.id, distributedFile[0].sharedFileId));

          if (assignment && assignment.category && assignment.dueDate) {
            const isPastDue = new Date() > new Date(assignment.dueDate);
            if (assignment.closed || isPastDue) {
              return NextResponse.json(
                { error: "Submissions are closed for this project. The due date has passed." },
                { status: 403 },
              );
            }
          }
        }
      }
    }

    const ext = file.name.split(".").pop() || "";
    let storedName: string;
    let displayName: string;

    if (uploaderRole === "student" && studentSession) {
      const cleanUsername = sanitizeFilename(studentSession.username);
      const cleanStudentNumber = studentSession.studentNumber.toUpperCase().replace(/[^A-Z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
      const timestamp = new Date().toISOString().split("T")[0];
      const uuid = randomUUID().split("-")[0];
      storedName = `${cleanUsername}_${cleanStudentNumber}_${timestamp}_${uuid}.${ext}`;
      displayName = `${cleanUsername}_${cleanStudentNumber}_${file.name}`;
    } else {
      storedName = `${randomUUID()}.${ext}`;
      displayName = file.name;
    }

    const uploadsDir = join(process.cwd(), "uploads");

    await mkdir(uploadsDir, { recursive: true });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(join(uploadsDir, storedName), buffer);

    const id = randomUUID();
    const grade = formData.get("grade") as string | null;
    const stream = formData.get("stream") as string | null;

    let description: string | null = null;
    if (uploaderRole === "student" || uploaderRole === "teacher") {
      const now = new Date();
      description = `Submitted on ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} at ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}`;
    }

    await createFileEntry(
      id,
      storedName,
      displayName,
      file.type || "application/octet-stream",
      file.size,
      folderId,
      studentName,
      grade,
      stream,
      description,
    );

    return NextResponse.json({ id, name: storedName, originalName: displayName });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
