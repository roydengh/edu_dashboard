"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { LogOut, ArrowLeft } from "lucide-react";
import { logoutTeacher, checkTeacherAuth } from "@/app/actions/auth";
import { seedIfEmpty } from "@/app/actions/seed";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    checkTeacherAuth().then((auth) => {
      if (!auth) {
        router.push("/teacher");
        return;
      }
      setAuthed(true);
      seedIfEmpty().catch(() => {});
    });
  }, [router]);

  async function handleLogout() {
    await logoutTeacher();
    router.push("/");
  }

  if (!authed) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  const isLanding = pathname === "/teacher/dashboard";

  return (
    <div className="container mx-auto max-w-4xl px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          {!isLanding && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => router.push("/teacher/dashboard")}
              className="min-w-[44px] min-h-[44px]"
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}
          <h1 className="text-xl font-bold">Teacher Dashboard</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="min-h-[44px] text-muted-foreground">
          <LogOut className="size-4" /> Logout
        </Button>
      </div>
      {children}
    </div>
  );
}
