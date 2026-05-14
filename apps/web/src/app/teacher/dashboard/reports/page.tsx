"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Label } from "@my-better-t-app/ui/components/label";
import { FileText, Printer, RefreshCw, Search, Users } from "lucide-react";
import { toast } from "sonner";
import {
  generateReportData,
  type StudentReport,
} from "@/app/actions/reports";
import {
  ACHIEVEMENT_LEVELS,
} from "@/lib/report-utils";
import {
  getStreams,
  type StreamWithSubjects,
} from "@/app/actions/streams";
import { getStudents, type Student } from "@/app/actions/students";

type ReportScope = "single" | "multiple" | "stream";

function getLevelColor(level: number | null): string {
  if (level === null) return "text-muted-foreground";
  if (level >= 6) return "text-green-600 dark:text-green-400";
  if (level >= 4) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

function getLevelBgColor(level: number | null): string {
  if (level === null) return "";
  if (level >= 6) return "bg-green-100 dark:bg-green-900/30";
  if (level >= 4) return "bg-yellow-100 dark:bg-yellow-900/30";
  return "bg-red-100 dark:bg-red-900/30";
}

function ReportCard({ report, selectedTerm }: { report: StudentReport; selectedTerm: string }) {
  const terms = ["1", "2", "3", "4"];

  return (
    <div className="report-card border rounded-xl overflow-hidden print:break-after-page print:rounded-none print:border-0 print:shadow-none">
      <div className="bg-accent/50 p-4 border-b text-center">
        <h2 className="text-lg font-bold tracking-tight">Academic Performance Report</h2>
      </div>

      <div className="px-4 py-3 border-b grid grid-cols-2 gap-x-8 text-sm">
        <div className="space-y-1.5">
          <div><span className="text-muted-foreground">Learner:</span> <span className="font-medium">{report.studentUsername}</span></div>
          <div><span className="text-muted-foreground">Student No:</span> <span className="font-medium">#{report.studentNumber}</span></div>
          <div><span className="text-muted-foreground">Date:</span> <span className="font-medium">{report.generatedAt}</span></div>
        </div>
        <div className="space-y-1.5">
          <div><span className="text-muted-foreground">Grade:</span> <span className="font-medium">{report.grade}</span></div>
          <div><span className="text-muted-foreground">Stream:</span> <span className="font-medium">{report.stream}</span></div>
          <div><span className="text-muted-foreground">Term:</span> <span className="font-medium">{report.term}</span></div>
        </div>
      </div>

      <div className="p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-transparent">
              <th className="text-left p-2 font-semibold max-w-[160px]">Subject</th>
              {terms.map((t) => (
                <th key={t} className="text-center p-2 font-semibold whitespace-nowrap">
                  Term {t}
                </th>
              ))}
              <th className="text-center p-2 font-semibold whitespace-nowrap">Average</th>
              <th className="text-center p-2 font-semibold whitespace-nowrap">Level</th>
            </tr>
          </thead>
          <tbody>
            {report.subjects.map((subject) => {
              const isSelected = report.term === selectedTerm;
              return (
                <tr key={subject.subjectName} className="border-b last:border-b-0">
                  <td className="p-2 font-medium">{subject.subjectName}</td>
                  {terms.map((t) => (
                    <td key={t} className="p-2 text-center">
                      {isSelected && report.term === t
                        ? (subject.subjectAverage !== null ? `${subject.subjectAverage}%` : "-")
                        : "\u2013"}
                    </td>
                  ))}
                  <td className="p-2 text-center font-semibold">
                    {isSelected ? (subject.subjectAverage !== null ? `${subject.subjectAverage}%` : "\u2013") : "\u2013"}
                  </td>
                  <td className={`p-2 text-center font-bold ${isSelected ? getLevelColor(subject.achievementLevel) : ""}`}>
                    {isSelected ? (subject.achievementLevel ?? "\u2013") : "\u2013"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2">
              <td className="p-2 font-bold">Overall</td>
              {terms.map((t) => (
                <td key={t} className="p-2 text-center font-bold">
                  {report.term === t && report.overallAverage !== null ? `${report.overallAverage}%` : "\u2013"}
                </td>
              ))}
              <td className="p-2 text-center font-bold">
                {report.overallAverage !== null ? `${report.overallAverage}%` : "\u2013"}
              </td>
              <td className={`p-2 text-center font-bold ${getLevelColor(report.overallAchievementLevel)}`}>
                {report.overallAchievementLevel ?? "\u2013"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="px-4 py-3 border-t">
        <p className="text-xs text-muted-foreground mb-2 font-semibold">NSC Achievement Scale:</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {ACHIEVEMENT_LEVELS.map((al) => (
            <span key={al.level} className={`inline-flex items-center gap-1 ${getLevelColor(al.level)}`}>
              <span className={`inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold ${getLevelBgColor(al.level)}`}>
                {al.level}
              </span>
              {al.percentage}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>("10");
  const [selectedStream, setSelectedStream] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("1");
  const [scope, setScope] = useState<ReportScope>("stream");

  const [studentsList, setStudentsList] = useState<Student[]>([]);
  const [selectedStudentUsernames, setSelectedStudentUsernames] = useState<string[]>([]);
  const [singleStudent, setSingleStudent] = useState<string>("");
  const [studentSearch, setStudentSearch] = useState<string>("");

  const [reports, setReports] = useState<StudentReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
      const gradeStreams = data.filter((s) => s.grade === "10");
      if (gradeStreams.length > 0) {
        setSelectedStream(gradeStreams[0].key);
      }
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  useEffect(() => {
    loadStreams();
  }, [loadStreams]);

  const loadStudents = useCallback(async () => {
    if (!selectedGrade || !selectedStream) return;
    setLoading(true);
    try {
      const data = await getStudents(selectedGrade, selectedStream);
      setStudentsList(data);
    } catch {
      toast.error("Failed to load students");
    }
    setLoading(false);
  }, [selectedGrade, selectedStream]);

  useEffect(() => {
    if (selectedStream) {
      loadStudents();
    }
  }, [loadStudents, selectedStream]);

  function handleGradeChange(grade: string) {
    setSelectedGrade(grade);
    const gradeStreams = streamsData.filter((s) => s.grade === grade);
    setSelectedStream(gradeStreams.length > 0 ? gradeStreams[0].key : "");
    setSelectedStudentUsernames([]);
    setSingleStudent("");
    setStudentSearch("");
    setReports([]);
  }

  function handleStreamChange(stream: string) {
    setSelectedStream(stream);
    setSelectedStudentUsernames([]);
    setSingleStudent("");
    setStudentSearch("");
    setReports([]);
  }

  function toggleStudent(username: string) {
    setSelectedStudentUsernames((prev) =>
      prev.includes(username)
        ? prev.filter((u) => u !== username)
        : [...prev, username]
    );
  }

  function selectAllStudents() {
    setSelectedStudentUsernames(studentsList.map((s) => s.username));
  }

  function deselectAllStudents() {
    setSelectedStudentUsernames([]);
  }

  async function handleGenerate() {
    if (!selectedGrade || !selectedStream || !selectedTerm) {
      toast.error("Please select grade, stream, and term");
      return;
    }

    let usernames: string[] | undefined;
    if (scope === "single") {
      if (!singleStudent) {
        toast.error("Please select a student");
        return;
      }
      usernames = [singleStudent];
    } else if (scope === "multiple") {
      if (selectedStudentUsernames.length === 0) {
        toast.error("Please select at least one student");
        return;
      }
      usernames = selectedStudentUsernames;
    }

    setGenerating(true);
    try {
      const result = await generateReportData(selectedGrade, selectedStream, selectedTerm, usernames);
      if (result.error) {
        toast.error(result.error);
        setReports([]);
      } else {
        setReports(result.reports);
        if (result.reports.length === 0) {
          toast.error("No report data generated");
        }
      }
    } catch {
      toast.error("Failed to generate reports");
      setReports([]);
    }
    setGenerating(false);
  }

  function handlePrint() {
    window.print();
  }

  const gradeStreams = streamsData.filter((s) => s.grade === selectedGrade);

  const filteredStudents = studentSearch
    ? studentsList.filter(
        (s) =>
          s.username.toLowerCase().includes(studentSearch.toLowerCase()) ||
          s.studentNumber.toLowerCase().includes(studentSearch.toLowerCase())
      )
    : studentsList;

  return (
    <div>
      <div className="no-print flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Generate SA-style school report cards for students.
        </p>
      </div>

      <div className="no-print flex items-center gap-3 mb-4 flex-wrap">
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
            onChange={(e) => handleStreamChange(e.target.value)}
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

      <div className="no-print mb-4">
        <Label className="text-xs mb-2 block">Report Scope</Label>
        <div className="flex gap-2">
          <button
            onClick={() => setScope("single")}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
              scope === "single"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-input hover:bg-accent"
            }`}
          >
            Single Student
          </button>
          <button
            onClick={() => setScope("multiple")}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
              scope === "multiple"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-input hover:bg-accent"
            }`}
          >
            Multiple Students
          </button>
          <button
            onClick={() => setScope("stream")}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
              scope === "stream"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-input hover:bg-accent"
            }`}
          >
            Entire Stream
          </button>
        </div>
      </div>

      {scope === "single" && (
        <div className="no-print mb-4">
          <Label className="text-xs mb-1.5 block">Select Student</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name or student number..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="flex h-10 w-full max-w-sm rounded-lg border border-input bg-background pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="mt-2 max-h-48 overflow-y-auto border rounded-lg max-w-sm">
            {loading ? (
              <p className="p-3 text-sm text-muted-foreground">Loading...</p>
            ) : filteredStudents.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">No students found</p>
            ) : (
              filteredStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSingleStudent(s.username);
                    setStudentSearch("");
                  }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors flex justify-between items-center ${
                    singleStudent === s.username ? "bg-accent" : ""
                  }`}
                >
                  <span className="font-medium">{s.username}</span>
                  <span className="text-muted-foreground text-xs">#{s.studentNumber}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {scope === "multiple" && (
        <div className="no-print mb-4">
          <div className="flex items-center justify-between mb-1.5 max-w-sm">
            <Label className="text-xs">Select Students ({selectedStudentUsernames.length}/{studentsList.length})</Label>
            <div className="flex gap-2">
              <button onClick={selectAllStudents} className="text-xs text-primary hover:underline">All</button>
              <button onClick={deselectAllStudents} className="text-xs text-primary hover:underline">None</button>
            </div>
          </div>
          <div className="max-h-56 overflow-y-auto border rounded-lg max-w-sm">
            {loading ? (
              <p className="p-3 text-sm text-muted-foreground">Loading...</p>
            ) : studentsList.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">No students found</p>
            ) : (
              studentsList.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudentUsernames.includes(s.username)}
                    onChange={() => toggleStudent(s.username)}
                    className="h-4 w-4"
                  />
                  <span className="font-medium">{s.username}</span>
                  <span className="text-muted-foreground text-xs ml-auto">#{s.studentNumber}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}

      <div className="no-print flex items-center gap-3 mb-6">
        <Button
          onClick={handleGenerate}
          disabled={generating || !selectedStream}
          className="min-h-[44px]"
        >
          {generating ? (
            <><RefreshCw className="size-4 animate-spin" /> Generating...</>
          ) : (
            <><FileText className="size-4" /> Generate Report(s)</>
          )}
        </Button>
        {reports.length > 0 && (
          <Button
            variant="outline"
            onClick={handlePrint}
            className="min-h-[44px]"
          >
            <Printer className="size-4" /> Print / Download PDF
          </Button>
        )}
      </div>

      {reports.length > 0 ? (
        <div className="space-y-6">
          {reports.map((report) => (
            <ReportCard key={`${report.studentUsername}-${report.studentNumber}`} report={report} selectedTerm={selectedTerm} />
          ))}
        </div>
      ) : !generating && selectedStream && (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No reports generated yet</p>
          <p className="text-xs">
            Select filters and click &quot;Generate Report(s)&quot; to create report cards.
          </p>
        </div>
      )}
    </div>
  );
}
