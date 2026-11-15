// The event vocabulary (GLOSSARY.md): one registry per activity event type.
// The union, labels, filter chips, icons, colors, and feed sentences all
// derive from ENTRIES — adding an event means adding exactly one entry (plus
// its payload row in EventPayloads), and tsc rejects any event type that
// hasn't. Compile-time is fail-closed: a new entry can't omit label, chip,
// icon, or color. Runtime is fail-open, but only for legacy data: rows
// written before a type was retired render generically via eventEntry.
//
// Client-safe module — server files import types only.

import type { ReactNode } from "react";
import {
  Upload,
  Download,
  Archive,
  FolderPlus,
  FolderX,
  Trash2,
  Send,
  FileUp,
  BellRing,
  Bell,
  X,
  LogIn,
  UserPlus,
  UserCog,
  UserX,
  Users,
  Layers,
  Copy,
  BookCopy,
  Pencil,
  FileSpreadsheet,
  RotateCcw,
  FileText,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

// ---------------------------------------------------------------------------
// Payloads — what each event type may write into metadata (the write-side
// contract logActivity enforces). Keys must stay aligned with ENTRIES below;
// `satisfies` on ENTRIES keeps the two maps locked together.
// ---------------------------------------------------------------------------

export interface EventPayloads {
  submission: { fileId: string; fileName: string; filePath?: string | null };
  download: { fileId: string; fileName: string };
  submissions_bulk_downloaded: {
    sharedFileId: string;
    fileName: string;
    streamKey?: string | null;
    fileCount?: number;
  };
  upload: { fileId: string; fileName: string; filePath?: string | null };
  folder_created: { folderId: string; folderName: string; parentId?: string | null; parentName?: string | null };
  folder_deleted: { folderId: string; folderName: string; parentId?: string | null };
  file_deleted: { fileId: string; fileName: string };
  file_distributed: {
    sharedFileId: string;
    fileName: string;
    subject?: string | null;
    distributedCount?: number;
    targetStreamKeys?: string[];
  };
  distributed_file_deleted: {
    sharedFileId: string;
    fileName: string;
    subject?: string | null;
    deletedReferences?: number;
  };
  teacher_file_uploaded: { fileId: string; fileName: string; folderId?: string | null };
  teacher_file_deleted: { fileId: string; fileName: string };
  teacher_folder_created: { folderId: string; folderName: string; parentId?: string | null };
  teacher_folder_deleted: { folderId: string; folderName: string };
  announcement_created: { announcementId: string; announcementTitle: string; priority?: string | null };
  announcement_updated: { announcementId: string; announcementTitle: string; priority?: string | null };
  announcement_deleted: { announcementId: string; announcementTitle: string; priority?: string | null };
  announcement_dismissed: { announcementId: string; announcementTitle: string };
  teacher_login: { details?: string | null };
  teacher_created: { details?: string | null };
  student_login: { studentId: string };
  student_import: { imported: number; skipped: number; errorCount: number };
  student_created: { studentId: string; username: string };
  student_updated: {
    studentId: string;
    username?: string | null;
    fromGrade?: string | null;
    fromStream?: string | null;
    toGrade?: string | null;
    toStream?: string | null;
  };
  student_deleted: { studentId: string; username: string };
  students_bulk_deleted: { deletedCount: number; studentIds: string[] };
  students_deleted_by_grade: { deletedCount: number };
  students_deleted_by_stream: { deletedCount: number };
  stream_created: { streamId: string; streamKey: string; streamName: string };
  stream_deleted: { streamId: string; streamKey: string; streamName: string };
  stream_duplicated: {
    sourceStreamId: string;
    targetStreamId: string;
    sourceStreamKey: string;
    fromGrade: string;
    toGrade: string;
  };
  stream_updated: {
    streamId: string;
    streamKey: string;
    oldName?: string | null;
    newName?: string | null;
    newIcon?: string | null;
  };
  subjects_copied: {
    sourceStreamId: string;
    sourceStreamKey: string;
    sourceStreamName: string;
    targetStreamId: string;
    targetStreamKey: string;
    targetStreamName: string;
    subjectCount: number;
  };
  performance_upload: {
    uploadId: string;
    term?: string | null;
    studentCount?: number;
    subjectCount?: number;
    errorCount?: number;
  };
  data_reset: { details?: string | null };
}

export type EventType = keyof EventPayloads;
export type PayloadOf<K extends EventType> = EventPayloads[K];

export type UserRole = "student" | "teacher" | "system";

/** Read-side metadata: the fields a feed sentence reads, tolerant by design.
 * Legacy rows may carry retired field names (grade once lived in metadata;
 * student moves used the old/new names), and describe() must never crash on
 * old data. What a WRITER may send is EventPayloads — this bag is the read
 * contract, not the write contract. */
export interface ParsedMetadata {
  fileName?: string | null;
  filePath?: string | null;
  folderName?: string | null;
  parentName?: string | null;
  announcementTitle?: string | null;
  streamName?: string | null;
  streamKey?: string | null;
  subject?: string | null;
  sourceStreamKey?: string | null;
  sourceStreamName?: string | null;
  targetStreamName?: string | null;
  fromGrade?: string | null;
  toGrade?: string | null;
  fromStream?: string | null;
  toStream?: string | null;
  oldName?: string | null;
  newName?: string | null;
  studentId?: string | null;
  username?: string | null;
  imported?: number | null;
  skipped?: number | null;
  errorCount?: number | null;
  subjectCount?: number | null;
  studentCount?: number | null;
  deletedCount?: number | null;
  deletedReferences?: number | null;
  distributedCount?: number | null;
  fileCount?: number | null;
  term?: string | null;
  details?: string | null;
  grade?: string | null;
}

export function parseMetadata(metadata: string): ParsedMetadata {
  try {
    return JSON.parse(metadata);
  } catch {
    return {};
  }
}

export function formatRelativeTime(date: Date, now: Date = new Date()): string {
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

// ---------------------------------------------------------------------------
// The registry — one entry per event type. Everything the UI derives about an
// event lives here: its label, its filter chip, its group in the filter panel,
// its icon and color, and its feed sentence.
// ---------------------------------------------------------------------------

export type EventColor =
  | "green"
  | "blue"
  | "purple"
  | "amber"
  | "red"
  | "cyan"
  | "indigo"
  | "teal"
  | "gray";

const COLOR_CLASSES: Record<EventColor, string> = {
  green: "text-green-500 bg-green-50 dark:bg-green-950/20",
  blue: "text-blue-500 bg-blue-50 dark:bg-blue-950/20",
  purple: "text-purple-500 bg-purple-50 dark:bg-purple-950/20",
  amber: "text-amber-500 bg-amber-50 dark:bg-amber-950/20",
  red: "text-red-500 bg-red-50 dark:bg-red-950/20",
  cyan: "text-cyan-500 bg-cyan-50 dark:bg-cyan-950/20",
  indigo: "text-indigo-500 bg-indigo-50 dark:bg-indigo-950/20",
  teal: "text-teal-500 bg-teal-50 dark:bg-teal-950/20",
  gray: "text-gray-500 bg-gray-50 dark:bg-gray-950/20",
};

export type EventGroup =
  | "files"
  | "folders"
  | "announcements"
  | "streams"
  | "students"
  | "teachers"
  | "system";

export const EVENT_GROUPS: Record<EventGroup, string> = {
  files: "Files",
  folders: "Folders",
  announcements: "Announcements",
  streams: "Streams & subjects",
  students: "Students",
  teachers: "Teachers",
  system: "Performance & system",
};

export interface ActivityEntry {
  label: string;
  filterLabel: string;
  filterable: boolean;
  group: EventGroup;
  icon: LucideIcon;
  color: EventColor;
  describe?: (activity: ActivityLog, meta: ParsedMetadata) => ReactNode;
}

/** Bold span for the feed sentence's load-bearing nouns. */
function Em({ children }: { children: ReactNode }) {
  return <span className="font-medium">{children}</span>;
}

export const ENTRIES = {
  submission: {
    label: "Submission",
    filterLabel: "Submissions",
    filterable: true,
    group: "files",
    icon: Upload,
    color: "green",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "A student"}</Em> submitted <Em>{meta.fileName}</Em>
        {meta.filePath && (
          <> to <Em>{meta.filePath}</Em></>
        )}
      </>
    ),
  },
  upload: {
    label: "Upload",
    filterLabel: "Uploads",
    filterable: true,
    group: "files",
    icon: Upload,
    color: "purple",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> uploaded <Em>{meta.fileName}</Em>
        {meta.filePath && (
          <> to <Em>{meta.filePath}</Em></>
        )}
      </>
    ),
  },
  download: {
    label: "Download",
    filterLabel: "Downloads",
    filterable: true,
    group: "files",
    icon: Download,
    color: "blue",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "A student"}</Em> downloaded <Em>{meta.fileName}</Em>
      </>
    ),
  },
  submissions_bulk_downloaded: {
    label: "Submissions downloaded",
    filterLabel: "Bulk downloads",
    filterable: true,
    group: "files",
    icon: Archive,
    color: "blue",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "Teacher"}</Em> downloaded <Em>{meta.fileCount ?? "all"}</Em> submission
        {meta.fileCount === 1 ? "" : "s"} for <Em>{meta.fileName}</Em>
        {meta.streamKey ? (
          <> — Stream <Em>{meta.streamKey}</Em></>
        ) : (
          <> — all streams</>
        )}
      </>
    ),
  },
  file_distributed: {
    label: "File distributed",
    filterLabel: "Distributions",
    filterable: true,
    group: "files",
    icon: Send,
    color: "teal",
    describe: (activity, meta) => (
      <>
        <Em>Teacher</Em> distributed <Em>{meta.fileName}</Em>
        {meta.subject && (
          <> (<Em>{meta.subject}</Em>)</>
        )}
        {activity.grade && (
          <> to Grade <Em>{activity.grade}</Em></>
        )}
        {meta.distributedCount != null && <> — {meta.distributedCount} streams</>}
      </>
    ),
  },
  file_deleted: {
    label: "File deleted",
    filterLabel: "Deleted files",
    filterable: true,
    group: "files",
    icon: Trash2,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted file <Em>{meta.fileName}</Em>
      </>
    ),
  },
  distributed_file_deleted: {
    label: "Distribution deleted",
    filterLabel: "Deleted distributions",
    filterable: true,
    group: "files",
    icon: Trash2,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted the distribution of <Em>{meta.fileName}</Em>
        {meta.deletedReferences != null && <> ({meta.deletedReferences} copies removed)</>}
      </>
    ),
  },
  teacher_file_uploaded: {
    label: "Teacher file uploaded",
    filterLabel: "My Files uploads",
    filterable: true,
    group: "files",
    icon: FileUp,
    color: "purple",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> uploaded <Em>{meta.fileName}</Em> to My Files
      </>
    ),
  },
  teacher_file_deleted: {
    label: "Teacher file deleted",
    filterLabel: "My Files deletions",
    filterable: true,
    group: "files",
    icon: Trash2,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted file <Em>{meta.fileName}</Em>
      </>
    ),
  },
  folder_created: {
    label: "Folder created",
    filterLabel: "Folders created",
    filterable: true,
    group: "folders",
    icon: FolderPlus,
    color: "amber",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> created folder <Em>{meta.folderName}</Em>
        {meta.parentName && (
          <> in <Em>{meta.parentName}</Em></>
        )}
      </>
    ),
  },
  folder_deleted: {
    label: "Folder deleted",
    filterLabel: "Folders deleted",
    filterable: true,
    group: "folders",
    icon: FolderX,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted folder <Em>{meta.folderName}</Em>
      </>
    ),
  },
  teacher_folder_created: {
    label: "Teacher folder created",
    filterLabel: "My Files folders created",
    filterable: true,
    group: "folders",
    icon: FolderPlus,
    color: "amber",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> created folder <Em>{meta.folderName}</Em>
        {meta.parentName && (
          <> in <Em>{meta.parentName}</Em></>
        )}
      </>
    ),
  },
  teacher_folder_deleted: {
    label: "Teacher folder deleted",
    filterLabel: "My Files folders deleted",
    filterable: true,
    group: "folders",
    icon: FolderX,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted folder <Em>{meta.folderName}</Em>
      </>
    ),
  },
  announcement_created: {
    label: "Announcement created",
    filterLabel: "Announcements created",
    filterable: true,
    group: "announcements",
    icon: BellRing,
    color: "cyan",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "Teacher"}</Em> created announcement <Em>"{meta.announcementTitle}"</Em>
        {activity.grade && (
          <> for Grade <Em>{activity.grade}</Em></>
        )}
      </>
    ),
  },
  announcement_updated: {
    label: "Announcement updated",
    filterLabel: "Announcements updated",
    filterable: true,
    group: "announcements",
    icon: Bell,
    color: "cyan",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "Teacher"}</Em> updated announcement <Em>"{meta.announcementTitle}"</Em>
      </>
    ),
  },
  announcement_deleted: {
    label: "Announcement deleted",
    filterLabel: "Announcements deleted",
    filterable: true,
    group: "announcements",
    icon: X,
    color: "red",
    describe: (activity, meta) => (
      <>
        <Em>{activity.userId || "Teacher"}</Em> deleted announcement <Em>"{meta.announcementTitle}"</Em>
      </>
    ),
  },
  announcement_dismissed: {
    label: "Announcement dismissed",
    filterLabel: "Announcement dismissals",
    filterable: true,
    group: "announcements",
    icon: Bell,
    color: "gray",
    describe: (_activity, meta) => (
      <>
        <Em>A student</Em> dismissed announcement <Em>"{meta.announcementTitle}"</Em>
      </>
    ),
  },
  stream_created: {
    label: "Stream created",
    filterLabel: "Streams created",
    filterable: true,
    group: "streams",
    icon: Layers,
    color: "teal",
    describe: (activity, meta) => (
      <>
        <Em>Teacher</Em> created stream <Em>{meta.streamName}</Em> ({meta.streamKey})
        {(activity.grade ?? meta.grade) && <> for Grade <Em>{activity.grade ?? meta.grade}</Em></>}
      </>
    ),
  },
  stream_deleted: {
    label: "Stream deleted",
    filterLabel: "Streams deleted",
    filterable: true,
    group: "streams",
    icon: Layers,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted stream <Em>{meta.streamName}</Em> ({meta.streamKey})
      </>
    ),
  },
  stream_duplicated: {
    label: "Stream duplicated",
    filterLabel: "Streams duplicated",
    filterable: true,
    group: "streams",
    icon: Copy,
    color: "teal",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> duplicated stream <Em>{meta.sourceStreamKey}</Em> from Grade {meta.fromGrade} to Grade {meta.toGrade}
      </>
    ),
  },
  stream_updated: {
    label: "Stream updated",
    filterLabel: "Streams updated",
    filterable: true,
    group: "streams",
    icon: Pencil,
    color: "teal",
    describe: (_activity, meta) =>
      meta.oldName && meta.newName ? (
        <>
          <Em>Teacher</Em> renamed stream <Em>{meta.oldName}</Em> to <Em>{meta.newName}</Em>
        </>
      ) : (
        <>
          <Em>Teacher</Em> updated stream <Em>{meta.newName ?? meta.streamKey}</Em>
        </>
      ),
  },
  subjects_copied: {
    label: "Subjects copied",
    filterLabel: "Subjects copied",
    filterable: true,
    group: "streams",
    icon: BookCopy,
    color: "teal",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> copied <Em>{meta.subjectCount}</Em> subjects from <Em>{meta.sourceStreamName}</Em> to{" "}
        <Em>{meta.targetStreamName}</Em>
      </>
    ),
  },
  student_login: {
    label: "Student login",
    filterLabel: "Student sign-ins",
    filterable: true,
    group: "students",
    icon: LogIn,
    color: "indigo",
    describe: () => (
      <>
        <Em>A student</Em> signed in
      </>
    ),
  },
  student_import: {
    label: "Student import",
    filterLabel: "Student imports",
    filterable: true,
    group: "students",
    icon: Users,
    color: "indigo",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> imported <Em>{meta.imported}</Em> students
        {meta.skipped ? <> · {meta.skipped} skipped</> : null}
        {meta.errorCount ? <> · {meta.errorCount} errors</> : null}
      </>
    ),
  },
  student_created: {
    label: "Student created",
    filterLabel: "Students created",
    filterable: true,
    group: "students",
    icon: UserPlus,
    color: "indigo",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> created student <Em>{meta.username ?? meta.studentId}</Em>
      </>
    ),
  },
  student_updated: {
    label: "Student updated",
    filterLabel: "Students moved",
    filterable: true,
    group: "students",
    icon: UserCog,
    color: "indigo",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> moved <Em>{meta.username ?? meta.studentId}</Em>
        {meta.fromGrade && (
          <> from Grade {meta.fromGrade} {meta.fromStream}</>
        )}
        {meta.toGrade && (
          <> to Grade {meta.toGrade} {meta.toStream}</>
        )}
      </>
    ),
  },
  student_deleted: {
    label: "Student deleted",
    filterLabel: "Students deleted",
    filterable: true,
    group: "students",
    icon: UserX,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted student <Em>{meta.username ?? meta.studentId}</Em>
      </>
    ),
  },
  students_bulk_deleted: {
    label: "Students bulk deleted",
    filterLabel: "Bulk deletions",
    filterable: true,
    group: "students",
    icon: Users,
    color: "red",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> deleted <Em>{meta.deletedCount}</Em> students
      </>
    ),
  },
  students_deleted_by_grade: {
    label: "Students deleted by grade",
    filterLabel: "Deletions by grade",
    filterable: true,
    group: "students",
    icon: UserX,
    color: "red",
    describe: (activity, meta) => (
      <>
        <Em>Teacher</Em> deleted <Em>{meta.deletedCount}</Em> students from Grade <Em>{activity.grade}</Em>
      </>
    ),
  },
  students_deleted_by_stream: {
    label: "Students deleted by stream",
    filterLabel: "Deletions by stream",
    filterable: true,
    group: "students",
    icon: UserX,
    color: "red",
    describe: (activity, meta) => (
      <>
        <Em>Teacher</Em> deleted <Em>{meta.deletedCount}</Em> students from Grade <Em>{activity.grade}</Em> Stream{" "}
        <Em>{activity.stream}</Em>
      </>
    ),
  },
  teacher_login: {
    label: "Teacher login",
    filterLabel: "Teacher sign-ins",
    filterable: true,
    group: "teachers",
    icon: LogIn,
    color: "indigo",
    describe: () => (
      <>
        <Em>Teacher</Em> logged in
      </>
    ),
  },
  teacher_created: {
    label: "Teacher created",
    filterLabel: "Teachers created",
    filterable: true,
    group: "teachers",
    icon: UserPlus,
    color: "indigo",
    describe: (_activity, meta) => <>{meta.details ?? "A teacher account was created"}</>,
  },
  performance_upload: {
    label: "Performance upload",
    filterLabel: "Marks uploads",
    filterable: true,
    group: "system",
    icon: FileSpreadsheet,
    color: "green",
    describe: (_activity, meta) => (
      <>
        <Em>Teacher</Em> uploaded marks
        {meta.studentCount != null && (
          <> for <Em>{meta.studentCount}</Em> students</>
        )}
        {meta.subjectCount != null && <> · {meta.subjectCount} subjects</>}
        {meta.term && <> · {meta.term}</>}
      </>
    ),
  },
  data_reset: {
    label: "Data reset",
    filterLabel: "Resets",
    filterable: true,
    group: "system",
    icon: RotateCcw,
    color: "gray",
    describe: (_activity, meta) => <>{meta.details || "Classroom data was reset"}</>,
  },
} satisfies Record<EventType, ActivityEntry>;

