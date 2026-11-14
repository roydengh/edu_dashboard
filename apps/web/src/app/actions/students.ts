"use server";

import { db } from "@my-better-t-app/db";
import { students } from "@my-better-t-app/db/schema";
import { eq, and, or, like } from "drizzle-orm";
import { randomUUID } from "crypto";
import { teacherAction, teacherQuery } from "@/lib/identity";
import { logActivity } from "@/lib/activity-log";
import { getStreams } from "./streams";

export type Student = {
  id: string;
  username: string;
  studentNumber: string;
  grade: string;
  stream: string;
  createdAt: Date;
  updatedAt: Date;
};

export const importStudentsFromCSV = teacherAction(async (_teacher, csvText: string) => {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return { success: false, error: "CSV file is empty or has no data rows" };
  }

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const expectedHeaders = ["username", "studentnumber", "grade", "stream"];
  if (JSON.stringify(header) !== JSON.stringify(expectedHeaders)) {
    return { success: false, error: `Invalid CSV headers. Expected: ${expectedHeaders.join(", ")}` };
  }

  const allStreams = await getStreams();
  const validGrades = ["10", "11", "12"];

  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(",").map((p) => p.trim());
    if (parts.length !== 4) {
      errors.push(`Row ${i + 1}: Expected 4 columns, got ${parts.length}`);
      continue;
    }

    const [username, studentNumber, grade, stream] = parts;

    if (!username || !studentNumber || !grade || !stream) {
      errors.push(`Row ${i + 1}: All fields are required`);
      continue;
    }

    if (!validGrades.includes(grade)) {
      errors.push(`Row ${i + 1}: Invalid grade "${grade}". Must be 10, 11, or 12`);
      continue;
    }

    const gradeStreams = allStreams.filter((s) => s.grade === grade);
    const streamExists = gradeStreams.some((s) => s.key === stream);
    if (!streamExists) {
      errors.push(`Row ${i + 1}: Stream "${stream}" does not exist for Grade ${grade}`);
      continue;
    }

    const existing = await db
      .select()
      .from(students)
      .where(or(eq(students.username, username), eq(students.studentNumber, studentNumber)))
      .limit(1);

    if (existing.length > 0) {
      skipped++;
      continue;
    }

    await db.insert(students).values({
      id: randomUUID(),
      username,
      studentNumber,
      grade,
      stream,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    imported++;
  }

  await logActivity("student_import", {
    metadata: {
      imported,
      skipped,
      errorCount: errors.length,
    },
  });

  return { success: true, imported, skipped, errors };
});

