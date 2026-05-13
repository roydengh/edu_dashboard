"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "@my-better-t-app/ui/components/sonner";

import { ThemeProvider } from "./theme-provider";

export default function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith("/teacher/dashboard")) {
    return <>{children}</>;
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="student-theme">
      {children}
      <Toaster richColors />
    </ThemeProvider>
  );
}
