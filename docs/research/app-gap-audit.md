# App gap audit — edu_dashboard

**Date:** 2026-11-14 · **Repo:** branch `dev` @ `113c4c6` · **Bun** 1.4.3 · **Live DB:** `ap2_dev` @ `localhost:5432` (from `apps/web/.env`)

**Method.** Read-only audit: (1) three parallel read-only Explore agents produced the surface inventory, the per-table usage/dead-code analysis, and the vocabulary-vs-code mapping; (2) the live database was inspected with one throwaway SELECT-only script, `.scratch/db-inspect.ts` (bun + `postgres-js`; queries `information_schema.tables/columns/table_constraints`, `pg_attribute`, `pg_constraint`, exact `count(*)` per table, and full row dumps of the small tables); (3) git history dated the drift. Every claim cites `file:line`, or the SQL query + its result for DB facts. Inferences are labeled. The only artifacts created are this report and the inspection script.

---

## 1. Inventory

### 1.1 Schema tables — `packages/db/src/schema/index.ts` (22 tables, 154 columns)

All PKs are `text` ids with JS-side `$defaultFn(randomUUID)` (no DB default); all timestamps are `timestamp without time zone`; no pg enums anywhere (DB query: `pg_enum` join → 0 rows).

| Table | Cols | Defined at | Purpose | Constraints declared |
|---|---|---|---|---|
| `folders` | 6 | `index.ts:3-10` | Classroom folder tree, per grade | — (no FK on `parent_id`) |
| `files` | 10 | `index.ts:12-23` | Universal file-record table (classroom + submissions) | — (no FK on `folder_id`/`shared_file_id`) |
| `shared_files` | 13 | `index.ts:25-39` | Distributed file / assignment record | — |
| `download_logs` | 4 | `index.ts:41-46` | Download-once ledger per device session | — |
| `submissions` | 5 | `index.ts:52-58` | One row per student work upload (re-upload = 2nd row) | — (comment `index.ts:48-51`: "no declared cross-domain FKs") |
| `streams` | 7 | `index.ts:60-68` | Grade × stream definitions (key, name, icon) | — |
| `stream_subjects` | 4 | `index.ts:70-75` | Subjects owned by a stream | FK `stream_id` → `streams` cascade |
| `announcements` | 9 | `index.ts:77-87` | Teacher announcements (denormalized `teacher_name`) | — |
| `dismissed_announcements` | 4 | `index.ts:89-94` | Per-device dismissal dedup | FK `announcement_id` → `announcements` cascade |
| `activity_logs` | 8 | `index.ts:96-105` | Audit events; `metadata` is TEXT (JSON string), not jsonb | — |
| `chat_rooms` | 7 | `index.ts:107-115` | Chat rooms scoped by grade/stream | — |
| `chat_messages` | 10 | `index.ts:117-128` | Chat messages with Q&A flags (`is_answered`) | FK `room_id` → `chat_rooms` cascade |
| `chat_attachments` | 8 | `index.ts:130-139` | Chat file attachments | FK `message_id` → `chat_messages` cascade |
| `message_votes` | 5 | `index.ts:141-147` | Votes on chat messages | FK `message_id` → `chat_messages` cascade |
| `students` | 7 | `index.ts:149-157` | Identifier-only students (no password) | UNIQUE `username`, `student_number` |
| `student_sessions` | 5 | `index.ts:159-165` | Server-tracked student sessions | UNIQUE `session_token`; FK `student_id` cascade |
| `teachers` | 5 | `index.ts:167-173` | Per-teacher accounts (`password_hash`) | UNIQUE `username` |
| `teacher_sessions` | 5 | `index.ts:175-181` | Server-tracked teacher sessions | UNIQUE `session_token`; FK `teacher_id` cascade |
| `teacher_folders` | 6 | `index.ts:183-190` | "My Files" folder tree | — |
| `teacher_files` | 10 | `index.ts:192-203` | "My Files" file records | — |
| `performance_uploads` | 7 | `index.ts:205-213` | One CSV upload (grade/stream/term) | — |
| `performance_marks` | 9 | `index.ts:215-225` | Per-student per-subject marks | FK `upload_id` → `performance_uploads` cascade |

