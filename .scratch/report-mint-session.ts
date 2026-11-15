// Throwaway session minter for issue #5 browser verification. Inserts one
// temporary teacher_sessions row (10-minute expiry) for the real teacher and
// prints the token; cleanup deletes it. Run: bun .scratch/report-mint-session.ts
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

const token = randomUUID();
await sql`
  insert into teacher_sessions (id, teacher_id, session_token, expires_at, created_at)
  values (${randomUUID()}, ${teacher.id}, ${token}, now() + interval '10 minutes', now())`;

console.log(JSON.stringify({ teacher: teacher.username, token }));
await sql.end();
