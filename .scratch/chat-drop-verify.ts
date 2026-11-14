// Throwaway SELECT-only verification for the chat-domain drop (issue #1).
// Reads DATABASE_URL from apps/web/.env; asserts each chat table's row count
// before the destructive db:push, and their absence after it.
// No writes of any kind. Run: bun .scratch/chat-drop-verify.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const CHAT_TABLES = ["chat_rooms", "chat_messages", "chat_attachments", "message_votes"];

const sql = postgres(url, { max: 1, prepare: false });

// Row counts for whichever chat tables currently exist
const existing = await sql`
  select table_name from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE'
    and table_name = any(${CHAT_TABLES})
  order by table_name
`;

const counts: Record<string, number | "absent"> = {};
for (const { table_name } of existing) {
  const rows = await sql.unsafe(`select count(*)::int as n from "${table_name}"`);
  counts[table_name] = rows[0].n;
}
for (const t of CHAT_TABLES) {
  if (!(t in counts)) counts[t] = "absent";
}

const totalRows = CHAT_TABLES.reduce(
  (sum, t) => sum + (typeof counts[t] === "number" ? (counts[t] as number) : 0),
  0,
);

console.log(JSON.stringify(counts, null, 2));
if (totalRows === 0) {
  console.log("OK: chat tables hold 0 rows total (safe to drop).");
} else {
  console.log(`STOP: chat tables hold ${totalRows} rows — do NOT run db:push.`);
  process.exitCode = 1;
}
await sql.end();