### 1.2 Routes — `apps/web/src/app/` (18 pages, 1 auth-gated layout, no middleware)

No `middleware.ts`/`proxy.ts` exists under `apps/web/src`. Root layout `src/app/layout.tsx` carries no auth logic.

| Route | File | Purpose |
|---|---|---|
| `/` | `src/app/page.tsx` | Landing: role cards → `/student`, `/teacher` (`page.tsx:14,33`) |
| `/student` | `src/app/student/page.tsx` | Student login (username or student number) via `loginStudent` |
| `/student/login` | `src/app/student/login/page.tsx` | Redirect shim → `/student` (`page.tsx:9`) |
| `/student/dashboard` | `src/app/student/dashboard/page.tsx` | Browse subject folders, download files, upload submissions, announcements; client-side auth gate (`page.tsx:52`) |
| `/teacher` | `src/app/teacher/page.tsx` | Teacher login; first-run setup form when `getAuthSetupStatus().needsSetup` |
| `/teacher/activity` | `src/app/teacher/activity/page.tsx` | Activity log viewer; **standalone** auth gate to `/teacher` (`page.tsx:37`) — renders outside the dashboard shell |
| `/teacher/dashboard` | `src/app/teacher/dashboard/page.tsx` | Stat cards; layout `layout.tsx:25` gates all dashboard pages (`getTeacherSession()` → redirect `/teacher`) |
| `/teacher/dashboard/analytics` | `…/analytics/page.tsx` | Charts over `getAnalyticsData` |
| `/teacher/dashboard/announcements` | `…/announcements/page.tsx` | Announcements CRUD |
| `/teacher/dashboard/classroom-files` | `…/classroom-files/page.tsx` | Classroom file browser per grade/subject/subfolder; submissions view; close/reopen assignments |
| `/teacher/dashboard/distribute-files` | `…/distribute-files/page.tsx` | Distribute to grades/streams/subjects |
| `/teacher/dashboard/files` | `…/files/page.tsx` | Teacher "My Files" manager |
| `/teacher/dashboard/grades` | `…/grades/page.tsx` | Redirect shim → `/teacher/dashboard/classroom-files` (`page.tsx:10`) |
| `/teacher/dashboard/performance` | `…/performance/page.tsx` | Performance CSV upload + per-student data |
| `/teacher/dashboard/reports` | `…/reports/page.tsx` | Student report cards ("Generate SA-style school report cards", `page.tsx:275`) |
| `/teacher/dashboard/streams` | `…/streams/page.tsx` | Stream management (create/delete/duplicate, subjects) |
| `/teacher/dashboard/students` | `…/students/page.tsx` | Student management (CSV import, CRUD, bulk delete) |
| `/teacher/dashboard/submissions` | `…/submissions/page.tsx` | Submission tracker (classroom-files actions) |

Empty route directories (no `page.tsx`/`route.ts` inside — no route is generated): `teacher/dashboard/assignments/`, `api/combine-submissions/`, `api/merge-submissions/`, `api/download-combined/[trackerId]/[streamKey]/` (verified: `ls -la`, all empty, directory dates May 2026).

### 1.3 Server actions — `apps/web/src/app/actions/` (10 files, 62 function exports)

