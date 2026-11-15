"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@my-better-t-app/ui/components/card";
import {
  GraduationCap,
  Users,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  Loader2,
  Beaker,
  Briefcase,
  Globe,
  Palette,
  Calculator,
  Atom,
  Music,
  Award,
  FileText,
  Calendar,
  Clock,
  AlertTriangle,
  Tag,
  Lock,
  CheckCircle,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import {
  closeAssignmentAction,
  getAssignmentSubmissions,
  reopenAssignmentAction,
  type AssignmentSubmission,
  type SubmissionStream,
} from "@/app/actions/classroom-files";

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

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums w-10 text-right">{pct}%</span>
    </div>
  );
}

function StreamRow({ stream, assignmentId }: { stream: SubmissionStream; assignmentId: string }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = ICON_MAP[stream.streamIcon] ?? Beaker;
  const iconColor = ICON_COLOR_MAP[stream.streamIcon] ?? "text-emerald-400";
  const pct = stream.totalStudents > 0 ? Math.round((stream.submittedCount / stream.totalStudents) * 100) : 0;

  const barColor =
    pct === 100
      ? "bg-emerald-500"
      : pct >= 50
        ? "bg-amber-500"
        : "bg-red-500";

  return (
    <div className="border rounded-xl overflow-hidden">
      <div className="flex items-center">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-3 flex-1 min-w-0 p-3 hover:bg-accent/50 transition-colors text-left"
        >
          {expanded ? (
            <ChevronDown className="size-4 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          )}
          <Icon className={`size-4 ${iconColor} shrink-0`} />
          <span className="font-medium text-sm flex-1">
            Stream {stream.streamKey} — {stream.streamName}
          </span>
          <span className="text-sm tabular-nums">
            <span className="font-semibold">{stream.submittedCount}</span>
            <span className="text-muted-foreground">/{stream.totalStudents}</span>
          </span>
          <div className="flex items-center gap-2 w-32">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full ${barColor} rounded-full transition-all duration-300`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums w-10 text-right">{pct}%</span>
          </div>
        </button>
        <a
          href={`/api/download-combined/${assignmentId}/${stream.streamKey}`}
          className="shrink-0 pr-3"
          title={stream.submittedCount === 0 ? "No submissions to download yet" : `Download Stream ${stream.streamKey} submissions`}
          onClick={(e) => stream.submittedCount === 0 && e.preventDefault()}
        >
          <Button
            variant="ghost"
            size="icon-sm"
            className={stream.submittedCount === 0 ? "opacity-40" : ""}
          >
            <Download className="size-3.5" />
          </Button>
        </a>
      </div>

      {expanded && (
        <div className="border-t px-4 py-3 bg-muted/30">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {stream.students.map((student) => (
              <div
                key={student.username}
                className="flex items-center gap-2 text-sm px-2 py-1.5 rounded-lg bg-background"
              >
                {student.submitted ? (
                  <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="size-3.5 text-muted-foreground/40 shrink-0" />
                )}
                <span className={student.submitted ? "" : "text-muted-foreground"}>
                  {student.username}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SubmissionsPage() {
  const [assignments, setAssignments] = useState<AssignmentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAssignmentSubmissions();
      setAssignments(data);
    } catch {
      toast.error("Failed to load submissions");
    }
    setLoading(false);
  }, []);

  async function toggleClosed(assignment: AssignmentSubmission) {
    const confirmed = confirm(
      assignment.closed
        ? "Reopen this assignment for submissions?"
        : "Close this assignment? Students will no longer be able to submit."
    );
    if (!confirmed) return;
    const result = assignment.closed
      ? await reopenAssignmentAction(assignment.sharedFileId)
      : await closeAssignmentAction(assignment.sharedFileId);
    if (result.success) {
      toast.success(assignment.closed ? "Assignment reopened" : "Assignment closed");
      loadData();
    } else {
      toast.error(result.error ?? "Something went wrong");
    }
  }

  useEffect(() => {
    loadData();
  }, [loadData]);

  const grades = [...new Set(assignments.map((a) => a.grade))].sort();
  const subjects = selectedGrade
    ? [...new Set(assignments.filter((a) => a.grade === selectedGrade).map((a) => a.subject))].sort()
    : [];

  const filtered = assignments
    .filter((a) => !selectedGrade || a.grade === selectedGrade)
    .filter((a) => !selectedSubject || a.subject === selectedSubject);

  const totalSubmissions = filtered.reduce(
    (sum, a) => sum + a.streams.reduce((s, st) => s + st.submittedCount, 0),
    0
  );
  const totalStudents = filtered.reduce(
    (sum, a) => sum + a.streams.reduce((s, st) => s + st.totalStudents, 0),
    0
  );

  function formatDate(date: Date) {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (assignments.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center text-muted-foreground">
          <ClipboardCheck className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No assignment submissions to track</p>
          <p className="text-xs">
            Distribute files with a category and due date to start tracking submissions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border rounded-xl">
          <ClipboardCheck className="size-4 text-muted-foreground" />
          <span className="text-sm">
            <span className="font-semibold">{assignments.length}</span> assignment{assignments.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border rounded-xl">
          <Users className="size-4 text-muted-foreground" />
          <span className="text-sm">
            <span className="font-semibold">{totalSubmissions}</span>/<span className="font-semibold">{totalStudents}</span> submitted
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-sm font-medium text-muted-foreground mr-1">Grade:</span>
          <Button
            variant={selectedGrade === null ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setSelectedGrade(null);
              setSelectedSubject(null);
            }}
            className="min-h-[36px]"
          >
            All
          </Button>
          {grades.map((grade) => (
            <Button
              key={grade}
              variant={selectedGrade === grade ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectedGrade(grade);
                setSelectedSubject(null);
              }}
              className="min-h-[36px]"
            >
              <GraduationCap className="size-3.5" /> Grade {grade}
            </Button>
          ))}
        </div>

        {selectedGrade && subjects.length > 1 && (
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-sm font-medium text-muted-foreground mr-1">Subject:</span>
            <Button
              variant={selectedSubject === null ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedSubject(null)}
              className="min-h-[36px]"
            >
              All
            </Button>
            {subjects.map((subject) => (
              <Button
                key={subject}
                variant={selectedSubject === subject ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedSubject(subject)}
                className="min-h-[36px]"
              >
                <BookOpen className="size-3.5" /> {subject}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {filtered.map((assignment) => {
          const assignmentTotalStudents = assignment.streams.reduce((s, st) => s + st.totalStudents, 0);
          const assignmentSubmitted = assignment.streams.reduce((s, st) => s + st.submittedCount, 0);
          const overallPct = assignmentTotalStudents > 0
            ? Math.round((assignmentSubmitted / assignmentTotalStudents) * 100)
            : 0;

          return (
            <Card key={assignment.sharedFileId}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      {assignment.closed ? (
                        <Lock className="size-5 text-red-500 shrink-0" />
                      ) : (
                        <ClipboardCheck className="size-5 text-emerald-500 shrink-0" />
                      )}
                      <span className="truncate">{assignment.fileName}</span>
                      {assignment.closed && (
                        <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-500/15 text-red-500 rounded-[100px]">
                          <Lock className="size-3" /> Closed
                        </span>
                      )}
                      {overallPct === 100 && !assignment.closed && (
                        <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-500 rounded-[100px]">
                          <CheckCircle className="size-3" /> Complete
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-3 mt-1.5 flex-wrap">
                      {assignment.category && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary">
                          <Tag className="size-3" /> {assignment.category}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <GraduationCap className="size-3" /> Grade {assignment.grade}
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="size-3" /> {assignment.subject}
                      </span>
                      <span className="text-muted-foreground">
                        Distributed {formatDate(assignment.distributedAt)}
                      </span>
                      {assignment.dueDate && (() => {
                        const now = new Date();
                        const due = new Date(assignment.dueDate);
                        const diffMs = due.getTime() - now.getTime();
                        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                        const isOverdue = diffDays < 0;
                        const isDueSoon = diffDays >= 0 && diffDays <= 3;

                        return (
                          <span className={`flex items-center gap-1 text-xs font-medium ${isOverdue ? "text-red-500" : isDueSoon ? "text-amber-500" : "text-muted-foreground"}`}>
                            {isOverdue ? (
                              <AlertTriangle className="size-3" />
                            ) : (
                              <Calendar className="size-3" />
                            )}
                            {isOverdue
                              ? `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) !== 1 ? "s" : ""}`
                              : diffDays === 0
                                ? "Due today"
                                : `${diffDays} day${diffDays !== 1 ? "s" : ""} remaining`}
                            <Clock className="size-3 ml-0.5" />
                            {due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        );
                      })()}
                      {assignment.closed && assignment.closedReason && (
                        <span className="flex items-center gap-1 text-xs font-medium text-red-500">
                          <Lock className="size-3" /> {assignment.closedReason}
                        </span>
                      )}
                    </CardDescription>
                    {assignment.description && (
                      <p className="text-xs text-muted-foreground mt-1">{assignment.description}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-semibold tabular-nums">
                      {assignmentSubmitted}<span className="text-muted-foreground font-normal">/{assignmentTotalStudents}</span>
                    </div>
                    <div className="flex items-center gap-2 justify-end">
                      <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            overallPct === 100 ? "bg-emerald-500" : overallPct >= 50 ? "bg-amber-500" : "bg-red-500"
                          }`}
                          style={{ width: `${overallPct}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">{overallPct}%</span>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <a
                        href={`/api/download-combined/${assignment.sharedFileId}/all`}
                        title={assignmentSubmitted === 0 ? "No submissions to download yet" : "Download all submissions as a zip"}
                        onClick={(e) => assignmentSubmitted === 0 && e.preventDefault()}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          className={`min-h-[36px] ${assignmentSubmitted === 0 ? "opacity-40" : ""}`}
                        >
                          <Download className="size-3.5" /> Download all
                        </Button>
                      </a>
                      <Button
                        variant={assignment.closed ? "outline" : "destructive"}
                        size="sm"
                        className="min-h-[36px]"
                        onClick={() => toggleClosed(assignment)}
                      >
                        {assignment.closed ? "Reopen" : "Close"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardHeader>

              <div className="px-6 pb-4 space-y-2">
                {assignment.streams.map((stream) => (
                  <StreamRow key={stream.streamKey} stream={stream} assignmentId={assignment.sharedFileId} />
                ))}

                {assignment.streams.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No streams configured for this subject.
                  </p>
                )}
              </div>
            </Card>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <ClipboardCheck className="size-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium mb-1">No assignments found for this filter</p>
            <p className="text-xs">Try selecting a different grade or subject.</p>
          </div>
        )}
      </div>
    </div>
  );
}
