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
    { label: "Students", value: stats.totalStudents, color: "text-primary", iconBg: "bg-primary/10" },
    { label: "Streams", value: stats.totalStreams, color: "text-[#a121ce]", iconBg: "bg-[#a121ce]/10" },
    { label: "Announcements", value: stats.activeAnnouncements, sublabel: "active", color: "text-success", iconBg: "bg-success/10" },
  ]

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight">Dashboard Overview</h2>
        <p className="text-muted-foreground mt-1 text-sm tracking-[-0.14px]">Your workspace at a glance</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <div
            key={card.label}
            className="glass-card rounded-2xl p-5 transition-smooth hover:scale-[1.02] animate-slide-up"
            style={{ animationDelay: `${i * 0.08}s` }}
          >
            <div className={`inline-flex size-8 items-center justify-center rounded-lg ${card.iconBg} mb-3`}>
              <span className={`text-sm font-bold ${card.color}`}>
                {String(card.value).charAt(0)}
              </span>
            </div>
            <p className="text-2xl font-semibold tracking-tight">{card.value}</p>
            <p className="text-xs text-muted-foreground mt-1 tracking-[-0.14px]">{card.label}</p>
            {card.sublabel && (
              <p className="text-xs text-muted-foreground/70 mt-0.5 tracking-[-0.14px]">{card.sublabel}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
