import type { StudentPerformanceRow } from "@/app/actions/performance";
import { GRADES, TERMS } from "./academic";
import { SCHOOL, type SchoolDetails } from "./school";

export type AchievementLevel = {
  level: number;
  description: string;
  percentage: string;
};

export const ACHIEVEMENT_LEVELS: AchievementLevel[] = [
  { level: 1, description: "Not Achieved", percentage: "0-29%" },
  { level: 2, description: "Elementary Achievement", percentage: "30-39%" },
  { level: 3, description: "Moderate Achievement", percentage: "40-49%" },
  { level: 4, description: "Adequate Achievement", percentage: "50-59%" },
  { level: 5, description: "Substantial Achievement", percentage: "60-69%" },
  { level: 6, description: "Meritorious Achievement", percentage: "70-79%" },
  { level: 7, description: "Outstanding Achievement", percentage: "80-100%" },
];

export function getAchievementLevel(mark: number | null): number | null {
  if (mark === null) return null;
  if (mark >= 80) return 7;
  if (mark >= 70) return 6;
  if (mark >= 60) return 5;
  if (mark >= 50) return 4;
  if (mark >= 40) return 3;
  if (mark >= 30) return 2;
  return 1;
}

// ---------------------------------------------------------------------------
// Report card assembly (GLOSSARY.md — Report card). Everything the reports
// RPC does except the fetch: scope validation, student filtering, and the
// card itself. Plain data in, plain result out; `now` is injected so the
// generated date is testable. The stream's subject list drives the card —
// a student's extra subject rows never surface.
// ---------------------------------------------------------------------------

export type SubjectReportEntry = {
  subjectName: string;
  examMark: number | null;
  subjectAverage: number | null;
  achievementLevel: number | null;
};

export type StudentReport = {
  studentUsername: string;
  studentNumber: string;
  grade: string;
  stream: string;
  term: string;
  school: SchoolDetails;
  subjects: SubjectReportEntry[];
  overallAverage: number | null;
  overallAchievementLevel: number | null;
  generatedAt: string;
};

export function buildStudentReports(
  grade: string,
  stream: string,
  term: string,
  perfData: { students: StudentPerformanceRow[]; subjects: string[] },
  studentUsernames: string[] | undefined,
  now: Date,
): { reports: StudentReport[]; error?: string } {
  const validGrades = GRADES;
  const validTerms = TERMS;
  if (!validGrades.includes(grade)) return { reports: [], error: "Invalid grade" };
  if (!validTerms.includes(term)) return { reports: [], error: "Invalid term" };

  if (perfData.students.length === 0) {
    return { reports: [], error: "No performance data found for the selected grade, stream, and term" };
  }

  let filteredStudents: StudentPerformanceRow[] = perfData.students;
  if (studentUsernames && studentUsernames.length > 0) {
    const usernameSet = new Set(studentUsernames);
    filteredStudents = perfData.students.filter((s) => usernameSet.has(s.studentUsername));
    if (filteredStudents.length === 0) {
      return { reports: [], error: "No matching students found" };
    }
  }

  const generatedAt = now.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const reports: StudentReport[] = filteredStudents.map((student) => {
    const subjectEntries: SubjectReportEntry[] = perfData.subjects
      .map((subjectName) => {
        const s = student.subjects.find((sub) => sub.subjectName === subjectName);
        return {
          subjectName,
          examMark: s?.examMark ?? null,
          subjectAverage: s?.subjectAverage ?? null,
          achievementLevel: getAchievementLevel(s?.subjectAverage ?? null),
        };
      })
      .filter((entry) => student.subjects.some((s) => s.subjectName === entry.subjectName));

    return {
      studentUsername: student.studentUsername,
      studentNumber: student.studentNumber,
      grade,
      stream,
      term,
      school: SCHOOL,
      subjects: subjectEntries,
      overallAverage: student.overallAverage,
      overallAchievementLevel: getAchievementLevel(student.overallAverage),
      generatedAt,
    };
  });

  return { reports };
}