export const createStudent = teacherAction(
  async (_teacher, username: string, studentNumber: string, grade: string, stream: string) => {
    if (!username.trim() || !studentNumber.trim() || !grade || !stream) {
      return { success: false, error: "All fields are required" };
    }

    const validGrades = ["10", "11", "12"];
    if (!validGrades.includes(grade)) {
      return { success: false, error: "Invalid grade. Must be 10, 11, or 12" };
    }

    const allStreams = await getStreams(grade);
    const streamExists = allStreams.some((s) => s.key === stream);
    if (!streamExists) {
      return { success: false, error: `Stream "${stream}" does not exist for Grade ${grade}` };
    }

    const existingUsername = await db
      .select()
      .from(students)
      .where(eq(students.username, username.trim()))
      .limit(1);
    if (existingUsername.length > 0) {
      return { success: false, error: `Username "${username.trim()}" already exists` };
    }

    const existingNumber = await db
      .select()
      .from(students)
      .where(eq(students.studentNumber, studentNumber.trim()))
      .limit(1);
    if (existingNumber.length > 0) {
      return { success: false, error: `Student number "${studentNumber.trim()}" already exists` };
    }

    const id = randomUUID();
    await db.insert(students).values({
      id,
      username: username.trim(),
      studentNumber: studentNumber.trim(),
      grade,
      stream,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await logActivity("student_created", {
      metadata: {
        studentId: id,
        username: username.trim(),
      },
      grade,
      stream,
    });

    return { success: true, id };
  },
);

export const getStudents = teacherQuery(
  async (_teacher, grade?: string, stream?: string): Promise<Student[]> => {
    let query = db.select().from(students).$dynamic();

    const conditions = [];
    if (grade) conditions.push(eq(students.grade, grade));
    if (stream) conditions.push(eq(students.stream, stream));

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    return query.orderBy(students.grade, students.stream, students.username) as Promise<Student[]>;
  },
  [],
);

export const updateStudent = teacherAction(
  async (_teacher, id: string, updates: { grade?: string; stream?: string }) => {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    if (!student) return { success: false, error: "Student not found" };

    const newGrade = updates.grade || student.grade;
    const newStream = updates.stream || student.stream;

    const validGrades = ["10", "11", "12"];
    if (updates.grade && !validGrades.includes(updates.grade)) {
      return { success: false, error: "Invalid grade" };
    }

    const allStreams = await getStreams(newGrade);
    const streamExists = allStreams.some((s) => s.key === newStream);
    if (!streamExists) {
      return { success: false, error: `Stream "${newStream}" does not exist for Grade ${newGrade}` };
    }

    await db
      .update(students)
      .set({ grade: newGrade, stream: newStream, updatedAt: new Date() })
      .where(eq(students.id, id));

    await logActivity("student_updated", {
      metadata: {
        studentId: id,
        username: student.username,
        fromGrade: student.grade,
        fromStream: student.stream,
        toGrade: newGrade,
        toStream: newStream,
      },
    });

    return { success: true };
  },
);

export const deleteStudent = teacherAction(async (_teacher, id: string) => {
  const [student] = await db.select().from(students).where(eq(students.id, id));
  if (!student) return { success: false, error: "Student not found" };

  await db.delete(students).where(eq(students.id, id));

  await logActivity("student_deleted", {
    metadata: {
      studentId: id,
      username: student.username,
    },
  });

  return { success: true };
});

export async function getStudentCountForStream(grade: string, streamKey: string): Promise<number> {
  const result = await db
    .select({ count: students.id })
    .from(students)
    .where(and(eq(students.grade, grade), eq(students.stream, streamKey)));
  return result.length;
}

export const bulkDeleteStudents = teacherAction(async (_teacher, studentIds: string[]) => {
  if (studentIds.length === 0) {
    return { success: false, error: "No students selected" };
  }

  for (const id of studentIds) {
    await db.delete(students).where(eq(students.id, id));
  }

  await logActivity("students_bulk_deleted", {
    metadata: {
      deletedCount: studentIds.length,
      studentIds,
    },
  });

  return { success: true, deletedCount: studentIds.length };
});

export const deleteStudentsByGrade = teacherAction(async (_teacher, grade: string) => {
  const validGrades = ["10", "11", "12"];
  if (!validGrades.includes(grade)) {
    return { success: false, error: "Invalid grade" };
  }

  const studentsToDelete = await db.select().from(students).where(eq(students.grade, grade));

  for (const student of studentsToDelete) {
    await db.delete(students).where(eq(students.id, student.id));
  }

  await logActivity("students_deleted_by_grade", {
    metadata: {
      deletedCount: studentsToDelete.length,
    },
    grade,
  });

  return { success: true, deletedCount: studentsToDelete.length };
});

export const deleteStudentsByStream = teacherAction(async (_teacher, grade: string, stream: string) => {
  const validGrades = ["10", "11", "12"];
  if (!validGrades.includes(grade)) {
    return { success: false, error: "Invalid grade" };
  }

  const studentsToDelete = await db
    .select()
    .from(students)
    .where(and(eq(students.grade, grade), eq(students.stream, stream)));

  for (const student of studentsToDelete) {
    await db.delete(students).where(eq(students.id, student.id));
  }

  await logActivity("students_deleted_by_stream", {
    metadata: {
      deletedCount: studentsToDelete.length,
    },
    grade,
    stream,
  });

  return { success: true, deletedCount: studentsToDelete.length };
});
