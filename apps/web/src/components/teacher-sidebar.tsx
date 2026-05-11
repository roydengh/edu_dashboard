"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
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
} from "lucide-react"

const navItemColors: Record<string, string> = {
  "/teacher/dashboard": "#0064e0",
  "/teacher/dashboard/files": "#0064e0",
  "/teacher/dashboard/student-files": "#31a24c",
  "/teacher/dashboard/distribute-files": "#f2a918",
  "/teacher/dashboard/streams": "#a121ce",
  "/teacher/dashboard/announcements": "#e41e3f",
  "/teacher/dashboard/students": "#1876f2",
  "/teacher/dashboard/performance": "#e65100",
  "/teacher/dashboard/analytics": "#0ea5e9",
}

const navItems = [
  { title: "Overview", href: "/teacher/dashboard", icon: LayoutDashboard },
  { title: "My Files", href: "/teacher/dashboard/files", icon: FileIcon },
  { title: "Student Files", href: "/teacher/dashboard/student-files", icon: FolderIcon },
  { title: "Distribute Files", href: "/teacher/dashboard/distribute-files", icon: Share2 },
  { title: "Manage Streams", href: "/teacher/dashboard/streams", icon: Layers },
  { title: "Announcements", href: "/teacher/dashboard/announcements", icon: Bell },
  { title: "Manage Students", href: "/teacher/dashboard/students", icon: Users },
  { title: "Performance Reports", href: "/teacher/dashboard/performance", icon: BarChart3 },
  { title: "Analytics", href: "/teacher/dashboard/analytics", icon: PieChart },
]

interface TeacherSidebarProps {
  onLogout: () => void
  onClearAllFiles: () => void
}

export function TeacherSidebar({ onLogout, onClearAllFiles }: TeacherSidebarProps) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-3 group-data-[collapsible=icon]:p-2">
        <h2 className="text-sm font-bold tracking-[-0.14px] group-data-[collapsible=icon]:hidden">
          Teacher Dashboard
        </h2>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = pathname === item.href
                const color = navItemColors[item.href]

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
                      style={{ "--nav-color": color } as React.CSSProperties}
                    >
                      <item.icon className="size-4 transition-colors duration-200" />
                      <span className="text-sm font-medium tracking-[-0.14px] transition-colors duration-200">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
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
