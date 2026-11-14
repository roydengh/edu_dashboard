import { NextRequest, NextResponse } from "next/server";
import { getIdentity } from "@/lib/identity";
import { claimDownload, getFileForDownload, readStoredFile, studentCanAccess } from "@/lib/classroom-files";

// Thin adapter: identity checks + binary streaming. Lookup, download-once
// tracking, and storage resolution live in the classroom-files module.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const { fileId } = await params;

    const file = await getFileForDownload(fileId);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const identity = await getIdentity();
    if (!identity) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (identity.kind === "student" && !studentCanAccess(file.uploadedBy, identity.student.username)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const claim = await claimDownload(fileId);
    if (!claim.allowed) {
      return NextResponse.json(
        { error: "Already downloaded this session", reason: claim.reason },
        { status: 429 },
      );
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
    console.error("Download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
