// One-off data fix for issue #7: delete download_logs rows whose file_id
// matches no files row — the dangling ledger rows that predate the
// delete-with-the-file cleanup. SELECT first (prints the rows it is about to
// remove), then DELETE with the same predicate, then verify zero remain.
// Reads DATABASE_URL from apps/web/.env. Run: bun .scratch/db-fix-download-logs.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

// The exact predicate, stated once and reused for the delete. A fresh fragment
// per call — re-awaiting one postgres.js Query returns its cached rows.
const dangling = () => sql`
  select dl.id, dl.file_id, dl.session_id, dl.downloaded_at
  from download_logs dl
  where not exists (select 1 from files f where f.id = dl.file_id)
`;

const victims = await dangling();
console.log(`Dangling download_logs rows found: ${victims.length}`);
for (const row of victims) console.log(JSON.stringify(row));

if (victims.length > 0) {
  const result = await sql`
    delete from download_logs dl
    where not exists (select 1 from files f where f.id = dl.file_id)
  `;
  console.log(`Deleted: ${result.count}`);
}

const remaining = await dangling();
console.log(`Dangling rows remaining after fix: ${remaining.length}`);

await sql.end();
