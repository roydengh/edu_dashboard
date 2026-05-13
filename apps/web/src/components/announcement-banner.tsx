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
          borderColor: "border-l-critical",
          bgColor: "bg-red-50/80 dark:bg-red-950/20",
          textColor: "text-red-900 dark:text-red-100",
          iconColor: "text-critical",
          glowColor: "shadow-critical/10",
          borderAnimation: "animate-heartbeat-critical border-glare",
        };
      case "urgent":
        return {
          icon: AlertTriangle,
          borderColor: "border-l-attention",
          bgColor: "bg-amber-50/80 dark:bg-amber-950/20",
          textColor: "text-amber-900 dark:text-amber-100",
          iconColor: "text-attention",
          glowColor: "shadow-attention/10",
          borderAnimation: "animate-heartbeat-urgent border-glare",
        };
      default:
        return {
          icon: Info,
          borderColor: "border-l-blue-500",
          bgColor: "bg-blue-50/80 dark:bg-blue-950/20",
          textColor: "text-blue-900 dark:text-blue-100",
          iconColor: "text-blue-500",
          glowColor: "shadow-blue-500/10",
          borderAnimation: "animate-heartbeat-normal",
        };
    }
  };

  const config = getPriorityConfig();
  const Icon = config.icon;

  return (
    <div
      className={`relative p-4 border-l-4 ${config.borderColor} ${config.bgColor} ${config.textColor} rounded-2xl mb-3 shadow-sm ${config.glowColor} ${config.borderAnimation}`}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onDismiss(announcement.id)}
        className="absolute top-2 right-2 min-w-[32px] min-h-[32px] opacity-60 hover:opacity-100 rounded-full"
      >
        <X className="size-4" />
      </Button>
      <div className="flex items-start gap-3 pr-8">
        <Icon className={`size-5 shrink-0 mt-0.5 ${config.iconColor}`} />
        <div className="flex-1 min-w-0">
          <h4 className="font-bold text-base mb-1 tracking-[-0.16px]">{announcement.title}</h4>
          {announcement.teacherName && (
            <p className="text-xs opacity-75 mb-1 tracking-[-0.14px]">From: {announcement.teacherName}</p>
          )}
          <p className="text-sm leading-relaxed tracking-[-0.14px]">{announcement.content}</p>
        </div>
      </div>
    </div>
  );
}