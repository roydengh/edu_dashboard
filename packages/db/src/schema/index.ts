import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const folders = sqliteTable("folders", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  parentId: text("parent_id"),
  grade: text("grade").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const files = sqliteTable("files", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  folderId: text("folder_id"),
  uploadedBy: text("uploaded_by"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const downloadLogs = sqliteTable("download_logs", {
  id: text("id").primaryKey(),
  fileId: text("file_id").notNull(),
  sessionId: text("session_id").notNull(),
  downloadedAt: integer("downloaded_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const streams = sqliteTable("streams", {
  id: text("id").primaryKey(),
  key: text("key").notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull(),
  grade: text("grade").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const streamSubjects = sqliteTable("stream_subjects", {
  id: text("id").primaryKey(),
  streamId: text("stream_id").notNull().references(() => streams.id, { onDelete: "cascade" }),
  subjectName: text("subject_name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const announcements = sqliteTable("announcements", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  teacherName: text("teacher_name"),
  targetGrade: text("target_grade"),
  priority: text("priority").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const dismissedAnnouncements = sqliteTable("dismissed_announcements", {
  id: text("id").primaryKey(),
  announcementId: text("announcement_id").notNull().references(() => announcements.id, { onDelete: "cascade" }),
  sessionId: text("session_id").notNull(),
  dismissedAt: integer("dismissed_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const activityLogs = sqliteTable("activity_logs", {
  id: text("id").primaryKey(),
  eventType: text("event_type").notNull(),
  userId: text("user_id"),
  userRole: text("user_role").notNull(),
  metadata: text("metadata").notNull(),
  timestamp: integer("timestamp", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  grade: text("grade"),
  stream: text("stream"),
});