/** The registry entry for one event type, with the legacy fail-open: rows
 * written before a type was retired render generically instead of crashing. */
export function eventEntry(eventType: EventType): ActivityEntry {
  const entry = ENTRIES[eventType];
  if (entry) return entry;
  const fallback: ActivityEntry = {
    label: eventType,
    filterLabel: eventType,
    filterable: false,
    group: "system",
    icon: FileText,
    color: "gray",
  };
  return fallback;
}

/** The tailwind classes for one event's icon badge. */
export function eventColorClass(color: EventColor): string {
  return COLOR_CLASSES[color];
}

export function getEventTypeLabel(eventType: EventType): string {
  return ENTRIES[eventType]?.label ?? eventType;
}

/** The filter panel's event-type sections: one row per group, chips in
 * registry order. Every filterable event appears exactly once. */
export function filterGroups(): Array<{
  group: EventGroup;
  label: string;
  events: Array<{ value: EventType; label: string }>;
}> {
  const byGroup = new Map<EventGroup, Array<{ value: EventType; label: string }>>();
  for (const [type, entry] of Object.entries(ENTRIES) as Array<[EventType, ActivityEntry]>) {
    if (!entry.filterable) continue;
    const list = byGroup.get(entry.group) ?? [];
    list.push({ value: type, label: entry.filterLabel });
    byGroup.set(entry.group, list);
  }
  return (Object.entries(EVENT_GROUPS) as Array<[EventGroup, string]>).map(([group, label]) => ({
    group,
    label,
    events: byGroup.get(group) ?? [],
  }));
}

// ---------------------------------------------------------------------------
// Rows and filters
// ---------------------------------------------------------------------------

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
