// Registry tests for the event vocabulary (GLOSSARY.md). The inventory test
// is the drift killer: adding, renaming, regrouping, or un-filtering an event
// fails this list until the change is made consciously — the same pattern as
// the Reset wipe-list snapshot. Pure; no DB.

import { describe, test, expect } from "bun:test";
import {
  ENTRIES,
  EVENT_GROUPS,
  eventEntry,
  eventColorClass,
  filterGroups,
  getEventTypeLabel,
  formatRelativeTime,
  parseMetadata,
  type EventType,
} from "./activity-utils";

describe("event registry", () => {
  test("every entry carries a label, chip, group, icon, color, and sentence", () => {
    const problems = Object.entries(ENTRIES).flatMap(([type, entry]) => {
      const missing: string[] = [];
      if (!entry.label) missing.push("label");
      if (!entry.filterLabel) missing.push("filterLabel");
      if (!EVENT_GROUPS[entry.group]) missing.push("group");
      if (!entry.icon) missing.push("icon");
      if (!eventColorClass(entry.color)) missing.push("color");
      if (!entry.describe) missing.push("describe");
      return missing.map((m) => `${type}: ${m}`);
    });
    expect(problems).toEqual([]);
  });

  test("the vocabulary inventory stays deliberate", () => {
    const inventory = Object.entries(ENTRIES).map(
      ([type, entry]) => `${type}:${entry.group}${entry.filterable ? "" : ":unfiltered"}`,
    );
    expect(inventory).toEqual([
      "submission:files",
      "upload:files",
      "download:files",
      "submissions_bulk_downloaded:files",
      "file_distributed:files",
      "file_deleted:files",
      "distributed_file_deleted:files",
      "teacher_file_uploaded:files",
      "teacher_file_deleted:files",
      "folder_created:folders",
      "folder_deleted:folders",
      "teacher_folder_created:folders",
      "teacher_folder_deleted:folders",
      "announcement_created:announcements",
      "announcement_updated:announcements",
      "announcement_deleted:announcements",
      "announcement_dismissed:announcements",
      "stream_created:streams",
      "stream_deleted:streams",
      "stream_duplicated:streams",
      "stream_updated:streams",
      "subjects_copied:streams",
      "student_login:students",
      "student_import:students",
      "student_created:students",
      "student_updated:students",
      "student_deleted:students",
      "students_bulk_deleted:students",
      "students_deleted_by_grade:students",
      "students_deleted_by_stream:students",
      "teacher_login:teachers",
      "teacher_created:teachers",
      "performance_upload:system",
      "data_reset:system",
    ]);
  });

  test("filter groups cover every filterable event exactly once", () => {
    const chips = filterGroups().flatMap((g) => g.events.map((e) => e.value as string)).sort();
    const expected = Object.entries(ENTRIES)
      .filter(([, entry]) => entry.filterable)
      .map(([type]) => type)
      .sort();
    expect(chips).toEqual(expected);
  });

  test("every filter group has a heading", () => {
    for (const group of filterGroups()) {
      expect(group.label).toBeTruthy();
      expect(group.events.length).toBeGreaterThan(0);
    }
  });

  test("types retired from the registry still render generically", () => {
    // "system" was retired (it was written by nobody); rows claiming it, or
    // any other future retiree, fall back to a generic entry, not a crash.
    const legacy = eventEntry("system" as unknown as EventType);
    expect(legacy.label).toBe("system");
    expect(legacy.filterable).toBe(false);
    expect(legacy.describe).toBeUndefined();
    expect(eventColorClass(legacy.color)).toBeTruthy();
    expect(getEventTypeLabel("system" as unknown as EventType)).toBe("system");
  });
});

describe("getEventTypeLabel", () => {
  test("labels derive from the registry", () => {
    expect(getEventTypeLabel("submission")).toBe("Submission");
    expect(getEventTypeLabel("data_reset")).toBe("Data reset");
  });
});

describe("formatRelativeTime", () => {
  const now = new Date("2026-11-14T12:00:00Z");
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  test("under a minute reads as just now", () => {
    expect(formatRelativeTime(ago(10), now)).toBe("just now");
    expect(formatRelativeTime(ago(59), now)).toBe("just now");
  });

  test("minutes", () => {
    expect(formatRelativeTime(ago(60), now)).toBe("1 minute ago");
    expect(formatRelativeTime(ago(5 * 60), now)).toBe("5 minutes ago");
  });

  test("hours", () => {
    expect(formatRelativeTime(ago(60 * 60), now)).toBe("1 hour ago");
    expect(formatRelativeTime(ago(3 * 60 * 60), now)).toBe("3 hours ago");
  });

  test("days", () => {
    expect(formatRelativeTime(ago(24 * 60 * 60), now)).toBe("1 day ago");
    expect(formatRelativeTime(ago(6 * 24 * 60 * 60), now)).toBe("6 days ago");
  });

  test("weeks", () => {
    expect(formatRelativeTime(ago(7 * 24 * 60 * 60), now)).toBe("1 week ago");
    expect(formatRelativeTime(ago(3 * 7 * 24 * 60 * 60), now)).toBe("3 weeks ago");
  });

  test("a month and beyond falls back to the calendar date", () => {
    const fourWeeksAgo = ago(28 * 24 * 60 * 60);
    expect(formatRelativeTime(fourWeeksAgo, now)).toBe(fourWeeksAgo.toLocaleDateString());
  });
});

describe("parseMetadata", () => {
  test("valid JSON passes through", () => {
    expect(parseMetadata('{"fileName":"a.pdf"}')).toEqual({ fileName: "a.pdf" });
  });

  test("invalid JSON becomes an empty object, never a crash", () => {
    expect(parseMetadata("not json")).toEqual({});
    expect(parseMetadata("")).toEqual({});
  });
});
