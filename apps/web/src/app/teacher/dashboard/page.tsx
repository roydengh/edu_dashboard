"use client"

import { useEffect, useState } from "react"
import { getTotalStudentCount, getTotalStreamCount, getActiveAnnouncementCount } from "@/app/actions/grades"
import { getTeacherFileCount, getTeacherFolderCount } from "@/app/actions/teacherFiles"

interface StatCard {
  label: string
  value: string | number
  sublabel?: string
}

export default function DashboardLanding() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalStreams: 0,
    activeAnnouncements: 0,
    teacherFiles: 0,
    teacherFolders: 0,
  })

  useEffect(() => {
    async function loadStats() {
      const [totalStudents, totalStreams, activeAnnouncements, teacherFiles, teacherFolders] = await Promise.all([
        getTotalStudentCount(),
        getTotalStreamCount(),
        getActiveAnnouncementCount(),
        getTeacherFileCount(),
        getTeacherFolderCount(),
      ])
      setStats({ totalStudents, totalStreams, activeAnnouncements, teacherFiles, teacherFolders })
    }
    loadStats()
  }, [])

  const statCards: StatCard[] = [
    { label: "Files", value: stats.teacherFiles, sublabel: `${stats.teacherFolders} folders` },
    { label: "Students", value: stats.totalStudents },
    { label: "Streams", value: stats.totalStreams },
    { label: "Announcements", value: stats.activeAnnouncements, sublabel: "active" },
  ]

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight">Dashboard Overview</h2>
        <p className="text-muted-foreground mt-1">Your workspace at a glance</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="border rounded-none p-4 bg-card"
          >
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="text-2xl font-bold mt-1">{card.value}</p>
            {card.sublabel && (
              <p className="text-xs text-muted-foreground mt-0.5">{card.sublabel}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
