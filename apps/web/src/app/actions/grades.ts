"use server";

import { db } from "@my-better-t-app/db";
import { students, streams, streamSubjects } from "@my-better-t-app/db/schema";
import { eq, and } from "drizzle-orm";
import { teacherQuery } from "@/lib/identity";

export type GradeStatistics = {
  grade: string;
  studentCount: number;
  streamCount: number;
  streams: {
    id: string;
    key: string;
    name: string;
    icon: string;
    studentCount: number;
    subjects: string[];
  }[];
};

export const getGradeStatistics = teacherQuery(async (): Promise<GradeStatistics[]> => {
  const grades = ["10", "11", "12"];
  const result: GradeStatistics[] = [];

  for (const grade of grades) {
    const gradeStudents = await db
      .select()
      .from(students)
      .where(eq(students.grade, grade));

    const gradeStreams = await db
      .select()
      .from(streams)
      .where(eq(streams.grade, grade));

    const allSubjects = await db.select().from(streamSubjects);

    const streamsData = await Promise.all(
      gradeStreams.map(async (stream) => {
        const streamStudents = await db
          .select()
          .from(students)
          .where(and(eq(students.grade, grade), eq(students.stream, stream.key)));

        const subjects = allSubjects
          .filter((s) => s.streamId === stream.id)
          .map((s) => s.subjectName);

        return {
          id: stream.id,
          key: stream.key,
          name: stream.name,
          icon: stream.icon,
          studentCount: streamStudents.length,
          subjects,
        };
      })
    );

    result.push({
      grade,
      studentCount: gradeStudents.length,
      streamCount: gradeStreams.length,
      streams: streamsData,
    });
  }

  return result;
}, []);

export const getTotalStudentCount = teacherQuery(async (): Promise<number> => {
  const result = await db.select().from(students);
  return result.length;
}, 0);

export const getTotalStreamCount = teacherQuery(async (): Promise<number> => {
  const result = await db.select().from(streams);
  return result.length;
}, 0);

export const getActiveAnnouncementCount = teacherQuery(async (): Promise<number> => {
  const { getActiveAnnouncements } = await import("./announcements");
  const announcements = await getActiveAnnouncements();
  return announcements.length;
}, 0);
