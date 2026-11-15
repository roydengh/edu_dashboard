import archiver from "archiver";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/identity";
import { latestSubmissionsForDownload, readStoredFile } from "@/lib/classroom-files";
import { logActivity } from "@/lib/activity-log";

// Thin adapter: teacher auth + zip streaming. The submission set (stream
// scoping, latest-per-student) lives in the classroom-files module. A teacher
// bulk export consumes no download-once claims: nothing here calls
// claimDownload or writes download_logs rows — one activity event marks it.

/** Zip entries and header filenames must be flat, safe names: no separators
 * (zip-slip), no control characters, no quotes for the Content-Disposition
 * header. */
function safeFlatName(raw: string): string {
  return raw.replace(/[/\\]/g, "_").replace(/["\u0000-\u001f]/g, "").trim() || "submissions";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackerId: string; streamKey: string }> },
) {
  try {
    const teacher = await getCurrentTeacher();
    if (!teacher) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { trackerId, streamKey } = await params;

    const downloadSet = await latestSubmissionsForDownload(trackerId, streamKey);
    if (!downloadSet.ok) {
      const status = downloadSet.reason === "assignment_not_found" ? 404 : 400;
      return NextResponse.json({ error: downloadSet.reason }, { status });
    }

    // Bytes are read (through the blob store) and queued before the response
    // starts: a missing Stored file fails the request instead of streaming a
    // zip that quietly drops a student's work.
    const zip = archiver("zip", { zlib: { level: 9 } });
    zip.on("error", (error) => {
      // After the response has started there is nothing to send but a
      // truncated zip — at least log the cause.
      console.error("Zip streaming error:", error);
    });
    for (const entry of downloadSet.submissions) {
      let bytes: Buffer;
      try {
        bytes = await readStoredFile(entry.blobRef);
      } catch {
        return NextResponse.json({ error: "A submission file is missing from storage" }, { status: 500 });
      }
      zip.append(bytes, {
        name: safeFlatName(`${entry.studentUsername}-${entry.originalName}`),
      });
    }

    await logActivity("submissions_bulk_downloaded", {
      userRole: "teacher",
      userId: teacher.username,
      metadata: {
        sharedFileId: trackerId,
        fileName: downloadSet.fileName,
        streamKey: streamKey === "all" ? null : streamKey,
        fileCount: downloadSet.submissions.length,
      },
      grade: downloadSet.grade,
      stream: streamKey === "all" ? null : streamKey,
    });

    const disposition = `attachment; filename="${safeFlatName(`${downloadSet.fileName}-submissions.zip`)}"`;

    // Stream the archive as it builds — no temp files. finalize() queues the
    // central directory; the web stream drains it into the response.
    void zip.finalize();
    const body = Readable.toWeb(zip) as unknown as ReadableStream<Uint8Array>;

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": disposition,
      },
    });
  } catch (error) {
    console.error("Combined download error:", error);
    return NextResponse.json({ error: "Download failed" }, { status: 500 });
  }
}
