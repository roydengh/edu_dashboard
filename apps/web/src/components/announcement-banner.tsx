"use client";

import { X, AlertCircle, AlertTriangle, Info } from "lucide-react";
import { Button } from "@my-better-t-app/ui/components/button";
import type { Announcement } from "@/app/actions/announcements";

interface AnnouncementBannerProps {
  announcement: Announcement;
  onDismiss: (id: string) => void;
}

export function AnnouncementBanner({ announcement, onDismiss }: AnnouncementBannerProps) {
  const getPriorityConfig = () => {
    switch (announcement.priority) {
      case "critical":
        return {
          icon: AlertCircle,
          borderColor: "border-l-red-500",
          bgColor: "bg-red-50/80 dark:bg-red-950/20",
          textColor: "text-red-900 dark:text-red-100",
          iconColor: "text-red-500",
          glowColor: "shadow-red-500/10",
          pulse: true,
        };
      case "urgent":
        return {
          icon: AlertTriangle,
          borderColor: "border-l-amber-500",
          bgColor: "bg-amber-50/80 dark:bg-amber-950/20",
          textColor: "text-amber-900 dark:text-amber-100",
          iconColor: "text-amber-500",
          glowColor: "shadow-amber-500/10",
          pulse: false,
        };
      default:
        return {
          icon: Info,
          borderColor: "border-l-primary",
          bgColor: "bg-primary/5 dark:bg-primary/5",
          textColor: "text-foreground",
          iconColor: "text-primary",
          glowColor: "shadow-primary/10",
          pulse: false,
        };
    }
  };

  const config = getPriorityConfig();
  const Icon = config.icon;

  return (
    <div
      className={`relative p-4 border-l-4 ${config.borderColor} ${config.bgColor} ${config.textColor} rounded-xl mb-3 backdrop-blur-sm shadow-sm ${config.glowColor} animate-slide-up ${
        config.pulse ? "animate-pulse" : ""
      }`}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onDismiss(announcement.id)}
        className="absolute top-2 right-2 min-w-[32px] min-h-[32px] opacity-60 hover:opacity-100 rounded-lg"
      >
        <X className="size-4" />
      </Button>
      <div className="flex items-start gap-3 pr-8">
        <Icon className={`size-5 shrink-0 mt-0.5 ${config.iconColor}`} />
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-base mb-1">{announcement.title}</h4>
          {announcement.teacherName && (
            <p className="text-xs opacity-75 mb-1">From: {announcement.teacherName}</p>
          )}
          <p className="text-sm leading-relaxed">{announcement.content}</p>
        </div>
      </div>
    </div>
  );
}
