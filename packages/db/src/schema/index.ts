import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const folders = sqliteTable("folders", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  parentId: text("parent_id"),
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
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const streamSubjects = sqliteTable("stream_subjects", {
  id: text("id").primaryKey(),
<<<<<<< HEAD
  streamId: text("stream_id").notNull().references(() => streams.id, { onDelete: "cascade" }),
=======
  streamId: text("stream_id").notNull(),
>>>>>>> b1b7ecb (feat: update database configuration and add new migration for stream subjects)
  subjectName: text("subject_name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});
