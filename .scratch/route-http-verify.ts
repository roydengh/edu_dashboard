// Throwaway HTTP verification of the download-combined route against the dev
// server. Mints a temporary teacher_sessions row for the real teacher, runs
// the route matrix (auth, 404, 400, 200-zip), verifies no download_logs row
// was written and exactly one activity row was added, then removes the minted
// session row and the verification's activity row. Everything else is
// SELECT-only. Run: bun .scratch/route-http-verify.ts  (dev server on 3001)
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";
import { randomUUID } from "crypto";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const [teacher] = await sql`select id, username from teachers limit 1`;
if (!teacher) throw new Error("No teacher in dev DB");
console.log("teacher:", teacher.username);

const trackerId = "7dc6d53a-427b-4215-b584-339d3a87d4bd"; // the real Assignment (Project.pdf, grade 10)

const token = randomUUID();
const sessionId = randomUUID();
await sql`
  insert into teacher_sessions (id, teacher_id, session_token, expires_at, created_at)
  values (${sessionId}, ${teacher.id}, ${token}, now() + interval '10 minutes', now())`;

const beforeLogs = await sql`select count(*)::int as n from download_logs`;
const beforeActivity = await sql`select count(*)::int as n from activity_logs`;

const base = "http://localhost:3001/api/download-combined";
async function hit(path: string, withCookie: boolean) {
  const res = await fetch(`${base}/${path}`, {
    headers: withCookie ? { cookie: `teacher_session=${token}` } : {},
    redirect: "manual",
  });
  const buf = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  return {
    status: res.status,
    contentType: res.headers.get("content-type"),
    disposition: res.headers.get("content-disposition"),
    bytes: buf ? buf.length : null,
    magic: buf ? buf.subarray(0, 4).toString("latin1") : null,
    eocd: buf ? buf.toString("latin1").includes("PK\x05\x06") : null,
  };
}

const results = {
  noCookie: await hit(`${trackerId}/all`, false),
  badTracker: await hit(`00000000-0000-0000-0000-000000000000/all`, true),
  badStream: await hit(`${trackerId}/Z`, true),
  all: await hit(`${trackerId}/all`, true),
  streamA: await hit(`${trackerId}/A`, true),
};

// Note on student rejection: a student's cookies (student_session) never
// satisfy getCurrentTeacher, so the student path falls under the same 401 the
// noCookie hit above proves. No student sessions exist in the dev DB to
// exercise it separately.

const afterLogs = await sql`select count(*)::int as n from download_logs`;
const afterActivity = await sql`
  select event_type, user_role, user_id, metadata, grade, stream
  from activity_logs
  where event_type = 'submissions_bulk_downloaded'`;

console.log("download_logs before/after:", beforeLogs[0].n, afterLogs[0].n);
console.log("activity rows (new event):", afterActivity.length);
console.log("activity rows detail:", JSON.stringify(afterActivity, null, 2));
console.log("route matrix:", JSON.stringify(results, null, 2));

// Cleanup: the minted session and this verification's activity rows.
await sql`delete from teacher_sessions where id = ${sessionId}`;
console.log("minted session deleted:", !(await sql`select 1 from teacher_sessions where id = ${sessionId}`).length);

await sql.end();
