// Throwaway single-hit recheck of the Content-Disposition .zip fix, with the
// same minted-session pattern: insert one teacher_sessions row, GET the route,
// then delete the session row and the one activity row this hit produced.
// Run: bun .scratch/header-recheck.ts  (dev server on 3001)
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";
import { randomUUID } from "crypto";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");
const sql = postgres(url, { max: 1, prepare: false });

const [teacher] = await sql`select id from teachers limit 1`;
const token = randomUUID();
const sessionId = randomUUID();
await sql`
  insert into teacher_sessions (id, teacher_id, session_token, expires_at, created_at)
  values (${sessionId}, ${teacher.id}, ${token}, now() + interval '5 minutes', now())`;

const res = await fetch("http://localhost:3001/api/download-combined/7dc6d53a-427b-4215-b584-339d3a87d4bd/all", {
  headers: { cookie: `teacher_session=${token}` },
});
console.log("status:", res.status);
console.log("disposition:", res.headers.get("content-disposition"));
await res.arrayBuffer();

await sql`delete from teacher_sessions where id = ${sessionId}`;
await sql`
  delete from activity_logs
  where event_type = 'submissions_bulk_downloaded'
    and metadata like '%7dc6d53a-427b-4215-b584-339d3a87d4bd%'`;
const left = await sql`select count(*)::int as n from activity_logs where event_type = 'submissions_bulk_downloaded'`;
const sessions = await sql`select count(*)::int as n from teacher_sessions where session_token = ${token}`;
console.log("cleanup — activity rows left:", left[0].n, "| minted sessions left:", sessions[0].n);
await sql.end();
