"use server";

import { desc, and, eq, gte, lte, sql, or, inArray } from "drizzle-orm";
import { db } from "@my-better-t-app/db";
import { activityLogs } from "@my-better-t-app/db/schema";
import { randomUUID } from "crypto";
import { teacherQuery, currentIdentity } from "@/lib/identity";
import type { EventType, UserRole, ActivityLog, ActivityMetadata } from "@/lib/activity-utils";

export interface ActivityFilters {
  eventTypes?: EventType[];
  grades?: string[];
  streams?: string[];
  userRoles?: UserRole[];
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  limit?: number;
  offset?: number;
  grade?: string | null;
  stream?: string | null;
}

export interface LogActivityOptions {
  userRole?: UserRole;
  userId?: string | null;
  metadata?: ActivityMetadata;
  grade?: string | null;
  stream?: string | null;
}

/**
 * Writes one activity event. Attribution (role + userId) comes from the
 * identity context when the caller runs inside a teacherAction/teacherQuery
 * wrapper, or from explicit options otherwise (student/device flows).
 * Logging never fails the calling action.
 */
export async function logActivity(eventType: EventType, options: LogActivityOptions = {}) {
  try {
    const identity = currentIdentity();
    const userRole: UserRole =
      options.userRole ?? (identity?.kind === "teacher" ? "teacher" : "student");
    const userId =
      options.userId ??
      (identity?.kind === "teacher" ? identity.teacher.username : identity?.student.username ?? null);

    await db.insert(activityLogs).values({
      id: randomUUID(),
      eventType,
      userId,
      userRole,
      metadata: JSON.stringify(options.metadata ?? {}),
      timestamp: new Date(),
      grade: options.grade ?? null,
      stream: options.stream ?? null,
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}

export const getActivityLogs = teacherQuery(
  async (_teacher, filters: ActivityFilters = {}): Promise<ActivityLog[]> => {
    const conditions = [];

    if (filters.eventTypes && filters.eventTypes.length > 0) {
      conditions.push(inArray(activityLogs.eventType, filters.eventTypes));
    }

    if (filters.grades && filters.grades.length > 0) {
      conditions.push(inArray(activityLogs.grade, filters.grades));
    }

    if (filters.streams && filters.streams.length > 0) {
      conditions.push(inArray(activityLogs.stream, filters.streams));
    }

    if (filters.userRoles && filters.userRoles.length > 0) {
      conditions.push(inArray(activityLogs.userRole, filters.userRoles));
    }

    if (filters.userId) {
      conditions.push(eq(activityLogs.userId, filters.userId));
    }

    if (filters.grade) {
      conditions.push(eq(activityLogs.grade, filters.grade));
    }

    if (filters.stream) {
      conditions.push(eq(activityLogs.stream, filters.stream));
    }

    if (filters.startDate) {
      conditions.push(gte(activityLogs.timestamp, filters.startDate));
    }

    if (filters.endDate) {
      conditions.push(lte(activityLogs.timestamp, filters.endDate));
    }

    const query = db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.timestamp));

    if (conditions.length > 0) {
      query.where(and(...conditions));
    }

    if (filters.limit) {
      query.limit(filters.limit);
    }

    if (filters.offset) {
      query.offset(filters.offset);
    }

    return (await query) as ActivityLog[];
  },
  [],
);

export const getActivitySummary = teacherQuery(
  async (_teacher, grade?: string | null, stream?: string | null) => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const conditions = [];

    if (grade) {
      conditions.push(eq(activityLogs.grade, grade));
    }

    if (stream) {
      conditions.push(eq(activityLogs.stream, stream));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [
      todaySubmissions,
      weekSubmissions,
      monthSubmissions,
      todayDownloads,
      weekDownloads,
      monthDownloads,
      todayUploads,
      weekUploads,
      monthUploads,
      totalActivities,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "submission"), gte(activityLogs.timestamp, startOfDay), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "submission"), gte(activityLogs.timestamp, startOfWeek), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "submission"), gte(activityLogs.timestamp, startOfMonth), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "download"), gte(activityLogs.timestamp, startOfDay), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "download"), gte(activityLogs.timestamp, startOfWeek), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "download"), gte(activityLogs.timestamp, startOfMonth), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "upload"), gte(activityLogs.timestamp, startOfDay), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "upload"), gte(activityLogs.timestamp, startOfWeek), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(and(eq(activityLogs.eventType, "upload"), gte(activityLogs.timestamp, startOfMonth), whereClause)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(activityLogs)
        .where(whereClause),
    ]);

    const activeStudents = await db
      .select({ distinctStudents: sql<number>`count(distinct ${activityLogs.userId})` })
      .from(activityLogs)
      .where(and(eq(activityLogs.userRole, "student"), gte(activityLogs.timestamp, startOfDay), whereClause));

    return {
      submissions: {
        today: todaySubmissions[0]?.count || 0,
        week: weekSubmissions[0]?.count || 0,
        month: monthSubmissions[0]?.count || 0,
      },
      downloads: {
        today: todayDownloads[0]?.count || 0,
        week: weekDownloads[0]?.count || 0,
        month: monthDownloads[0]?.count || 0,
      },
      uploads: {
        today: todayUploads[0]?.count || 0,
        week: weekUploads[0]?.count || 0,
        month: monthUploads[0]?.count || 0,
      },
      activeStudentsToday: activeStudents[0]?.distinctStudents || 0,
      totalActivities: totalActivities[0]?.count || 0,
    };
  },
  null,
);

export async function getRecentActivities(limit: number = 10, grade?: string | null, stream?: string | null) {
  return getActivityLogs({ limit, grade, stream });
}
