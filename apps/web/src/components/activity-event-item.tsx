import { Clock, User } from "lucide-react";
import type { ActivityLog } from "@/lib/activity-utils";
import { eventEntry, eventColorClass, formatRelativeTime, parseMetadata } from "@/lib/activity-utils";

interface ActivityEventItemProps {
  activity: ActivityLog;
}

export function ActivityEventItem({ activity }: ActivityEventItemProps) {
  // Icon, color, and sentence come from the event vocabulary (GLOSSARY.md);
  // an event type missing a sentence falls back to its label. Legacy rows
  // with retired types fall back to a generic entry.
  const entry = eventEntry(activity.eventType);
  const metadata = parseMetadata(activity.metadata);
  const description = entry.describe?.(activity, metadata) ?? entry.label;
  const Icon = entry.icon;
  const colorClass = eventColorClass(entry.color);

  return (
    <div className="flex items-start gap-3 p-3 rounded-xl border border-hairline-soft hover:bg-surface-soft transition-colors">
      <div className={`flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${colorClass}`}>
        <Icon className="size-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm leading-relaxed">{description}</p>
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
