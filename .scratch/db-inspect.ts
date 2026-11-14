// Throwaway SELECT-only inspection of the live PostgreSQL database.
// Reads DATABASE_URL from apps/web/.env and queries information_schema / pg_catalog.
// No writes of any kind. Run: bun .scratch/db-inspect.ts
import { readFileSync } from "node:fs";
import postgres from "../packages/db/node_modules/postgres/src/index.js";

const envText = readFileSync(new URL("../apps/web/.env", import.meta.url), "utf8");
const m = envText.match(/^DATABASE_URL=(.*)$/m);
if (!m) throw new Error("DATABASE_URL not found in apps/web/.env");
const url = m[1].trim().replace(/^["']|["']$/g, "");

const sql = postgres(url, { max: 1, prepare: false });

const out: Record<string, unknown> = {};

// All schemas that hold tables (catch non-public drift too)
out.schemas = await sql`
  select table_schema, count(*)::int as tables
  from information_schema.tables
  group by table_schema
  order by table_schema
`;

// Relations (tables AND views, any schema except system ones)
out.relations = await sql`
  select table_schema, table_name, table_type
  from information_schema.tables
  where table_schema not in ('pg_catalog', 'information_schema')
  order by table_schema, table_type, table_name
`;

// Columns for the public schema (the app's schema)
out.publicColumns = await sql`
  select table_name, ordinal_position, column_name, data_type,
         is_nullable, column_default, character_maximum_length,
         numeric_precision, numeric_scale
  from information_schema.columns
  where table_schema = 'public'
  order by table_name, ordinal_position
`;

// Enum types and their labels
out.enums = await sql`
  select t.typname as enum_name, array_agg(e.enumlabel order by e.enumsortorder) as labels
  from pg_type t
  join pg_enum e on e.enumtypid = t.oid
  group by t.typname
  order by t.typname
`;

// Foreign keys (public schema)
out.foreignKeys = await sql`
  select tc.table_name, kcu.column_name,
         ccu.table_name as references_table, ccu.column_name as references_column
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
  join information_schema.constraint_column_usage ccu
    on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
  where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
  order by tc.table_name, kcu.column_name
`;

// Exact row counts for every public base table
const publicTables = (out.relations as Array<{ table_schema: string; table_name: string; table_type: string }>)
  .filter((r) => r.table_schema === "public" && r.table_type === "BASE TABLE")
  .map((r) => r.table_name);

out.rowCounts = {} as Record<string, number>;
for (const t of publicTables) {
  const rows = await sql.unsafe(`select count(*)::int as n from "${t}"`);
  (out.rowCounts as Record<string, number>)[t] = rows[0].n;
}

// Dropped columns (holes in ordinal positions) across all public tables
out.droppedColumns = await sql`
  select c.relname as table_name, a.attname as dropped_name,
           a.attnum as ordinal_position, t.typname as was_type
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_type t on t.oid = a.atttypid
  where n.nspname = 'public' and a.attisdropped = true and c.relkind = 'r'
  order by c.relname, a.attnum
`;

// Debug: raw pg_attribute rows for shared_files
out.sharedFilesAttributes = await sql`
  select attnum, attname, attisdropped, atttypid::regtype::text as type
  from pg_attribute
  where attrelid = 'shared_files'::regclass
  order by attnum
`;

// Unique + primary key constraints (public schema)
out.uniqueConstraints = await sql`
  select tc.table_name, tc.constraint_type, tc.constraint_name, kcu.column_name
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
  where tc.table_schema = 'public' and tc.constraint_type in ('UNIQUE', 'PRIMARY KEY')
  order by tc.table_name, tc.constraint_name, kcu.ordinal_position
`;

// Full FK definitions including ON DELETE behavior
out.foreignKeyDefs = await sql`
  select conrelid::regclass::text as table_name, conname,
         pg_get_constraintdef(oid) as definition
  from pg_constraint
  where contype = 'f' and connamespace = 'public'::regnamespace
  order by conrelid::regclass::text, conname
`;

// Small tables: dump every row for disk-vs-DB reconciliation and usage facts
out.rows = {} as Record<string, unknown[]>;
const smallTables = ["files", "shared_files", "download_logs", "announcements", "dismissed_announcements", "performance_uploads"];
for (const t of smallTables) {
  (out.rows as Record<string, unknown[]>)[t] = await sql.unsafe(`select * from "${t}"`);
}

// Bounded samples for the bigger tables
out.samples = {
  activity_logs_by_event: await sql.unsafe(
    `select event_type, count(*)::int as n from activity_logs group by event_type order by n desc`,
  ),
  activity_logs_recent: await sql.unsafe(
    `select event_type, user_id, user_role, grade, stream, timestamp from activity_logs order by timestamp desc limit 5`,
  ),
  folders_by_grade: await sql.unsafe(
    `select grade, count(*)::int as n, count(parent_id)::int as with_parent from folders group by grade order by grade`,
  ),
  folders_top_level: await sql.unsafe(
    `select name, grade from folders where parent_id is null order by grade, name`,
  ),
  students_by_grade_stream: await sql.unsafe(
    `select grade, stream, count(*)::int as n from students group by grade, stream order by grade, stream`,
  ),
  students_sample: await sql.unsafe(`select * from students limit 2`),
  stream_subjects_sample: await sql.unsafe(`select * from stream_subjects limit 3`),
  performance_marks_sample: await sql.unsafe(`select * from performance_marks limit 2`),
};

// Has drizzle's migrations bookkeeping table ever been created here?
out.drizzleMigrations = await sql`
  select table_schema, table_name
  from information_schema.tables
  where table_name ilike '%drizzle%' or table_name ilike '%migration%'
`;

console.log(JSON.stringify(out, null, 2));
await sql.end();
