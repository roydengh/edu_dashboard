// Throwaway acceptance check for the migration re-baseline (issue #2).
// Creates a scratch database on the same Postgres server, runs
// `bun run db:migrate` against it, and verifies the provisioning result.
// The dev DB (ap2_dev) is never touched — its URL is only parsed for
// host/credentials. Run: bun .scratch/fresh-migrate-verify.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const devUrl = m[1].trim().replace(/^["']|["']$/g, "");

const SCRATCH_DB = "ap2_migrate_verify";
const scratchUrl = new URL(devUrl);
scratchUrl.pathname = `/${SCRATCH_DB}`;
const maintenanceUrl = new URL(devUrl);
maintenanceUrl.pathname = "/postgres";

const fail: string[] = [];
const ok = (label: string, detail: string) => console.log(`  OK  ${label}: ${detail}`);
const bad = (label: string, detail: string) => {
  fail.push(label);
  console.log(`  FAIL ${label}: ${detail}`);
};
const connect = (url: URL) =>
  postgres(url.toString(), { max: 1, prepare: false, onnotice: () => {} });

// 1. Fresh scratch database
let admin = connect(maintenanceUrl);
await admin.unsafe(`drop database if exists "${SCRATCH_DB}"`);
await admin.unsafe(`create database "${SCRATCH_DB}"`);
await admin.end();
console.log(`scratch DB "${SCRATCH_DB}" created`);

try {
  // 2. bun run db:migrate against the scratch DB (env wins over dotenv)
  const proc = Bun.spawn([process.execPath, "run", "db:migrate"], {
    cwd: fileURLToPath(new URL("../packages/db", import.meta.url)),
    env: { ...process.env, DATABASE_URL: scratchUrl.toString() },
    stdout: "inherit",
    stderr: "inherit",
  });
  const exitCode = await proc.exited;
  console.log(`bun run db:migrate exited with ${exitCode}`);
  if (exitCode !== 0) bad("migrate exit code", String(exitCode));
  else ok("migrate exit code", "0");

// 3. Verify provisioning result
const sql = connect(scratchUrl);

const tables = (
  await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`
).map((r) => r.table_name);
const EXPECTED_TABLES = [
  "activity_logs", "announcements", "dismissed_announcements", "download_logs",
  "files", "folders", "performance_marks", "performance_uploads", "shared_files",
  "stream_subjects", "streams", "student_sessions", "students", "submissions",
  "teacher_files", "teacher_folders", "teacher_sessions", "teachers",
];
const missing = EXPECTED_TABLES.filter((t) => !tables.includes(t));
const extra = tables.filter((t) => !EXPECTED_TABLES.includes(t));
if (missing.length === 0 && extra.length === 0) ok("public tables", `${tables.length}/18 exact match`);
else bad("public tables", `missing=[${missing}] extra=[${extra}]`);

const migrationsTable = await sql`
  select table_schema from information_schema.tables
  where table_name = '__drizzle_migrations'`;
if (migrationsTable.length > 0) ok("__drizzle_migrations", `present in schema ${migrationsTable[0].table_schema}`);
else bad("__drizzle_migrations", "missing — migrate bookkeeping not written");

const fks = await sql`
  select rc.constraint_name, tc.table_name, rc.delete_rule
  from information_schema.table_constraints tc
  join information_schema.referential_constraints rc
    on tc.constraint_name = rc.constraint_name and tc.constraint_schema = rc.constraint_schema
  where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
  order by tc.table_name`;
const allCascade = fks.every((r) => r.delete_rule === "CASCADE");
if (fks.length === 5 && allCascade) ok("foreign keys", `5/5, all ON DELETE CASCADE`);
else bad("foreign keys", `${fks.length} found, delete_rules=[${fks.map((r) => r.delete_rule)}]`);

const uniques = await sql`
  select constraint_name from information_schema.table_constraints
  where constraint_type = 'UNIQUE' and table_schema = 'public' and constraint_name like '%_unique'`;
if (uniques.length === 5) ok("unique constraints", `5: ${uniques.map((r) => r.constraint_name).join(", ")}`);
else bad("unique constraints", `${uniques.length} named *_unique constraints`);

const refCount = await sql`
  select table_name from information_schema.columns
  where table_schema = 'public' and column_name = 'reference_count'`;
if (refCount.length === 0) ok("reference_count", "absent everywhere");
else bad("reference_count", `still on: ${refCount.map((r) => r.table_name)}`);

// 4. Functional spot-check: auth path (teacher + FK'd session) works
try {
  // created_at has an app-level $defaultFn, not a DB DEFAULT — supply it here
  await sql`insert into teachers (id, username, name, password_hash, created_at)
            values ('probe-teacher', '__migrate_probe', 'Migrate Probe', 'x', now())`;
  await sql`insert into teacher_sessions (id, teacher_id, session_token, expires_at, created_at)
            values ('probe-session', 'probe-teacher', 'probe-token', now() + interval '1 hour', now())`;
  const n = await sql`select count(*)::int as n from teacher_sessions`;
  if (n[0].n === 1) ok("functional probe", "teacher + session insert via FK succeeded");
  else bad("functional probe", `session rows = ${n[0].n}`);
} catch (e) {
  bad("functional probe", String(e));
}

await sql.end();
} finally {
  // 5. Drop scratch DB — even if migrate or a check threw
  admin = connect(maintenanceUrl);
  await admin.unsafe(`drop database if exists "${SCRATCH_DB}"`);
  await admin.end();
  console.log(`scratch DB "${SCRATCH_DB}" dropped`);
}

if (fail.length > 0) {
  console.log(`\nFAILED: ${fail.join(", ")}`);
  process.exit(1);
}
console.log("\nALL CHECKS PASSED — fresh db:migrate provisions a working DB");
