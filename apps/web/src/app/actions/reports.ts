"use server";

import { teacherQuery } from "@/lib/identity";
import { getPerformanceData, type StudentPerformanceRow } from "./performance";
import { getStudents, type Student } from "./students";
import { getAchievementLevel } from "@/lib/report-utils";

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
  subjects: SubjectReportEntry[];
  overallAverage: number | null;
  overallAchievementLevel: number | null;
  generatedAt: string;
};

export const generateReportData = teacherQuery(
  async (
    _teacher,
    grade: string,
    stream: string,
    term: string,
    studentUsernames?: string[]
  ): Promise<{
    reports: StudentReport[];
    error?: string;
  }> => {
    const validGrades = ["10", "11", "12"];
    const validTerms = ["1", "2", "3", "4"];
    if (!validGrades.includes(grade)) return { reports: [], error: "Invalid grade" };
    if (!validTerms.includes(term)) return { reports: [], error: "Invalid term" };

    const [perfData, studentList] = await Promise.all([
      getPerformanceData(grade, stream, term),
      getStudents(grade, stream),
    ]);

    if (perfData.students.length === 0) {
      return { reports: [], error: "No performance data found for the selected grade, stream, and term" };
    }

    const studentMap = new Map<string, Student>();
    for (const s of studentList) {
      studentMap.set(s.username, s);
    }

    let filteredStudents: StudentPerformanceRow[] = perfData.students;
    if (studentUsernames && studentUsernames.length > 0) {
      const usernameSet = new Set(studentUsernames);
      filteredStudents = perfData.students.filter((s) => usernameSet.has(s.studentUsername));
      if (filteredStudents.length === 0) {
        return { reports: [], error: "No matching students found" };
      }
    }

    const generatedAt = new Date().toLocaleDateString("en-ZA", {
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
        subjects: subjectEntries,
        overallAverage: student.overallAverage,
        overallAchievementLevel: getAchievementLevel(student.overallAverage),
        generatedAt,
      };
    });

    return { reports };
  },
  { reports: [], error: "Unauthorized" },
);
