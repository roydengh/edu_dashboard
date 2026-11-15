// Throwaway SELECT-only check for issue #5 browser verification: is there a
// teacher + performance data (marks) to generate a report from? No writes.
// Run: bun .scratch/report-data-check.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const out: Record<string, unknown> = {};
out.teachers = await sql`select username from teachers`;
out.studentsByGradeStream = await sql`
  select grade, stream, count(*)::int as n from students group by grade, stream order by grade, stream`;
out.uploads = await sql`
  select grade, stream, term, student_count from performance_uploads order by created_at desc limit 6`;
out.markCounts = await sql`
  select u.grade, u.stream, u.term, count(m.id)::int as n
  from performance_uploads u join performance_marks m on m.upload_id = u.id
  group by u.grade, u.stream, u.term order by n desc limit 6`;

console.log(JSON.stringify(out, null, 2));
await sql.end();
