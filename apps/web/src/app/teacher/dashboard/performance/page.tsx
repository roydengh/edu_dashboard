"use client";

import { useState, useEffect, useCallback, useRef, Fragment } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import {
  FileUp,
  BarChart3,
  Download,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  uploadPerformanceCSV,
  getPerformanceData,
  getSubjectAverages,
  getCSVTemplate,
  type StudentPerformanceRow,
  type SubjectClassAverage,
  type PerformanceUpload,
} from "@/app/actions/performance";
import {
  getStreams,
  type StreamWithSubjects,
} from "@/app/actions/streams";

export default function PerformancePage() {
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>("10");
  const [selectedStream, setSelectedStream] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("1");
  const [overwrite, setOverwrite] = useState<boolean>(true);

  const [students, setStudents] = useState<StudentPerformanceRow[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [upload, setUpload] = useState<PerformanceUpload | null>(null);
  const [subjectAverages, setSubjectAverages] = useState<SubjectClassAverage[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<{
    studentCount: number;
    subjectCount: number;
    subjects: string[];
    errors?: string[];
  } | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
      const gradeStreams = data.filter((s) => s.grade === "10");
      if (gradeStreams.length > 0 && !selectedStream) {
        setSelectedStream(gradeStreams[0].key);
      }
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  useEffect(() => {
    loadStreams();
  }, [loadStreams]);

  const loadData = useCallback(async () => {
    if (!selectedGrade || !selectedStream || !selectedTerm) return;
    setLoading(true);
    try {
      const [data, averages] = await Promise.all([
        getPerformanceData(selectedGrade, selectedStream, selectedTerm),
        getSubjectAverages(selectedGrade, selectedStream, selectedTerm),
      ]);
      setStudents(data.students);
      setSubjects(data.subjects);
      setUpload(data.upload);
      setSubjectAverages(averages);
    } catch {
      toast.error("Failed to load performance data");
    }
    setLoading(false);
  }, [selectedGrade, selectedStream, selectedTerm]);

  useEffect(() => {
    if (selectedStream) {
      loadData();
    }
  }, [loadData, selectedStream]);

  function handleGradeChange(grade: string) {
    setSelectedGrade(grade);
    const gradeStreams = streamsData.filter((s) => s.grade === grade);
    setSelectedStream(gradeStreams.length > 0 ? gradeStreams[0].key : "");
  }

  async function handleUploadCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!selectedStream) {
      toast.error("Please select a stream first");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const result = await uploadPerformanceCSV(text, selectedGrade, selectedStream, selectedTerm, overwrite);
      if (result.success) {
        setImportResult({
          studentCount: result.studentCount ?? 0,
          subjectCount: result.subjectCount ?? 0,
          subjects: result.subjects ?? [],
          errors: result.errors,
        });
        toast.success(`Uploaded marks for ${result.studentCount ?? 0} students across ${result.subjectCount ?? 0} subjects`);
        loadData();
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("Failed to read CSV file");
    }
    setUploading(false);
    e.target.value = "";
  }

  async function handleDownloadTemplate() {
    if (!selectedStream) {
      toast.error("Please select a stream first");
      return;
    }
    try {
      const template = await getCSVTemplate(selectedGrade, selectedStream);
      if (!template) {
        toast.error("No subjects found for this stream");
        return;
      }
      const blob = new Blob([template + "\n"], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `performance_template_grade${selectedGrade}_stream${selectedStream}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to generate template");
    }
  }

  function getMarkColor(mark: number | null): string {
    if (mark === null) return "text-muted-foreground";
    if (mark >= 80) return "text-green-600 dark:text-green-400";
    if (mark >= 50) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  }

  const overallClassAverage = subjectAverages.length > 0
    ? Math.round(subjectAverages.reduce((sum, s) => sum + (s.classAverage ?? 0), 0) / subjectAverages.length)
    : null;

  const gradeStreams = streamsData.filter((s) => s.grade === selectedGrade);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Upload and view student performance marks across subjects.
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="min-h-[44px]"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="grid gap-1.5">
          <Label className="text-xs">Grade</Label>
          <select
            value={selectedGrade}
            onChange={(e) => handleGradeChange(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="10">Grade 10</option>
            <option value="11">Grade 11</option>
            <option value="12">Grade 12</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Stream</Label>
          <select
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Select stream...</option>
            {gradeStreams.map((s) => (
              <option key={s.id} value={s.key}>
                Stream {s.key} &mdash; {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Term</Label>
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="1">Term 1</option>
            <option value="2">Term 2</option>
            <option value="3">Term 3</option>
            <option value="4">Term 4</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            className="h-4 w-4"
          />
          Overwrite existing marks for this term
        </label>
        <div className="flex items-center gap-2 ml-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            disabled={!selectedStream}
            className="min-h-[44px]"
          >
            <Download className="size-4" /> Download Template
          </Button>
          <label className="inline-flex">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleUploadCSV}
              disabled={uploading || !selectedStream}
            />
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] cursor-pointer"
              disabled={uploading || !selectedStream}
              onClick={() => csvInputRef.current?.click()}
            >
              <FileUp className="size-4" /> {uploading ? "Uploading..." : "Upload CSV"}
            </Button>
          </label>
        </div>
      </div>

      {importResult && (
        <div className="mb-4 p-3 border rounded-xl text-sm">
          <p className="font-medium">Import Results:</p>
          <p className="text-muted-foreground">
            Students: {importResult.studentCount} | Subjects: {importResult.subjectCount} ({importResult.subjects.join(", ")})
          </p>
          {importResult.errors && importResult.errors.length > 0 && (
            <div className="mt-2">
              <p className="text-destructive font-medium">Warnings/Errors ({importResult.errors.length}):</p>
              <ul className="list-disc list-inside text-xs text-muted-foreground max-h-32 overflow-y-auto">
                {importResult.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={() => setImportResult(null)} className="mt-2 min-h-[36px]">
            Dismiss
          </Button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          <RefreshCw className="size-8 mx-auto mb-3 animate-spin opacity-50" />
          <p className="text-sm">Loading performance data...</p>
        </div>
      ) : students.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BarChart3 className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No performance data found</p>
          <p className="text-xs">
            Upload a CSV with student marks for Grade {selectedGrade}, Stream {selectedStream}, Term {selectedTerm}.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-6">
            {subjectAverages.map((s) => (
              <div key={s.subjectName} className="p-3 border rounded-xl">
                <p className="text-xs text-muted-foreground truncate">{s.subjectName}</p>
                <p className={`text-lg font-bold ${getMarkColor(s.classAverage)}`}>
                  {s.classAverage !== null ? `${s.classAverage}%` : "N/A"}
                </p>
                <p className="text-xs text-muted-foreground">{s.studentCount} student{s.studentCount !== 1 ? "s" : ""}</p>
              </div>
            ))}
            <div className="p-3 border rounded-xl bg-accent/50">
              <p className="text-xs text-muted-foreground">Overall Class Average</p>
              <p className={`text-lg font-bold ${getMarkColor(overallClassAverage)}`}>
                {overallClassAverage !== null ? `${overallClassAverage}%` : "N/A"}
              </p>
              <p className="text-xs text-muted-foreground">{students.length} student{students.length !== 1 ? "s" : ""}</p>
            </div>
          </div>

          {upload && (
            <div className="mb-4 p-2 bg-muted/50 rounded-lg text-xs text-muted-foreground">
              Last upload: {new Date(upload.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              {" "}&middot; {upload.studentCount} students &middot; {upload.overwrite ? "Overwrite mode" : "Additive mode"}
            </div>
          )}

          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-2 sticky left-0 bg-muted/50 z-10 min-w-[140px]">Student</th>
                  {subjects.map((subject) => (
                    <th key={subject} colSpan={4} className="text-center p-2 border-l text-xs font-medium">
                      {subject}
                    </th>
                  ))}
                  <th className="text-center p-2 border-l min-w-[80px]">Overall</th>
                </tr>
                <tr className="border-b bg-muted/30 text-xs">
                  <th className="p-1 sticky left-0 bg-muted/30 z-10"></th>
                  {subjects.map((subject) => (
                    <Fragment key={subject}>
                      <th className="p-1 border-l text-center font-normal">Asgn</th>
                      <th className="p-1 text-center font-normal">Test</th>
                      <th className="p-1 text-center font-normal">Exam</th>
                      <th className="p-1 text-center font-medium">Avg</th>
                    </Fragment>
                  ))}
                  <th className="p-1 border-l text-center font-medium">Avg</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const subjectMap = new Map(student.subjects.map((s) => [s.subjectName, s]));
                  return (
                    <tr key={`${student.studentUsername}-${student.studentNumber}`} className="border-b last:border-b-0 hover:bg-accent/30">
                      <td className="p-2 sticky left-0 bg-background z-10">
                        <div className="font-medium">{student.studentUsername}</div>
                        <div className="text-xs text-muted-foreground">#{student.studentNumber}</div>
                      </td>
                      {subjects.map((subject) => {
                        const s = subjectMap.get(subject);
                        return (
                          <Fragment key={subject}>
                            <td className={`p-1 border-l text-center ${getMarkColor(s?.assignmentMark ?? null)}`}>
                              {s?.assignmentMark ?? "-"}
                            </td>
                            <td className={`p-1 text-center ${getMarkColor(s?.testMark ?? null)}`}>
                              {s?.testMark ?? "-"}
                            </td>
                            <td className={`p-1 text-center ${getMarkColor(s?.examMark ?? null)}`}>
                              {s?.examMark ?? "-"}
                            </td>
                            <td className={`p-1 text-center font-medium ${getMarkColor(s?.subjectAverage ?? null)}`}>
                              {s?.subjectAverage ?? "-"}
                            </td>
                          </Fragment>
                        );
                      })}
                      <td className={`p-1 border-l text-center font-bold ${getMarkColor(student.overallAverage)}`}>
                        {student.overallAverage ?? "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
