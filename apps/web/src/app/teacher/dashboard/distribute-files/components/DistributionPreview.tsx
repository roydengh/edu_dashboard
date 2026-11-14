"use client";

import type { StreamInfo } from "@/app/actions/classroom-files";
import { Users, FileIcon, AlertTriangle } from "lucide-react";

interface DistributionPreviewProps {
  streams: StreamInfo[];
  subject: string;
  fileName: string;
  fileSize: number;
  subFolder?: string;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function DistributionPreview({ streams, subject, fileName, fileSize, subFolder }: DistributionPreviewProps) {
  const totalStudents = streams.reduce((sum, s) => sum + s.studentCount, 0);

  if (streams.length === 0) {
    return (
      <div className="border p-4 bg-amber-500/5 border-amber-500/20">
        <div className="flex items-center gap-2 text-amber-600">
          <AlertTriangle className="size-4" />
          <p className="text-sm font-medium">No streams with {subject}</p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          No streams in this grade have &quot;{subject}&quot; as a subject. Add it to streams first.
        </p>
      </div>
    );
  }

  return (
    <div className="border p-4 space-y-3">
      <div className="flex items-center gap-2">
        <FileIcon className="size-4 text-blue-500" />
        <span className="text-sm font-medium truncate">{fileName}</span>
        <span className="text-xs text-muted-foreground">({formatFileSize(fileSize)})</span>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>{subject}</span>
        {subFolder && (
          <>
            <span>/</span>
            <span>{subFolder}</span>
          </>
        )}
      </div>

      <div>
        <p className="text-sm font-medium mb-2">
          Target Streams ({streams.length}):
        </p>
        <div className="space-y-1.5">
          {streams.map((stream) => (
            <div key={stream.id} className="flex items-center gap-2 text-sm">
              <span className="truncate">Stream {stream.key} &mdash; {stream.name}</span>
              <span className="text-xs text-muted-foreground ml-auto flex items-center gap-1">
                <Users className="size-3" />
                {stream.studentCount} students
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t">
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1">
            <Users className="size-4 text-muted-foreground" />
            Total: <strong>{totalStudents}</strong> students across <strong>{streams.length}</strong> streams
          </span>
        </div>
      </div>
    </div>
  );
}
