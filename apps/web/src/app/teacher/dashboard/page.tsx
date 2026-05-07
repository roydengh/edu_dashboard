"use client"

import { useEffect, useState } from "react"
import { getTotalStudentCount, getTotalStreamCount, getActiveAnnouncementCount } from "@/app/actions/grades"
import { getTeacherFileCount, getTeacherFolderCount } from "@/app/actions/teacherFiles"

interface StatCard {
  label: string
  value: string | number
  sublabel?: string
  color: string
  iconBg: string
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
    { label: "Files", value: stats.teacherFiles, sublabel: `${stats.teacherFolders} folders`, color: "text-primary", iconBg: "bg-primary/10" },
    { label: "Students", value: stats.totalStudents, color: "text-neon-cyan", iconBg: "bg-neon-cyan/10" },
    { label: "Streams", value: stats.totalStreams, color: "text-neon-purple", iconBg: "bg-neon-purple/10" },
    { label: "Announcements", value: stats.activeAnnouncements, sublabel: "active", color: "text-neon-green", iconBg: "bg-neon-green/10" },
  ]

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight">Dashboard Overview</h2>
        <p className="text-muted-foreground mt-1 text-sm">Your workspace at a glance</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <div
            key={card.label}
            className="glass-card rounded-xl p-5 transition-smooth hover:scale-[1.02] animate-slide-up"
            style={{ animationDelay: `${i * 0.08}s` }}
          >
            <div className={`inline-flex size-8 items-center justify-center rounded-lg ${card.iconBg} mb-3`}>
              <span className={`text-sm font-bold ${card.color}`}>
                {String(card.value).charAt(0)}
              </span>
            </div>
            <p className="text-2xl font-bold tracking-tight">{card.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{card.label}</p>
            {card.sublabel && (
              <p className="text-xs text-muted-foreground/70 mt-0.5">{card.sublabel}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
