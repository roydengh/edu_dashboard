"use server";

import { db } from "@my-better-t-app/db";
import { announcements, dismissedAnnouncements } from "@my-better-t-app/db/schema";
import { eq, and, isNull, or, gt, lt, desc, not } from "drizzle-orm";
import { randomUUID } from "crypto";
import { teacherAction, getOrCreateDeviceSessionId } from "@/lib/identity";
import { logActivity } from "@/lib/activity-log";

export type Announcement = {
  id: string;
  title: string;
  content: string;
  teacherName: string | null;
  targetGrade: string | null;
  priority: string;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateAnnouncementData = {
  title: string;
  content: string;
  teacherName: string;
  targetGrade: string | null;
  priority: string;
  expiresAt: Date | null;
};

export type UpdateAnnouncementData = {
  title: string;
  content: string;
  teacherName: string;
  targetGrade: string | null;
  priority: string;
  expiresAt: Date | null;
};

export async function getAnnouncements(grade?: string): Promise<Announcement[]> {
  const now = new Date();
  
  const conditions = [
    or(isNull(announcements.expiresAt), gt(announcements.expiresAt, now)),
  ];

  if (grade) {
    conditions.push(or(eq(announcements.targetGrade, grade), isNull(announcements.targetGrade)));
  } else {
    conditions.push(isNull(announcements.targetGrade));
  }

  const allAnnouncements = await db
    .select()
    .from(announcements)
    .where(and(...conditions))
    .orderBy(desc(announcements.createdAt));

  const sessionId = await getOrCreateDeviceSessionId();

  const dismissedIds = await db
    .select({ announcementId: dismissedAnnouncements.announcementId })
    .from(dismissedAnnouncements)
    .where(eq(dismissedAnnouncements.sessionId, sessionId));

  const dismissedSet = new Set(dismissedIds.map((d) => d.announcementId));

  return allAnnouncements.filter((a) => !dismissedSet.has(a.id));
}

export async function getAllAnnouncements(): Promise<Announcement[]> {
  return db.select().from(announcements).orderBy(announcements.createdAt);
}

export const createAnnouncement = teacherAction(async (_teacher, data: CreateAnnouncementData) => {
  if (!data.teacherName?.trim()) {
    return { success: false, error: "Teacher name is required" };
  }

  const id = randomUUID();
  await db.insert(announcements).values({
    id,
    title: data.title,
    content: data.content,
    teacherName: data.teacherName.trim(),
    targetGrade: data.targetGrade,
    priority: data.priority,
    expiresAt: data.expiresAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await logActivity("announcement_created", {
    metadata: {
      announcementId: id,
      announcementTitle: data.title,
      targetGrade: data.targetGrade,
      priority: data.priority,
    },
    grade: data.targetGrade,
  });

  return { success: true, id };
});

export const updateAnnouncement = teacherAction(async (_teacher, id: string, data: UpdateAnnouncementData) => {
  if (!data.teacherName?.trim()) {
    return { success: false, error: "Teacher name is required" };
  }

  await db
    .update(announcements)
    .set({
      title: data.title,
      content: data.content,
      teacherName: data.teacherName.trim(),
      targetGrade: data.targetGrade,
      priority: data.priority,
      expiresAt: data.expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(announcements.id, id));

  await logActivity("announcement_updated", {
    metadata: {
      announcementId: id,
      announcementTitle: data.title,
      targetGrade: data.targetGrade,
      priority: data.priority,
    },
    grade: data.targetGrade,
  });

  return { success: true };
});

export const deleteAnnouncement = teacherAction(async (_teacher, id: string) => {
  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, id));
  if (!announcement) return { success: false, error: "Announcement not found" };

  await db.delete(announcements).where(eq(announcements.id, id));

  await logActivity("announcement_deleted", {
    metadata: {
      announcementId: id,
      announcementTitle: announcement.title,
      targetGrade: announcement.targetGrade,
      priority: announcement.priority,
    },
    grade: announcement.targetGrade,
  });

  return { success: true };
});

export async function dismissAnnouncement(announcementId: string) {
  const sessionId = await getOrCreateDeviceSessionId();

  const existing = await db
    .select()
    .from(dismissedAnnouncements)
    .where(
      and(
        eq(dismissedAnnouncements.announcementId, announcementId),
        eq(dismissedAnnouncements.sessionId, sessionId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return { success: true, sessionId };
  }

  await db.insert(dismissedAnnouncements).values({
    id: randomUUID(),
    announcementId,
    sessionId,
    dismissedAt: new Date(),
  });

  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId));
  if (announcement) {
    await logActivity("announcement_dismissed", {
      userRole: "student",
      userId: sessionId,
      metadata: {
        announcementId,
        announcementTitle: announcement.title,
      },
      grade: announcement.targetGrade,
    });
  }

  return { success: true, sessionId };
}

export async function getActiveAnnouncements(): Promise<Announcement[]> {
  const now = new Date();
  return db
    .select()
    .from(announcements)
    .where(or(isNull(announcements.expiresAt), gt(announcements.expiresAt, now)))
    .orderBy(desc(announcements.createdAt));
}

export async function getArchivedAnnouncements(): Promise<Announcement[]> {
  const now = new Date();
  return db
    .select()
    .from(announcements)
    .where(and(lt(announcements.expiresAt, now), not(isNull(announcements.expiresAt))))
    .orderBy(desc(announcements.expiresAt));
}

export const restoreAnnouncement = teacherAction(async (_teacher, id: string, newExpiryDate: Date) => {
  await db
    .update(announcements)
    .set({ expiresAt: newExpiryDate, updatedAt: new Date() })
    .where(eq(announcements.id, id));

  return { success: true };
});

export async function getAnnouncementById(id: string): Promise<Announcement | null> {
  const result = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1);
  return result[0] || null;
}
