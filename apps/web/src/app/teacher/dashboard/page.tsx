"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@my-better-t-app/ui/components/card";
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
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@my-better-t-app/ui/components/dropdown-menu";
import {
  FolderIcon,
  FileIcon,
  Plus,
  Trash2,
  ArrowLeft,
  Pencil,
  LogOut,
  Upload,
  Download,
  Users,
  Database,
  Layers,
  X,
  GraduationCap,
  Beaker,
  Briefcase,
  Globe,
  Palette,
  RotateCcw,
  Menu,
  Bell,
  AlertCircle,
  AlertTriangle,
  Info,
  Calendar,
  Activity,
} from "lucide-react";
import { toast } from "sonner";
import {
  getFolders,
  getAllFolders,
  createFolder,
  renameFolder,
  deleteFolder,
} from "@/app/actions/folders";
import {
  getFilesWithSubmissionCount,
  deleteFile,
} from "@/app/actions/files";
import { logoutTeacher, checkTeacherAuth } from "@/app/actions/auth";
import { seedSubjectFolders, clearAllFolders, seedIfEmpty } from "@/app/actions/seed";
import { SUBJECTS } from "@/app/actions/subjects";
import {
  getStreams,
  createStream,
  deleteStream,
  addSubjectToStream,
  removeSubjectFromStream,
  duplicateStream,
  type StreamWithSubjects,
} from "@/app/actions/streams";
import {
  getAllAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getAnnouncementById,
  getActiveAnnouncements,
  getArchivedAnnouncements,
  restoreAnnouncement,
  type Announcement,
  type CreateAnnouncementData,
  type UpdateAnnouncementData,
} from "@/app/actions/announcements";

type Folder = { id: string; name: string; parentId: string | null; grade: string; createdAt: Date; updatedAt: Date };
type FileWithCount = { id: string; name: string; originalName: string; mimeType: string; size: number; folderId: string | null; uploadedBy: string | null; createdAt: Date; submissionCount: number };

