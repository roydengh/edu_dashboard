"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardContent } from "@my-better-t-app/ui/components/card";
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
  LogOut,
  Upload,
  Download,
  Users,
  Database,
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

type Folder = { id: string; name: string; parentId: string | null; createdAt: Date; updatedAt: Date };
type FileWithCount = { id: string; name: string; originalName: string; mimeType: string; size: number; folderId: string | null; uploadedBy: string | null; createdAt: Date; submissionCount: number };

export default function TeacherDashboard() {
  const router = useRouter();
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Root" }]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileWithCount[]>([]);
  const [loading, setLoading] = useState(true);

  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string; type: "folder" } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadContent = useCallback(async (folderId: string | null) => {
    setLoading(true);
    try {
      await seedIfEmpty();
      const [folderList, fileList] = await Promise.all([
        getFolders(folderId),
        getFilesWithSubmissionCount(folderId),
      ]);
      setFolders(folderList as Folder[]);
      setFiles(fileList as FileWithCount[]);
    } catch {
      toast.error("Failed to load content");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkTeacherAuth().then((auth) => {
      if (!auth) {
        router.push("/teacher");
        return;
      }
      loadContent(currentFolderId);
    });
  }, [currentFolderId, loadContent, router]);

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

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim(), currentFolderId);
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
    <div className="container mx-auto max-w-4xl px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Teacher Dashboard</h1>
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
          <Button variant="ghost" size="sm" onClick={handleLogout} className="min-h-[44px]">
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
        {folders.map((folder) => (
          <div
            key={folder.id}
            className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 transition-colors"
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
            className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 transition-colors"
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

        {folders.length === 0 && files.length === 0 && !loading && (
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
    </div>
  );
}
