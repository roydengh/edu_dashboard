import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const folders = pgTable("folders", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  parentId: text("parent_id"),
  grade: text("grade").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const files = pgTable("files", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  folderId: text("folder_id"),
  uploadedBy: text("uploaded_by"),
  description: text("description"),
  sharedFileId: text("shared_file_id"),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const sharedFiles = pgTable("shared_files", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  grade: text("grade").notNull(),
  subject: text("subject").notNull(),
  description: text("description"),
  tags: text("tags"),
  category: text("category"),
  dueDate: timestamp("due_date"),
  closed: boolean("closed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const downloadLogs = pgTable("download_logs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  fileId: text("file_id").notNull(),
  sessionId: text("session_id").notNull(),
  downloadedAt: timestamp("downloaded_at").notNull().$defaultFn(() => new Date()),
});

// One row per uploaded Submission (GLOSSARY.md): a student's work for an
// Assignment. A re-upload inserts a second row; closure counts distinct
// studentUsernames. Deletion is handled explicitly in the pipeline actions
// (matching the files/shared_files style of no declared cross-domain FKs).
export const submissions = pgTable("submissions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  assignmentId: text("assignment_id").notNull(),
  studentUsername: text("student_username").notNull(),
  fileId: text("file_id").notNull(),
  submittedAt: timestamp("submitted_at").notNull().$defaultFn(() => new Date()),
});

export const streams = pgTable("streams", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  key: text("key").notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull(),
  grade: text("grade").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const streamSubjects = pgTable("stream_subjects", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  streamId: text("stream_id").notNull().references(() => streams.id, { onDelete: "cascade" }),
  subjectName: text("subject_name").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const announcements = pgTable("announcements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  content: text("content").notNull(),
  teacherName: text("teacher_name"),
  targetGrade: text("target_grade"),
  priority: text("priority").notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const dismissedAnnouncements = pgTable("dismissed_announcements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  announcementId: text("announcement_id").notNull().references(() => announcements.id, { onDelete: "cascade" }),
  sessionId: text("session_id").notNull(),
  dismissedAt: timestamp("dismissed_at").notNull().$defaultFn(() => new Date()),
});

export const activityLogs = pgTable("activity_logs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  eventType: text("event_type").notNull(),
  userId: text("user_id"),
  userRole: text("user_role").notNull(),
  metadata: text("metadata").notNull(),
  timestamp: timestamp("timestamp").notNull().$defaultFn(() => new Date()),
  grade: text("grade"),
  stream: text("stream"),
});

export const chatRooms = pgTable("chat_rooms", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(),
  grade: text("grade"),
  stream: text("stream"),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const chatMessages = pgTable("chat_messages", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  roomId: text("room_id").notNull().references(() => chatRooms.id, { onDelete: "cascade" }),
  senderName: text("sender_name").notNull(),
  senderId: text("sender_id"),
  senderRole: text("sender_role").notNull(),
  content: text("content").notNull(),
  hasAttachment: boolean("has_attachment").notNull().default(false),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  isAnswered: boolean("is_answered").notNull().default(false),
  answeredAt: timestamp("answered_at"),
});

export const chatAttachments = pgTable("chat_attachments", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  messageId: text("message_id").notNull().references(() => chatMessages.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  filePath: text("file_path").notNull(),
  uploadedAt: timestamp("uploaded_at").notNull().$defaultFn(() => new Date()),
});

export const messageVotes = pgTable("message_votes", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  messageId: text("message_id").notNull().references(() => chatMessages.id, { onDelete: "cascade" }),
  voterId: text("voter_id").notNull(),
  voteType: text("vote_type").notNull(),
  votedAt: timestamp("voted_at").notNull().$defaultFn(() => new Date()),
});

export const students = pgTable("students", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  username: text("username").notNull().unique(),
  studentNumber: text("student_number").notNull().unique(),
  grade: text("grade").notNull(),
  stream: text("stream").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const studentSessions = pgTable("student_sessions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  sessionToken: text("session_token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const teachers = pgTable("teachers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const teacherSessions = pgTable("teacher_sessions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  teacherId: text("teacher_id").notNull().references(() => teachers.id, { onDelete: "cascade" }),
  sessionToken: text("session_token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const teacherFolders = pgTable("teacher_folders", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  parentId: text("parent_id"),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const teacherFiles = pgTable("teacher_files", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  folderId: text("folder_id"),
  description: text("description"),
  tags: text("tags"),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at").notNull().$defaultFn(() => new Date()),
});

export const performanceUploads = pgTable("performance_uploads", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  grade: text("grade").notNull(),
  stream: text("stream").notNull(),
  term: text("term").notNull(),
  overwrite: boolean("overwrite").notNull().default(false),
  studentCount: integer("student_count").notNull(),
  createdAt: timestamp("created_at").notNull().$defaultFn(() => new Date()),
});

export const performanceMarks = pgTable("performance_marks", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  uploadId: text("upload_id").notNull().references(() => performanceUploads.id, { onDelete: "cascade" }),
  studentUsername: text("student_username").notNull(),
  studentNumber: text("student_number").notNull(),
  subjectName: text("subject_name").notNull(),
  assignmentMark: integer("assignment_mark"),
  testMark: integer("test_mark"),
  examMark: integer("exam_mark"),
  subjectAverage: integer("subject_average"),
});
