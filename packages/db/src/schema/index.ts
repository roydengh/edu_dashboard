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
  description: text("description"),
  sharedFileId: text("shared_file_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const sharedFiles = sqliteTable("shared_files", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  description: text("description"),
  tags: text("tags"),
  category: text("category"),
  dueDate: integer("due_date", { mode: "timestamp" }),
  referenceCount: integer("reference_count").notNull().default(0),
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

// Chat system tables
export const chatRooms = sqliteTable("chat_rooms", {
  id: text("id").primaryKey(),
  type: text("type").notNull(), // 'student_chat' or 'teacher_qa'
  grade: text("grade"),
  stream: text("stream"),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: text("id").primaryKey(),
  roomId: text("room_id").notNull().references(() => chatRooms.id, { onDelete: "cascade" }),
  senderName: text("sender_name").notNull(),
  senderId: text("sender_id"), // session ID for students, teacher ID for teachers
  senderRole: text("sender_role").notNull(), // 'student' or 'teacher'
  content: text("content").notNull(),
  hasAttachment: integer("has_attachment", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  isAnswered: integer("is_answered", { mode: "boolean" }).notNull().default(false),
  answeredAt: integer("answered_at", { mode: "timestamp" }),
});

export const chatAttachments = sqliteTable("chat_attachments", {
  id: text("id").primaryKey(),
  messageId: text("message_id").notNull().references(() => chatMessages.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  filePath: text("file_path").notNull(),
  uploadedAt: integer("uploaded_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const messageVotes = sqliteTable("message_votes", {
  id: text("id").primaryKey(),
  messageId: text("message_id").notNull().references(() => chatMessages.id, { onDelete: "cascade" }),
  voterId: text("voter_id").notNull(), // session ID
  voteType: text("vote_type").notNull(), // 'upvote'
  votedAt: integer("voted_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  studentNumber: text("student_number").notNull().unique(),
  grade: text("grade").notNull(),
  stream: text("stream").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const studentSessions = sqliteTable("student_sessions", {
  id: text("id").primaryKey(),
  studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  sessionToken: text("session_token").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const teacherFolders = sqliteTable("teacher_folders", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  parentId: text("parent_id"),
  description: text("description"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const teacherFiles = sqliteTable("teacher_files", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  folderId: text("folder_id"),
  description: text("description"),
  tags: text("tags"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const performanceUploads = sqliteTable("performance_uploads", {
  id: text("id").primaryKey(),
  grade: text("grade").notNull(),
  stream: text("stream").notNull(),
  term: text("term").notNull(),
  overwrite: integer("overwrite", { mode: "boolean" }).notNull().default(false),
  studentCount: integer("student_count").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const performanceMarks = sqliteTable("performance_marks", {
  id: text("id").primaryKey(),
  uploadId: text("upload_id").notNull().references(() => performanceUploads.id, { onDelete: "cascade" }),
  studentUsername: text("student_username").notNull(),
  studentNumber: text("student_number").notNull(),
  subjectName: text("subject_name").notNull(),
  assignmentMark: integer("assignment_mark"),
  testMark: integer("test_mark"),
  examMark: integer("exam_mark"),
  subjectAverage: integer("subject_average"),
});
