export type EventType =
  | "submission"
  | "download"
  | "upload"
  | "folder_created"
  | "folder_deleted"
  | "file_deleted"
  | "announcement_created"
  | "announcement_updated"
  | "announcement_deleted"
  | "announcement_dismissed"
  | "teacher_login"
  | "teacher_created"
  | "student_login"
  | "stream_created"
  | "stream_deleted"
  | "stream_duplicated"
  | "stream_updated"
  | "subjects_copied"
  | "student_import"
  | "student_created"
  | "student_updated"
  | "student_deleted"
  | "students_bulk_deleted"
  | "students_deleted_by_grade"
  | "students_deleted_by_stream"
  | "teacher_folder_created"
  | "teacher_folder_deleted"
  | "teacher_file_uploaded"
  | "teacher_file_deleted"
  | "file_distributed"
  | "distributed_file_deleted"
  | "system"
  | "performance_upload"
  | "data_reset";

export type UserRole = "student" | "teacher" | "system";

export interface ActivityLog {
  id: string;
  eventType: EventType;
  userId: string | null;
  userRole: UserRole;
  metadata: string;
  timestamp: Date;
  grade: string | null;
  stream: string | null;
}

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

export interface ActivityMetadata {
  fileId?: string | null;
  fileName?: string | null;
  filePath?: string | null;
  folderId?: string | null;
  folderName?: string | null;
  parentId?: string | null;
  announcementId?: string | null;
  announcementTitle?: string | null;
  streamId?: string | null;
  streamKey?: string | null;
  streamName?: string | null;
  subjectName?: string | null;
  targetGrade?: string | null;
  grade?: string | null;
  sourceStreamId?: string | null;
  sourceStreamKey?: string | null;
  sourceStreamName?: string | null;
  newStreamId?: string | null;
  fromGrade?: string | null;
  toGrade?: string | null;
  priority?: string | null;
  details?: string | null;
  parentName?: string | null;
  studentId?: string | null;
  username?: string | null;
  imported?: number | null;
  skipped?: number | null;
  errorCount?: number | null;
  oldGrade?: string | null;
  oldStream?: string | null;
  newGrade?: string | null;
  newStream?: string | null;
  targetStreamId?: string | null;
  targetStreamKey?: string | null;
  targetStreamName?: string | null;
  subjectCount?: number | null;
  sharedFileId?: string | null;
  distributedCount?: number | null;
  targetStreamKeys?: string[] | null;
  subject?: string | null;
  deletedReferences?: number | null;
  oldName?: string | null;
  newName?: string | null;
  newIcon?: string | null;
  deletedCount?: number | null;
  studentIds?: string[] | null;
  uploadId?: string | null;
  studentCount?: number | null;
  term?: string | null;
}

export function parseMetadata(metadata: string): ActivityMetadata {
  try {
    return JSON.parse(metadata);
  } catch {
    return {};
  }
}

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return "just now";
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? "s" : ""} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours > 1 ? "s" : ""} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays} day${diffInDays > 1 ? "s" : ""} ago`;
  }

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInWeeks < 4) {
    return `${diffInWeeks} week${diffInWeeks > 1 ? "s" : ""} ago`;
  }

  return date.toLocaleDateString();
}

export function getEventTypeLabel(eventType: EventType): string {
  const labels: Record<EventType, string> = {
    submission: "Submission",
    download: "Download",
    upload: "Upload",
    folder_created: "Folder Created",
    folder_deleted: "Folder Deleted",
    file_deleted: "File Deleted",
    announcement_created: "Announcement Created",
    announcement_updated: "Announcement Updated",
    announcement_deleted: "Announcement Deleted",
    announcement_dismissed: "Announcement Dismissed",
    teacher_login: "Teacher Login",
    teacher_created: "Teacher Created",
    student_login: "Student Login",
    stream_created: "Stream Created",
    stream_deleted: "Stream Deleted",
    stream_duplicated: "Stream Duplicated",
    stream_updated: "Stream Updated",
    subjects_copied: "Subjects Copied",
    student_import: "Student Import",
    student_created: "Student Created",
    student_updated: "Student Updated",
    student_deleted: "Student Deleted",
    students_bulk_deleted: "Students Bulk Deleted",
    students_deleted_by_grade: "Students Deleted by Grade",
    students_deleted_by_stream: "Students Deleted by Stream",
    teacher_folder_created: "Teacher Folder Created",
    teacher_folder_deleted: "Teacher Folder Deleted",
    teacher_file_uploaded: "Teacher File Uploaded",
    teacher_file_deleted: "Teacher File Deleted",
    file_distributed: "File Distributed",
    distributed_file_deleted: "Distributed File Deleted",
    system: "System",
    performance_upload: "Performance Upload",
    data_reset: "Data Reset",
  };
  return labels[eventType] || eventType;
}
