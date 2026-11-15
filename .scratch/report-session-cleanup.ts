// Throwaway cleanup for issue #5 browser verification: deletes the minted
// teacher_sessions row. Run: bun .scratch/report-session-cleanup.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const token = "e861726e-fafc-42d5-b911-87fe1efe47f6";
await sql`delete from teacher_sessions where session_token = ${token}`;
const left = await sql`select count(*)::int as n from teacher_sessions where session_token = ${token}`;
console.log("minted session deleted:", left[0].n === 0);
await sql.end();
