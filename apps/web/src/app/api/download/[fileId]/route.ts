import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { files } from "@my-better-t-app/db/schema";
import { checkAndRecordDownload } from "@/app/actions/files";
import { readFile } from "fs/promises";
import { join } from "path";
import { cookies } from "next/headers";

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

    const { allowed, sessionId, reason } = await checkAndRecordDownload(fileId);
    if (!allowed) {
      const cookieStore = await cookies();
      if (!cookieStore.get("session_id")?.value) {
        return NextResponse.json(
          { error: "Already downloaded this session", reason },
          {
            status: 429,
            headers: {
              "Set-Cookie": `session_id=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24}`,
            },
          },
        );
      }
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

    const cookieStore = await cookies();
    if (!cookieStore.get("session_id")?.value) {
      const response = new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": file.mimeType,
          "Content-Disposition": `attachment; filename="${file.originalName}"`,
          "Content-Length": String(file.size),
          "Set-Cookie": `session_id=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24}`,
        },
      });
      return response;
    }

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
