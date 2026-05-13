"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@my-better-t-app/ui/components/sidebar";
import { TooltipProvider } from "@my-better-t-app/ui/components/tooltip";
import { TeacherSidebar } from "@/components/teacher-sidebar";
import { DashboardBreadcrumb } from "@/components/dashboard-breadcrumb";
import { ModeToggle } from "@/components/mode-toggle";
import { ThemeProvider } from "@/components/theme-provider";
import { logoutTeacher, checkTeacherAuth } from "@/app/actions/auth";
import { clearAllFolders } from "@/app/actions/seed";
import { toast } from "sonner";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    checkTeacherAuth().then((auth) => {
      if (!auth) {
        router.push("/teacher");
        return;
      }
      setAuthed(true);
    });
  }, [router]);

  async function handleLogout() {
    await logoutTeacher();
    router.push("/");
  }

  async function handleClearAllFiles() {
    if (!confirm("Delete ALL data? This will remove all students, files, folders, grades, streams, announcements, and chat data. This cannot be undone.")) return;
    await clearAllFolders();
    toast.success("All data cleared successfully");
  }

  useEffect(() => {
    return () => {
      const studentTheme = localStorage.getItem("student-theme");
      const html = document.documentElement;
      html.classList.remove("dark");
      if (studentTheme === "dark" || (studentTheme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
        html.classList.add("dark");
      }
    };
  }, []);

  if (!authed) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="teacher-theme">
      <TooltipProvider>
        <SidebarProvider>
          <TeacherSidebar
            onLogout={handleLogout}
            onClearAllFiles={handleClearAllFiles}
          />
          <SidebarInset>
            <header className="flex h-12 items-center gap-3 border-b border-hairline-soft px-4">
              <SidebarTrigger />
              <DashboardBreadcrumb />
              <div className="ml-auto">
                <ModeToggle />
              </div>
            </header>
            <main className="flex-1 p-4">
              {children}
            </main>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
