"use server";

import { db } from "@my-better-t-app/db";
import { performanceUploads, performanceMarks } from "@my-better-t-app/db/schema";
import { eq, and, inArray, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { teacherAction, teacherQuery } from "@/lib/identity";
import { logActivity } from "@/lib/activity-log";
import { getStreams } from "./streams";
import { SUBJECTS } from "./subjects";

export type PerformanceMark = {
  id: string;
  uploadId: string;
  studentUsername: string;
  studentNumber: string;
  subjectName: string;
  assignmentMark: number | null;
  testMark: number | null;
  examMark: number | null;
  subjectAverage: number | null;
};

export type PerformanceUpload = {
  id: string;
  grade: string;
  stream: string;
  term: string;
  overwrite: boolean;
  studentCount: number;
  createdAt: Date;
};

export type StudentPerformanceRow = {
  studentUsername: string;
  studentNumber: string;
  subjects: {
    subjectName: string;
    assignmentMark: number | null;
    testMark: number | null;
    examMark: number | null;
    subjectAverage: number | null;
  }[];
  overallAverage: number | null;
};

export type SubjectClassAverage = {
  subjectName: string;
  classAverage: number | null;
  studentCount: number;
};

function calculateAverage(assignment: number | null, test: number | null, exam: number | null): number | null {
  const marks = [assignment, test, exam].filter((m): m is number => m !== null);
  if (marks.length === 0) return null;
  return Math.round(marks.reduce((a, b) => a + b, 0) / marks.length);
}

export const uploadPerformanceCSV = teacherAction(
  async (_teacher, csvText: string, grade: string, stream: string, term: string, overwrite: boolean) => {
    const validGrades = ["10", "11", "12"];
    const validTerms = ["1", "2", "3", "4"];
    if (!validGrades.includes(grade)) return { success: false, error: "Invalid grade" };
    if (!validTerms.includes(term)) return { success: false, error: "Invalid term" };

    const allStreams = await getStreams(grade);
    const streamExists = allStreams.some((s) => s.key === stream);
    if (!streamExists) return { success: false, error: `Stream "${stream}" does not exist for Grade ${grade}` };

    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) return { success: false, error: "CSV file is empty or has no data rows" };

    const header = lines[0].split(",").map((p) => p.trim());
    if (header.length < 3) return { success: false, error: "CSV must have at least username, studentNumber, and one subject column" };

    if (header[0].toLowerCase() !== "username" || header[1].toLowerCase() !== "studentnumber") {
      return { success: false, error: "CSV must start with username,studentNumber columns" };
    }

    const subjectColumns: { subjectName: string; type: "Assignment" | "Test" | "Exam" }[] = [];
    const seenSubjects = new Set<string>();
    const errors: string[] = [];

    for (let i = 2; i < header.length; i++) {
      const col = header[i];
      const match = col.match(/^(.+?)_(Assignment|Test|Exam)$/);
      if (!match) {
        errors.push(`Column "${col}" does not match pattern Subject_Assignment/Test/Exam`);
        continue;
      }
      const subjectName = match[1];
      const type = match[2] as "Assignment" | "Test" | "Exam";

      if (!SUBJECTS.includes(subjectName)) {
        errors.push(`Subject "${subjectName}" is not in the valid subjects list`);
        continue;
      }

      subjectColumns.push({ subjectName, type });
      seenSubjects.add(subjectName);
    }

    const subjects = Array.from(seenSubjects);
    if (subjects.length === 0) {
      return { success: false, error: "No valid subject columns found in CSV headers" };
    }

    const uploadId = randomUUID();
    const markRows: {
      id: string;
      uploadId: string;
      studentUsername: string;
      studentNumber: string;
      subjectName: string;
      assignmentMark: number | null;
      testMark: number | null;
      examMark: number | null;
      subjectAverage: number | null;
    }[] = [];

    const studentMarks: Record<string, Record<string, { assignment: number | null; test: number | null; exam: number | null }>> = {};

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = line.split(",").map((p) => p.trim());
      if (parts.length < header.length) {
        errors.push(`Row ${i + 1}: Expected ${header.length} columns, got ${parts.length}`);
        continue;
      }

      const username = parts[0];
      const studentNumber = parts[1];

      if (!username || !studentNumber) {
        errors.push(`Row ${i + 1}: username and studentNumber are required`);
        continue;
      }

      const key = `${username}|${studentNumber}`;
      if (!studentMarks[key]) {
        studentMarks[key] = {};
      }

      for (const col of subjectColumns) {
        const colIndex = header.indexOf(`${col.subjectName}_${col.type}`);
        if (colIndex === -1) continue;

        const rawValue = parts[colIndex];
        if (!rawValue || rawValue.trim() === "") continue;

        const mark = parseInt(rawValue, 10);
        if (isNaN(mark) || mark < 0 || mark > 100) {
          errors.push(`Row ${i + 1}, ${col.subjectName}_${col.type}: mark must be 0-100, got "${rawValue}"`);
          continue;
        }

        if (!studentMarks[key][col.subjectName]) {
          studentMarks[key][col.subjectName] = { assignment: null, test: null, exam: null };
        }
        studentMarks[key][col.subjectName][col.type.toLowerCase() as "assignment" | "test" | "exam"] = mark;
      }
    }

    let studentCount = 0;
    for (const [key, subjectData] of Object.entries(studentMarks)) {
      const [username, studentNumber] = key.split("|");
      studentCount++;

      for (const [subjectName, marks] of Object.entries(subjectData)) {
        const avg = calculateAverage(marks.assignment, marks.test, marks.exam);
        markRows.push({
          id: randomUUID(),
          uploadId,
          studentUsername: username,
          studentNumber,
          subjectName,
          assignmentMark: marks.assignment,
          testMark: marks.test,
          examMark: marks.exam,
          subjectAverage: avg,
        });
      }
    }

    await db.transaction(async (tx) => {
      if (overwrite) {
        const existingUploads = await tx
          .select({ id: performanceUploads.id })
          .from(performanceUploads)
          .where(
            and(
              eq(performanceUploads.grade, grade),
              eq(performanceUploads.stream, stream),
              eq(performanceUploads.term, term)
            )
          );

        for (const upload of existingUploads) {
          await tx.delete(performanceUploads).where(eq(performanceUploads.id, upload.id));
        }
      }

      await tx.insert(performanceUploads).values({
        id: uploadId,
        grade,
        stream,
        term,
        overwrite,
        studentCount,
        createdAt: new Date(),
      });

      if (markRows.length > 0) {
        await tx.insert(performanceMarks).values(markRows);
      }
    });

    await logActivity("performance_upload", {
      metadata: {
        uploadId,
        streamKey: stream,
        term,
        studentCount,
        subjectCount: subjects.length,
        errorCount: errors.length,
      },
      grade,
      stream,
    });

    return {
      success: true,
      uploadId,
      studentCount,
      subjectCount: subjects.length,
      subjects,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
);

export const getPerformanceData = teacherQuery(
  async (_teacher, grade: string, stream: string, term: string): Promise<{
    students: StudentPerformanceRow[];
    subjects: string[];
    upload: PerformanceUpload | null;
  }> => {
    const uploads = await db
    .select()
    .from(performanceUploads)
    .where(
      and(
        eq(performanceUploads.grade, grade),
        eq(performanceUploads.stream, stream),
        eq(performanceUploads.term, term)
      )
    )
    .orderBy(desc(performanceUploads.createdAt));

  if (uploads.length === 0) return { students: [], subjects: [], upload: null };

  const latestUpload = uploads[0];
  const uploadIds = uploads.map((u) => u.id);

  const allMarks = await db
    .select()
    .from(performanceMarks)
    .where(inArray(performanceMarks.uploadId, uploadIds)) as PerformanceMark[];

  const subjectSet = new Set<string>();
  for (const m of allMarks) subjectSet.add(m.subjectName);
  const subjects = Array.from(subjectSet).sort();

  const studentMap = new Map<string, StudentPerformanceRow>();
  for (const mark of allMarks) {
    const key = `${mark.studentUsername}|${mark.studentNumber}`;
    if (!studentMap.has(key)) {
      studentMap.set(key, {
        studentUsername: mark.studentUsername,
        studentNumber: mark.studentNumber,
        subjects: [],
        overallAverage: null,
      });
    }
    const student = studentMap.get(key)!;
    student.subjects.push({
      subjectName: mark.subjectName,
      assignmentMark: mark.assignmentMark,
      testMark: mark.testMark,
      examMark: mark.examMark,
      subjectAverage: mark.subjectAverage,
    });
  }

  const students = Array.from(studentMap.values());
  for (const student of students) {
    const avgs = student.subjects.map((s) => s.subjectAverage).filter((a): a is number => a !== null);
    student.overallAverage = avgs.length > 0 ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null;
  }

  return {
    students,
    subjects,
    upload: latestUpload as PerformanceUpload,
  };
  },
  { students: [], subjects: [], upload: null },
);

export const getSubjectAverages = teacherQuery(
  async (_teacher, grade: string, stream: string, term: string): Promise<SubjectClassAverage[]> => {
    const uploads = await db
    .select({ id: performanceUploads.id })
    .from(performanceUploads)
    .where(
      and(
        eq(performanceUploads.grade, grade),
        eq(performanceUploads.stream, stream),
        eq(performanceUploads.term, term)
      )
    );

  if (uploads.length === 0) return [];

  const uploadIds = uploads.map((u) => u.id);
  const allMarks = await db
    .select()
    .from(performanceMarks)
    .where(inArray(performanceMarks.uploadId, uploadIds)) as PerformanceMark[];

  const bySubject = new Map<string, number[]>();
  for (const m of allMarks) {
    if (m.subjectAverage !== null) {
      const list = bySubject.get(m.subjectName) ?? [];
      list.push(m.subjectAverage);
      bySubject.set(m.subjectName, list);
    }
  }

  const result: SubjectClassAverage[] = [];
  for (const [subjectName, avgs] of bySubject) {
    result.push({
      subjectName,
      classAverage: avgs.length > 0 ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null,
      studentCount: avgs.length,
    });
  }

  return result.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  },
  [],
);

export const getAnalyticsData = teacherQuery(
  async (_teacher, grade: string, stream: string, term: string): Promise<{
    subjectAverages: SubjectClassAverage[];
    students: StudentPerformanceRow[];
  }> => {
    const [averages, data] = await Promise.all([
      getSubjectAverages(grade, stream, term),
      getPerformanceData(grade, stream, term),
    ]);

    return {
      subjectAverages: averages,
      students: data.students,
    };
  },
  { subjectAverages: [], students: [] },
);

export const getCSVTemplate = teacherQuery(async (_teacher, grade: string, stream: string): Promise<string> => {
  const allStreams = await getStreams(grade);
  const targetStream = allStreams.find((s) => s.key === stream);
  if (!targetStream || targetStream.subjects.length === 0) return "";

  const columns = ["username", "studentNumber"];
  for (const subject of targetStream.subjects.sort()) {
    columns.push(`${subject}_Assignment`);
    columns.push(`${subject}_Test`);
    columns.push(`${subject}_Exam`);
  }

  return columns.join(",");
}, "");

export const getUploadHistory = teacherQuery(
  async (_teacher, grade?: string, stream?: string, term?: string): Promise<PerformanceUpload[]> => {
    let query = db.select().from(performanceUploads).orderBy(desc(performanceUploads.createdAt)).$dynamic();

    const conditions = [];
    if (grade) conditions.push(eq(performanceUploads.grade, grade));
    if (stream) conditions.push(eq(performanceUploads.stream, stream));
    if (term) conditions.push(eq(performanceUploads.term, term));

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    return query.limit(50) as Promise<PerformanceUpload[]>;
  },
  [],
);
