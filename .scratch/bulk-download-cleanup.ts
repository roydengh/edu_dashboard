// Throwaway cleanup: removes the activity rows the route-http-verify script
// produced (event submissions_bulk_downloaded for tracker 7dc6d53a…, the
// verification's own artifacts — never real usage). Deletes exactly those
// rows, nothing else. Run: bun .scratch/bulk-download-cleanup.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const doomed = await sql`
  select id, metadata from activity_logs
  where event_type = 'submissions_bulk_downloaded'
    and metadata like '%7dc6d53a-427b-4215-b584-339d3a87d4bd%'`;
console.log("rows to delete:", doomed.length);
for (const row of doomed) console.log(" -", row.id, row.metadata);

if (doomed.length > 0) {
  await sql`
    delete from activity_logs
    where event_type = 'submissions_bulk_downloaded'
      and metadata like '%7dc6d53a-427b-4215-b584-339d3a87d4bd%'`;
  const left = await sql`
    select count(*)::int as n from activity_logs
    where event_type = 'submissions_bulk_downloaded'`;
  console.log("remaining rows with that event type:", left[0].n);
}

await sql.end();
