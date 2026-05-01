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
  Plus,
  Trash2,
  Pencil,
  Users,
  FileDown,
  FileUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  importStudentsFromCSV,
  createStudent as createStudentAction,
  getStudents,
  updateStudent,
  deleteStudent,
  bulkDeleteStudents,
  deleteStudentsByGrade,
  deleteStudentsByStream,
  type Student,
} from "@/app/actions/students";
import {
  getStreams,
  type StreamWithSubjects,
} from "@/app/actions/streams";

export default function StudentsPage() {
  const [studentsData, setStudentsData] = useState<Student[]>([]);
  const [studentFilterGrade, setStudentFilterGrade] = useState<string>("");
  const [studentFilterStream, setStudentFilterStream] = useState<string>("");
  const [studentImportResult, setStudentImportResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const [importing, setImporting] = useState(false);
  const [newStudentOpen, setNewStudentOpen] = useState(false);
  const [newStudentForm, setNewStudentForm] = useState({ username: "", studentNumber: "", grade: "10", stream: "" });
  const [editStudentOpen, setEditStudentOpen] = useState(false);
  const [editStudentTarget, setEditStudentTarget] = useState<Student | null>(null);
  const [editStudentForm, setEditStudentForm] = useState({ grade: "", stream: "" });
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [selectAllMode, setSelectAllMode] = useState(false);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleteAllMode, setDeleteAllMode] = useState<"grade" | "stream">("grade");
  const [deleteAllTargetGrade, setDeleteAllTargetGrade] = useState("");
  const [deleteAllTargetStream, setDeleteAllTargetStream] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  const loadStudents = useCallback(async () => {
    try {
      const data = await getStudents(studentFilterGrade || undefined, studentFilterStream || undefined);
      setStudentsData(data);
      setSelectedStudentIds(new Set());
      setSelectAllMode(false);
    } catch {
      toast.error("Failed to load students");
    }
  }, [studentFilterGrade, studentFilterStream]);

  useEffect(() => {
    loadStreams();
    loadStudents();
  }, [loadStreams, loadStudents]);

  async function handleImportCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setStudentImportResult(null);
    try {
      const text = await file.text();
      const result = await importStudentsFromCSV(text);
      if (result.success) {
        setStudentImportResult({ imported: result.imported ?? 0, skipped: result.skipped ?? 0, errors: result.errors ?? [] });
        toast.success(`Imported ${result.imported ?? 0} students${(result.skipped ?? 0) > 0 ? `, skipped ${result.skipped ?? 0} duplicates` : ""}`);
        loadStudents();
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("Failed to read CSV file");
    }
    setImporting(false);
    e.target.value = "";
  }

  async function handleCreateStudent() {
    if (!newStudentForm.username.trim() || !newStudentForm.studentNumber.trim() || !newStudentForm.stream) {
      toast.error("All fields are required");
      return;
    }
    const result = await createStudentAction(
      newStudentForm.username.trim(),
      newStudentForm.studentNumber.trim(),
      newStudentForm.grade,
      newStudentForm.stream
    );
    if (result.success) {
      toast.success("Student created");
      setNewStudentOpen(false);
      setNewStudentForm({ username: "", studentNumber: "", grade: "10", stream: "" });
      loadStudents();
    } else {
      toast.error(result.error);
    }
  }

  async function handleUpdateStudent() {
    if (!editStudentTarget || !editStudentForm.stream) return;
    const result = await updateStudent(editStudentTarget.id, {
      grade: editStudentForm.grade,
      stream: editStudentForm.stream,
    });
    if (result.success) {
      toast.success("Student updated");
      setEditStudentOpen(false);
      setEditStudentTarget(null);
      loadStudents();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteStudent(id: string) {
    if (!confirm("Delete this student? They will lose access to the system.")) return;
    const result = await deleteStudent(id);
    if (result.success) {
      toast.success("Student deleted");
      loadStudents();
    } else {
      toast.error(result.error);
    }
  }

  function openEditStudentDialog(student: Student) {
    setEditStudentTarget(student);
    setEditStudentForm({ grade: student.grade, stream: student.stream });
    setEditStudentOpen(true);
  }

  function handleExportCSV() {
    const headers = "username,studentNumber,grade,stream";
    const rows = studentsData.map((s) => `${s.username},${s.studentNumber},${s.grade},${s.stream}`);
    const csv = [headers, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `students${studentFilterGrade ? `_grade${studentFilterGrade}` : ""}${studentFilterStream ? `_stream${studentFilterStream}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function formatDate(date: Date) {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function toggleSelectStudent(id: string) {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      setSelectAllMode(next.size === studentsData.length && studentsData.length > 0);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectAllMode) {
      setSelectedStudentIds(new Set());
      setSelectAllMode(false);
    } else {
      setSelectedStudentIds(new Set(studentsData.map((s) => s.id)));
      setSelectAllMode(true);
    }
  }

  async function handleBulkDelete() {
    if (selectedStudentIds.size === 0) return;
    const result = await bulkDeleteStudents(Array.from(selectedStudentIds));
    if (result.success) {
      toast.success(`Deleted ${result.deletedCount} student${result.deletedCount !== 1 ? "s" : ""}`);
      setSelectedStudentIds(new Set());
      setSelectAllMode(false);
      loadStudents();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteAll() {
    let result;
    if (deleteAllMode === "grade") {
      result = await deleteStudentsByGrade(deleteAllTargetGrade);
    } else {
      const targetStream = streamsData.find(
        (s) => s.key === deleteAllTargetStream && s.grade === deleteAllTargetGrade
      );
      if (!targetStream) {
        toast.error("Invalid stream selection");
        return;
      }
      result = await deleteStudentsByStream(targetStream.grade, targetStream.key);
    }

    if (result.success) {
      toast.success(`Deleted ${result.deletedCount} student${result.deletedCount !== 1 ? "s" : ""}`);
      setDeleteAllOpen(false);
      setDeleteAllTargetGrade("");
      setDeleteAllTargetStream("");
      setDeleteConfirmation("");
      loadStudents();
    } else {
      toast.error(result.error);
    }
  }

  function getStudentsToDeletePreview(): Student[] {
    if (deleteAllMode === "grade") {
      return studentsData.filter((s) => s.grade === deleteAllTargetGrade);
    }
    return studentsData.filter(
      (s) => s.grade === deleteAllTargetGrade && s.stream === deleteAllTargetStream
    );
  }

  function getTotalStudentsToDelete(): number {
    return getStudentsToDeletePreview().length;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Manage student accounts. Import via CSV or add individually.
        </p>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Button
            variant="destructive"
            size="sm"
            onClick={handleBulkDelete}
            disabled={selectedStudentIds.size === 0}
            className="min-h-[44px]"
          >
            <Trash2 className="size-4" /> Delete ({selectedStudentIds.size})
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteAllOpen(true)}
            className="min-h-[44px]"
          >
            <Trash2 className="size-4" /> Delete All
          </Button>
          <label className="inline-flex">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleImportCSV}
              disabled={importing}
            />
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] cursor-pointer"
              disabled={importing}
              onClick={() => csvInputRef.current?.click()}
            >
              <FileUp className="size-4" /> {importing ? "Importing..." : "Import CSV"}
            </Button>
          </label>
          <Dialog open={newStudentOpen} onOpenChange={setNewStudentOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" className="min-h-[44px]" />}>
              <Plus className="size-4" /> Add Student
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Student</DialogTitle>
                <DialogDescription>Create a new student account</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="student-username">Username *</Label>
                  <Input
                    id="student-username"
                    value={newStudentForm.username}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, username: e.target.value })}
                    maxLength={100}
                    autoFocus
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="student-number">Student Number *</Label>
                  <Input
                    id="student-number"
                    value={newStudentForm.studentNumber}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, studentNumber: e.target.value })}
                    maxLength={50}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="student-grade">Grade *</Label>
                  <select
                    id="student-grade"
                    value={newStudentForm.grade}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, grade: e.target.value, stream: "" })}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="10">Grade 10</option>
                    <option value="11">Grade 11</option>
                    <option value="12">Grade 12</option>
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="student-stream">Stream *</Label>
                  <select
                    id="student-stream"
                    value={newStudentForm.stream}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, stream: e.target.value })}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select stream...</option>
                    {streamsData.filter((s) => s.grade === newStudentForm.grade).map((s) => (
                      <option key={s.id} value={s.key}>
                        Stream {s.key} &mdash; {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setNewStudentOpen(false);
                    setNewStudentForm({ username: "", studentNumber: "", grade: "10", stream: "" });
                  }}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateStudent}
                  disabled={!newStudentForm.username.trim() || !newStudentForm.studentNumber.trim() || !newStudentForm.stream}
                  className="min-h-[44px]"
                >
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={studentsData.length === 0} className="min-h-[44px]">
            <FileDown className="size-4" /> Export CSV
          </Button>
        </div>
      </div>

      {studentImportResult && (
        <div className="mb-4 p-3 border rounded-none text-sm">
          <p className="font-medium">Import Results:</p>
          <p className="text-muted-foreground">
            Imported: {studentImportResult.imported} | Skipped (duplicates): {studentImportResult.skipped}
          </p>
          {studentImportResult.errors.length > 0 && (
            <div className="mt-2">
              <p className="text-destructive font-medium">Errors:</p>
              <ul className="list-disc list-inside text-xs text-muted-foreground">
                {studentImportResult.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={() => setStudentImportResult(null)} className="mt-2 min-h-[36px]">
            Dismiss
          </Button>
        </div>
      )}

      <div className="flex items-center gap-3 mb-4">
        <select
          value={studentFilterGrade}
          onChange={(e) => {
            setStudentFilterGrade(e.target.value);
            setStudentFilterStream("");
          }}
          className="flex h-10 rounded-none border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">All Grades</option>
          <option value="10">Grade 10</option>
          <option value="11">Grade 11</option>
          <option value="12">Grade 12</option>
        </select>
        <select
          value={studentFilterStream}
          onChange={(e) => setStudentFilterStream(e.target.value)}
          className="flex h-10 rounded-none border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">All Streams</option>
          {streamsData
            .filter((s) => !studentFilterGrade || s.grade === studentFilterGrade)
            .map((s) => (
              <option key={s.id} value={s.key}>
                Stream {s.key} &mdash; {s.name} (Grade {s.grade})
              </option>
            ))}
        </select>
        <Button variant="outline" size="sm" onClick={() => loadStudents()} className="min-h-[44px]">
          Filter
        </Button>
      </div>

      {studentsData.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Users className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No students found</p>
          <p className="text-xs">Import students via CSV or add them individually.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-3 p-2 bg-muted rounded-none">
            <input
              type="checkbox"
              checked={selectAllMode}
              onChange={toggleSelectAll}
              className="h-4 w-4"
            />
            <label className="text-sm">
              Select All ({studentsData.length} student{studentsData.length !== 1 ? "s" : ""})
            </label>
            {selectedStudentIds.size > 0 && (
              <span className="text-sm text-muted-foreground">
                ({selectedStudentIds.size} selected)
              </span>
            )}
          </div>
          <div className="grid gap-2">
            {studentsData.map((student) => (
              <div
                key={student.id}
                className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.has(student.id)}
                    onChange={() => toggleSelectStudent(student.id)}
                    className="h-4 w-4 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{student.username}</p>
                    <p className="text-xs text-muted-foreground">
                      #{student.studentNumber} &middot; Grade {student.grade} &middot; Stream {student.stream} &middot; Added {formatDate(student.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => openEditStudentDialog(student)}
                    className="min-w-[44px] min-h-[44px]"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteStudent(student.id)}
                    className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Dialog open={editStudentOpen} onOpenChange={setEditStudentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Student</DialogTitle>
            <DialogDescription>
              Update grade and stream for {editStudentTarget?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label>Grade</Label>
              <select
                value={editStudentForm.grade}
                onChange={(e) => setEditStudentForm({ grade: e.target.value, stream: "" })}
                className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="10">Grade 10</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Stream</Label>
              <select
                value={editStudentForm.stream}
                onChange={(e) => setEditStudentForm({ ...editStudentForm, stream: e.target.value })}
                className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select stream...</option>
                {streamsData
                  .filter((s) => s.grade === editStudentForm.grade)
                  .map((s) => (
                    <option key={s.id} value={s.key}>
                      Stream {s.key} &mdash; {s.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditStudentOpen(false);
                setEditStudentTarget(null);
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateStudent}
              disabled={!editStudentForm.stream}
              className="min-h-[44px]"
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteAllOpen} onOpenChange={setDeleteAllOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete All Students</DialogTitle>
            <DialogDescription>
              This action cannot be undone. Students will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Deletion Method</Label>
              <div className="flex gap-2">
                <Button
                  variant={deleteAllMode === "grade" ? "default" : "outline"}
                  onClick={() => {
                    setDeleteAllMode("grade");
                    setDeleteAllTargetStream("");
                  }}
                  className="flex-1 min-h-[44px]"
                >
                  By Grade
                </Button>
                <Button
                  variant={deleteAllMode === "stream" ? "default" : "outline"}
                  onClick={() => setDeleteAllMode("stream")}
                  className="flex-1 min-h-[44px]"
                >
                  By Stream
                </Button>
              </div>
            </div>
            {deleteAllMode === "grade" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="delete-grade">Grade</Label>
                <select
                  id="delete-grade"
                  value={deleteAllTargetGrade}
                  onChange={(e) => {
                    setDeleteAllTargetGrade(e.target.value);
                    setDeleteConfirmation("");
                  }}
                  className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select grade...</option>
                  <option value="10">Grade 10</option>
                  <option value="11">Grade 11</option>
                  <option value="12">Grade 12</option>
                </select>
              </div>
            ) : (
              <>
                <div className="grid gap-1.5">
                  <Label htmlFor="delete-stream-grade">Grade</Label>
                  <select
                    id="delete-stream-grade"
                    value={deleteAllTargetGrade}
                    onChange={(e) => {
                      setDeleteAllTargetGrade(e.target.value);
                      setDeleteAllTargetStream("");
                      setDeleteConfirmation("");
                    }}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select grade...</option>
                    <option value="10">Grade 10</option>
                    <option value="11">Grade 11</option>
                    <option value="12">Grade 12</option>
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="delete-stream">Stream</Label>
                  <select
                    id="delete-stream"
                    value={deleteAllTargetStream}
                    onChange={(e) => {
                      setDeleteAllTargetStream(e.target.value);
                      setDeleteConfirmation("");
                    }}
                    className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select stream...</option>
                    {streamsData
                      .filter((s) => s.grade === deleteAllTargetGrade)
                      .map((s) => (
                        <option key={s.id} value={s.key}>
                          Stream {s.key} &mdash; {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </>
            )}
            {(deleteAllTargetGrade || (deleteAllMode === "stream" && deleteAllTargetStream)) && (
              <>
                <div className="p-3 bg-destructive/10 border border-destructive rounded-none">
                  <p className="font-medium text-destructive">
                    {getTotalStudentsToDelete()} student{getTotalStudentsToDelete() !== 1 ? "s" : ""} will be deleted
                  </p>
                  {getTotalStudentsToDelete() > 0 && (
                    <div className="mt-2 max-h-32 overflow-y-auto">
                      {getStudentsToDeletePreview().slice(0, 10).map((s) => (
                        <p key={s.id} className="text-sm">
                          {s.username} (#{s.studentNumber})
                        </p>
                      ))}
                      {getTotalStudentsToDelete() > 10 && (
                        <p className="text-sm text-muted-foreground">
                          and {getTotalStudentsToDelete() - 10} more...
                        </p>
                      )}
                    </div>
                  )}
                  {getTotalStudentsToDelete() === 0 && (
                    <p className="text-sm text-muted-foreground mt-1">No students match this filter.</p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="delete-confirm">
                    Type <strong>&quot;DELETE&quot;</strong> to confirm
                  </Label>
                  <Input
                    id="delete-confirm"
                    value={deleteConfirmation}
                    onChange={(e) => setDeleteConfirmation(e.target.value)}
                    placeholder='Type "DELETE"'
                    className="border-destructive focus-visible:ring-destructive"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteAllOpen(false);
                setDeleteAllTargetGrade("");
                setDeleteAllTargetStream("");
                setDeleteConfirmation("");
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAll}
              disabled={
                deleteConfirmation !== "DELETE" ||
                getTotalStudentsToDelete() === 0 ||
                (!deleteAllTargetGrade && !deleteAllTargetStream)
              }
              className="min-h-[44px]"
            >
              Delete All ({getTotalStudentsToDelete()})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