| File | Exports (R = read, M = mutates) |
|---|---|
| `auth.ts` | `getTeacherSession:27` R, `getStudentSession:32` R, `getAuthSetupStatus:37` R, `setupFirstTeacher:42` M, `loginTeacher:82` M, `logoutTeacher:106` M, `loginStudent:111` M, `logoutStudent:158` M |
| `announcements.ts` | `getAnnouncements:40` R, `getAllAnnouncements:71` R, `createAnnouncement:75` M, `updateAnnouncement:105` M, `deleteAnnouncement:135` M, `dismissAnnouncement:153` M, `getActiveAnnouncements:194` R, `getArchivedAnnouncements:203` R, `restoreAnnouncement:212` M, `getAnnouncementById:221` R |
| `folders.ts` | `getFolders:12` R, `getAllFolders:25` R, `createFolder:29` M, `renameFolder:73` M, `deleteFolder:93` M |
| `grades.ts` | `getGradeStatistics:12` R, `getTotalStudentCount:24` R, `getTotalStreamCount:29` R, `getActiveAnnouncementCount:35` R |
| `streams.ts` | `getStreams:23` R, `createStream:49` M, `deleteStream:81` M, `duplicateStream:108` M, `createMultipleStreams:159` M, `updateStreamDetails:228` M, `addSubjectToStream:244` M, `bulkAddSubjectsToStream:269` M, `removeSubjectFromStream:305` M, `bulkCopySubjectsToStreams:312` M |
| `students.ts` | `importStudentsFromCSV:22` M, `createStudent:104` M, `getStudents:163` R, `updateStudent:180` M, `deleteStudent:219` M, `getStudentCountForStream:235` R, `bulkDeleteStudents:243` M, `deleteStudentsByGrade:262` M, `deleteStudentsByStream:284` M |
| `teacherFiles.ts` | `getTeacherFolders:11` R, `getAllTeacherFolders:21` R, `createTeacherFolder:25` M, `renameTeacherFolder:49` M, `deleteTeacherFolder:88` M, `getTeacherFiles:90` R, `searchTeacherFiles:100` R, `uploadTeacherFile:114` M, `deleteTeacherFile:169` M, `updateTeacherFile:171` M, `getTeacherFileCount:181` R, `getTeacherFolderCount:186` R |
| `classroom-files.ts` | `getGradesForDistribution:35` R, `getSubjectsForGrade:37` R, `getStreamsWithSubject:39` R, `getSubFoldersForSubject:44` R, `distributeFile:53` M, `getDistributedFiles:57` R, `deleteDistributedFile:59` M, `getAssignmentSubmissions:61` R, `closeAssignmentAction:63` M, `reopenAssignmentAction:65` M, `getFiles:71` R, `getFilesWithSubmissionCount:73` R, `deleteFile:78` M, `getStudentFiles:84` R (student-gated), `getAssignmentForFolder:89` R (student-gated) |
| `performance.ts` | `uploadPerformanceCSV:59` M, `getPerformanceData:243` R, `getSubjectAverages:311` R, `getAnalyticsData:355` R, `getCSVTemplate:373` R, `getUploadHistory:388` R |
| `reports.ts` | `generateReportData:9` R (+ type re-exports) |
| `activity.ts` | `getActivityLogs:9` R (teacher-gated), `getActivitySummary:71` R |

### 1.4 API handlers — `apps/web/src/app/api/` (5)

| Method | Path | File | Purpose |
|---|---|---|---|
| POST | `/api/upload` | `api/upload/route.ts:13` | Student/teacher classroom upload with policy validation (`lib/classroom-files`), auth via `lib/identity` |
| POST | `/api/distribute-file` | `api/distribute-file/route.ts:8` | Teacher-authenticated distribution (calls lib `distribute` directly) |
| POST | `/api/teacher-upload` | `api/teacher-upload/route.ts:9` | Teacher-authenticated "My Files" upload |
| GET | `/api/download/[fileId]` | `api/download/[fileId]/route.ts:7` | Classroom file stream; enforces download-once via `claimDownload` |
| GET | `/api/teacher-download/[fileId]` | `api/teacher-download/[fileId]/route.ts:6` | "My Files" binary stream |

### 1.5 Lib modules — `apps/web/src/lib/` (10)

| Module | Role | Test file |
|---|---|---|
| `identity.ts` | Session/cookie/identity core (cookies `identity.ts:19-21`; action wrappers `:296-380`) | yes |
| `academic.ts` | Static academic constants (`GRADES :7`, `TERMS :9`, `SUBJECTS :11-38`, `STREAM_MAPPINGS :40`) | yes |
| `classroom-files.ts` | File/assignment domain logic (979 lines; policies `:53-77`, `resolveAssignmentState :142`, `submitWork :325`, `claimDownload :947`) | yes |
| `classroom-blob.ts` | Blob storage abstraction; FS store rooted at `uploads/` (`:18-22,61-62`), `blob` singleton `:134` | yes |
| `classroom-reset.ts` | Dev-only reset; header `:1-10` states "No UI and no RPC entry ships in the app" | yes |
| `folder-skeleton.ts` | Grade × subject × subfolder seeding (`SUBJECT_SUBFOLDERS :14`, `ensureSubjectFolders :17`) | **no test** |
| `activity-log.ts` | Audit event writer (`resolveAttribution :25`, `logActivity :43`) | yes |
| `activity-utils.tsx` | Event registry + feed presentation (ENTRIES `:268`, fail-closed registry per header `:1-11`) | yes |
| `report-utils.ts` | Report assembly (`getAchievementLevel :20`, `buildStudentReports :58`) | yes |
| `activity-utils`-adjacent components | `components/activity-feed.tsx`, `activity-event-item.tsx`, `activity-filters.tsx`, `activity-summary-cards.tsx` | — |

