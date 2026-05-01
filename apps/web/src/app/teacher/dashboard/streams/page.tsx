"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardContent } from "@my-better-t-app/ui/components/card";
import { Checkbox } from "@my-better-t-app/ui/components/checkbox";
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
  Plus,
  Trash2,
  X,
  GraduationCap,
  Beaker,
  Briefcase,
  Globe,
  Palette,
  Upload,
  Layers,
  ChevronDown,
  ChevronRight,
  Copy,
  BookOpen,
  Calculator,
  Atom,
  Music,
  Award,
  FileText,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { SUBJECTS } from "@/app/actions/subjects";
import {
  getStreams,
  createStream,
  deleteStream,
  addSubjectToStream,
  bulkAddSubjectsToStream,
  removeSubjectFromStream,
  duplicateStream,
  bulkCopySubjectsToStreams,
  createMultipleStreams,
  updateStreamDetails,
  type StreamWithSubjects,
} from "@/app/actions/streams";
import { getStudentCountForStream } from "@/app/actions/students";
import {
  STREAM_MAPPINGS,
  STREAM_KEYS,
  AVAILABLE_ICONS,
  type StreamIcon,
} from "@/lib/stream-mappings";

const ICON_COMPONENTS: Record<string, React.ComponentType<{ className?: string }>> = {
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

export default function StreamsPage() {
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [streamStudentCounts, setStreamStudentCounts] = useState<Record<string, number>>({});
  const [expandedGrades, setExpandedGrades] = useState<Set<string>>(new Set());

  const [newStreamOpen, setNewStreamOpen] = useState(false);
  const [newStreamKey, setNewStreamKey] = useState("");
  const [newStreamName, setNewStreamName] = useState("");
  const [newStreamIcon, setNewStreamIcon] = useState<string>("Beaker");
  const [newStreamGrade, setNewStreamGrade] = useState("10");
  const [addSubjectStreamId, setAddSubjectStreamId] = useState<string | null>(null);
  const [selectedSubjects, setSelectedSubjects] = useState<Set<string>>(new Set());
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateStreamData, setDuplicateStreamData] = useState<StreamWithSubjects | null>(null);
  const [duplicateTargetGrade, setDuplicateTargetGrade] = useState("");
  const [duplicateNewName, setDuplicateNewName] = useState("");
  const [copySubjectsOpen, setCopySubjectsOpen] = useState(false);
  const [sourceStreamId, setSourceStreamId] = useState("");
  const [selectedTargetStreamIds, setSelectedTargetStreamIds] = useState<Set<string>>(new Set());

  const [createStreamsOpen, setCreateStreamsOpen] = useState(false);
  const [createStreamsGrade, setCreateStreamsGrade] = useState("");
  const [selectedStreamKeys, setSelectedStreamKeys] = useState<Set<string>>(new Set());

  const [editStreamOpen, setEditStreamOpen] = useState(false);
  const [editStreamData, setEditStreamData] = useState<StreamWithSubjects | null>(null);
  const [editStreamName, setEditStreamName] = useState("");
  const [editStreamIcon, setEditStreamIcon] = useState<string>("Beaker");

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
      const counts: Record<string, number> = {};
      for (const stream of data) {
        counts[stream.id] = await getStudentCountForStream(stream.grade, stream.key);
      }
      setStreamStudentCounts(counts);
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  useEffect(() => {
    loadStreams();
  }, [loadStreams]);

  function toggleGrade(grade: string) {
    setExpandedGrades((prev) => {
      const next = new Set(prev);
      if (next.has(grade)) {
        next.delete(grade);
      } else {
        next.add(grade);
      }
      return next;
    });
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

  async function handleAddSubject(streamId: string, subjectNames: string[]) {
    if (subjectNames.length === 0) return;
    const result = await bulkAddSubjectsToStream(streamId, subjectNames);
    if (result.success) {
      const parts: string[] = [];
      if ((result.addedCount ?? 0) > 0) {
        parts.push(`Added ${result.addedCount} subject${result.addedCount !== 1 ? "s" : ""}`);
      }
      if ((result.skippedSubjects?.length ?? 0) > 0) {
        parts.push(`Skipped duplicates: ${result.skippedSubjects!.join(", ")}`);
      }
      if (parts.length > 0) {
        toast.success(parts.join(". "));
      }
      setSelectedSubjects(new Set());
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

  async function handleBulkCopySubjects() {
    if (!sourceStreamId || selectedTargetStreamIds.size === 0) return;

    const result = await bulkCopySubjectsToStreams(sourceStreamId, Array.from(selectedTargetStreamIds));

    if (result.success) {
      toast.success(`Copied subjects to ${result.copiedCount} stream${result.copiedCount !== 1 ? "s" : ""}`);
      setCopySubjectsOpen(false);
      setSourceStreamId("");
      setSelectedTargetStreamIds(new Set());
      loadStreams();
    } else {
      toast.error(result.error || "Failed to copy subjects");
    }
  }

  function getExistingKeysForGrade(grade: string): Set<string> {
    return new Set(streamsData.filter((s) => s.grade === grade).map((s) => s.key));
  }

  async function handleCreateMultipleStreams() {
    if (!createStreamsGrade || selectedStreamKeys.size === 0) return;
    const result = await createMultipleStreams(createStreamsGrade, Array.from(selectedStreamKeys));
    if (result.success) {
      const parts: string[] = [];
      if (result.created.length > 0) {
        parts.push(`Created streams ${result.created.join(", ")} in Grade ${result.grade}`);
      }
      if (result.skipped.length > 0) {
        parts.push(`Skipped existing: ${result.skipped.join(", ")}`);
      }
      toast.success(parts.join(". "));
      setCreateStreamsOpen(false);
      setCreateStreamsGrade("");
      setSelectedStreamKeys(new Set());
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  function openEditStreamDialog(stream: StreamWithSubjects) {
    setEditStreamData(stream);
    setEditStreamName(stream.name);
    setEditStreamIcon(stream.icon);
    setEditStreamOpen(true);
  }

  async function handleEditStream() {
    if (!editStreamData || !editStreamName.trim()) return;
    const result = await updateStreamDetails(editStreamData.id, editStreamName.trim(), editStreamIcon);
    if (result.success) {
      toast.success("Stream updated");
      setEditStreamOpen(false);
      setEditStreamData(null);
      setEditStreamName("");
      setEditStreamIcon("Beaker");
      loadStreams();
    } else {
      toast.error(result.error);
    }
  }

  const existingKeys = createStreamsGrade ? getExistingKeysForGrade(createStreamsGrade) : new Set<string>();

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Manage streams and their subject assignments. Changes take effect immediately for students.
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCopySubjectsOpen(true)}
            disabled={streamsData.length < 2}
            className="min-h-[44px]"
          >
            <Copy className="size-4" /> Copy Subjects
          </Button>
          <Dialog open={createStreamsOpen} onOpenChange={(open) => {
            setCreateStreamsOpen(open);
            if (!open) {
              setCreateStreamsGrade("");
              setSelectedStreamKeys(new Set());
            }
          }}>
            <DialogTrigger render={<Button size="sm" className="min-h-[44px]" />}>
              <Plus className="size-4" /> Create Streams
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Streams</DialogTitle>
                <DialogDescription>Create multiple streams (A-E) for a grade with default subjects</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="multi-grade">Grade *</Label>
                  <select
                    id="multi-grade"
                    value={createStreamsGrade}
                    onChange={(e) => {
                      setCreateStreamsGrade(e.target.value);
                      setSelectedStreamKeys(new Set());
                    }}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select grade...</option>
                    <option value="10">Grade 10</option>
                    <option value="11">Grade 11</option>
                    <option value="12">Grade 12</option>
                  </select>
                </div>
                {createStreamsGrade && (
                  <div className="grid gap-1.5">
                    <Label>Streams to Create</Label>
                    <div className="space-y-1 border rounded-none p-2">
                      {STREAM_KEYS.map((key) => {
                        const mapping = STREAM_MAPPINGS[key];
                        const alreadyExists = existingKeys.has(key);
                        const IconComp = ICON_COMPONENTS[mapping.icon];
                        return (
                          <label
                            key={key}
                            className={`flex items-center gap-2 p-2 rounded cursor-pointer ${alreadyExists ? "opacity-50 cursor-not-allowed" : "hover:bg-accent"}`}
                          >
                            <input
                              type="checkbox"
                              checked={selectedStreamKeys.has(key) || alreadyExists}
                              disabled={alreadyExists}
                              onChange={(e) => {
                                setSelectedStreamKeys((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) {
                                    next.add(key);
                                  } else {
                                    next.delete(key);
                                  }
                                  return next;
                                });
                              }}
                              className="h-4 w-4"
                            />
                            <span className="text-sm font-medium w-6">Stream {key}</span>
                            {IconComp && <IconComp className="size-3.5 text-muted-foreground" />}
                            <span className="text-sm">{mapping.name}</span>
                            {alreadyExists && (
                              <span className="text-xs text-muted-foreground ml-auto">Already exists</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      English Home Language and Life Orientation will be added as default subjects.
                    </p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button
                  onClick={handleCreateMultipleStreams}
                  disabled={!createStreamsGrade || selectedStreamKeys.size === 0}
                >
                  Create {selectedStreamKeys.size > 0 ? `${selectedStreamKeys.size} Stream${selectedStreamKeys.size !== 1 ? "s" : ""}` : "Streams"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={newStreamOpen} onOpenChange={setNewStreamOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" className="min-h-[44px]" />}>
              <Plus className="size-4" /> Custom Stream
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Custom Stream</DialogTitle>
                <DialogDescription>Manually create a stream with a custom key and name</DialogDescription>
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
                    {AVAILABLE_ICONS.map((icon) => (
                      <option key={icon} value={icon}>{icon}</option>
                    ))}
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
                <button
                  onClick={() => toggleGrade(grade)}
                  className="flex items-center gap-2 mb-4 text-left hover:opacity-70 transition-opacity"
                >
                  {expandedGrades.has(grade) ? (
                    <ChevronDown className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-4 text-muted-foreground" />
                  )}
                  <GraduationCap className="size-5 text-rose-400" />
                  <h3 className="text-lg font-semibold">
                    Grade {grade}
                    <span className="text-sm text-muted-foreground font-normal ml-2">
                      ({gradeStreams.length} stream{gradeStreams.length !== 1 ? "s" : ""})
                    </span>
                  </h3>
                </button>
                {expandedGrades.has(grade) && (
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
                              {streamStudentCounts[stream.id] !== undefined && (
                                <span className="text-xs text-muted-foreground font-normal ml-2">
                                  ({streamStudentCounts[stream.id]} student{streamStudentCounts[stream.id] !== 1 ? "s" : ""})
                                </span>
                              )}
                            </CardTitle>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => openEditStreamDialog(stream)}
                                className="min-w-[44px] min-h-[44px]"
                                title="Edit stream details"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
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
                            <div className="border rounded-none p-3 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">Select Subjects to Add</span>
                                <div className="flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      const all = SUBJECTS.filter((s) => !stream.subjects.includes(s));
                                      setSelectedSubjects(new Set(all));
                                    }}
                                    className="text-xs min-h-[32px]"
                                    disabled={availableSubjects.length === 0}
                                  >
                                    Select All
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedSubjects(new Set())}
                                    className="text-xs min-h-[32px]"
                                    disabled={selectedSubjects.size === 0}
                                  >
                                    Clear
                                  </Button>
                                </div>
                              </div>
                              <div className="max-h-48 overflow-y-auto space-y-1 border rounded-none p-2">
                                {availableSubjects.length === 0 ? (
                                  <p className="text-xs text-muted-foreground text-center py-2">All subjects already assigned</p>
                                ) : (
                                  availableSubjects.map((subject) => (
                                    <label
                                      key={subject}
                                      className="flex items-center gap-2 p-1.5 hover:bg-accent rounded cursor-pointer"
                                    >
                                      <Checkbox
                                        checked={selectedSubjects.has(subject)}
                                        onCheckedChange={(checked) => {
                                          setSelectedSubjects((prev) => {
                                            const next = new Set(prev);
                                            if (checked) {
                                              next.add(subject);
                                            } else {
                                              next.delete(subject);
                                            }
                                            return next;
                                          });
                                        }}
                                      />
                                      <span className="text-sm">{subject}</span>
                                    </label>
                                  ))
                                )}
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">
                                  {selectedSubjects.size > 0 && `${selectedSubjects.size} subject${selectedSubjects.size !== 1 ? "s" : ""} selected`}
                                </span>
                                <div className="flex gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => { setAddSubjectStreamId(null); setSelectedSubjects(new Set()); }}
                                    className="min-h-[36px]"
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handleAddSubject(stream.id, Array.from(selectedSubjects))}
                                    disabled={selectedSubjects.size === 0}
                                    className="min-h-[36px]"
                                  >
                                    Add {selectedSubjects.size > 0 ? `${selectedSubjects.size} Subject${selectedSubjects.size !== 1 ? "s" : ""}` : "Subjects"}
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setAddSubjectStreamId(stream.id)}
                              disabled={availableSubjects.length === 0}
                              className="min-h-[36px]"
                            >
                              <Plus className="size-3" /> Add Subjects
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={editStreamOpen} onOpenChange={(open) => {
        setEditStreamOpen(open);
        if (!open) {
          setEditStreamData(null);
          setEditStreamName("");
          setEditStreamIcon("Beaker");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Stream</DialogTitle>
            <DialogDescription>
              Update name and icon for Stream {editStreamData?.key}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-stream-name">Name</Label>
              <Input
                id="edit-stream-name"
                value={editStreamName}
                onChange={(e) => setEditStreamName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-stream-icon">Icon</Label>
              <div className="grid grid-cols-5 gap-2">
                {AVAILABLE_ICONS.map((icon) => {
                  const IconComp = ICON_COMPONENTS[icon];
                  return (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setEditStreamIcon(icon)}
                      className={`flex flex-col items-center gap-1 p-2 border rounded-none text-xs transition-colors ${editStreamIcon === icon ? "border-primary bg-primary/10" : "border-input hover:bg-accent"}`}
                    >
                      {IconComp && <IconComp className="size-4" />}
                      <span>{icon}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditStreamOpen(false);
                setEditStreamData(null);
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleEditStream}
              disabled={!editStreamName.trim()}
              className="min-h-[44px]"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={copySubjectsOpen} onOpenChange={setCopySubjectsOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Copy Subjects to Streams</DialogTitle>
            <DialogDescription>
              Select a source stream and target streams to copy subjects to
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="source-stream">Source Stream</Label>
              <select
                id="source-stream"
                value={sourceStreamId}
                onChange={(e) => {
                  setSourceStreamId(e.target.value);
                  setSelectedTargetStreamIds(new Set());
                }}
                className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select source stream...</option>
                {streamsData.map((s) => (
                  <option key={s.id} value={s.id}>
                    Grade {s.grade} &mdash; Stream {s.key} &mdash; {s.name} ({s.subjects.length} subject{s.subjects.length !== 1 ? "s" : ""})
                  </option>
                ))}
              </select>
            </div>
            {sourceStreamId && (
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <Label>Target Streams</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const targets = streamsData
                        .filter((s) => s.id !== sourceStreamId)
                        .map((s) => s.id);
                      setSelectedTargetStreamIds(new Set(targets));
                    }}
                    className="text-xs min-h-[32px]"
                  >
                    Select All
                  </Button>
                </div>
                <div className="space-y-1 max-h-52 overflow-y-auto border rounded-none p-2">
                  {streamsData
                    .filter((s) => s.id !== sourceStreamId)
                    .map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 p-2 hover:bg-accent rounded cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTargetStreamIds.has(s.id)}
                          onChange={(e) => {
                            setSelectedTargetStreamIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) {
                                next.add(s.id);
                              } else {
                                next.delete(s.id);
                              }
                              return next;
                            });
                          }}
                          className="h-4 w-4"
                        />
                        <span className="text-sm">
                          Grade {s.grade} &mdash; Stream {s.key} &mdash; {s.name}
                          <span className="text-xs text-muted-foreground ml-1">
                            ({s.subjects.length} subject{s.subjects.length !== 1 ? "s" : ""})
                          </span>
                        </span>
                      </label>
                    ))}
                  {streamsData.filter((s) => s.id !== sourceStreamId).length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-2">No other streams available</p>
                  )}
                </div>
              </div>
            )}
            {sourceStreamId && selectedTargetStreamIds.size > 0 && (
              <p className="text-sm text-muted-foreground">
                Will copy{" "}
                <strong>{streamsData.find((s) => s.id === sourceStreamId)?.subjects.length || 0} subject{streamsData.find((s) => s.id === sourceStreamId)?.subjects.length !== 1 ? "s" : ""}</strong>{" "}
                to{" "}
                <strong>{selectedTargetStreamIds.size} stream{selectedTargetStreamIds.size !== 1 ? "s" : ""}</strong>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCopySubjectsOpen(false);
                setSourceStreamId("");
                setSelectedTargetStreamIds(new Set());
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleBulkCopySubjects}
              disabled={!sourceStreamId || selectedTargetStreamIds.size === 0}
              className="min-h-[44px]"
            >
              Copy Subjects
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={duplicateOpen} onOpenChange={setDuplicateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicate Stream</DialogTitle>
            <DialogDescription>
              Copy &quot;{duplicateStreamData?.name}&quot; (Stream {duplicateStreamData?.key}) to another grade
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
                <option value="10" disabled={duplicateStreamData?.grade === "10"}>Grade 10</option>
                <option value="11" disabled={duplicateStreamData?.grade === "11"}>Grade 11</option>
                <option value="12" disabled={duplicateStreamData?.grade === "12"}>Grade 12</option>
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
    </div>
  );
}
