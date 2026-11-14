import { NextRequest, NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/identity";
import { TEACHER_UPLOAD_POLICY, distribute, mintStoredName, validateUpload } from "@/lib/classroom-files";
import { blob } from "@/lib/classroom-blob";

// Thin adapter: multipart parsing + auth + status mapping. Storage (blob
// put/copy) and the distribution itself live in the classroom-files module.
export async function POST(request: NextRequest) {
  try {
    const teacher = await getCurrentTeacher();
    if (!teacher) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const grade = formData.get("grade") as string;
    const subject = formData.get("subject") as string;
    const sourceType = formData.get("sourceType") as string;
    const description = (formData.get("description") as string) || undefined;
    const subFolder = (formData.get("subFolder") as string) || undefined;
    const clientTags = (formData.get("tags") as string) || undefined;
    const category = (formData.get("category") as string) || undefined;
    const dueDateStr = formData.get("dueDate") as string | null;
    const dueDate = dueDateStr ? new Date(dueDateStr + "T23:59:59") : undefined;

    if (!grade || !subject) {
      return NextResponse.json({ error: "Grade and subject are required" }, { status: 400 });
    }

    let input: Parameters<typeof distribute>[0];

    if (sourceType === "upload") {
      const file = formData.get("file") as File | null;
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

      const storedName = mintStoredName(file.name);
      await blob.put({ kind: "shared", name: storedName }, Buffer.from(await file.arrayBuffer()));

      input = {
        sourceType: "upload",
        physicalName: storedName,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      };
    } else if (sourceType === "myfiles") {
      const sourceFileId = formData.get("sourceFileId") as string;
      const sourceFileName = formData.get("sourceFileName") as string;
      const sourceOriginalName = formData.get("sourceOriginalName") as string;
      const sourceMimeType = formData.get("sourceMimeType") as string;
      const sourceFileSize = parseInt(formData.get("sourceFileSize") as string, 10);

      if (!sourceFileId || !sourceFileName || !sourceOriginalName) {
        return NextResponse.json({ error: "Source file information is required" }, { status: 400 });
      }

      const storedName = mintStoredName(sourceOriginalName);
      await blob.copy({ kind: "teacher", name: sourceFileName }, { kind: "shared", name: storedName });

      input = {
        sourceType: "myfiles",
        sourceFileId,
        physicalName: storedName,
        originalName: sourceOriginalName,
        mimeType: sourceMimeType,
        size: sourceFileSize,
      };
    } else {
      return NextResponse.json({ error: "Invalid source type" }, { status: 400 });
    }

    const result = await distribute(input, {
      grade,
      subject,
      description,
      subFolder,
      tags: clientTags,
      category,
      dueDate,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      distributedCount: result.distributedCount,
      targetStreams: result.targetStreams,
    });
  } catch (error) {
    console.error("Distribute file error:", error);
    return NextResponse.json({ error: "Distribution failed" }, { status: 500 });
  }
}
