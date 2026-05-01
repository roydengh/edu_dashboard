"use server";

import { db } from "@my-better-t-app/db";
import { students } from "@my-better-t-app/db/schema";
import { eq, and, or, like } from "drizzle-orm";
import { randomUUID } from "crypto";
import { checkTeacherAuth } from "@/app/actions/auth";
import { logActivity } from "./activity";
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

export async function importStudentsFromCSV(csvText: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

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

  await logActivity("student_import", "teacher", "Teacher", {
    imported,
    skipped,
    errorCount: errors.length,
  });

  return { success: true, imported, skipped, errors };
}

export async function createStudent(
  username: string,
  studentNumber: string,
  grade: string,
  stream: string
) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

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

  await logActivity("student_created", "teacher", "Teacher", {
    studentId: id,
    username: username.trim(),
  }, grade, stream);

  return { success: true, id };
}

export async function getStudents(grade?: string, stream?: string): Promise<Student[]> {
  if (!(await checkTeacherAuth())) return [];

  let query = db.select().from(students).$dynamic();

  const conditions = [];
  if (grade) conditions.push(eq(students.grade, grade));
  if (stream) conditions.push(eq(students.stream, stream));

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  return query.orderBy(students.grade, students.stream, students.username) as Promise<Student[]>;
}

export async function updateStudent(
  id: string,
  updates: { grade?: string; stream?: string }
) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const student = await db.select().from(students).where(eq(students.id, id)).get();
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

  await logActivity("student_updated", "teacher", "Teacher", {
    studentId: id,
    oldGrade: student.grade,
    oldStream: student.stream,
    newGrade,
    newStream,
  });

  return { success: true };
}

export async function deleteStudent(id: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const student = await db.select().from(students).where(eq(students.id, id)).get();
  if (!student) return { success: false, error: "Student not found" };

  await db.delete(students).where(eq(students.id, id));

  await logActivity("student_deleted", "teacher", "Teacher", {
    studentId: id,
    username: student.username,
  });

  return { success: true };
}

export async function getStudentCountForStream(grade: string, streamKey: string): Promise<number> {
  const result = await db
    .select({ count: students.id })
    .from(students)
    .where(and(eq(students.grade, grade), eq(students.stream, streamKey)));
  return result.length;
}

export async function bulkDeleteStudents(studentIds: string[]) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  if (studentIds.length === 0) {
    return { success: false, error: "No students selected" };
  }

  for (const id of studentIds) {
    await db.delete(students).where(eq(students.id, id));
  }

  await logActivity("students_bulk_deleted", "teacher", "Teacher", {
    deletedCount: studentIds.length,
    studentIds,
  });

  return { success: true, deletedCount: studentIds.length };
}

export async function deleteStudentsByGrade(grade: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

  const validGrades = ["10", "11", "12"];
  if (!validGrades.includes(grade)) {
    return { success: false, error: "Invalid grade" };
  }

  const studentsToDelete = await db.select().from(students).where(eq(students.grade, grade));

  for (const student of studentsToDelete) {
    await db.delete(students).where(eq(students.id, student.id));
  }

  await logActivity("students_deleted_by_grade", "teacher", "Teacher", {
    deletedCount: studentsToDelete.length,
    grade,
  }, grade);

  return { success: true, deletedCount: studentsToDelete.length };
}

export async function deleteStudentsByStream(grade: string, stream: string) {
  if (!(await checkTeacherAuth())) return { success: false, error: "Unauthorized" };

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

  await logActivity("students_deleted_by_stream", "teacher", "Teacher", {
    deletedCount: studentsToDelete.length,
    grade,
    streamKey: stream,
  }, grade, stream);

  return { success: true, deletedCount: studentsToDelete.length };
}
