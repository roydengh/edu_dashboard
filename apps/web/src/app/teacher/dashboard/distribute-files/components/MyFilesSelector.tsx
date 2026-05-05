"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Input } from "@my-better-t-app/ui/components/input";
import { Button } from "@my-better-t-app/ui/components/button";
import { FileIcon, Search } from "lucide-react";
import { searchTeacherFiles, getTeacherFiles } from "@/app/actions/teacherFiles";

type TeacherFile = {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  folderId: string | null;
  description: string | null;
  tags: string | null;
  createdAt: Date;
  updatedAt: Date;
};

interface MyFilesSelectorProps {
  onSelect: (file: TeacherFile) => void;
  selectedId: string | null;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function MyFilesSelector({ onSelect, selectedId }: MyFilesSelectorProps) {
  const [files, setFiles] = useState<TeacherFile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getTeacherFiles();
      setFiles(result as TeacherFile[]);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  async function handleSearch() {
    if (!searchQuery.trim()) {
      loadFiles();
      return;
    }
    setLoading(true);
    try {
      const results = await searchTeacherFiles(searchQuery);
      setFiles(results as TeacherFile[]);
    } catch {}
    setLoading(false);
  }

  function clearSearch() {
    setSearchQuery("");
    loadFiles();
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Search your files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-9"
          />
        </div>
        {searchQuery && (
          <Button variant="ghost" size="sm" onClick={clearSearch}>
            Clear
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground py-4 text-center">Loading files...</p>
      ) : files.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          No files found. Upload files in &quot;My Files&quot; first.
        </p>
      ) : (
        <div className="border max-h-64 overflow-y-auto">
          {files.map((file) => (
            <button
              key={file.id}
              onClick={() => onSelect(file)}
              className={`w-full flex items-center gap-3 p-3 text-left transition-colors hover:bg-accent/50 ${
                selectedId === file.id ? "bg-primary/10 border-l-2 border-primary" : "border-l-2 border-transparent"
              }`}
            >
              <FileIcon className="size-5 text-blue-500 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{file.originalName}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                {file.description && (
                  <p className="text-xs text-muted-foreground truncate">{file.description}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
