"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@my-better-t-app/ui/components/sidebar"
import { cn } from "@my-better-t-app/ui/lib/utils"
import {
  FileIcon,
  FolderIcon,
  Layers,
  Bell,
  Users,
  Activity,
  Trash2,
  LogOut,
  Share2,
  LayoutDashboard,
  BarChart3,
  PieChart,
  ChevronDown,
  FileText,
  ClipboardCheck,
} from "lucide-react"

const NAV_GROUPS = [
  {
    label: null,
    items: [
      { title: "Overview", href: "/teacher/dashboard", icon: LayoutDashboard, color: "#d97706" },
    ],
  },
  {
    label: "File Management",
    items: [
      { title: "My Files", href: "/teacher/dashboard/files", icon: FileIcon, color: "#2563eb" },
      { title: "Student Files", href: "/teacher/dashboard/student-files", icon: FolderIcon, color: "#059669" },
      { title: "Distribute Files", href: "/teacher/dashboard/distribute-files", icon: Share2, color: "#ea580c" },
      { title: "Submission Tracking", href: "/teacher/dashboard/submissions", icon: ClipboardCheck, color: "#16a34a" },
    ],
  },
  {
    label: "Class Management",
    items: [
      { title: "Manage Streams", href: "/teacher/dashboard/streams", icon: Layers, color: "#7c3aed" },
      { title: "Manage Students", href: "/teacher/dashboard/students", icon: Users, color: "#0d9488" },
    ],
  },
  {
    label: "Communication",
    items: [
      { title: "Announcements", href: "/teacher/dashboard/announcements", icon: Bell, color: "#e11d48" },
    ],
  },
  {
    label: "Reports",
    items: [
      { title: "Performance Reports", href: "/teacher/dashboard/performance", icon: BarChart3, color: "#4f46e5" },
      { title: "Analytics", href: "/teacher/dashboard/analytics", icon: PieChart, color: "#0891b2" },
      { title: "Generate Reports", href: "/teacher/dashboard/reports", icon: FileText, color: "#8b5cf6" },
    ],
  },
]

const STORAGE_KEY = "teacher-sidebar-collapsed"

interface TeacherSidebarProps {
  onLogout: () => void
  onClearAllFiles: () => void
}

export function TeacherSidebar({ onLogout, onClearAllFiles }: TeacherSidebarProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {}
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")
    } catch {
      return {}
    }
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsed))
  }, [collapsed])

  useEffect(() => {
    setCollapsed((prev) => {
      const next = { ...prev }
      for (const group of NAV_GROUPS) {
        if (!group.label) continue
        const hasActive = group.items.some((item) => pathname === item.href)
        if (hasActive) {
          next[group.label] = false
        }
      }
      const changed = Object.entries(next).some(([k, v]) => prev[k] !== v)
      return changed ? next : prev
    })
  }, [pathname])

  const toggleGroup = (label: string) => {
    setCollapsed((prev) => ({ ...prev, [label]: !prev[label] }))
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-3 group-data-[collapsible=icon]:p-2">
        <h2 className="text-sm font-bold tracking-[-0.14px] group-data-[collapsible=icon]:hidden">
          Teacher Dashboard
        </h2>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        {NAV_GROUPS.map((group) => {
          const isCollapsed = group.label ? !!collapsed[group.label] : false

          return (
            <SidebarGroup key={group.label ?? "overview"}>
              {group.label && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label!)}
                  className={cn(
                    "flex h-8 w-full shrink-0 items-center gap-1.5 rounded-none px-2 text-xs font-semibold text-sidebar-foreground/70 outline-hidden transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 focus-visible:ring-2 [&>svg]:size-4 [&>svg]:shrink-0"
                  )}
                >
                  {group.label}
                  <ChevronDown
                    className={cn(
                      "ml-auto transition-transform duration-200",
                      isCollapsed && "-rotate-90"
                    )}
                  />
                </button>
              )}
              <SidebarGroupContent>
                <div
                  className={cn(
                    "grid transition-[grid-template-rows] duration-200 ease-in-out",
                    group.label ? (isCollapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]") : ""
                  )}
                >
                  <div className="overflow-hidden">
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const isActive = pathname === item.href

                        return (
                          <SidebarMenuItem key={item.href} className="group">
                            <SidebarMenuButton
                              render={<Link href={item.href as any} />}
                              isActive={isActive}
                              tooltip={item.title}
                              className={cn(
                                "border-l-2 border-transparent pl-[calc(0.5rem-2px)] transition-all duration-200",
                                "relative overflow-hidden",
                                "hover:bg-transparent hover:text-[var(--nav-color)]",
                                "active:bg-transparent active:text-[var(--nav-color)]",
                                "data-active:bg-transparent data-active:text-[var(--nav-color)]",
                                "before:absolute before:inset-0 before:z-[-1]",
                                "before:bg-[var(--nav-color)] before:opacity-0",
                                "before:origin-left before:scale-x-0",
                                "before:transition-[transform,opacity] before:duration-200 before:ease-out",
                                "hover:before:scale-x-100 hover:before:opacity-[0.10]",
                                "hover:scale-[1.03] active:scale-[1.03]",
                                isActive && [
                                  "text-[var(--nav-color)]",
                                  "border-[var(--nav-color)]",
                                  "before:scale-x-100 before:opacity-[0.10]",
                                  "scale-[1.03]",
                                ]
                              )}
                              style={{ "--nav-color": item.color } as React.CSSProperties}
                            >
                              <item.icon className="size-4 transition-colors duration-200" />
                              <span className="text-sm font-medium tracking-[-0.14px] transition-colors duration-200">{item.title}</span>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Activity Feed" render={<Link href={"/teacher/activity" as any} />}>
              <Activity className="size-4" />
              <span className="text-sm font-medium tracking-[-0.14px]">Activity Feed</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarSeparator />
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Clear All Files"
              onClick={onClearAllFiles}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" />
              <span className="text-sm font-medium tracking-[-0.14px]">Clear All Files</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Logout"
              onClick={onLogout}
              className="text-muted-foreground"
            >
              <LogOut className="size-4" />
              <span className="text-sm font-medium tracking-[-0.14px]">Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
