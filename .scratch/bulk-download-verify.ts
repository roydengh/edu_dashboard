// Throwaway SELECT-only inspection ahead of the bulk-download route check.
// Run: bun .scratch/bulk-download-verify.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const teachers = await sql`select id, username from teachers`;
console.log("teachers:", teachers);

const assignments = await sql`
  select id, original_name, grade, subject, category, due_date, closed
  from shared_files
  where category is not null and due_date is not null`;
console.log("assignments:", assignments);

const subs = await sql`
  select s.assignment_id, s.student_username, s.file_id, s.submitted_at,
         f.original_name, f.name as stored_name, f.shared_file_id
  from submissions s
  left join files f on f.id = s.file_id
  order by s.submitted_at desc
  limit 20`;
console.log("submissions:", subs);

const streams = await sql`select id, key, name, grade from streams order by grade, key`;
console.log("streams:", streams);

const logs = await sql`select count(*)::int as n from download_logs`;
console.log("download_logs count:", logs);

await sql.end();
