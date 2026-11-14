"use server";

import { db } from "@my-better-t-app/db";
import { students, streams, streamSubjects, announcements } from "@my-better-t-app/db/schema";
import { gt, isNull, or, sql } from "drizzle-orm";
import { teacherQuery } from "@/lib/identity";
import { buildGradeStatistics, type GradeStatistics } from "@/lib/academic";

// Thin teacher RPCs over lib/academic: the assembly is the pure
// buildGradeStatistics; every table is fetched at most once.

export const getGradeStatistics = teacherQuery(async (): Promise<GradeStatistics[]> => {
  const [studentRows, streamRows, subjectRows] = await Promise.all([
    db.select({ grade: students.grade, stream: students.stream }).from(students),
    db
      .select({ id: streams.id, key: streams.key, name: streams.name, icon: streams.icon, grade: streams.grade })
      .from(streams),
    db.select({ streamId: streamSubjects.streamId, subjectName: streamSubjects.subjectName }).from(streamSubjects),
  ]);

  return buildGradeStatistics(studentRows, streamRows, subjectRows);
}, []);

export const getTotalStudentCount = teacherQuery(async (): Promise<number> => {
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(students);
  return Number(row?.count ?? 0);
}, 0);

export const getTotalStreamCount = teacherQuery(async (): Promise<number> => {
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(streams);
  return Number(row?.count ?? 0);
}, 0);

// "Active" mirrors getActiveAnnouncements: no expiry, or not yet expired.
export const getActiveAnnouncementCount = teacherQuery(async (): Promise<number> => {
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(announcements)
    .where(or(isNull(announcements.expiresAt), gt(announcements.expiresAt, new Date())));
  return Number(row?.count ?? 0);
}, 0);