### 1.6 Domain docs

- `GLOSSARY.md` — 17 terms, all of which map to code (see §4): Grade, Stream, Subject, Teacher, Student, Session, Device session, Attribution, Event vocabulary, Classroom files, Distributed file, Assignment, Submission, Stored file, Report card, Reset, Seed.
- `docs/adr/` — one ADR: `0001-per-teacher-identity.md` (7 decision statements; verified in §4).

---

## 2. Schema ↔ live DB drift

### 2.1 Verdict: live DB matches the schema file exactly — but the migration files do not

Column-for-column comparison of `information_schema.columns` (schema `public`) against `packages/db/src/schema/index.ts`:

- **Tables:** 22 base tables in `public`, no views, no other user schemas (script query on `information_schema.tables` → 22 BASE TABLE, 0 VIEW). Same 22 as the schema file.
- **Columns:** 154 live columns; names, `data_type` (`text`/`integer`/`boolean`/`timestamp without time zone`), `is_nullable`, and `column_default` all match the schema 1:1. The JS-side `$defaultFn` defaults correctly appear as no DB default. No type mismatches found.
- **Uniques:** all 5 declared `.unique()` constraints exist in the DB: `students_username_unique`, `students_student_number_unique`, `student_sessions_session_token_unique`, `teacher_sessions_session_token_unique`, `teachers_username_unique` (+ 22 PKs).
- **FKs:** 8 in DB, all `ON DELETE CASCADE` (`pg_constraint` dump), matching the 8 `.references(...)` declarations in the schema. The deliberately FK-less cross-domain columns (`folders.parent_id`, `files.folder_id`, `files.shared_file_id`, `download_logs.file_id`, `submissions.assignment_id`/`file_id`, `teacher_files.folder_id`, `teacher_folders.parent_id`) have no DB FKs, matching the schema's stated style (`index.ts:48-51`).

### 2.2 Finding (HIGH, operational): `packages/db/src/migrations` is stale — `db:migrate` on a fresh database produces a broken app

The journal (`migrations/meta/_journal.json`) has exactly two entries; git dates both files to 2026-05-16 (`f260187` "migrate database from SQLite to PostgreSQL", `9004262` "add closed status"). The schema file continued to change through 2026-11-14 (`e9ec202` per-teacher identity, `b776749` Submissions table, `04d2c7e` column dedup) with **no migration 0002**. Evidence of the gap:

| Migration state | Current schema | Live DB |
|---|---|---|
| `0000_mature_joystick.sql` has **no** `CREATE TABLE` for `submissions`, `teachers`, `teacher_sessions` (grep over both `.sql` files: zero matches) | defined at `index.ts:52-58,167-181` | all three exist with 0 rows |
| `0000` has **no** FK for `teacher_sessions.teacher_id` (only 7 `ALTER TABLE … FOREIGN KEY` statements) | declared `index.ts:177` | FK exists (`pg_constraint`: `teacher_sessions_teacher_id_teachers_id_fk … ON DELETE CASCADE`) |
| `0000:136` creates `shared_files.reference_count integer DEFAULT 0 NOT NULL` | **no such column** (`index.ts:25-39`) | column **dropped** (see §2.3) |
| `0001_talented_dragon_man.sql` = `ALTER TABLE "shared_files" ADD COLUMN "closed"` only | `closed` at `index.ts:37` | present |

Running `bun run db:migrate` (documented in `AGENTS.md`) on an empty database would yield a DB **without the auth tables** (`teachers`/`teacher_sessions` → teacher login/setup crashes) **and without `submissions`** (student work submission crashes), plus an extra `reference_count` column. The dev database only works because it was provisioned with `db:push`. Inference: `db:push` is the de-facto migration mechanism, and the generated-migrations path is dead weight that will silently mis-provision any fresh environment.

