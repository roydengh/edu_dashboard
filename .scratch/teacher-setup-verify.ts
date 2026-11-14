// Throwaway SELECT-only check for issue #9 (first-teacher setup).
// Reads DATABASE_URL from apps/web/.env. No writes.
// Run: bun .scratch/teacher-setup-verify.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const out: Record<string, unknown> = {};
out.teachers = await sql`select id, username, name, created_at from teachers`;
out.teacherCount = await sql`select count(*)::int as n from teachers`;
out.activityTotals = await sql`
  select user_id, user_role, count(*)::int as n, max(timestamp) as latest
  from activity_logs group by user_id, user_role order by n desc limit 10`;
out.recentEvents = await sql`
  select event_type, user_id, user_role, timestamp
  from activity_logs order by timestamp desc limit 8`;

console.log(JSON.stringify(out, null, 2));
await sql.end();
