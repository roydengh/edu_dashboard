import { Button } from "@my-better-t-app/ui/components/button";
import { Input } from "@my-better-t-app/ui/components/input";
import { Label } from "@my-better-t-app/ui/components/label";
import { Card, CardContent, CardHeader, CardTitle } from "@my-better-t-app/ui/components/card";
import { X, Filter } from "lucide-react";
import type { EventType, UserRole } from "@/lib/activity-utils";
import type { ActivityFilters as ActivityFiltersType } from "@/app/actions/activity";

interface ActivityFiltersProps {
  filters: ActivityFiltersType;
  onFiltersChange: (filters: ActivityFiltersType) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: "submission", label: "Submissions" },
  { value: "download", label: "Downloads" },
  { value: "upload", label: "Uploads" },
  { value: "folder_created", label: "Folders Created" },
  { value: "folder_deleted", label: "Folders Deleted" },
  { value: "file_deleted", label: "Files Deleted" },
  { value: "announcement_created", label: "Announcements Created" },
  { value: "announcement_updated", label: "Announcements Updated" },
  { value: "announcement_deleted", label: "Announcements Deleted" },
  { value: "announcement_dismissed", label: "Announcements Dismissed" },
  { value: "teacher_login", label: "Teacher Logins" },
  { value: "teacher_created", label: "Teacher Created" },
  { value: "stream_created", label: "Streams Created" },
  { value: "stream_deleted", label: "Streams Deleted" },
  { value: "system", label: "System Events" },
];

const USER_ROLES: { value: UserRole; label: string }[] = [
  { value: "student", label: "Students" },
  { value: "teacher", label: "Teachers" },
  { value: "system", label: "System" },
];

const GRADES = ["10", "11", "12"];

const STREAMS = ["A", "B", "C", "D", "E"];

export function ActivityFilters({
  filters,
  onFiltersChange,
  hasActiveFilters,
  onClearFilters,
}: ActivityFiltersProps) {
  const toggleEventType = (type: EventType) => {
    const current = filters.eventTypes || [];
    const updated = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    onFiltersChange({ ...filters, eventTypes: updated.length > 0 ? updated : undefined });
  };

  const toggleUserRole = (role: UserRole) => {
    const current = filters.userRoles || [];
    const updated = current.includes(role)
      ? current.filter((r) => r !== role)
      : [...current, role];
    onFiltersChange({ ...filters, userRoles: updated.length > 0 ? updated : undefined });
  };

  const toggleGrade = (grade: string) => {
    const current = filters.grades || [];
    const updated = current.includes(grade)
      ? current.filter((g) => g !== grade)
      : [...current, grade];
    onFiltersChange({ ...filters, grades: updated.length > 0 ? updated : undefined });
  };

  const toggleStream = (stream: string) => {
    const current = filters.streams || [];
    const updated = current.includes(stream)
      ? current.filter((s) => s !== stream)
      : [...current, stream];
    onFiltersChange({ ...filters, streams: updated.length > 0 ? updated : undefined });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="size-4" />
            Filters
          </CardTitle>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              className="text-xs h-7"
            >
              <X className="size-3 mr-1" />
              Clear All
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">Event Type</Label>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => toggleEventType(type.value)}
                className={`px-2.5 py-1 text-xs rounded-[100px] font-bold tracking-[-0.14px] border transition-colors ${
                  filters.eventTypes?.includes(type.value)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-surface-soft border-hairline-soft"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">User Role</Label>
          <div className="flex flex-wrap gap-2">
            {USER_ROLES.map((role) => (
              <button
                key={role.value}
                onClick={() => toggleUserRole(role.value)}
                className={`px-2.5 py-1 text-xs rounded-[100px] font-bold tracking-[-0.14px] border transition-colors ${
                  filters.userRoles?.includes(role.value)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-surface-soft border-hairline-soft"
                }`}
              >
                {role.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">Grade</Label>
          <div className="flex flex-wrap gap-2">
            {GRADES.map((grade) => (
              <button
                key={grade}
                onClick={() => toggleGrade(grade)}
                className={`px-2.5 py-1 text-xs rounded-[100px] font-bold tracking-[-0.14px] border transition-colors ${
                  filters.grades?.includes(grade)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-surface-soft border-hairline-soft"
                }`}
              >
                Grade {grade}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">Stream</Label>
          <div className="flex flex-wrap gap-2">
            {STREAMS.map((stream) => (
              <button
                key={stream}
                onClick={() => toggleStream(stream)}
                className={`px-2.5 py-1 text-xs rounded-[100px] font-bold tracking-[-0.14px] border transition-colors ${
                  filters.streams?.includes(stream)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-surface-soft border-hairline-soft"
                }`}
              >
                Stream {stream}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="user-search" className="text-xs text-muted-foreground mb-2 block">
            Search by User ID
          </Label>
          <Input
            id="user-search"
            placeholder="Enter user ID..."
            value={filters.userId || ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, userId: e.target.value || undefined })
            }
            className="h-8 text-sm"
          />
        </div>
      </CardContent>
    </Card>
  );
}