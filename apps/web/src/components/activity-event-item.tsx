import {
  Upload,
  Download,
  FolderPlus,
  FolderX,
  Trash2,
  Bell,
  BellRing,
  X,
  LogIn,
  UserPlus,
  Layers,
  Cog,
  FileText,
  User,
  Clock,
} from "lucide-react";
import type { ActivityLog, EventType } from "@/lib/activity-utils";
import { formatRelativeTime, getEventTypeLabel, parseMetadata } from "@/lib/activity-utils";

interface ActivityEventItemProps {
  activity: ActivityLog;
}

export function ActivityEventItem({ activity }: ActivityEventItemProps) {
  const metadata = parseMetadata(activity.metadata);

  const getEventIcon = (eventType: EventType) => {
    switch (eventType) {
      case "submission":
        return Upload;
      case "download":
        return Download;
      case "upload":
        return Upload;
      case "folder_created":
        return FolderPlus;
      case "folder_deleted":
        return FolderX;
      case "file_deleted":
        return Trash2;
      case "announcement_created":
        return BellRing;
      case "announcement_updated":
        return Bell;
      case "announcement_deleted":
        return X;
      case "announcement_dismissed":
        return Bell;
      case "teacher_login":
        return LogIn;
      case "teacher_created":
        return UserPlus;
      case "stream_created":
        return Layers;
      case "stream_deleted":
        return Layers;
      case "system":
        return Cog;
      default:
        return FileText;
    }
  };

  const getEventColor = (eventType: EventType) => {
    switch (eventType) {
      case "submission":
        return "text-green-500 bg-green-50 dark:bg-green-950/20";
      case "download":
        return "text-blue-500 bg-blue-50 dark:bg-blue-950/20";
      case "upload":
        return "text-purple-500 bg-purple-50 dark:bg-purple-950/20";
      case "folder_created":
        return "text-amber-500 bg-amber-50 dark:bg-amber-950/20";
      case "folder_deleted":
        return "text-red-500 bg-red-50 dark:bg-red-950/20";
      case "file_deleted":
        return "text-red-500 bg-red-50 dark:bg-red-950/20";
      case "announcement_created":
        return "text-cyan-500 bg-cyan-50 dark:bg-cyan-950/20";
      case "announcement_updated":
        return "text-cyan-500 bg-cyan-50 dark:bg-cyan-950/20";
      case "announcement_deleted":
        return "text-red-500 bg-red-50 dark:bg-red-950/20";
      case "announcement_dismissed":
        return "text-gray-500 bg-gray-50 dark:bg-gray-950/20";
      case "teacher_login":
        return "text-indigo-500 bg-indigo-50 dark:bg-indigo-950/20";
      case "stream_created":
        return "text-teal-500 bg-teal-50 dark:bg-teal-950/20";
      case "stream_deleted":
        return "text-red-500 bg-red-50 dark:bg-red-950/20";
      case "system":
        return "text-slate-500 bg-slate-50 dark:bg-slate-950/20";
      default:
        return "text-gray-500 bg-gray-50 dark:bg-gray-950/20";
    }
  };

  const getEventDescription = () => {
    switch (activity.eventType) {
      case "submission":
        return (
          <>
            <span className="font-medium">{activity.userId || "A student"}</span> submitted{" "}
            <span className="font-medium">{metadata.fileName}</span>
            {metadata.filePath && (
              <> to <span className="font-medium">{metadata.filePath}</span></>
            )}
          </>
        );
      case "download":
        return (
          <>
            <span className="font-medium">{activity.userId || "A student"}</span> downloaded{" "}
            <span className="font-medium">{metadata.fileName}</span>
          </>
        );
      case "upload":
        return (
          <>
            <span className="font-medium">Teacher</span> uploaded{" "}
            <span className="font-medium">{metadata.fileName}</span>
            {metadata.filePath && (
              <> to <span className="font-medium">{metadata.filePath}</span></>
            )}
          </>
        );
      case "folder_created":
        return (
          <>
            <span className="font-medium">Teacher</span> created folder{" "}
            <span className="font-medium">{metadata.folderName}</span>
            {metadata.parentName && (
              <> in <span className="font-medium">{metadata.parentName}</span></>
            )}
          </>
        );
      case "folder_deleted":
        return (
          <>
            <span className="font-medium">Teacher</span> deleted folder{" "}
            <span className="font-medium">{metadata.folderName}</span>
          </>
        );
      case "file_deleted":
        return (
          <>
            <span className="font-medium">Teacher</span> deleted file{" "}
            <span className="font-medium">{metadata.fileName}</span>
          </>
        );
      case "announcement_created":
        return (
          <>
            <span className="font-medium">{activity.userId || "Teacher"}</span> created announcement{" "}
            <span className="font-medium">"{metadata.announcementTitle}"</span>
            {metadata.targetGrade && (
              <> for <span className="font-medium">Grade {metadata.targetGrade}</span></>
            )}
          </>
        );
      case "announcement_updated":
        return (
          <>
            <span className="font-medium">{activity.userId || "Teacher"}</span> updated announcement{" "}
            <span className="font-medium">"{metadata.announcementTitle}"</span>
          </>
        );
      case "announcement_deleted":
        return (
          <>
            <span className="font-medium">{activity.userId || "Teacher"}</span> deleted announcement{" "}
            <span className="font-medium">"{metadata.announcementTitle}"</span>
          </>
        );
      case "announcement_dismissed":
        return (
          <>
            <span className="font-medium">A student</span> dismissed announcement{" "}
            <span className="font-medium">"{metadata.announcementTitle}"</span>
          </>
        );
      case "teacher_login":
        return (
          <>
            <span className="font-medium">Teacher</span> logged in
          </>
        );
      case "stream_created":
        return (
          <>
            <span className="font-medium">Teacher</span> created stream{" "}
            <span className="font-medium">{metadata.streamName}</span> ({metadata.streamKey})
          </>
        );
      case "stream_deleted":
        return (
          <>
            <span className="font-medium">Teacher</span> deleted stream{" "}
            <span className="font-medium">{metadata.streamName}</span> ({metadata.streamKey})
          </>
        );
      case "system":
        return <>{metadata.details || "System event"}</>;
      default:
        return getEventTypeLabel(activity.eventType);
    }
  };

  const Icon = getEventIcon(activity.eventType);
  const colorClass = getEventColor(activity.eventType);

  return (
    <div className="flex items-start gap-3 p-3 rounded-xl border border-hairline-soft hover:bg-surface-soft transition-colors">
      <div className={`flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${colorClass}`}>
        <Icon className="size-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm leading-relaxed">{getEventDescription()}</p>
        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="size-3" />
            {formatRelativeTime(activity.timestamp)}
          </span>
          {activity.grade && (
            <span className="flex items-center gap-1">
              <User className="size-3" />
              Grade {activity.grade}
            </span>
          )}
          {activity.stream && (
            <span>Stream {activity.stream}</span>
          )}
        </div>
      </div>
    </div>
  );
}