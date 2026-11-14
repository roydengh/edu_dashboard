// The Attribution writer (GLOSSARY.md): one module for writing activity
// events. Plain module (deliberately NOT "use server") so actions, lib
// modules, and dev scripts all cross the same interface without importing
// from an actions file — and so the writer is not itself an RPC endpoint a
// client could POST forged events to. See ADR-0001 for the identity model
// the automatic attribution relies on.

import { randomUUID } from "crypto";
import { db } from "@my-better-t-app/db";
import { activityLogs } from "@my-better-t-app/db/schema";
import { currentIdentity, type Identity } from "@/lib/identity";
import type { EventType, PayloadOf, UserRole } from "@/lib/activity-utils";

export interface LogActivityOptions<K extends EventType = EventType> {
  userRole?: UserRole;
  userId?: string | null;
  metadata?: PayloadOf<K>;
  grade?: string | null;
  stream?: string | null;
}

/** Pure: the Attribution stamp for one event. The identity context set by
 * teacherAction/teacherQuery (or runAs) wins unless the caller says otherwise —
 * student and device flows pass explicit options instead. */
export function resolveAttribution(
  identity: Identity | null,
  options: Pick<LogActivityOptions, "userRole" | "userId"> = {},
): { userRole: UserRole; userId: string | null } {
  const userRole: UserRole =
    options.userRole ?? (identity?.kind === "teacher" ? "teacher" : "student");
  const userId =
    options.userId ??
    (identity?.kind === "teacher" ? identity.teacher.username : identity?.student.username ?? null);
  return { userRole, userId };
}

/**
 * Writes one activity event. The metadata payload is keyed to the event type
 * (PayloadOf<K>), so hand-assembling the wrong fields is a compile error —
 * the vocabulary in lib/activity-utils is the one contract. Logging never
 * fails the calling action.
 */
export async function logActivity<K extends EventType>(eventType: K, options: LogActivityOptions<K> = {}) {
  try {
    const { userRole, userId } = resolveAttribution(currentIdentity(), options);

    await db.insert(activityLogs).values({
      id: randomUUID(),
      eventType,
      userId,
      userRole,
      metadata: JSON.stringify(options.metadata ?? {}),
      timestamp: new Date(),
      grade: options.grade ?? null,
      stream: options.stream ?? null,
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}
