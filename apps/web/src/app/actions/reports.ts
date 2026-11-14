"use server";

import { teacherQuery } from "@/lib/identity";
import { getPerformanceData } from "./performance";
import { buildStudentReports, type StudentReport } from "@/lib/report-utils";

export type { StudentReport, SubjectReportEntry } from "@/lib/report-utils";

export const generateReportData = teacherQuery(
  async (
    _teacher,
    grade: string,
    stream: string,
    term: string,
    studentUsernames?: string[],
  ): Promise<{ reports: StudentReport[]; error?: string }> => {
    const perfData = await getPerformanceData(grade, stream, term);
    return buildStudentReports(grade, stream, term, perfData, studentUsernames, new Date());
  },
  { reports: [], error: "Unauthorized" },
);
