import { NextRequest, NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/identity";
import { getTeacherFileForDownload, readStoredFile } from "@/lib/classroom-files";

// Thin adapter: teacher auth + binary streaming.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const teacher = await getCurrentTeacher();
    if (!teacher) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileId } = await params;

    const file = await getTeacherFileForDownload(fileId);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    let bytes: Buffer;
    try {
      bytes = await readStoredFile(file.blobRef);
    } catch {
      return NextResponse.json({ error: "File not found on disk" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(bytes), {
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