### 2.3 Finding (confirmed): `shared_files` carries a dropped-column tombstone — proof that `db:push` applied destructive changes

`information_schema.columns` shows `shared_files` ordinals 1–11, **13**, 14 — a gap at 12. `pg_attribute` for `shared_files` resolves it: attnum 12 = `........pg.dropped.12........`, `attisdropped = true`. That slot is the migration-era `reference_count` column (`0000_mature_joystick.sql:136`), removed from the schema by the column-dedup work (`04d2c7e`) and dropped from the live DB by a `db:push` — without a migration ever recording the drop. (First query missed it: a dropped column's type no longer joins against `pg_type`; the raw `pg_attribute` dump above is the corrected evidence.)

### 2.4 Finding: 10 of 22 tables have zero rows — for five different reasons

Row counts (exact `count(*)` per table): `activity_logs` 127, `announcements` 1, `chat_attachments` 0, `chat_messages` 0, `chat_rooms` 0, `dismissed_announcements` 1, `download_logs` 1, `files` 1, `folders` 164, `message_votes` 0, `performance_marks` 225, `performance_uploads` 1, `shared_files` 1, `stream_subjects` 65, `streams` 12, `student_sessions` 0, `students` 500, `submissions` 0, `teacher_files` 0, `teacher_folders` 0, `teacher_sessions` 0, `teachers` 0.

| Zero-row group | Tables | Why (evidence) |
|---|---|---|
| **Never touched by any code** | `chat_rooms`, `chat_messages`, `chat_attachments`, `message_votes` | zero non-schema references in `apps/web/src` (usage grep, §3.1); see §3.1 |
| **First-run setup never executed on this DB** | `teachers`, `teacher_sessions` | `teachers` = 0; `/teacher` shows the setup form when `getAuthSetupStatus().needsSetup` (`actions/auth.ts:37`); historic activity is attributed to legacy shared user `"Teacher"` (row dump: most recent `teacher_login` event `user_id: "Teacher"`, 2026-07-12) |
| **Feature implemented, never used on this DB** | `teacher_files`, `teacher_folders` | fully wired (actions `teacherFiles.ts`, `/api/teacher-upload`, page `files/page.tsx`); `uploads/teacher/` on disk is empty too |
| **New pipeline, no data yet** | `submissions` | table only got its current home 2026-11-14 (`b776749`); 20 historic `submission` activity events predate it; `uploads/` root (classroom kind) is empty |
| **Normal (ephemeral)** | `student_sessions` | rows are deleted on logout/expiry (`lib/identity.ts:182,222`); none active |

### 2.5 Finding (minor, data integrity): one dangling `download_logs` row

`download_logs` (1 row) references `file_id = d2db64d8-5247-4b99-92a1-a6f292a11385`, which matches **no** `files` row (row dump: the only `files` id is `94bb4c0f-…`). The file was deleted after the download (18 `file_deleted` activity events exist). No FK exists by design (`index.ts:48-51`), so the ledger accumulates dangling references with no cleanup path.

### 2.6 Verified consistent: disk ↔ DB blobs are fully reconciled

- On disk (`apps/web/uploads/`): exactly 1 file — `uploads/shared/e70d1478-af4f-488a-b525-f001a54c3816.pdf` (192,213 bytes); `uploads/teacher/` and the `uploads/` root are empty.
- In DB: `shared_files.name = "shared/e70d1478-af4f-488a-b525-f001a54c3816.pdf"` and the single `files` row (a distributed copy, `shared_file_id` → the `shared_files` id) carries the same key. **Every DB blob key has a file on disk and vice versa** — no orphans either direction.
- The `shared/` prefix in the stored keys is legacy naming that current code tolerates: `interpretStoredName` strips it for kind `shared` (`lib/classroom-blob.ts:48-53`).
- `uploads/teacher` empty ↔ `teacher_files` 0 rows: consistent.

---

## 3. Functionality gaps

Severity key: **dead code** = exists but unreachable/unused; **missing feature** = UI or docs imply something that has no implementation; **operational** = environment/state issue.

### 3.1 The chat domain is dead schema — 4 tables, zero code, zero rows (dead code)

- Schema defines a complete chat domain with cascade FKs and Q&A semantics: `chat_rooms:107-115`, `chat_messages:117-128` (`is_answered`, `answered_at`), `chat_attachments:130-139`, `message_votes:141-147`.
- Usage grep across `apps/web/src`: **zero** references to `chatRooms`/`chatMessages`/`chatAttachments`/`messageVotes` outside the schema file (per-table usage table, §1 of the usage audit).
- Live DB: all four tables 0 rows.
- History: chat was implemented 2026-04-28 (`c4f740a` "implement chat system with rooms, messages, attachments, and voting functionality"); the last app-side reference to `chatRooms` was removed by `2dd531b` (2026-11-14, "Reset and Seed leave the app surface behind dev-only db: scripts").
- **Inference:** the feature was built, then excised from the app surface; only the schema remains. Nothing in `GLOSSARY.md` mentions chat (§4.3).

### 3.2 Generated migrations cannot provision a working app (operational, HIGH)

Full evidence in §2.2. Impact ranked here because every fresh environment (CI, staging, new contributor) hits it: `db:migrate` yields a DB missing `teachers`/`teacher_sessions`/`submissions` and containing a spurious `reference_count`.

### 3.3 Bulk "combine/merge submissions + download" feature is unbuilt (missing feature — **inference**)

Evidence chain: three empty API directories exist (`api/combine-submissions/`, `api/merge-submissions/`, `api/download-combined/[trackerId]/[streamKey]/`, all empty since May 2026, verified `ls -la`); no route files, and nothing in the UI fetches those paths (fetch cross-check found only the 5 live endpoints). The naming implies a planned feature: merge a stream's assignment submissions into one downloadable bundle keyed by a tracker. Nothing else in the codebase implements bulk download (grep: no zip/archive utility exists). A fourth empty directory, `teacher/dashboard/assignments/`, suggests a dedicated Assignments page that never materialized (the classroom-files page absorbed submission tracking instead).

### 3.4 Six exported server actions are dead (dead code)

Never imported/called anywhere in `apps/web/src` (imports of every `@/app/actions/*` specifier checked):

- `getAllAnnouncements` — `actions/announcements.ts:71`
- `getAllFolders` — `actions/folders.ts:25` (verified directly: plain select, no internal callers)
- `getUploadHistory` — `actions/performance.ts:388`
- `getAllTeacherFolders` — `actions/teacherFiles.ts:21`
- `distributeFile` — `actions/classroom-files.ts:53` (the API route calls lib `distribute` directly, bypassing the action wrapper)
- `getFiles` — `actions/classroom-files.ts:71` (pages use `getFilesWithSubmissionCount` / `getStudentFiles` instead)

No broken imports exist (every `@/app/actions/*`, `@/lib/*`, `@/components/*` specifier resolves), and all 5 API routes are referenced from the UI — so this list is the complete dead-export set.

### 3.5 Two unreachable pages (dead code)

- `/student/login` — `student/login/page.tsx` redirects to `/student`; no href/push/Link targets it anywhere (students log in at `/student` directly).
- `/teacher/dashboard/grades` — `teacher/dashboard/grades/page.tsx` redirects to `/teacher/dashboard/classroom-files`; the sidebar links there directly (`components/teacher-sidebar.tsx:40-70`), no other reference exists.

Both are harmless redirect shims, but nothing navigates to them — they exist only for stale bookmarks.

### 3.6 The entire teacher surface is inert on this database (operational)

`teachers` = 0 rows, so `getAuthSetupStatus().needsSetup` is effectively true and `/teacher` shows first-run setup, not login. Every historic event is attributed to the legacy shared `"Teacher"` identity (`activity_logs` row dump; the ADR-0001 flow has never run here — 0 `teacher_sessions` ever). The code path exists and is complete; the gap is state, not code. Impact: anyone deploying or demoing against this DB sees a setup screen, not the dashboard, and the attribution story of ADR-0001 is unexercised in practice.

### 3.7 Report cards lack the glossary's "school details" (missing feature — **inference**)

`GLOSSARY.md`'s Report card description mentions school details; `StudentReport` (`lib/report-utils.ts:46-58`) carries learner details, subject rows, achievement levels, averages — and no school field. Grep for "school" across report code finds only UI copy (`teacher/dashboard/reports/page.tsx:275`). Evidence chain: glossary describes a report attribute → type has no such field → no fallback source (no settings/school table exists in the schema at all).

### 3.8 Minor notes (not ranked)

- `lib/classroom-reset.ts` is reachable only via the dev script (`apps/web/scripts/reset.ts` → `db:reset`); its header (`:1-10`) explicitly declares "No UI and no RPC entry ships in the app". Not a gap — but the Reset capability is unreachable in a deployed instance by design, worth knowing when relying on it operationally.
- `lib/folder-skeleton.ts` is the only lib module without a colocated test.
- `/teacher/activity` (linked from the sidebar, `teacher-sidebar.tsx:202`) renders **outside** the dashboard layout/shell, with its own standalone auth gate — functional, but visually inconsistent with every other teacher page.
- `dismissed_announcements` has insert + select only (no update/delete path, usage audit §1) — dismissals are permanent per device; consistent with its purpose.
- `activity_logs.metadata` is TEXT storing JSON strings (`index.ts:101`), parsed client-side (`activity-utils.tsx:167`); not jsonb — fine at 127 rows, worth noting before the log grows.

---

## 4. Vocabulary gaps

### 4.1 Every GLOSSARY term has a code counterpart — no orphan terms

All 17 terms were traced to their owning module (term-by-term grep with case variants): Grade → `lib/academic.ts:7`; Stream → `streams` table + `STREAM_MAPPINGS` `academic.ts:40`; Subject → `SUBJECTS` `academic.ts:11-38` + `stream_subjects`; Teacher/Student → tables + identity types (`lib/identity.ts:69-76`); Session → server-tracked session tables + `lib/identity.ts:126-186`; Device session → `getOrCreateDeviceSessionId` `identity.ts:248-261`; Attribution → `resolveAttribution` `activity-log.ts:25-40`; Event vocabulary → registry `activity-utils.tsx:1-11`; Classroom files → `lib/classroom-files.ts` (header names the glossary terms); Distributed file → `shared_files` + `distribute`; Assignment → `resolveAssignmentState` `classroom-files.ts:142-157`; Submission → `submissions` + `submitWork :325`; Stored file → `classroom-blob.ts`; Report card → `report-utils.ts`; Reset → `classroom-reset.ts`; Seed → `folder-skeleton.ts`.

Two soft observations inside otherwise-implemented terms:

1. **Device session vs `session_id`.** The glossary says to *avoid* the name "session_id"; the device cookie is literally `DEVICE_COOKIE = "session_id"` (`lib/identity.ts:21`, verified). Naming-only contradiction; behavior is correct (24 h TTL `:25`, used for dismissal dedup and download tracking).
2. **Report card's "school details"** — see §3.7; the only glossary capability with no observed field.

### 4.2 ADR-0001: no contradictions

All 7 decision statements are implemented in current code: per-teacher username/password accounts (`teachers` table `index.ts:167-173`, `loginTeacher` `actions/auth.ts:80-105`); server-tracked revocable sessions (`identity.ts:119-155`); symmetric student sessions (`index.ts:159-165`, `identity.ts:157-186`); real credential verification (scrypt + `timingSafeEqual` `identity.ts:91-97`, DB-backed token check `:103-124`); **no per-teacher data scoping** (no query filters by teacher id — all teachers see all data, as decided); attribution via `runAs` context (`activity-log.ts:27-58`); students stay password-less (`loginStudent` matches username or student number, `actions/auth.ts:111-158`). Module headers cite the ADR (`identity.ts:1-3`, `activity-log.ts:4-6`, `auth.ts:1-4`). Note the code implements the decision while the live DB never exercised it (§3.6).

### 4.3 Load-bearing concepts the glossary does not name

| Concept | Code | Why it deserves a term |
|---|---|---|
| **Chat domain** | `index.ts:107-147` | A whole modeled domain currently dead (§3.1) — needs either a glossary burial note or a term if revived |
| **Announcements** | `index.ts:77-94`, `actions/announcements.ts` | Student-facing broadcast feature with per-device dismissal dedup — the Device session term mentions dismissal only in passing |
| **Teacher personal files ("My Files")** | `index.ts:183-203`, `actions/teacherFiles.ts`, `TEACHER_UPLOAD_POLICY` `classroom-files.ts:74-77` | A parallel private store explicitly *outside* Classroom files (the glossary term's scope note makes the omission visible) |
| **Performance data / Term** | `index.ts:205-225`, `actions/performance.ts`, `TERMS` `academic.ts:9` | Sole data source for Report cards; "Term" is a domain constant yet has no glossary entry |
| **Download-once tracking** | `download_logs` `index.ts:41-46`, `claimDownload` `classroom-files.ts:947` | Implements a user-visible behavior glossed only indirectly under Device session |
| **Upload policy split** | `CLASSROOM_UPLOAD_POLICY` (50 MB) vs `TEACHER_UPLOAD_POLICY` (100 MB) `classroom-files.ts:53-77` | A real per-context permission distinction |
| **Record-vs-bytes split** | `files`/`shared_files`/`teacher_files` rows vs blob store `classroom-blob.ts` | The glossary gestures at it via Stored file but never names the table-vs-blob-store architecture |

---

## 5. Ranked summary — top gaps by user impact

| # | Gap | Impact | What building/fixing it would involve |
|---|---|---|---|
| 1 | **Stale migrations** (§2.2) — `db:migrate` builds a DB the app can't even log into | Breaks every fresh environment (CI, staging, new dev) while looking like a documented command | Generate one catch-up migration (create 3 tables + 1 FK, drop `reference_count`) via `db:generate`, or re-baseline migrations; then decide push-vs-migrate policy in `AGENTS.md` |
| 2 | **Teacher surface inert on the live DB** (§3.6) — 0 teachers, all history attributed to legacy `"Teacher"` | Whole teacher half of the app unusable until setup; ADR-0001 unexercised in practice | No code to build — run the first-teacher setup at `/teacher`; optionally note the legacy-attribution cutoff in docs |
| 3 | **Dead chat domain** (§3.1) — 4 tables + cascade FKs, zero code, zero rows | Confusing schema weight; every Reset wipes 4 pointless tables; implies a feature that doesn't exist | Decide: drop the 4 tables from schema + DB (`db:push`), or rebuild chat UI — removal is a schema edit plus a Reset-snapshot test update |
| 4 | **Unbuilt bulk download/merge feature** (§3.3) — 3 empty API dirs + empty Assignments page dir | Teachers cannot bulk-download a stream's submissions; the empty dirs advertise a feature that 404s | Implement combine/merge + zip-stream endpoint (`download-combined/[trackerId]/[streamKey]`) over existing `assignmentSubmissions` + blob store |
| 5 | **Dead exports & shim pages** (§3.4–3.5) — 6 actions, 2 pages | Maintenance noise; `distributeFile` action wrapper diverges from the real API path | Delete or wire up; ~30 min cleanup |
| 6 | **Report cards lack school details** (§3.7) | Glossary-promised report attribute missing from every generated report | Add a school-details source (settings row or constants) + fields on `StudentReport` + report UI |
| 7 | **Device cookie named `session_id`** (§4.1) | Contradicts the glossary's own avoid-name; risks confusion with the real session tables | Rename constant + cookie value with a read-old-then-migrate tolerance in `identity.ts` |
| 8 | **Dangling `download_logs` references** (§2.5) | Ledger silently accumulates rows pointing at deleted files; download counts already filter by join so impact is cosmetic | Add an FK, or delete log rows in the same transaction that deletes files |
| 9 | **Glossary vocabulary gaps** (§4.3) | Docs under-describe announcements, My Files, performance/Term, download-once, upload policies | Docs-only: add terms / a burial note for chat |

---

## Artifacts

- This report: `docs/research/app-gap-audit.md` (first occupant of `docs/research/`).
- Inspection script (SELECT-only): `.scratch/db-inspect.ts` — run with `bun .scratch/db-inspect.ts`; queries `information_schema`, `pg_attribute`, `pg_constraint`, per-table `count(*)`, and row dumps of the small tables. Nothing was written to the database, no drizzle-kit command was run, and no app code was modified.
