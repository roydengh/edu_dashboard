"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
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
} from "@my-better-t-app/ui/components/dialog";
import {
  FolderIcon,
  FileIcon,
  Plus,
  Trash2,
  ArrowLeft,
  Pencil,
  Upload,
  Download,
  Users,
  GraduationCap,
  Beaker,
  Briefcase,
  Globe,
  Palette,
  BookOpen,
  Calculator,
  Atom,
  Music,
  Award,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import {
  getFolders,
  createFolder,
  renameFolder,
  deleteFolder,
} from "@/app/actions/folders";
import {
  getFilesWithSubmissionCount,
  getAssignmentIdForFolder,
  deleteFile,
} from "@/app/actions/classroom-files";
import {
  getStreams,
  addSubjectToStream,
  removeSubjectFromStream,
  type StreamWithSubjects,
} from "@/app/actions/streams";
import { getGradeStatistics } from "@/app/actions/grades";
import type { GradeStatistics } from "@/lib/academic";

type Folder = { id: string; name: string; parentId: string | null; grade: string; createdAt: Date; updatedAt: Date };
type FileWithCount = { id: string; name: string; originalName: string; mimeType: string; size: number; folderId: string | null; uploadedBy: string | null; description: string | null; createdAt: Date; downloadCount: number };

export default function ClassroomFilesPage() {
  const searchParams = useSearchParams();
  const preselectedGrade = searchParams.get("grade");
  const preselectedStream = searchParams.get("stream");

  const [selectedGrade, setSelectedGrade] = useState<string | null>(preselectedGrade);
  const [selectedStream, setSelectedStream] = useState<string | null>(preselectedStream);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Root" }]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileWithCount[]>([]);
  const [loading, setLoading] = useState(false);
  // The Assignment gating the open folder, if any — the bulk-zip entry point
  // for the submissions the teacher is looking at.
  const [assignmentId, setAssignmentId] = useState<string | null>(null);

  const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
    Beaker,
    Briefcase,
    Globe,
    Palette,
    BookOpen,
    Calculator,
    Atom,
    Music,
    Award,
    FileText,
  };

  const ICON_COLOR_MAP: Record<string, string> = {
    Beaker: "text-emerald-400",
    Briefcase: "text-amber-400",
    Globe: "text-sky-400",
    Palette: "text-violet-400",
    BookOpen: "text-rose-400",
    Calculator: "text-indigo-400",
    Atom: "text-cyan-400",
    Music: "text-pink-400",
    Award: "text-yellow-400",
    FileText: "text-orange-400",
  };

  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string; type: "folder" } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [gradeStats, setGradeStats] = useState<GradeStatistics[]>([]);

  const streamSubjects = selectedStream && selectedGrade
    ? streamsData.find((s) => s.key === selectedStream && s.grade === selectedGrade)?.subjects ?? []
    : [];
  const filteredFolders = folders.filter(
    (f) => f.parentId !== null || streamSubjects.includes(f.name)
  );

  const totalStudents = gradeStats.reduce((sum, g) => sum + g.studentCount, 0);
  const totalStreams = gradeStats.reduce((sum, g) => sum + g.streamCount, 0);

  const loadContent = useCallback(async (folderId: string | null) => {
    setLoading(true);
    try {
      const [folderList, fileList] = await Promise.all([
        getFolders(folderId, selectedGrade || undefined),
        getFilesWithSubmissionCount(folderId),
      ]);
      const sortedFiles = (fileList as FileWithCount[]).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setFolders(folderList as Folder[]);
      setFiles(sortedFiles);
    } catch {
      toast.error("Failed to load content");
    }
    setLoading(false);
  }, [selectedGrade]);

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  useEffect(() => {
    loadStreams();
  }, [loadStreams]);

  useEffect(() => {
    getGradeStatistics().then(setGradeStats);
  }, []);

  useEffect(() => {
    if (selectedGrade && selectedStream) {
      loadContent(currentFolderId);
    }
  }, [currentFolderId, loadContent, selectedGrade, selectedStream]);

  useEffect(() => {
    if (!currentFolderId) {
      setAssignmentId(null);
      return;
    }
    getAssignmentIdForFolder(currentFolderId).then(setAssignmentId);
  }, [currentFolderId]);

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

  function selectGrade(g: string) {
    setSelectedGrade(g);
    setSelectedStream(null);
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Root" }]);
  }

  function selectStream(key: string) {
    setSelectedStream(key);
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Root" }]);
  }

  function changeStream() {
    setSelectedStream(null);
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Root" }]);
  }

  function changeGrade() {
    setSelectedGrade(null);
    setSelectedStream(null);
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Root" }]);
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim(), currentFolderId, selectedGrade || undefined);
    setNewFolderName("");
    setNewFolderOpen(false);
    toast.success("Folder created");
    loadContent(currentFolderId);
  }

  async function handleRename() {
    if (!renameTarget || !renameValue.trim()) return;
    const oldName = renameTarget.name;
    const newName = renameValue.trim();
    await renameFolder(renameTarget.id, newName);

    if (currentFolderId === null && streamSubjects.includes(oldName)) {
      const stream = streamsData.find((s) => s.key === selectedStream && s.grade === selectedGrade);
      if (stream) {
        await removeSubjectFromStream(stream.id, oldName);
        await addSubjectToStream(stream.id, newName);
        setStreamsData((prev) =>
          prev.map((s) =>
            s.key === selectedStream
              ? { ...s, subjects: s.subjects.map((sub) => (sub === oldName ? newName : sub)) }
              : s
          )
        );
      }
    }

    setRenameOpen(false);
    setRenameTarget(null);
    setRenameValue("");
    toast.success("Folder renamed");
    loadContent(currentFolderId);
  }

  async function handleDeleteFolder(id: string) {
    if (!confirm("Delete this folder and all its contents?")) return;
    await deleteFolder(id);
    toast.success("Folder deleted");
    loadContent(currentFolderId);
  }

  async function handleDeleteFile(id: string) {
    if (!confirm("Delete this file?")) return;
    await deleteFile(id);
    toast.success("File deleted");
    loadContent(currentFolderId);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("uploaderRole", "teacher");
    if (currentFolderId) formData.append("folderId", currentFolderId);
    formData.append("grade", selectedGrade || "");
    formData.append("stream", selectedStream || "");

    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (res.ok) {
      toast.success("File uploaded");
      loadContent(currentFolderId);
    } else {
      toast.error("Upload failed");
    }
    e.target.value = "";
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  function formatDate(date: Date) {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading && folders.length === 0 && files.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div>
      {!selectedGrade ? (
        <>
          <div className="flex items-center gap-4 flex-wrap mb-6">
            <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border rounded-xl">
              <Users className="size-4 text-muted-foreground" />
              <span className="text-sm"><span className="font-semibold">{totalStudents}</span> students</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border rounded-xl">
              <GraduationCap className="size-4 text-muted-foreground" />
              <span className="text-sm"><span className="font-semibold">{totalStreams}</span> streams across 3 grades</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {gradeStats.map((g) => (
              <button key={g.grade} onClick={() => selectGrade(g.grade)} className="group text-left">
                <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer">
                  <CardHeader>
                    <div className="flex items-center justify-between mb-1">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <GraduationCap className="size-5 text-rose-400" />
                        Grade {g.grade}
                      </CardTitle>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-[100px]">
                        {g.streamCount} stream{g.streamCount !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <CardDescription className="flex items-center gap-1.5">
                      <Users className="size-3" />
                      {g.studentCount} student{g.studentCount !== 1 ? "s" : ""} enrolled
                    </CardDescription>
                    {g.streams.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {g.streams.map((stream) => {
                          const Icon = ICON_MAP[stream.icon] ?? Beaker;
                          const iconColor = ICON_COLOR_MAP[stream.icon] ?? "text-emerald-400";
                          return (
                            <div key={stream.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Icon className={`size-3 ${iconColor}`} />
                              <span className="truncate">Stream {stream.key} — {stream.name}</span>
                              <span className="ml-auto shrink-0">{stream.studentCount} students</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardHeader>
                </Card>
              </button>
            ))}
          </div>
        </>
      ) : !selectedStream ? (
        <>
          <div className="flex items-center gap-3 mb-6">
            <button
              onClick={changeGrade}
              className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <ArrowLeft className="size-3.5" /> Grades
            </button>
            <span className="text-sm text-muted-foreground">/</span>
            <span className="text-sm font-medium">Grade {selectedGrade}</span>
            {(() => {
              const gs = gradeStats.find((g) => g.grade === selectedGrade);
              if (!gs) return null;
              return (
                <span className="text-xs text-muted-foreground ml-1">
                  ({gs.studentCount} students, {gs.streamCount} streams)
                </span>
              );
            })()}
          </div>

          {streamsData.filter((s) => s.grade === selectedGrade).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <GraduationCap className="size-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No streams configured for Grade {selectedGrade} yet. Go to "Manage Streams" to set them up.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {streamsData.filter((s) => s.grade === selectedGrade).map((s) => {
                const Icon = ICON_MAP[s.icon] ?? Beaker;
                const iconColor = ICON_COLOR_MAP[s.icon] ?? "text-emerald-400";
                const streamStat = gradeStats
                  .find((g) => g.grade === selectedGrade)
                  ?.streams.find((st) => st.key === s.key);
                return (
                  <button key={s.key} onClick={() => selectStream(s.key)} className="group text-left">
                    <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer">
                      <CardHeader>
                        <div className="flex items-center justify-between mb-1">
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <Icon className={`size-5 ${iconColor}`} />
                            Stream {s.key} — {s.name}
                          </CardTitle>
                          {streamStat && (
<span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-[100px]">
                               {streamStat.studentCount} students
                            </span>
                          )}
                        </div>
                        <CardDescription className="mt-1">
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
        </>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={changeGrade}
                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <ArrowLeft className="size-3.5" /> Grades
              </button>
              <span className="text-sm text-muted-foreground">/</span>
              <button
                onClick={changeStream}
                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <ArrowLeft className="size-3.5" /> Grade {selectedGrade}
              </button>
              <span className="text-sm text-muted-foreground">/</span>
              <span className="text-sm font-medium">
                Stream {selectedStream} ({streamsData.find((s) => s.key === selectedStream && s.grade === selectedGrade)?.name ?? ""})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
              {assignmentId && (
                <a href={`/api/download-combined/${assignmentId}/all`} title="Download all submissions for this assignment as a zip">
                  <Button variant="outline" size="sm" className="min-h-[44px] cursor-pointer">
                    <Download className="size-4" /> Download submissions
                  </Button>
                </a>
              )}
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="min-h-[44px] cursor-pointer">
                <Upload className="size-4" /> Upload
              </Button>
              <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
                <DialogTrigger render={<Button variant="outline" size="sm" className="min-h-[44px]" />}>
                  <Plus className="size-4" /> New Folder
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Folder</DialogTitle>
                    <DialogDescription>Enter a name for the new folder</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="folder-name">Name</Label>
                      <Input
                        id="folder-name"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
                        autoFocus
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleCreateFolder} disabled={!newFolderName.trim()}>Create</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

            </div>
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
              <div
                key={folder.id}
className="flex items-center justify-between p-3 border rounded-xl hover:bg-accent/50 hover:border-hover-border transition-colors"
               >
                 <button
                   onClick={() => navigateToFolder(folder)}
                   className="flex items-center gap-3 flex-1 text-left min-h-[44px]"
                 >
                   <FolderIcon className="size-5 text-amber-500 shrink-0" />
                   <span className="font-medium">{folder.name}</span>
                 </button>
                 <div className="flex items-center gap-1">
                   <Button
                     variant="ghost"
                     size="icon-sm"
                     onClick={() => {
                       setRenameTarget({ id: folder.id, name: folder.name, type: "folder" });
                      setRenameValue(folder.name);
                      setRenameOpen(true);
                    }}
                    className="min-w-[44px] min-h-[44px]"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteFolder(folder.id)}
                    className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            {files.map((file) => {
              const isTeacherUpload = file.uploadedBy === null;
              return (
                <div
                  key={file.id}
                  className={`flex items-center justify-between p-3 border rounded-xl transition-colors ${
                    isTeacherUpload
                      ? "bg-emerald-500/5 border-emerald-500/20 hover:bg-emerald-500/10"
                      : "hover:bg-accent/50 hover:border-hover-border"
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <FileIcon className={`size-5 shrink-0 ${isTeacherUpload ? "text-emerald-500" : "text-blue-500"}`} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {file.originalName}
                        {isTeacherUpload && (
                          <span className="ml-2 inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 rounded-sm align-middle">
                            Teacher
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{formatFileSize(file.size)}</span>
                      </div>

                      {file.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{file.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <a href={`/api/download/${file.id}`}>
                      <Button variant="ghost" size="icon-sm" className="min-w-[44px] min-h-[44px]">
                        <Download className="size-3.5" />
                      </Button>
                    </a>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDeleteFile(file.id)}
                      className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}

            {filteredFolders.length === 0 && files.length === 0 && !loading && (
              <div className="text-center py-12 text-muted-foreground">
                <FolderIcon className="size-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm font-medium mb-1">No folders yet</p>
                <p className="text-xs">Create a new folder to get started.</p>
              </div>
            )}
          </div>

          <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Rename Folder</DialogTitle>
                <DialogDescription>Enter a new name for this folder</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <Input
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleRename()}
                  autoFocus
                />
              </div>
              <DialogFooter>
                <Button onClick={handleRename} disabled={!renameValue.trim()}>Rename</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
