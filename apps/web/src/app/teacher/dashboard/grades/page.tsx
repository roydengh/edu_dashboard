"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@my-better-t-app/ui/components/card";
import {
  GraduationCap,
  Users,
  FolderIcon,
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
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { getGradeStatistics, type GradeStatistics } from "@/app/actions/grades";

export default function GradesPage() {
  const router = useRouter();
  const [gradeStats, setGradeStats] = useState<GradeStatistics[]>([]);
  const [expandedGrades, setExpandedGrades] = useState<Set<string>>(new Set());

  useEffect(() => {
    getGradeStatistics().then(setGradeStats);
  }, []);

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

  const totalStudents = gradeStats.reduce((sum, g) => sum + g.studentCount, 0);
  const totalStreams = gradeStats.reduce((sum, g) => sum + g.streamCount, 0);

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="p-3 border rounded-none text-center">
          <p className="text-2xl font-bold">{totalStudents}</p>
          <p className="text-xs text-muted-foreground">Total Students</p>
        </div>
        <div className="p-3 border rounded-none text-center">
          <p className="text-2xl font-bold">{totalStreams}</p>
          <p className="text-xs text-muted-foreground">Total Streams</p>
        </div>
        {gradeStats.map((g) => (
          <div key={g.grade} className="p-3 border rounded-none text-center">
            <p className="text-2xl font-bold">{g.studentCount}</p>
            <p className="text-xs text-muted-foreground">Grade {g.grade}</p>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        {gradeStats.map((grade) => (
          <Card key={grade.grade}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => toggleGrade(grade.grade)}
                  className="flex items-center gap-2 flex-1 text-left"
                >
                  {expandedGrades.has(grade.grade) ? (
                    <ChevronDown className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-4 text-muted-foreground" />
                  )}
                  <GraduationCap className="size-5 text-rose-400" />
                  <CardTitle className="text-base">Grade {grade.grade}</CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {grade.studentCount} student{grade.studentCount !== 1 ? "s" : ""} &middot; {grade.streamCount} stream{grade.streamCount !== 1 ? "s" : ""}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/teacher/dashboard/students?grade=${grade.grade}` as any)}
                    className="min-h-[36px] text-xs"
                  >
                    <Users className="size-3" /> Students
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/teacher/dashboard/student-files?grade=${grade.grade}` as any)}
                    className="min-h-[36px] text-xs"
                  >
                    <FolderIcon className="size-3" /> Files
                  </Button>
                </div>
              </div>
            </CardHeader>

            {expandedGrades.has(grade.grade) && (
              <CardContent>
                {grade.streams.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    No streams configured.{" "}
                    <button
                      onClick={() => router.push("/teacher/dashboard/streams" as any)}
                      className="text-primary hover:underline"
                    >
                      Create streams
                    </button>
                  </p>
                ) : (
                  <div className="grid gap-2 mt-2">
                    {grade.streams.map((stream) => {
                      const Icon = ICON_MAP[stream.icon] ?? Beaker;
                      const iconColor = ICON_COLOR_MAP[stream.icon] ?? "text-emerald-400";
                      return (
                        <div
                          key={stream.id}
                          className="flex items-center justify-between p-3 border rounded-none hover:bg-accent/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <Icon className={`size-4 ${iconColor}`} />
                            <div>
                              <p className="font-medium text-sm">
                                Stream {stream.key} &mdash; {stream.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {stream.studentCount} student{stream.studentCount !== 1 ? "s" : ""}
                                {stream.subjects.length > 0 && (
                                  <> &middot; {stream.subjects.slice(0, 3).join(", ")}{stream.subjects.length > 3 ? "..." : ""}</>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => router.push(`/teacher/dashboard/student-files?grade=${grade.grade}&stream=${stream.key}` as any)}
                              className="min-h-[36px] text-xs"
                            >
                              <FolderIcon className="size-3" /> Files
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => router.push(`/teacher/dashboard/students?grade=${grade.grade}` as any)}
                              className="min-h-[36px] text-xs"
                            >
                              <Users className="size-3" /> View
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
