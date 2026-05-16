"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@my-better-t-app/ui/components/dialog";
import { FolderIcon, FileIcon, ArrowLeft, Upload, Download, LogOut, Lock } from "lucide-react";
import { toast } from "sonner";
import { getFolders } from "@/app/actions/folders";
import { getFilesForStudent } from "@/app/actions/files";
import { seedIfEmpty } from "@/app/actions/seed";
import { getStreams, type StreamWithSubjects } from "@/app/actions/streams";
import { getAnnouncements, dismissAnnouncement, type Announcement } from "@/app/actions/announcements";
import { getStudentSession, logoutStudent } from "@/app/actions/auth";
import { checkFolderAssignmentStatus, type FolderAssignmentStatus } from "@/app/actions/sharedFiles";
import { AnnouncementBanner } from "@/components/announcement-banner";

type Folder = { id: string; name: string; parentId: string | null; grade: string; createdAt: Date; updatedAt: Date };
type FileItem = { id: string; name: string; originalName: string; mimeType: string; size: number; folderId: string | null; uploadedBy: string | null; description: string | null; createdAt: Date };
type StudentSession = { id: string; username: string; studentNumber: string; grade: string; stream: string };

export default function StudentDashboardPage() {
  const router = useRouter();
  const downloadedThisSession = useRef(new Set<string>());
  const [session, setSession] = useState<StudentSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Subjects" }]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignmentStatus, setAssignmentStatus] = useState<FolderAssignmentStatus | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getStudentSession().then((s) => {
      if (!s) {
        router.push("/student");
        return;
      }
      setSession(s);
      setAuthLoading(false);
      getStreams(s.grade).then(setStreamsData).catch(() => {});
      seedIfEmpty().catch(() => {});
    }).catch(() => {
      setAuthLoading(false);
    });
  }, [router]);

  useEffect(() => {
    if (!session) return;
    getAnnouncements(session.grade).then(setAnnouncements).catch(() => {});
  }, [session]);

  const streamKey = session?.stream ?? "";
  const streamSubjects = streamKey ? streamsData.find((s) => s.key === streamKey)?.subjects ?? [] : [];
  const filteredFolders = folders.filter(
    (f) => f.parentId !== null || streamSubjects.includes(f.name)
  );

  const isLeafFolder = folders.length === 0;
  const isDeepEnough = folderPath.length >= 2;
  const canUpload = isLeafFolder && isDeepEnough && !assignmentStatus?.isClosed;

  const loadContent = useCallback(async (folderId: string | null) => {
    if (!session) return;
    setLoading(true);
    try {
      const [folderList, fileList, status] = await Promise.all([
        getFolders(folderId, session.grade),
        getFilesForStudent(folderId, session.username),
        folderId ? checkFolderAssignmentStatus(folderId) : Promise.resolve(null),
      ]);
      setFolders(folderList as Folder[]);
      setFiles(fileList as FileItem[]);
      setAssignmentStatus(status);
    } catch {
      toast.error("Failed to load content");
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    if (session) {
      loadContent(currentFolderId);
    }
  }, [currentFolderId, loadContent, session]);

  function navigateToFolder(folder: Folder) {
    setCurrentFolderId(folder.id);
    setFolderPath((prev) => [...prev, { id: folder.id, name: folder.name }]);
  }

  function navigateUp() {
    if (folderPath.length <= 1) return;
    const newPath = folderPath.slice(0, -1);
    setFolderPath(newPath);
    setCurrentFolderId(newPath[newPath.length - 1].id);
  }

  function navigateToPathIndex(index: number) {
    const newPath = folderPath.slice(0, index + 1);
    setFolderPath(newPath);
    setCurrentFolderId(newPath[newPath.length - 1].id);
  }

  async function handleDownload(file: FileItem) {
    if (downloadedThisSession.current.has(file.id)) {
      toast.error("You have already downloaded this file this session");
      return;
    }

    downloadedThisSession.current.add(file.id);
    window.open(`/api/download/${file.id}`, "_blank");
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (selected) {
      setUploadFile(selected);
    }
  }

  async function handleUpload() {
    if (!uploadFile || !currentFolderId || !session) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("studentName", session.username);
    formData.append("uploaderRole", "student");
    formData.append("folderId", currentFolderId);
    formData.append("grade", session.grade);
    formData.append("stream", session.stream);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (res.ok) {
        toast.success("File submitted successfully!");
        setUploadOpen(false);
        setUploadFile(null);
        loadContent(currentFolderId);
      } else {
        const data = await res.json().catch(() => null);
        toast.error(data?.error || "Upload failed");
      }
    } catch {
      toast.error("Upload failed");
    }
    setUploading(false);
  }

  async function handleDismissAnnouncement(id: string) {
    await dismissAnnouncement(id);
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  }

  function handleUploadDialogOpenChange(open: boolean) {
    setUploadOpen(open);
    if (!open) {
      setUploadFile(null);
    }
  }

  async function handleLogout() {
    await logoutStudent();
    router.push("/student");
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-4">
      {announcements.map((announcement) => (
        <AnnouncementBanner
          key={announcement.id}
          announcement={announcement}
          onDismiss={handleDismissAnnouncement}
        />
      ))}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold">Welcome, {session.username}</h1>
          <span className="text-sm bg-primary/10 text-primary px-3 py-1 rounded-[100px] font-bold tracking-[-0.14px]">
            Grade {session.grade} · Stream {session.stream} ({streamsData.find((s) => s.key === session.stream)?.name ?? ""})
          </span>
        </div>
        <div className="flex items-center gap-2">
          {canUpload && (
            <Dialog open={uploadOpen} onOpenChange={handleUploadDialogOpenChange}>
              <DialogTrigger render={<Button size="sm" className="min-h-[44px]" />}>
                <Upload className="size-4" /> Submit File
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Submit File</DialogTitle>
                  <DialogDescription>
                    Upload your work to {folderPath.map((p) => p.name).join(" / ")}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-2">
                  <div className="grid gap-1.5">
                    <Label>Submitting as</Label>
                    <Input value={session.username} disabled className="bg-muted" />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>File</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="block w-full text-sm file:mr-3 file:py-2 file:px-4 file:border-0 file:bg-primary file:text-primary-foreground file:cursor-pointer file:rounded-lg file:font-medium min-h-[44px]"
                      onChange={handleFileSelect}
                    />
                    {uploadFile && (
                      <p className="text-xs text-muted-foreground">
                        {uploadFile.name} ({formatFileSize(uploadFile.size)})
                      </p>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose render={<Button variant="outline" className="min-h-[44px]" />}>
                    Cancel
                  </DialogClose>
                  <Button
                    onClick={handleUpload}
                    disabled={!uploadFile || uploading}
                    className="min-h-[44px]"
                  >
                    {uploading ? "Uploading..." : "Submit"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          {isLeafFolder && isDeepEnough && assignmentStatus?.isClosed && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 text-red-500 border border-red-500/20 rounded-lg text-sm font-medium">
              <Lock className="size-4" />
              Submissions closed{assignmentStatus.reason ? ` — ${assignmentStatus.reason}` : ""}
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={handleLogout} className="min-h-[44px] text-muted-foreground">
            <LogOut className="size-4" /> Logout
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1 text-sm mb-4 flex-wrap">
        {folderPath.map((item, index) => (
          <span key={item.id ?? "root"} className="flex items-center gap-1">
            {index > 0 && <span className="text-muted-foreground mx-1">/</span>}
            <button
              onClick={() => navigateToPathIndex(index)}
              className="hover:underline text-foreground disabled:opacity-100 rounded px-1.5 py-0.5 transition-smooth hover:bg-muted/50"
              disabled={index === folderPath.length - 1}
            >
              {item.name}
            </button>
          </span>
        ))}
      </div>

      {currentFolderId && (
        <button
          onClick={navigateUp}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-3 min-h-[44px] px-2 py-1 rounded-lg transition-smooth hover:bg-muted/50"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
      )}

      <div className="grid gap-2">
        {filteredFolders.map((folder) => (
          <button
            key={folder.id}
            onClick={() => navigateToFolder(folder)}
             className="flex items-center gap-3 p-3 border rounded-2xl glass-card hover:bg-accent/50 hover:border-hover-border transition-smooth text-left min-h-[44px] w-full"
          >
            <FolderIcon className="size-5 text-amber-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-medium">{folder.name}</span>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">Open &rarr;</span>
          </button>
        ))}

        {files.map((file) => {
          const isTeacherUpload = file.uploadedBy === null;
          return (
            <div
              key={file.id}
              className={`flex items-center justify-between p-3 border rounded-2xl transition-smooth glass-card ${
                isTeacherUpload
                  ? "border-emerald-500/20 hover:bg-emerald-500/5"
                  : "hover:bg-accent/50 hover:border-hover-border"
              }`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <FileIcon className={`size-5 shrink-0 ${isTeacherUpload ? "text-success" : "text-primary"}`} />
                <div className="min-w-0">
                  <p className="font-medium truncate">
                    {file.originalName}
                    {isTeacherUpload && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-success/15 text-success rounded-[100px] align-middle">
                        Teacher
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(file.size)}
                    {file.uploadedBy && <> &middot; by {file.uploadedBy}</>}
                  </p>
                  {file.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">{file.description}</p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownload(file)}
                className="min-h-[44px] shrink-0"
              >
                <Download className="size-4" /> Download
              </Button>
            </div>
          );
        })}

        {filteredFolders.length === 0 && files.length === 0 && !loading && (
          <div className="text-center py-12 text-muted-foreground">
            <FolderIcon className="size-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">This folder is empty</p>
            {canUpload && (
              <p className="text-xs mt-1">Click "Submit File" to upload your work here.</p>
            )}
            {isLeafFolder && isDeepEnough && assignmentStatus?.isClosed && (
              <p className="text-xs mt-1 text-red-500">Submissions are closed for this project.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
