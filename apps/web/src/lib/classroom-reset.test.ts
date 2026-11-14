// Pure tests for the Reset (GLOSSARY.md): the derived wipe list and the
// orchestration against fakes. No DB, no disk.
//
// The snapshot test is the drift killer: it asserts the wipe list equals
// every schema table minus the keep-list, by name. Adding a table to the
// schema fails this test until the keep decision is made consciously.

import { describe, test, expect } from "bun:test";
import { getTableName } from "drizzle-orm";
import * as schema from "@my-better-t-app/db/schema";
import { resetTables, RESET_KEEP_TABLES, resetClassroomData } from "./classroom-reset";
import { createMemoryBlobStore } from "./classroom-blob";

const wipedNames = () =>
  resetTables(Object.values(schema), RESET_KEEP_TABLES)
    .map(getTableName)
    .sort();

describe("resetTables", () => {
  test("wipes every schema table except the keep-list", () => {
    expect(wipedNames()).toEqual([
      "announcements",
      "chat_attachments",
      "chat_messages",
      "chat_rooms",
      "dismissed_announcements",
      "download_logs",
      "files",
      "folders",
      "message_votes",
      "performance_marks",
      "performance_uploads",
      "shared_files",
      "stream_subjects",
      "streams",
      "student_sessions",
      "students",
      "submissions",
      "teacher_files",
      "teacher_folders",
    ]);
  });

  test("keeps teacher sign-in and the activity log", () => {
    const names = wipedNames();
    expect(names).not.toContain("teachers");
    expect(names).not.toContain("teacher_sessions");
    expect(names).not.toContain("activity_logs");
  });

  test("the keep-list spares only tables that exist in the schema", () => {
    const allNames = new Set<string>(Object.values(schema).map(getTableName));
    for (const kept of RESET_KEEP_TABLES) {
      expect(allNames.has(kept)).toBe(true);
    }
  });
});

describe("resetClassroomData", () => {
  test("deletes exactly the derived tables, clears the Stored files, records itself", async () => {
    const deleted: string[] = [];
    const blobStore = createMemoryBlobStore();
    await blobStore.put({ kind: "classroom", name: "worksheet.pdf" }, new Uint8Array([1]));
    await blobStore.put({ kind: "shared", name: "distribution.pdf" }, new Uint8Array([2]));
    const logs: Array<{ event: string; userRole?: string; details?: string }> = [];

    const result = await resetClassroomData({
      db: {
        delete: async (table) => {
          deleted.push(getTableName(table));
        },
      },
      blobStore,
      log: async (event, options) => {
        logs.push({
          event,
          userRole: options?.userRole,
          details: options?.metadata?.details ?? undefined,
        });
      },
    });

    expect(deleted.sort()).toEqual(wipedNames());
    expect(result.tablesWiped).toBe(19);
    await expect(blobStore.get({ kind: "classroom", name: "worksheet.pdf" })).rejects.toThrow();
    await expect(blobStore.get({ kind: "shared", name: "distribution.pdf" })).rejects.toThrow();
    expect(logs).toEqual([
      { event: "data_reset", userRole: "system", details: "Reset wiped 19 tables and all Stored file bytes" },
    ]);
  });

  test("bytes are cleared after rows, so a row failure never loses bytes first", async () => {
    const order: string[] = [];
    await resetClassroomData({
      db: {
        delete: async (table) => {
          order.push(`rows:${getTableName(table)}`);
        },
      },
      blobStore: {
        put: async () => {},
        get: async () => Buffer.alloc(0),
        remove: async () => {},
        copy: async () => {},
        clear: async () => {
          order.push("bytes:clear");
        },
      },
      log: async () => {
        order.push("log:data_reset");
      },
    });

    expect(order[order.length - 3]).toMatch(/^rows:/);
    expect(order[order.length - 2]).toBe("bytes:clear");
    expect(order[order.length - 1]).toBe("log:data_reset");
    expect(order.filter((step) => step.startsWith("rows:"))).toHaveLength(19);
  });
});
