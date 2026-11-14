"use client"

import { usePathname } from "next/navigation"
import { ChevronRight } from "lucide-react"

const labelMap: Record<string, string> = {
  dashboard: "Dashboard",
  files: "My Files",
  "classroom-files": "Classroom Files",
  streams: "Manage Streams",
  announcements: "Announcements",
  students: "Manage Students",
  grades: "Grades",
}

export function DashboardBreadcrumb() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)

  const teacherIndex = segments.indexOf("teacher")
  const relevantSegments = teacherIndex >= 0 ? segments.slice(teacherIndex + 1) : segments

  return (
    <nav className="flex items-center gap-1 text-sm text-muted-foreground">
      {relevantSegments.map((segment, index) => (
        <span key={segment} className="flex items-center gap-1">
          {index > 0 && <ChevronRight className="size-3" />}
          <span
            className={
              index === relevantSegments.length - 1
                ? "text-foreground font-medium"
                : ""
            }
          >
            {labelMap[segment] || segment}
          </span>
        </span>
      ))}
    </nav>
  )
}
