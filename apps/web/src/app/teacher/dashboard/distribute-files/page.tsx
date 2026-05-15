"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardDescription } from "@my-better-t-app/ui/components/card";
import {
  Upload,
  FileIcon,
  Share2,
  Trash2,
  GraduationCap,
  BookOpen,
  Loader2,
  Calendar,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import {
  getGradesForDistribution,
  getSubjectsForGrade,
  getStreamsWithSubject,
  getDistributedFiles,
  deleteDistributedFile,
  getSubFoldersForSubject,
  type StreamInfo,
  type DistributedFile,
} from "@/app/actions/sharedFiles";
import { MyFilesSelector } from "./components/MyFilesSelector";
import { DistributionPreview } from "./components/DistributionPreview";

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

type SourceType = "upload" | "myfiles";

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function DistributeFilesPage() {
  const [sourceType, setSourceType] = useState<SourceType>("upload");
  const [selectedMyFile, setSelectedMyFile] = useState<TeacherFile | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");

  const [grades, setGrades] = useState<string[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [targetStreams, setTargetStreams] = useState<StreamInfo[]>([]);

  const [subFolders, setSubFolders] = useState<string[]>([]);
  const [selectedSubFolder, setSelectedSubFolder] = useState<string | null>(null);
  const [newSubFolderName, setNewSubFolderName] = useState("");
  const [isCreatingNewSubFolder, setIsCreatingNewSubFolder] = useState(false);

  const [distributedFiles, setDistributedFiles] = useState<DistributedFile[]>([]);
  const [distributing, setDistributing] = useState(false);
  const [category, setCategory] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getGradesForDistribution().then(setGrades);
    loadDistributedFiles();
  }, []);

  useEffect(() => {
    if (selectedGrade) {
      getSubjectsForGrade(selectedGrade).then(setSubjects);
      setSelectedSubject("");
      setTargetStreams([]);
    } else {
      setSubjects([]);
      setSelectedSubject("");
      setTargetStreams([]);
    }
  }, [selectedGrade]);

  useEffect(() => {
    if (selectedGrade && selectedSubject) {
      getStreamsWithSubject(selectedGrade, selectedSubject).then(setTargetStreams);
    } else {
      setTargetStreams([]);
    }
  }, [selectedGrade, selectedSubject]);

  useEffect(() => {
    if (selectedGrade && selectedSubject) {
      getSubFoldersForSubject(selectedGrade, selectedSubject).then(setSubFolders);
    } else {
      setSubFolders([]);
    }
    setSelectedSubFolder(null);
    setNewSubFolderName("");
    setIsCreatingNewSubFolder(false);
  }, [selectedGrade, selectedSubject]);

  async function loadDistributedFiles() {
    const files = await getDistributedFiles();
    setDistributedFiles(files);
  }

  function handleSelectMyFile(file: TeacherFile) {
    if (selectedMyFile?.id === file.id) {
      setSelectedMyFile(null);
    } else {
      setSelectedMyFile(file);
    }
  }

  function getSelectedFileName(): string {
    if (sourceType === "myfiles" && selectedMyFile) return selectedMyFile.originalName;
    if (sourceType === "upload" && uploadFile) return uploadFile.name;
    return "";
  }

  function getSelectedFileSize(): number {
    if (sourceType === "myfiles" && selectedMyFile) return selectedMyFile.size;
    if (sourceType === "upload" && uploadFile) return uploadFile.size;
    return 0;
  }

  async function handleDistribute() {
    if (!selectedGrade || !selectedSubject) {
      toast.error("Please select a grade and subject");
      return;
    }

    if (sourceType === "upload" && !uploadFile) {
      toast.error("Please select a file to upload");
      return;
    }

    if (sourceType === "myfiles" && !selectedMyFile) {
      toast.error("Please select a file from My Files");
      return;
    }

    if (targetStreams.length === 0) {
      toast.error("No streams found with this subject");
      return;
    }

    setDistributing(true);

    try {
      const formData = new FormData();
      formData.append("grade", selectedGrade);
      formData.append("subject", selectedSubject);
      formData.append("sourceType", sourceType);
      if (description.trim()) formData.append("description", description.trim());

      const effectiveSubFolder = isCreatingNewSubFolder && newSubFolderName.trim()
        ? newSubFolderName.trim()
        : selectedSubFolder;
      if (effectiveSubFolder) formData.append("subFolder", effectiveSubFolder);

      if (category) formData.append("category", category);
      if (dueDate) formData.append("dueDate", dueDate);

      if (sourceType === "upload" && uploadFile) {
        formData.append("file", uploadFile);
      } else if (sourceType === "myfiles" && selectedMyFile) {
        formData.append("sourceFileId", selectedMyFile.id);
        formData.append("sourceFileName", selectedMyFile.name);
        formData.append("sourceOriginalName", selectedMyFile.originalName);
        formData.append("sourceMimeType", selectedMyFile.mimeType);
        formData.append("sourceFileSize", String(selectedMyFile.size));
      }

      const res = await fetch("/api/distribute-file", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        toast.success(`File distributed to ${data.distributedCount} stream(s)`);
        resetForm();
        loadDistributedFiles();
      } else {
        toast.error(data.error || "Distribution failed");
      }
    } catch {
      toast.error("Distribution failed");
    }

    setDistributing(false);
  }

  function resetForm() {
    setSourceType("upload");
    setSelectedMyFile(null);
    setUploadFile(null);
    setDescription("");
    setSelectedGrade("");
    setSelectedSubject("");
    setTargetStreams([]);
    setSubFolders([]);
    setSelectedSubFolder(null);
    setNewSubFolderName("");
    setIsCreatingNewSubFolder(false);
    setCategory("");
    setDueDate("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleDeleteDistributed(id: string) {
    if (!confirm("Remove this distributed file from all streams?")) return;
    const result = await deleteDistributedFile(id);
    if (result.success) {
      toast.success("Distributed file removed");
      loadDistributedFiles();
    } else {
      toast.error(result.error || "Failed to delete");
    }
  }

  const canDistribute =
    (sourceType === "upload" ? !!uploadFile : !!selectedMyFile) &&
    !!selectedGrade &&
    !!selectedSubject &&
    targetStreams.length > 0 &&
    !distributing;

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Share2 className="size-5" />
                Distribute File to Streams
              </CardTitle>
              <CardDescription>
                Upload a file or select from My Files and distribute it to all streams with a specific subject.
              </CardDescription>
            </CardHeader>

            <div className="px-6 pb-6 space-y-5">
              <div className="space-y-2">
                <Label className="text-sm font-medium">1. Select File Source</Label>
                <div className="flex gap-2">
                  <Button
                    variant={sourceType === "upload" ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setSourceType("upload"); setSelectedMyFile(null); }}
                    className="min-h-[44px]"
                  >
                    <Upload className="size-4" /> Upload from device
                  </Button>
                  <Button
                    variant={sourceType === "myfiles" ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setSourceType("myfiles"); setUploadFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                    className="min-h-[44px]"
                  >
                    <FileIcon className="size-4" /> Select from My Files
                  </Button>
                </div>
              </div>

              {sourceType === "upload" && (
                <div className="space-y-2">
                  <Label>Choose File</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
                  />
                  {uploadFile && (
                    <p className="text-xs text-muted-foreground">
                      {uploadFile.name} ({formatFileSize(uploadFile.size)})
                    </p>
                  )}
                </div>
              )}

              {sourceType === "myfiles" && (
                <MyFilesSelector onSelect={handleSelectMyFile} selectedId={selectedMyFile?.id ?? null} />
              )}

              <div className="space-y-2">
                <Label htmlFor="description">Description (optional)</Label>
                <Input
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Chapter 5 notes"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">2. Select Target Grade</Label>
                {grades.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No grades available. Set up streams first.</p>
                ) : (
                  <div className="flex gap-2 flex-wrap">
                    {grades.map((grade) => (
                      <Button
                        key={grade}
                        variant={selectedGrade === grade ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedGrade(grade)}
                        className="min-h-[44px]"
                      >
                        <GraduationCap className="size-4" /> Grade {grade}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {selectedGrade && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">3. Select Subject</Label>
                  {subjects.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No subjects found for this grade.</p>
                  ) : (
                    <div className="flex gap-2 flex-wrap">
                      {subjects.map((subject) => (
                        <Button
                          key={subject}
                          variant={selectedSubject === subject ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedSubject(subject)}
                          className="min-h-[44px]"
                        >
                          <BookOpen className="size-4" /> {subject}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {selectedGrade && selectedSubject && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">3.1. Select Sub-Folder (optional)</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={!isCreatingNewSubFolder ? "default" : "outline"}
                      size="sm"
                      onClick={() => setIsCreatingNewSubFolder(false)}
                    >
                      Select Existing
                    </Button>
                    <Button
                      variant={isCreatingNewSubFolder ? "default" : "outline"}
                      size="sm"
                      onClick={() => setIsCreatingNewSubFolder(true)}
                    >
                      Create New
                    </Button>
                  </div>

                  {!isCreatingNewSubFolder ? (
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={selectedSubFolder === null ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedSubFolder(null)}
                      >
                        Root Folder
                      </Button>
                      {subFolders.map((folder) => (
                        <Button
                          key={folder}
                          variant={selectedSubFolder === folder ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedSubFolder(folder)}
                        >
                          {folder}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        placeholder="New sub-folder name"
                        value={newSubFolderName}
                        onChange={(e) => setNewSubFolderName(e.target.value)}
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          const name = newSubFolderName.trim();
                          if (name && !subFolders.includes(name)) {
                            setSubFolders((prev) => [...prev, name]);
                          }
                          setNewSubFolderName("");
                          setIsCreatingNewSubFolder(false);
                          setSelectedSubFolder(name || null);
                        }}
                        disabled={!newSubFolderName.trim()}
                      >
                        Create
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-sm font-medium">4. Select Category (optional)</Label>
                <div className="flex gap-2 flex-wrap">
                  {["Assignment", "Project", "Homework"].map((cat) => (
                    <Button
                      key={cat}
                      variant={category === cat ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCategory(category === cat ? "" : cat)}
                      className="min-h-[44px]"
                    >
                      <Tag className="size-4" /> {cat}
                    </Button>
                  ))}
                  {category && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setCategory(""); setDueDate(""); }}
                      className="min-h-[44px]"
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              {category && (
                <div className="space-y-2">
                  <Label htmlFor="dueDate" className="text-sm font-medium flex items-center gap-1">
                    <Calendar className="size-4" /> Due Date
                  </Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="max-w-xs"
                  />
                  {dueDate && (
                    <p className="text-xs text-muted-foreground">
                      Due {new Date(dueDate + "T23:59:59").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                    </p>
                  )}
                </div>
              )}

              {selectedGrade && selectedSubject && getSelectedFileName() && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">5. Preview Distribution</Label>
                  <DistributionPreview
                    streams={targetStreams}
                    subject={selectedSubject}
                    fileName={getSelectedFileName()}
                    fileSize={getSelectedFileSize()}
                    subFolder={
                      isCreatingNewSubFolder && newSubFolderName.trim()
                        ? newSubFolderName.trim()
                        : selectedSubFolder ?? undefined
                    }
                  />
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <Button variant="outline" onClick={resetForm} className="min-h-[44px]">
                  Cancel
                </Button>
                <Button onClick={handleDistribute} disabled={!canDistribute} className="min-h-[44px]">
                  {distributing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Distributing...
                    </>
                  ) : (
                    <>
                      <Share2 className="size-4" /> Distribute File
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Share2 className="size-5" />
            Distributed Files
          </h3>

          {distributedFiles.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground border rounded-xl">
              <Share2 className="size-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm font-medium mb-1">No distributed files yet</p>
              <p className="text-xs">Distribute a file to see it here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {distributedFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 border rounded-xl hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <FileIcon className="size-5 text-blue-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{file.originalName}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>Grade {file.grade}</span>
                        <span>{file.subject}</span>
                        <span>{formatFileSize(file.size)}</span>
                        <span>{file.referenceCount} stream{file.referenceCount !== 1 ? "s" : ""}</span>
                        {file.category && (
                          <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary">
                            {file.category}
                          </span>
                        )}
                        {file.dueDate && (
                          <span className="flex items-center gap-1">
                            <Calendar className="size-3" />
                            {new Date(file.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </div>
                      {file.description && (
                        <p className="text-xs text-muted-foreground truncate">{file.description}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteDistributed(file.id)}
                    className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive shrink-0"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
