"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function GradesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/teacher/dashboard/classroom-files" as any);
  }, [router]);

  return null;
}
