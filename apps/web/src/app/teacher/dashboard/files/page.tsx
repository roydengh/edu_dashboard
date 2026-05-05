"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  Search,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import {
  getTeacherFolders,
  createTeacherFolder,
  renameTeacherFolder,
  deleteTeacherFolder,
  getTeacherFiles,
  deleteTeacherFile,
  updateTeacherFile,
  searchTeacherFiles,
} from "@/app/actions/teacherFiles";

type TeacherFolder = {
  id: string;
  name: string;
  parentId: string | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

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

export default function TeacherFilesPage() {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: "Root" }]);
  const [folders, setFolders] = useState<TeacherFolder[]>([]);
  const [files, setFiles] = useState<TeacherFile[]>([]);
  const [loading, setLoading] = useState(false);

  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDesc, setNewFolderDesc] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string; description: string | null; type: "folder" | "file" } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameDesc, setRenameDesc] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploading, setUploading] = useState(false);

  const [editFileOpen, setEditFileOpen] = useState(false);
  const [editFileTarget, setEditFileTarget] = useState<TeacherFile | null>(null);
  const [editFileDesc, setEditFileDesc] = useState("");
  const [editFileTags, setEditFileTags] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadContent = useCallback(async (folderId: string | null) => {
    setLoading(true);
    try {
      const [folderList, fileList] = await Promise.all([
        getTeacherFolders(folderId),
        getTeacherFiles(folderId),
      ]);
      setFolders(folderList as TeacherFolder[]);
      setFiles(fileList as TeacherFile[]);
    } catch {
      toast.error("Failed to load content");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadContent(currentFolderId);
  }, [currentFolderId, loadContent]);

  async function handleSearch() {
    if (!searchQuery.trim()) {
      setIsSearching(false);
      loadContent(currentFolderId);
      return;
    }
    setLoading(true);
    setIsSearching(true);
    try {
      const results = await searchTeacherFiles(searchQuery);
      setFiles(results as TeacherFile[]);
      setFolders([]);
    } catch {
      toast.error("Search failed");
    }
    setLoading(false);
  }

  function clearSearch() {
    setSearchQuery("");
    setIsSearching(false);
    loadContent(currentFolderId);
  }

  function navigateToFolder(folder: TeacherFolder) {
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
    await createTeacherFolder(newFolderName.trim(), currentFolderId, newFolderDesc.trim() || undefined);
    setNewFolderName("");
    setNewFolderDesc("");
    setNewFolderOpen(false);
    toast.success("Folder created");
    loadContent(currentFolderId);
  }

  async function handleRename() {
    if (!renameTarget || !renameValue.trim()) return;
    if (renameTarget.type === "folder") {
      await renameTeacherFolder(renameTarget.id, renameValue.trim(), renameDesc.trim() || undefined);
    } else {
      await updateTeacherFile(renameTarget.id, { description: renameDesc, tags: undefined });
    }
    setRenameOpen(false);
    setRenameTarget(null);
    setRenameValue("");
    setRenameDesc("");
    toast.success("Renamed");
    loadContent(currentFolderId);
  }

  async function handleDeleteFolder(id: string) {
    if (!confirm("Delete this folder and all its contents?")) return;
    const result = await deleteTeacherFolder(id);
    if (result.success) {
      toast.success("Folder deleted");
      loadContent(currentFolderId);
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteFile(id: string) {
    if (!confirm("Delete this file?")) return;
    const result = await deleteTeacherFile(id);
    if (result.success) {
      toast.success("File deleted");
      loadContent(currentFolderId);
    } else {
      toast.error(result.error);
    }
  }

  function openUploadDialog() {
    setUploadDescription("");
    setUploadTags("");
    setUploadFile(null);
    setUploadOpen(true);
  }

  async function handleUpload() {
    if (!uploadFile) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", uploadFile);
    if (currentFolderId) formData.append("folderId", currentFolderId);
    if (uploadDescription.trim()) formData.append("description", uploadDescription.trim());
    if (uploadTags.trim()) formData.append("tags", uploadTags.trim());

    const res = await fetch("/api/teacher-upload", { method: "POST", body: formData });
    if (res.ok) {
      toast.success("File uploaded");
      setUploadOpen(false);
      setUploadFile(null);
      loadContent(currentFolderId);
    } else {
      const data = await res.json();
      toast.error(data.error || "Upload failed");
    }
    setUploading(false);
  }

  async function handleEditFile() {
    if (!editFileTarget) return;
    await updateTeacherFile(editFileTarget.id, {
      description: editFileDesc,
      tags: editFileTags,
    });
    setEditFileOpen(false);
    setEditFileTarget(null);
    toast.success("File updated");
    loadContent(currentFolderId);
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  function formatDate(date: Date) {
    const d = new Date(date);
    const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
    const month = d.toLocaleDateString("en-US", { month: "long" });
    const day = d.getDate();
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const seconds = String(d.getSeconds()).padStart(2, "0");
    return `Uploaded on ${weekday}, ${month} ${day}, ${year} at ${hours}:${minutes}:${seconds}`;
  }

  function parseTags(tagsStr: string | null): string[] {
    if (!tagsStr) return [];
    return tagsStr.split(",").map((t) => t.trim()).filter(Boolean);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-9"
            />
          </div>
          {isSearching && (
            <Button variant="ghost" size="sm" onClick={clearSearch}>
              Clear
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openUploadDialog} className="min-h-[44px] cursor-pointer">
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
                <div className="grid gap-1.5">
                  <Label htmlFor="folder-desc">Description (optional)</Label>
                  <Input
                    id="folder-desc"
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                    placeholder="e.g. Math homework materials"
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

      {!isSearching && (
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
      )}

      {!isSearching && currentFolderId && (
        <button
          onClick={navigateUp}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-3 min-h-[44px] px-1"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
      )}

      {isSearching && (
        <p className="text-sm text-muted-foreground mb-4">
          Search results for &quot;{searchQuery}&quot;
        </p>
      )}

      <div className="grid gap-2">
        {folders.map((folder) => (
          <div
            key={folder.id}
            className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 hover:border-hover-border transition-colors"
          >
            <button
              onClick={() => navigateToFolder(folder)}
              className="flex items-center gap-3 flex-1 text-left min-h-[44px]"
            >
              <FolderIcon className="size-5 text-amber-500 shrink-0" />
              <div>
                <span className="font-medium">{folder.name}</span>
                {folder.description && (
                  <p className="text-xs text-muted-foreground">{folder.description}</p>
                )}
              </div>
            </button>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setRenameTarget({ id: folder.id, name: folder.name, description: folder.description, type: "folder" });
                  setRenameValue(folder.name);
                  setRenameDesc(folder.description || "");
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
                </div>
                {file.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{file.description}</p>
                )}
                {parseTags(file.tags).length > 0 && (
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {parseTags(file.tags).map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs bg-primary/10 text-primary rounded-none">
                        <Tag className="size-2.5" />{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setEditFileTarget(file);
                  setEditFileDesc(file.description || "");
                  setEditFileTags(file.tags || "");
                  setEditFileOpen(true);
                }}
                className="min-w-[44px] min-h-[44px]"
              >
                <Pencil className="size-3.5" />
              </Button>
              <a href={`/api/teacher-download/${file.id}`}>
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
            <FileIcon className="size-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium mb-1">
              {isSearching ? "No files found" : "No files yet"}
            </p>
            <p className="text-xs">
              {isSearching ? "Try a different search term" : "Upload files or create folders to organize your materials."}
            </p>
          </div>
        )}
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename {renameTarget?.type === "folder" ? "Folder" : "File"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Name</Label>
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleRename()}
                autoFocus
              />
            </div>
            {renameTarget?.type === "folder" && (
              <div className="grid gap-1.5">
                <Label>Description</Label>
                <Input
                  value={renameDesc}
                  onChange={(e) => setRenameDesc(e.target.value)}
                  placeholder="Optional description"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={handleRename} disabled={!renameValue.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload File</DialogTitle>
            <DialogDescription>Upload a file to your personal storage</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>File</Label>
              <label className="inline-flex">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="min-h-[44px]">
                  {uploadFile ? uploadFile.name : "Choose file"}
                </Button>
              </label>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="upload-desc">Description (optional)</Label>
              <Input
                id="upload-desc"
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                placeholder="e.g. Grade 10 homework assignment"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="upload-tags">Tags (optional, comma-separated)</Label>
              <Input
                id="upload-tags"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="e.g. homework, math, grade10"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)} className="min-h-[44px]">Cancel</Button>
            <Button onClick={handleUpload} disabled={!uploadFile || uploading} className="min-h-[44px]">
              {uploading ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editFileOpen} onOpenChange={setEditFileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit File Details</DialogTitle>
            <DialogDescription>{editFileTarget?.originalName}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-desc">Description</Label>
              <Input
                id="edit-desc"
                value={editFileDesc}
                onChange={(e) => setEditFileDesc(e.target.value)}
                placeholder="Optional description"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
              <Input
                id="edit-tags"
                value={editFileTags}
                onChange={(e) => setEditFileTags(e.target.value)}
                placeholder="e.g. homework, math, grade10"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditFileOpen(false)} className="min-h-[44px]">Cancel</Button>
            <Button onClick={handleEditFile} className="min-h-[44px]">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
