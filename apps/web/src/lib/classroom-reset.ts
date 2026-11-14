// The Reset (GLOSSARY.md): erase all classroom data in one operation — every
// table except teacher sign-in and the activity log, plus every Stored file's
// bytes. Dev-only: reached exclusively through the db:reset script, which runs
// outside the Next server. No UI and no RPC entry ships in the app, so nothing
// in a deployed instance can trigger it.
//
// The wipe list is derived from the schema, never hand-listed: a new table is
// wiped automatically unless the keep-list explicitly spares it. The pure test
// snapshots the derived list, so every schema change fails the snapshot until
// the keep decision is made consciously — the drift that stranded Submission
// rows under the old hand-listed wipe cannot come back silently.

import { getTableName, is, Table } from "drizzle-orm";
import * as schema from "@my-better-t-app/db/schema";
import type { BlobStore } from "./classroom-blob";
import type { EventType, UserRole, ActivityMetadata } from "./activity-utils";

// Reset keeps Teacher sign-in and the Attribution log; everything else goes.
export const RESET_KEEP_TABLES: ReadonlySet<string> = new Set([
  "teachers",
  "teacher_sessions",
  "activity_logs",
]);

/** Pure: the tables a Reset wipes — every schema table except the keep-list, name-sorted. */
export function resetTables(all: unknown[], keep: ReadonlySet<string>): Table[] {
  return all
    .filter((t): t is Table => is(t, Table))
    .filter((t) => !keep.has(getTableName(t)))
    .sort((a, b) => getTableName(a).localeCompare(getTableName(b)));
}

// Dependencies are injected so the whole orchestration is testable with fakes:
// a db that records deletes, the memory blob store, a recording log.
export interface ResetDeps {
  db: { delete(table: Table): PromiseLike<unknown> };
  blobStore: BlobStore;
  log: (eventType: EventType, options?: { userRole?: UserRole; metadata?: ActivityMetadata }) => Promise<void>;
}

/**
 * Wipe rows first, then bytes, then record the reset itself. The activity log
 * survives the wipe precisely so the log can answer what happened — including
 * the reset. Bytes go after rows: a failure there strands orphaned bytes
 * (harmless), never rows pointing at missing blobs.
 */
export async function resetClassroomData(deps: ResetDeps): Promise<{ tablesWiped: number }> {
  const tables = resetTables(Object.values(schema), RESET_KEEP_TABLES);

  for (const table of tables) {
    await deps.db.delete(table);
  }

  await deps.blobStore.clear();

  await deps.log("data_reset", {
    userRole: "system",
    metadata: { details: `Reset wiped ${tables.length} tables and all Stored file bytes` },
  });

  return { tablesWiped: tables.length };
}
