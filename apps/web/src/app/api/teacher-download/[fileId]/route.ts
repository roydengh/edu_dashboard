import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { teacherFiles } from "@my-better-t-app/db/schema";
import { checkTeacherAuth } from "@/app/actions/auth";
import { readFile } from "fs/promises";
import { join } from "path";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const isAuth = await checkTeacherAuth();
    if (!isAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileId } = await params;

    const file = await db.select().from(teacherFiles).where(eq(teacherFiles.id, fileId)).get();
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const uploadsDir = join(process.cwd(), "uploads", "teacher");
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
    console.error("Teacher download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
