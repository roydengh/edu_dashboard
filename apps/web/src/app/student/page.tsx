"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardDescription } from "@my-better-t-app/ui/components/card";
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
import { FolderIcon, FileIcon, ArrowLeft, Upload, Download, GraduationCap, Beaker, Briefcase, Globe, Palette, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { getFolders } from "@/app/actions/folders";
import { getFiles } from "@/app/actions/files";
import { seedIfEmpty } from "@/app/actions/seed";
import { getStreams, type StreamWithSubjects } from "@/app/actions/streams";
import { getAnnouncements, dismissAnnouncement, type Announcement } from "@/app/actions/announcements";
import { AnnouncementBanner } from "@/components/announcement-banner";

type Folder = { id: string; name: string; parentId: string | null; grade: string; createdAt: Date; updatedAt: Date };
type FileItem = { id: string; name: string; originalName: string; mimeType: string; size: number; folderId: string | null; uploadedBy: string | null; createdAt: Date };

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Beaker,
  Briefcase,
  Globe,
  Palette,
};

const ICON_COLOR_MAP: Record<string, string> = {
  Beaker: "text-emerald-400",
  Briefcase: "text-amber-400",
  Globe: "text-sky-400",
  Palette: "text-violet-400",
};

export default function StudentPage() {
  const downloadedThisSession = useRef(new Set<string>());
  const [grade, setGrade] = useState<string | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const [gradeLoaded, setGradeLoaded] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Subjects" }]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [studentName, setStudentName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedGrade = sessionStorage.getItem("studentGrade");
    const savedStream = sessionStorage.getItem("studentStream");
    if (savedGrade) setGrade(savedGrade);
    if (savedStream) setStream(savedStream);
    setGradeLoaded(true);
    getStreams(savedGrade || undefined).then(setStreamsData).catch(() => {});
    seedIfEmpty().catch(() => {});
  }, []);

  function selectGrade(g: string) {
    setGrade(g);
    sessionStorage.setItem("studentGrade", g);
  }

  function selectStream(s: string) {
    setStream(s);
    sessionStorage.setItem("studentStream", s);
  }

  function changeStream() {
    setStream(null);
    sessionStorage.removeItem("studentStream");
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Subjects" }]);
  }

  function changeGrade() {
    setGrade(null);
    setStream(null);
    sessionStorage.removeItem("studentGrade");
    sessionStorage.removeItem("studentStream");
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Subjects" }]);
  }

  useEffect(() => {
    if (grade) {
      getStreams(grade).then(setStreamsData).catch(() => {});
    }
  }, [grade]);

  const streamSubjects = stream ? streamsData.find((s) => s.key === stream)?.subjects ?? [] : [];
  const filteredFolders = folders.filter(
    (f) => f.parentId !== null || streamSubjects.includes(f.name)
  );

  // Students can only upload in leaf folders (folders with no subfolders) and at least 2 levels deep
  const isLeafFolder = folders.length === 0;
  const isDeepEnough = folderPath.length >= 2;
  const canUpload = isLeafFolder && isDeepEnough;

  const loadContent = useCallback(async (folderId: string | null) => {
    setLoading(true);
    try {
      const [folderList, fileList] = await Promise.all([
        getFolders(folderId, grade || undefined),
        getFiles(folderId),
      ]);
      setFolders(folderList as Folder[]);
      setFiles(fileList as FileItem[]);
    } catch {
      toast.error("Failed to load content");
    }
    setLoading(false);
  }, [grade]);

  useEffect(() => {
    if (grade && stream) {
      loadContent(currentFolderId);
    }
  }, [currentFolderId, loadContent, grade, stream]);

  useEffect(() => {
    const loadAnnouncements = async () => {
      try {
        const data = await getAnnouncements(grade || undefined);
        setAnnouncements(data);
      } catch {
      }
    };
    loadAnnouncements();
  }, [grade]);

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
    if (!uploadFile || !studentName.trim() || !currentFolderId) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("studentName", studentName.trim());
    formData.append("uploaderRole", "student");
    formData.append("folderId", currentFolderId);
    formData.append("grade", grade || "");
    formData.append("stream", stream || "");

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (res.ok) {
        toast.success("File submitted successfully!");
        setUploadOpen(false);
        setUploadFile(null);
        setStudentName("");
        loadContent(currentFolderId);
      } else {
        toast.error("Upload failed");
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
      setStudentName("");
    }
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-4">
      {!gradeLoaded ? null : !grade ? (
        <>
          {announcements.map((announcement) => (
            <AnnouncementBanner
              key={announcement.id}
              announcement={announcement}
              onDismiss={handleDismissAnnouncement}
            />
          ))}
          <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Select Your Grade</h1>
            <p className="text-muted-foreground">Choose your grade to continue</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-2xl">
            {["10", "11", "12"].map((g) => (
              <button key={g} onClick={() => selectGrade(g)} className="group">
                <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer min-h-[180px]">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <GraduationCap className="size-5 text-rose-400" />
                      Grade {g}
                    </CardTitle>
                    <CardDescription>Grade {g} learner</CardDescription>
                  </CardHeader>
                </Card>
              </button>
            ))}
          </div>
        </div>
        </>
      ) : !stream ? (
        <>
          {announcements.map((announcement) => (
            <AnnouncementBanner
              key={announcement.id}
              announcement={announcement}
              onDismiss={handleDismissAnnouncement}
            />
          ))}
          <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Select Your Stream</h1>
            <p className="text-muted-foreground">
              Grade {grade} &mdash; choose your subject stream
            </p>
          </div>
          {streamsData.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <GraduationCap className="size-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No streams available yet. Please contact your teacher.</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-3xl">
            {streamsData.map((s) => {
              const Icon = ICON_MAP[s.icon] ?? Beaker;
              const iconColor = ICON_COLOR_MAP[s.icon] ?? "text-emerald-400";
              return (
                <button key={s.key} onClick={() => selectStream(s.key)} className="group">
                  <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Icon className={`size-5 ${iconColor}`} />
                        Stream {s.key} &mdash; {s.name}
                      </CardTitle>
                      <CardDescription className="mt-2">
                        <span className="text-xs leading-relaxed">
                          {s.subjects.join(" · ")}
                        </span>
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </button>
              );
            })}
          </div>
          )}
          <button
            onClick={changeGrade}
            className="mt-6 text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <RotateCcw className="size-3.5" /> Change Grade
          </button>
        </div>
        </>
      ) : (
      <>
      {announcements.map((announcement) => (
        <AnnouncementBanner
          key={announcement.id}
          announcement={announcement}
          onDismiss={handleDismissAnnouncement}
        />
      ))}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold">Student View</h1>
          <span className="text-sm bg-primary/10 text-primary px-2 py-0.5 rounded-none font-medium">
            Grade {grade} · Stream {stream} ({streamsData.find((s) => s.key === stream)?.name ?? ""})
          </span>
          <button
            onClick={changeStream}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <RotateCcw className="size-3" /> Stream
          </button>
          <button
            onClick={changeGrade}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <RotateCcw className="size-3" /> Grade
          </button>
        </div>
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
                  <Label htmlFor="student-name">Your Name</Label>
                  <Input
                    id="student-name"
                    placeholder="Enter your name"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    maxLength={100}
                    autoFocus
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>File</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="block w-full text-sm file:mr-2 file:py-2 file:px-3 file:border-0 file:bg-primary file:text-primary-foreground file:cursor-pointer min-h-[44px]"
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
                  disabled={!uploadFile || !studentName.trim() || uploading}
                  className="min-h-[44px]"
                >
                  {uploading ? "Uploading..." : "Submit"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="flex items-center gap-1 text-sm mb-4 flex-wrap">
        {folderPath.map((item, index) => (
          <span key={item.id ?? "root"} className="flex items-center gap-1">
            {index > 0 && <span className="text-muted-foreground mx-1">/</span>}
            <button
              onClick={() => navigateToPathIndex(index)}
              className="hover:underline text-foreground disabled:opacity-100"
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
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-3 min-h-[44px] px-1"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
      )}

      <div className="grid gap-2">
        {filteredFolders.map((folder) => (
          <button
            key={folder.id}
            onClick={() => navigateToFolder(folder)}
            className="flex items-center gap-3 p-3 border rounded-none hover:bg-accent/50 hover:border-hover-border transition-colors text-left min-h-[44px] w-full"
          >
            <FolderIcon className="size-5 text-amber-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-medium">{folder.name}</span>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">Open &rarr;</span>
          </button>
        ))}

        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 hover:border-hover-border transition-colors"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <FileIcon className="size-5 text-blue-500 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium truncate">{file.originalName}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                  {file.uploadedBy && <> &middot; by {file.uploadedBy}</>}
                </p>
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
        ))}

        {filteredFolders.length === 0 && files.length === 0 && !loading && (
          <div className="text-center py-12 text-muted-foreground">
            <FolderIcon className="size-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">This folder is empty</p>
            {canUpload && (
              <p className="text-xs mt-1">Click "Submit File" to upload your work here.</p>
            )}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