export default function TeacherDashboard() {
  const router = useRouter();
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedStream, setSelectedStream] = useState<string | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Root" }]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileWithCount[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"files" | "streams" | "announcements">("files");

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

  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string; type: "folder" } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);

  const streamSubjects = selectedStream
    ? streamsData.find((s) => s.key === selectedStream)?.subjects ?? []
    : [];
  const filteredFolders = folders.filter(
    (f) => f.parentId !== null || streamSubjects.length === 0 || streamSubjects.includes(f.name)
  );

  const [newStreamOpen, setNewStreamOpen] = useState(false);
  const [newStreamKey, setNewStreamKey] = useState("");
  const [newStreamName, setNewStreamName] = useState("");
  const [newStreamIcon, setNewStreamIcon] = useState("Beaker");
  const [newStreamGrade, setNewStreamGrade] = useState("10");
  const [addSubjectStreamId, setAddSubjectStreamId] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateStreamData, setDuplicateStreamData] = useState<StreamWithSubjects | null>(null);
  const [duplicateTargetGrade, setDuplicateTargetGrade] = useState("");
  const [duplicateNewName, setDuplicateNewName] = useState("");
  const [announcementsData, setAnnouncementsData] = useState<Announcement[]>([]);
  const [announcementDialogOpen, setAnnouncementDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    content: "",
    teacherName: "",
    targetGrade: "" as string | null,
    priority: "normal" as "normal" | "urgent" | "critical",
    expiresAt: "",
  });
  const [archiveView, setArchiveView] = useState<"active" | "archived">("active");
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [restoringAnnouncement, setRestoringAnnouncement] = useState<Announcement | null>(null);
  const [restoreExpiryDate, setRestoreExpiryDate] = useState("");

  const loadContent = useCallback(async (folderId: string | null) => {
    setLoading(true);
    try {
      const [folderList, fileList] = await Promise.all([
        getFolders(folderId, selectedGrade || undefined),
        getFilesWithSubmissionCount(folderId),
      ]);
      setFolders(folderList as Folder[]);
      setFiles(fileList as FileWithCount[]);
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

  const loadAnnouncements = useCallback(async () => {
    try {
      const data = archiveView === "active" ? await getActiveAnnouncements() : await getArchivedAnnouncements();
      setAnnouncementsData(data);
    } catch {
      toast.error("Failed to load announcements");
    }
  }, [archiveView]);

  useEffect(() => {
    checkTeacherAuth().then((auth) => {
      if (!auth) {
        router.push("/teacher");
        return;
      }
      loadStreams();
      loadAnnouncements();
      seedIfEmpty().catch(() => {});
    });
  }, [loadStreams, loadAnnouncements, router]);

  useEffect(() => {
    if (selectedGrade && selectedStream) {
      loadContent(currentFolderId);
    }
  }, [currentFolderId, loadContent, selectedGrade, selectedStream]);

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
    await renameFolder(renameTarget.id, renameValue.trim());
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

  async function handleLogout() {
    await logoutTeacher();
    router.push("/");
  }

  async function handleSeed() {
    if (!confirm("This will create 26 subject folders with Homeworks, Assignments, and Projects subfolders each. Continue?")) return;
    const result = await seedSubjectFolders();
    if (result.success) {
      toast.success(`Created ${result.total} folders (${result.subjects} subjects x 3 subfolders)`);
      loadContent(currentFolderId);
    } else {
      toast.error(result.error);
    }
  }

  async function handleClearAll() {
    if (!confirm("Delete ALL folders and files? This cannot be undone.")) return;
    await clearAllFolders();
    toast.success("All folders and files deleted");
    setCurrentFolderId(null);
    setFolderPath([{ id: null, name: "Root" }]);
    loadContent(null);
  }

  async function handleCreateStream() {
    if (!newStreamKey.trim() || !newStreamName.trim() || !newStreamGrade) return;
    const result = await createStream(newStreamKey.trim(), newStreamName.trim(), newStreamIcon, newStreamGrade);
    if (result.success) {
      toast.success("Stream created");
      setNewStreamOpen(false);
      setNewStreamKey("");
      setNewStreamName("");
      setNewStreamIcon("Beaker");
      setNewStreamGrade("10");
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteStream(id: string, name: string) {
    if (!confirm(`Delete stream "${name}" and all its subject assignments?`)) return;
    const result = await deleteStream(id);
    if (result.success) {
      toast.success("Stream deleted");
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  async function handleAddSubject(streamId: string, subjectName: string) {
    const result = await addSubjectToStream(streamId, subjectName);
    if (result.success) {
      toast.success(`Added "${subjectName}"`);
      setSelectedSubject("");
      setAddSubjectStreamId(null);
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  async function handleRemoveSubject(streamId: string, subjectName: string) {
    const result = await removeSubjectFromStream(streamId, subjectName);
    if (result.success) {
      toast.success(`Removed "${subjectName}"`);
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDuplicateStream() {
    if (!duplicateStreamData || !duplicateTargetGrade) return;

    const result = await duplicateStream(
      duplicateStreamData.id,
      duplicateTargetGrade,
      duplicateNewName.trim() || undefined
    );

    if (result.success) {
      toast.success(`Stream duplicated to Grade ${duplicateTargetGrade}`);
      setDuplicateOpen(false);
      setDuplicateStreamData(null);
      setDuplicateTargetGrade("");
      setDuplicateNewName("");
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  function openDuplicateDialog(stream: StreamWithSubjects) {
    setDuplicateStreamData(stream);
    setDuplicateTargetGrade("");
    setDuplicateNewName(stream.name);
    setDuplicateOpen(true);
  }

  async function handleCreateAnnouncement() {
    if (!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()) return;

    const data: CreateAnnouncementData = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
      teacherName: announcementForm.teacherName.trim(),
      targetGrade: announcementForm.targetGrade || null,
      priority: announcementForm.priority,
      expiresAt: announcementForm.expiresAt ? new Date(announcementForm.expiresAt) : null,
    };

    const result = await createAnnouncement(data);
    if (result.success) {
      toast.success("Announcement created");
      setAnnouncementDialogOpen(false);
      resetAnnouncementForm();
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  async function handleUpdateAnnouncement() {
    if (!editingAnnouncement) return;
    if (!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()) return;

    const data: UpdateAnnouncementData = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
      teacherName: announcementForm.teacherName.trim(),
      targetGrade: announcementForm.targetGrade || null,
      priority: announcementForm.priority,
      expiresAt: announcementForm.expiresAt ? new Date(announcementForm.expiresAt) : null,
    };

    const result = await updateAnnouncement(editingAnnouncement.id, data);
    if (result.success) {
      toast.success("Announcement updated");
      setAnnouncementDialogOpen(false);
      setEditingAnnouncement(null);
      resetAnnouncementForm();
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    if (!confirm("Delete this announcement?")) return;
    const result = await deleteAnnouncement(id);
    if (result.success) {
      toast.success("Announcement deleted");
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  function openCreateAnnouncementDialog() {
    setEditingAnnouncement(null);
    const defaultExpiry = new Date();
    defaultExpiry.setDate(defaultExpiry.getDate() + 7);
    setAnnouncementForm({
      title: "",
      content: "",
      teacherName: "",
      targetGrade: null,
      priority: "normal",
      expiresAt: defaultExpiry.toISOString().slice(0, 16),
    });
    setAnnouncementDialogOpen(true);
  }

  async function openEditAnnouncementDialog(id: string) {
    const announcement = await getAnnouncementById(id);
    if (announcement) {
      setEditingAnnouncement(announcement);
      setAnnouncementForm({
        title: announcement.title,
        content: announcement.content,
        teacherName: announcement.teacherName || "",
        targetGrade: announcement.targetGrade || null,
        priority: announcement.priority as "normal" | "urgent" | "critical",
        expiresAt: announcement.expiresAt ? new Date(announcement.expiresAt).toISOString().slice(0, 16) : "",
      });
      setAnnouncementDialogOpen(true);
    }
  }

  function resetAnnouncementForm() {
    setAnnouncementForm({
      title: "",
      content: "",
      teacherName: "",
      targetGrade: null,
      priority: "normal",
      expiresAt: "",
    });
  }

  async function handleRestore() {
    if (!restoringAnnouncement || !restoreExpiryDate) return;
    const result = await restoreAnnouncement(restoringAnnouncement.id, new Date(restoreExpiryDate));
    if (result.success) {
      toast.success("Announcement restored");
      setRestoreDialogOpen(false);
      setRestoringAnnouncement(null);
      setRestoreExpiryDate("");
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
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

  function getPriorityConfig(priority: string) {
    switch (priority) {
      case "critical":
        return {
          icon: AlertCircle,
          color: "text-red-500",
          bgColor: "bg-red-50 dark:bg-red-950/20",
          borderColor: "border-red-500",
          label: "Critical",
        };
      case "urgent":
        return {
          icon: AlertTriangle,
          color: "text-amber-500",
          bgColor: "bg-amber-50 dark:bg-amber-950/20",
          borderColor: "border-amber-500",
          label: "Urgent",
        };
      default:
        return {
          icon: Info,
          color: "text-blue-500",
          bgColor: "bg-blue-50 dark:bg-blue-950/20",
          borderColor: "border-blue-500",
          label: "Normal",
        };
    }
  }

  function isAnnouncementExpired(expiresAt: Date | null) {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  }

  if (loading && folders.length === 0 && files.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Teacher Dashboard</h1>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex shrink-0 items-center justify-center border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-3 text-sm rounded-none min-h-[44px]">
              <Menu className="size-4" />
              <span className="sr-only">Menu</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => router.push("/teacher/activity" as any)}>
                <Activity className="size-4 mr-2" /> Activity Feed
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setActiveTab("files")}>
                <FolderIcon className="size-4 mr-2" /> Files
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActiveTab("streams")}>
                <Layers className="size-4 mr-2" /> Manage Streams
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActiveTab("announcements")}>
                <Bell className="size-4 mr-2" /> Announcements
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Database className="size-4 mr-2" /> Setup Data
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onClick={handleSeed}>
                    <GraduationCap className="size-4 mr-2" /> Setup Subjects
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleClearAll} variant="destructive">
                <Trash2 className="size-4 mr-2" /> Clear All Data
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} variant="destructive">
                <LogOut className="size-4 mr-2" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {activeTab === "files" ? (
        !selectedGrade ? (
          <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold tracking-tight mb-2">Select Grade</h2>
              <p className="text-muted-foreground">Choose a grade to manage files</p>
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
                      <CardDescription>Grade {g} subjects</CardDescription>
                    </CardHeader>
                  </Card>
                </button>
              ))}
            </div>
          </div>
        ) : !selectedStream ? (
          <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold tracking-tight mb-2">Select Stream</h2>
              <p className="text-muted-foreground">
                Grade {selectedGrade} &mdash; choose a stream
              </p>
            </div>
            {streamsData.filter((s) => s.grade === selectedGrade).length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <GraduationCap className="size-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No streams configured for Grade {selectedGrade} yet. Go to "Manage Streams" to set them up.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-3xl">
                {streamsData.filter((s) => s.grade === selectedGrade).map((s) => {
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
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-sm bg-primary/10 text-primary px-2 py-0.5 rounded-none font-medium">
                  Grade {selectedGrade} · Stream {selectedStream} ({streamsData.find((s) => s.key === selectedStream)?.name ?? ""})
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
              <div className="flex items-center gap-2">
                <label className="inline-flex">
                  <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
                  <Button variant="outline" size="sm" className="min-h-[44px] cursor-pointer">
                    <Upload className="size-4" /> Upload
                  </Button>
                </label>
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
                <Button variant="ghost" size="sm" onClick={handleClearAll} className="min-h-[44px] text-destructive hover:text-destructive">
                  <Trash2 className="size-4" /> Clear All
                </Button>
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
                  className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 hover:border-hover-border transition-colors"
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

              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 hover:border-hover-border transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <FileIcon className="size-5 text-blue-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{file.originalName}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{formatFileSize(file.size)}</span>
                        <span>{formatDate(file.createdAt)}</span>
                        <span className="flex items-center gap-1">
                          <Users className="size-3" />
                          {file.submissionCount} {file.submissionCount === 1 ? "submission" : "submissions"}
                        </span>
                      </div>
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
              ))}

              {filteredFolders.length === 0 && files.length === 0 && !loading && (
                <div className="text-center py-12 text-muted-foreground">
                  <FolderIcon className="size-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm font-medium mb-1">No folders yet</p>
                  <p className="text-xs mb-4">Populate with SA Grade 10-12 subject folders, or create your own.</p>
                  <div className="flex items-center justify-center gap-2">
                    <Button variant="default" size="sm" onClick={handleSeed} className="min-h-[44px]">
                      <Database className="size-4" /> Setup Subjects
                    </Button>
                  </div>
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
        )
      ) : activeTab === "streams" ? (
        <>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              Manage streams and their subject assignments. Changes take effect immediately for students.
            </p>
            <div className="flex items-center gap-2">
              <Dialog open={newStreamOpen} onOpenChange={setNewStreamOpen}>
                <DialogTrigger render={<Button variant="outline" size="sm" className="min-h-[44px]" />}>
                  <Plus className="size-4" /> New Stream
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Stream</DialogTitle>
                    <DialogDescription>Add a new subject stream</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="stream-grade">Grade *</Label>
                      <select
                        id="stream-grade"
                        value={newStreamGrade}
                        onChange={(e) => setNewStreamGrade(e.target.value)}
                        className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="10">Grade 10</option>
                        <option value="11">Grade 11</option>
                        <option value="12">Grade 12</option>
                      </select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="stream-key">Key (e.g. A, B, E)</Label>
                      <Input
                        id="stream-key"
                        value={newStreamKey}
                        onChange={(e) => setNewStreamKey(e.target.value)}
                        maxLength={3}
                        autoFocus
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="stream-name">Name (e.g. Science)</Label>
                      <Input
                        id="stream-name"
                        value={newStreamName}
                        onChange={(e) => setNewStreamName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="stream-icon">Icon</Label>
                      <select
                        id="stream-icon"
                        value={newStreamIcon}
                        onChange={(e) => setNewStreamIcon(e.target.value)}
                        className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="Beaker">Beaker</option>
                        <option value="Briefcase">Briefcase</option>
                        <option value="Globe">Globe</option>
                        <option value="Palette">Palette</option>
                      </select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleCreateStream} disabled={!newStreamKey.trim() || !newStreamName.trim()}>
                      Create
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {streamsData.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Layers className="size-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm font-medium mb-1">No streams configured</p>
              <p className="text-xs">Create streams to organize subjects by grade.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {["10", "11", "12"].map((grade) => {
                const gradeStreams = streamsData.filter((s) => s.grade === grade);
                if (gradeStreams.length === 0) return null;

                return (
                  <div key={grade}>
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <GraduationCap className="size-5 text-rose-400" />
                      Grade {grade}
                    </h3>
                    <div className="grid gap-4">
                      {gradeStreams.map((stream) => {
                        const availableSubjects = SUBJECTS.filter(
                          (s) => !stream.subjects.includes(s)
                        );
                        return (
                          <Card key={stream.id}>
                            <CardHeader className="pb-2">
                              <div className="flex items-center justify-between">
                                <CardTitle className="text-base">
                                  Stream {stream.key} &mdash; {stream.name}
                                </CardTitle>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => openDuplicateDialog(stream)}
                                    className="min-w-[44px] min-h-[44px]"
                                    title="Duplicate to another grade"
                                  >
                                    <Upload className="size-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => handleDeleteStream(stream.id, stream.name)}
                                    className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </CardHeader>
                            <CardContent>
                              <div className="flex flex-wrap gap-1.5 mb-3">
                                {stream.subjects.map((subject) => (
                                  <span
                                    key={subject}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-primary/10 text-primary rounded-none"
                                  >
                                    {subject}
                                    <button
                                      onClick={() => handleRemoveSubject(stream.id, subject)}
                                      className="hover:text-destructive"
                                    >
                                      <X className="size-3" />
                                    </button>
                                  </span>
                                ))}
                                {stream.subjects.length === 0 && (
                                  <span className="text-xs text-muted-foreground italic">No subjects assigned</span>
                                )}
                              </div>
                              {addSubjectStreamId === stream.id ? (
                                <div className="flex items-center gap-2">
                                  <select
                                    value={selectedSubject}
                                    onChange={(e) => setSelectedSubject(e.target.value)}
                                    className="flex h-9 rounded-none border border-input bg-background px-2 py-1 text-sm flex-1"
                                  >
                                    <option value="">Select subject...</option>
                                    {availableSubjects.map((s) => (
                                      <option key={s} value={s}>{s}</option>
                                    ))}
                                  </select>
                                  <Button
                                    size="sm"
                                    disabled={!selectedSubject}
                                    onClick={() => handleAddSubject(stream.id, selectedSubject)}
                                    className="min-h-[36px]"
                                  >
                                    Add
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => { setAddSubjectStreamId(null); setSelectedSubject(""); }}
                                    className="min-h-[36px]"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setAddSubjectStreamId(stream.id)}
                                  disabled={availableSubjects.length === 0}
                                  className="min-h-[36px]"
                                >
                                  <Plus className="size-3" /> Add Subject
                                </Button>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              Manage announcements for students. Create, edit, or delete announcements by grade and priority.
            </p>
            <Button variant="outline" size="sm" onClick={openCreateAnnouncementDialog} className="min-h-[44px]">
              <Plus className="size-4" /> New Announcement
            </Button>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <Button
              variant={archiveView === "active" ? "default" : "outline"}
              size="sm"
              onClick={() => setArchiveView("active")}
            >
              Active
            </Button>
            <Button
              variant={archiveView === "archived" ? "default" : "outline"}
              size="sm"
              onClick={() => setArchiveView("archived")}
            >
              Archived
            </Button>
          </div>

          {announcementsData.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bell className="size-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm font-medium mb-1">No announcements yet</p>
              <p className="text-xs">Create your first announcement to notify students.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {announcementsData.map((announcement) => {
                const config = getPriorityConfig(announcement.priority);
                const expired = isAnnouncementExpired(announcement.expiresAt);
                const Icon = config.icon;

                return (
                  <Card key={announcement.id} className={`${config.bgColor} border-l-4 ${config.borderColor}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <Icon className={`size-4 ${config.color}`} />
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-none ${config.color} ${config.bgColor}`}>
                              {config.label}
                            </span>
                            {archiveView === "archived" && (
                              <span className="text-xs font-medium px-2 py-0.5 rounded-none bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                                Archived
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {announcement.teacherName}
                            </span>
                            <span className="text-xs text-muted-foreground ml-auto">
                              {announcement.targetGrade ? `Grade ${announcement.targetGrade}` : "All Grades"}
                            </span>
                          </div>
                          <CardTitle className="text-base mb-1">{announcement.title}</CardTitle>
                          <CardDescription className="text-sm">
                            {announcement.content}
                          </CardDescription>
                          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                            <Calendar className="size-3" />
                            <span>
                              Expires: {announcement.expiresAt ? formatDate(announcement.expiresAt) : "Never"}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {archiveView === "active" ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEditAnnouncementDialog(announcement.id)}
                                className="min-w-[44px] min-h-[44px]"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => handleDeleteAnnouncement(announcement.id)}
                                className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setRestoringAnnouncement(announcement);
                                const defaultExpiry = new Date();
                                defaultExpiry.setDate(defaultExpiry.getDate() + 7);
                                setRestoreExpiryDate(defaultExpiry.toISOString().slice(0, 16));
                                setRestoreDialogOpen(true);
                              }}
                              className="min-w-[44px] min-h-[44px]"
                            >
                              <RotateCcw className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          )}

          <Dialog open={announcementDialogOpen} onOpenChange={setAnnouncementDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingAnnouncement ? "Edit Announcement" : "Create Announcement"}</DialogTitle>
                <DialogDescription>
                  {editingAnnouncement ? "Update the announcement details" : "Create a new announcement for students"}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="announcement-title">Title *</Label>
                  <Input
                    id="announcement-title"
                    value={announcementForm.title}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                    placeholder="Enter announcement title"
                    maxLength={200}
                    autoFocus
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="announcement-content">Content *</Label>
                  <textarea
                    id="announcement-content"
                    value={announcementForm.content}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                    placeholder="Enter announcement content"
                    rows={4}
                    maxLength={1000}
                    className="flex min-h-[100px] w-full rounded-none border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="teacher-name">Teacher Name *</Label>
                  <Input
                    id="teacher-name"
                    value={announcementForm.teacherName}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, teacherName: e.target.value })}
                    placeholder="Enter your name"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="announcement-grade">Target Grade</Label>
                    <select
                      id="announcement-grade"
                      value={announcementForm.targetGrade || ""}
                      onChange={(e) => setAnnouncementForm({ ...announcementForm, targetGrade: e.target.value || null })}
                      className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="">All Grades</option>
                      <option value="10">Grade 10</option>
                      <option value="11">Grade 11</option>
                      <option value="12">Grade 12</option>
                    </select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="announcement-priority">Priority</Label>
                    <select
                      id="announcement-priority"
                      value={announcementForm.priority}
                      onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value as "normal" | "urgent" | "critical" })}
                      className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="normal">Normal</option>
                      <option value="urgent">Urgent</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="announcement-expires">Expires At</Label>
                  <Input
                    id="announcement-expires"
                    type="datetime-local"
                    value={announcementForm.expiresAt}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, expiresAt: e.target.value })}
                    min={new Date().toISOString().slice(0, 16)}
                  />
                  <p className="text-xs text-muted-foreground">Leave empty for no expiry</p>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setAnnouncementDialogOpen(false);
                    setEditingAnnouncement(null);
                    resetAnnouncementForm();
                  }}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={editingAnnouncement ? handleUpdateAnnouncement : handleCreateAnnouncement}
                  disabled={!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()}
                  className="min-h-[44px]"
                >
                  {editingAnnouncement ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Restore Announcement</DialogTitle>
                <DialogDescription>
                  Update the expiry date to restore this announcement to active status
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="restore-date">New Expiry Date</Label>
                  <Input
                    id="restore-date"
                    type="datetime-local"
                    value={restoreExpiryDate}
                    onChange={(e) => setRestoreExpiryDate(e.target.value)}
                    min={new Date().toISOString().slice(0, 16)}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Original expiry: {restoringAnnouncement?.expiresAt ? formatDate(restoringAnnouncement.expiresAt) : "Never"}
                </p>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setRestoreDialogOpen(false);
                    setRestoringAnnouncement(null);
                    setRestoreExpiryDate("");
                  }}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleRestore}
                  disabled={!restoreExpiryDate}
                  className="min-h-[44px]"
                >
                  Restore
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={duplicateOpen} onOpenChange={setDuplicateOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Duplicate Stream</DialogTitle>
                <DialogDescription>
                  Copy "{duplicateStreamData?.name}" (Stream {duplicateStreamData?.key}) to another grade
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="duplicate-grade">Target Grade *</Label>
                  <select
                    id="duplicate-grade"
                    value={duplicateTargetGrade}
                    onChange={(e) => setDuplicateTargetGrade(e.target.value)}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select grade...</option>
                    <option
                      value="10"
                      disabled={duplicateStreamData?.grade === "10"}
                    >
                      Grade 10
                    </option>
                    <option
                      value="11"
                      disabled={duplicateStreamData?.grade === "11"}
                    >
                      Grade 11
                    </option>
                    <option
                      value="12"
                      disabled={duplicateStreamData?.grade === "12"}
                    >
                      Grade 12
                    </option>
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="duplicate-key">Stream Key</Label>
                  <Input
                    id="duplicate-key"
                    value={duplicateStreamData?.key || ""}
                    disabled
                    className="bg-muted"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="duplicate-name">Stream Name (optional)</Label>
                  <Input
                    id="duplicate-name"
                    value={duplicateNewName}
                    onChange={(e) => setDuplicateNewName(e.target.value)}
                    placeholder="Leave empty to use original name"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  All subjects will be copied to the new stream.
                </p>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDuplicateOpen(false);
                    setDuplicateStreamData(null);
                    setDuplicateTargetGrade("");
                    setDuplicateNewName("");
                  }}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleDuplicateStream}
                  disabled={!duplicateTargetGrade}
                  className="min-h-[44px]"
                >
                  Duplicate
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
