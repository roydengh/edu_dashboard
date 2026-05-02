"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription } from "@my-better-t-app/ui/components/card";
import {
  FileIcon,
  Layers,
  Bell,
  Users,
  FolderIcon,
  Activity,
} from "lucide-react";
import { getTotalStudentCount, getTotalStreamCount, getActiveAnnouncementCount } from "@/app/actions/grades";
import { getTeacherFileCount, getTeacherFolderCount } from "@/app/actions/teacherFiles";
import { clearAllFolders } from "@/app/actions/seed";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

interface CardData {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  href: string;
  stat?: string;
}

export default function DashboardLanding() {
  const router = useRouter();
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalStreams: 0,
    activeAnnouncements: 0,
    teacherFiles: 0,
    teacherFolders: 0,
  });

  useEffect(() => {
    async function loadStats() {
      const [totalStudents, totalStreams, activeAnnouncements, teacherFiles, teacherFolders] = await Promise.all([
        getTotalStudentCount(),
        getTotalStreamCount(),
        getActiveAnnouncementCount(),
        getTeacherFileCount(),
        getTeacherFolderCount(),
      ]);
      setStats({ totalStudents, totalStreams, activeAnnouncements, teacherFiles, teacherFolders });
    }
    loadStats();
  }, []);

  const cards: CardData[] = [
    {
      title: "My Files",
      description: "Personal storage for notes, memos, and materials",
      icon: FileIcon,
      iconColor: "text-blue-400",
      href: "/teacher/dashboard/files",
      stat: `${stats.teacherFiles} files, ${stats.teacherFolders} folders`,
    },
    {
      title: "Student Files",
      description: "Manage student files by grade and stream, view statistics",
      icon: FolderIcon,
      iconColor: "text-amber-400",
      href: "/teacher/dashboard/student-files",
      stat: `${stats.totalStudents} students`,
    },
    {
      title: "Manage Streams",
      description: "Create and configure subject streams",
      icon: Layers,
      iconColor: "text-emerald-400",
      href: "/teacher/dashboard/streams",
      stat: `${stats.totalStreams} streams`,
    },
    {
      title: "Announcements",
      description: "Create and manage student announcements",
      icon: Bell,
      iconColor: "text-amber-500",
      href: "/teacher/dashboard/announcements",
      stat: `${stats.activeAnnouncements} active`,
    },
    {
      title: "Manage Students",
      description: "Add, edit, and manage student accounts",
      icon: Users,
      iconColor: "text-violet-400",
      href: "/teacher/dashboard/students",
      stat: `${stats.totalStudents} students`,
    },
  ];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
        <p className="text-muted-foreground mt-1">Select a section to get started</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button key={card.href} onClick={() => router.push(card.href as any)} className="text-left">
              <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer min-h-[160px]">
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    <Icon className={`size-8 ${card.iconColor}`} />
                    {card.stat && (
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-none">
                        {card.stat}
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-base">{card.title}</CardTitle>
                  <CardDescription className="text-sm">{card.description}</CardDescription>
                </CardHeader>
              </Card>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-4">
        <button
          onClick={() => router.push("/teacher/activity" as any)}
          className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1.5"
        >
          <Activity className="size-4" /> View Activity Feed
        </button>
        <button
          onClick={async () => {
            if (!confirm("Delete ALL folders and files? This cannot be undone.")) return;
            await clearAllFolders();
            toast.success("All folders and files deleted");
          }}
          className="text-sm text-destructive border border-destructive rounded-none px-3 py-1 hover:bg-destructive/10 flex items-center gap-1.5"
        >
          <Trash2 className="size-4" /> Clear All Files
        </button>
      </div>
    </div>
  );
}
