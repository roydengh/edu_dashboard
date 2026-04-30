"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardHeader, CardTitle, CardDescription } from "@my-better-t-app/ui/components/card";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@my-better-t-app/ui/components/dialog";
import {
  Plus,
  Trash2,
  Pencil,
  Bell,
  AlertCircle,
  AlertTriangle,
  Info,
  Calendar,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getAnnouncementById,
  getActiveAnnouncements,
  getArchivedAnnouncements,
  restoreAnnouncement,
  type Announcement,
  type CreateAnnouncementData,
  type UpdateAnnouncementData,
} from "@/app/actions/announcements";

export default function AnnouncementsPage() {
  const [announcementsData, setAnnouncementsData] = useState<Announcement[]>([]);
  const [announcementDialogOpen, setAnnouncementDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    content: "",
    teacherName: "",
    targetGrade: "" as string | null,
    priority: "normal" as "normal" | "urgent" | "critical",
    expiresAt: "",
  });
  const [archiveView, setArchiveView] = useState<"active" | "archived">("active");
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [restoringAnnouncement, setRestoringAnnouncement] = useState<Announcement | null>(null);
  const [restoreExpiryDate, setRestoreExpiryDate] = useState("");

  const loadAnnouncements = useCallback(async () => {
    try {
      const data = archiveView === "active" ? await getActiveAnnouncements() : await getArchivedAnnouncements();
      setAnnouncementsData(data);
    } catch {
      toast.error("Failed to load announcements");
    }
  }, [archiveView]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  async function handleCreateAnnouncement() {
    if (!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()) return;

    const data: CreateAnnouncementData = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
      teacherName: announcementForm.teacherName.trim(),
      targetGrade: announcementForm.targetGrade || null,
      priority: announcementForm.priority,
      expiresAt: announcementForm.expiresAt ? new Date(announcementForm.expiresAt) : null,
    };

    const result = await createAnnouncement(data);
    if (result.success) {
      toast.success("Announcement created");
      setAnnouncementDialogOpen(false);
      resetAnnouncementForm();
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  async function handleUpdateAnnouncement() {
    if (!editingAnnouncement) return;
    if (!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()) return;

    const data: UpdateAnnouncementData = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
      teacherName: announcementForm.teacherName.trim(),
      targetGrade: announcementForm.targetGrade || null,
      priority: announcementForm.priority,
      expiresAt: announcementForm.expiresAt ? new Date(announcementForm.expiresAt) : null,
    };

    const result = await updateAnnouncement(editingAnnouncement.id, data);
    if (result.success) {
      toast.success("Announcement updated");
      setAnnouncementDialogOpen(false);
      setEditingAnnouncement(null);
      resetAnnouncementForm();
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    if (!confirm("Delete this announcement?")) return;
    const result = await deleteAnnouncement(id);
    if (result.success) {
      toast.success("Announcement deleted");
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  function openCreateAnnouncementDialog() {
    setEditingAnnouncement(null);
    const defaultExpiry = new Date();
    defaultExpiry.setDate(defaultExpiry.getDate() + 7);
    setAnnouncementForm({
      title: "",
      content: "",
      teacherName: "",
      targetGrade: null,
      priority: "normal",
      expiresAt: defaultExpiry.toISOString().slice(0, 16),
    });
    setAnnouncementDialogOpen(true);
  }

  async function openEditAnnouncementDialog(id: string) {
    const announcement = await getAnnouncementById(id);
    if (announcement) {
      setEditingAnnouncement(announcement);
      setAnnouncementForm({
        title: announcement.title,
        content: announcement.content,
        teacherName: announcement.teacherName || "",
        targetGrade: announcement.targetGrade || null,
        priority: announcement.priority as "normal" | "urgent" | "critical",
        expiresAt: announcement.expiresAt ? new Date(announcement.expiresAt).toISOString().slice(0, 16) : "",
      });
      setAnnouncementDialogOpen(true);
    }
  }

  function resetAnnouncementForm() {
    setAnnouncementForm({
      title: "",
      content: "",
      teacherName: "",
      targetGrade: null,
      priority: "normal",
      expiresAt: "",
    });
  }

  async function handleRestore() {
    if (!restoringAnnouncement || !restoreExpiryDate) return;
    const result = await restoreAnnouncement(restoringAnnouncement.id, new Date(restoreExpiryDate));
    if (result.success) {
      toast.success("Announcement restored");
      setRestoreDialogOpen(false);
      setRestoringAnnouncement(null);
      setRestoreExpiryDate("");
      loadAnnouncements();
    } else {
      toast.error(result.error);
    }
  }

  function getPriorityConfig(priority: string) {
    switch (priority) {
      case "critical":
        return {
          icon: AlertCircle,
          color: "text-red-500",
          bgColor: "bg-red-50 dark:bg-red-950/20",
          borderColor: "border-red-500",
          label: "Critical",
        };
      case "urgent":
        return {
          icon: AlertTriangle,
          color: "text-amber-500",
          bgColor: "bg-amber-50 dark:bg-amber-950/20",
          borderColor: "border-amber-500",
          label: "Urgent",
        };
      default:
        return {
          icon: Info,
          color: "text-blue-500",
          bgColor: "bg-blue-50 dark:bg-blue-950/20",
          borderColor: "border-blue-500",
          label: "Normal",
        };
    }
  }

  function formatDate(date: Date) {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Manage announcements for students. Create, edit, or delete announcements by grade and priority.
        </p>
        <Button variant="outline" size="sm" onClick={openCreateAnnouncementDialog} className="min-h-[44px]">
          <Plus className="size-4" /> New Announcement
        </Button>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <Button
          variant={archiveView === "active" ? "default" : "outline"}
          size="sm"
          onClick={() => setArchiveView("active")}
        >
          Active
        </Button>
        <Button
          variant={archiveView === "archived" ? "default" : "outline"}
          size="sm"
          onClick={() => setArchiveView("archived")}
        >
          Archived
        </Button>
      </div>

      {announcementsData.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Bell className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No announcements yet</p>
          <p className="text-xs">Create your first announcement to notify students.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {announcementsData.map((announcement) => {
            const config = getPriorityConfig(announcement.priority);
            const Icon = config.icon;

            return (
              <Card key={announcement.id} className={`${config.bgColor} border-l-4 ${config.borderColor}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className={`size-4 ${config.color}`} />
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-none ${config.color} ${config.bgColor}`}>
                          {config.label}
                        </span>
                        {archiveView === "archived" && (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-none bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                            Archived
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {announcement.teacherName}
                        </span>
                        <span className="text-xs text-muted-foreground ml-auto">
                          {announcement.targetGrade ? `Grade ${announcement.targetGrade}` : "All Grades"}
                        </span>
                      </div>
                      <CardTitle className="text-base mb-1">{announcement.title}</CardTitle>
                      <CardDescription className="text-sm">
                        {announcement.content}
                      </CardDescription>
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <Calendar className="size-3" />
                        <span>
                          Expires: {announcement.expiresAt ? formatDate(announcement.expiresAt) : "Never"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {archiveView === "active" ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditAnnouncementDialog(announcement.id)}
                            className="min-w-[44px] min-h-[44px]"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDeleteAnnouncement(announcement.id)}
                            className="min-w-[44px] min-h-[44px] text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setRestoringAnnouncement(announcement);
                            const defaultExpiry = new Date();
                            defaultExpiry.setDate(defaultExpiry.getDate() + 7);
                            setRestoreExpiryDate(defaultExpiry.toISOString().slice(0, 16));
                            setRestoreDialogOpen(true);
                          }}
                          className="min-w-[44px] min-h-[44px]"
                        >
                          <RotateCcw className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={announcementDialogOpen} onOpenChange={setAnnouncementDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingAnnouncement ? "Edit Announcement" : "Create Announcement"}</DialogTitle>
            <DialogDescription>
              {editingAnnouncement ? "Update the announcement details" : "Create a new announcement for students"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="announcement-title">Title *</Label>
              <Input
                id="announcement-title"
                value={announcementForm.title}
                onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                placeholder="Enter announcement title"
                maxLength={200}
                autoFocus
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="announcement-content">Content *</Label>
              <textarea
                id="announcement-content"
                value={announcementForm.content}
                onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                placeholder="Enter announcement content"
                rows={4}
                maxLength={1000}
                className="flex min-h-[100px] w-full rounded-none border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="teacher-name">Teacher Name *</Label>
              <Input
                id="teacher-name"
                value={announcementForm.teacherName}
                onChange={(e) => setAnnouncementForm({ ...announcementForm, teacherName: e.target.value })}
                placeholder="Enter your name"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="announcement-grade">Target Grade</Label>
                <select
                  id="announcement-grade"
                  value={announcementForm.targetGrade || ""}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, targetGrade: e.target.value || null })}
                  className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Grades</option>
                  <option value="10">Grade 10</option>
                  <option value="11">Grade 11</option>
                  <option value="12">Grade 12</option>
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="announcement-priority">Priority</Label>
                <select
                  id="announcement-priority"
                  value={announcementForm.priority}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value as "normal" | "urgent" | "critical" })}
                  className="flex h-10 w-full rounded-none border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="announcement-expires">Expires At</Label>
              <Input
                id="announcement-expires"
                type="datetime-local"
                value={announcementForm.expiresAt}
                onChange={(e) => setAnnouncementForm({ ...announcementForm, expiresAt: e.target.value })}
                min={new Date().toISOString().slice(0, 16)}
              />
              <p className="text-xs text-muted-foreground">Leave empty for no expiry</p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAnnouncementDialogOpen(false);
                setEditingAnnouncement(null);
                resetAnnouncementForm();
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              onClick={editingAnnouncement ? handleUpdateAnnouncement : handleCreateAnnouncement}
              disabled={!announcementForm.title.trim() || !announcementForm.content.trim() || !announcementForm.teacherName.trim()}
              className="min-h-[44px]"
            >
              {editingAnnouncement ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Announcement</DialogTitle>
            <DialogDescription>
              Update the expiry date to restore this announcement to active status
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="restore-date">New Expiry Date</Label>
              <Input
                id="restore-date"
                type="datetime-local"
                value={restoreExpiryDate}
                onChange={(e) => setRestoreExpiryDate(e.target.value)}
                min={new Date().toISOString().slice(0, 16)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Original expiry: {restoringAnnouncement?.expiresAt ? formatDate(restoringAnnouncement.expiresAt) : "Never"}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRestoreDialogOpen(false);
                setRestoringAnnouncement(null);
                setRestoreExpiryDate("");
              }}
              className="min-h-[44px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRestore}
              disabled={!restoreExpiryDate}
              className="min-h-[44px]"
            >
              Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
