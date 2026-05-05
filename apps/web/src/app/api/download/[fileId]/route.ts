import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { files } from "@my-better-t-app/db/schema";
import { checkAndRecordDownload } from "@/app/actions/files";
import { getStudentSession, checkTeacherAuth } from "@/app/actions/auth";
import { readFile } from "fs/promises";
import { join } from "path";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const { fileId } = await params;

    const file = await db.select().from(files).where(eq(files.id, fileId)).get();
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const isTeacher = await checkTeacherAuth();
    if (!isTeacher) {
      const studentSession = await getStudentSession();
      if (!studentSession) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      if (file.uploadedBy !== null && file.uploadedBy !== studentSession.username) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
    }

    const { allowed, reason } = await checkAndRecordDownload(fileId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Already downloaded this session", reason },
        { status: 429 },
      );
    }

    const uploadsDir = join(process.cwd(), "uploads");
    const filePath = join(uploadsDir, file.name);

    let fileBuffer: Buffer;
    try {
      fileBuffer = await readFile(filePath);
    } catch {
      return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
    }

    const body = new Uint8Array(fileBuffer);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.originalName}"`,
        "Content-Length": String(file.size),
      },
    });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
