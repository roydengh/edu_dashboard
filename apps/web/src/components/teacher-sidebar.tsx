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
} from "lucide-react"

const navItems = [
  { title: "My Files", href: "/teacher/dashboard/files", icon: FileIcon },
  { title: "Student Files", href: "/teacher/dashboard/student-files", icon: FolderIcon },
  { title: "Distribute Files", href: "/teacher/dashboard/distribute-files", icon: Share2 },
  { title: "Manage Streams", href: "/teacher/dashboard/streams", icon: Layers },
  { title: "Announcements", href: "/teacher/dashboard/announcements", icon: Bell },
  { title: "Manage Students", href: "/teacher/dashboard/students", icon: Users },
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
        <h2 className="text-sm font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
          Teacher Dashboard
        </h2>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href as any} />}
                      isActive={isActive}
                      tooltip={item.title}
                      className={
                        isActive
                          ? "bg-primary/10 border-l-2 border-primary pl-[calc(0.5rem-2px)] text-primary shadow-sm shadow-primary/10"
                          : "border-l-2 border-transparent hover:border-muted-foreground/30"
                      }
                    >
                      <item.icon className={`size-4 ${isActive ? "text-primary" : ""}`} />
                      <span>{item.title}</span>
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
              <span>Activity Feed</span>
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
              <span>Clear All Files</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Logout"
              onClick={onLogout}
              className="text-muted-foreground"
            >
              <LogOut className="size-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
