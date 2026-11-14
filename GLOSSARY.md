# Classroom

A teacher/student classroom tool: teachers distribute files and assignments to grade streams, students submit work, and teachers track performance and generate report cards.

## Language

### Academic spine

**Grade**:
One of the three school years the tool serves — "10", "11", "12". The whitelist lives once, in lib/academic; every grade-scoped filter, folder, and validation derives from it.
_Avoid_: year, form, class (class is overloaded)

**Stream**:
A class group within a Grade, identified by a key ("A"–"E") with a name and an icon; owns its Subjects through stream-subject rows.
_Avoid_: class, section, group

**Subject**:
A school subject attached to Streams of a Grade; the middle level of the folder skeleton (grade × subject × Homeworks/Assignments/Projects). The canonical list is the SUBJECTS constant in lib/academic.
_Avoid_: course, learning area

### People

**Teacher**:
A named user account with full access to the app; signs in with username and password. All teachers see all data — identity is for sign-in and attribution, not data ownership.
_Avoid_: admin, staff, user

**Student**:
A learner identified by username or student number, who signs in without a password.
_Avoid_: user, learner, pupil, kid

### Sign-in

**Session**:
A server-tracked grant created at sign-in that expires on its own; the browser only holds the session's token.
_Avoid_: cookie, login (login is the act; session is the grant)

**Device session**:
An anonymous per-browser identifier that remembers one-time interactions (announcement dismissal, download tracking) without a sign-in.
_Avoid_: session_id, anonymous session, session cookie

### Activity

**Attribution**:
The record of which teacher performed an action, written automatically when the action runs.
_Avoid_: user id, audit trail

**Event vocabulary**:
The one registry of activity event types, in lib/activity-utils: each event's label, filter chip, icon, color, and feed sentence derive from a single entry, and its metadata shape is declared once as its payload. Adding an event means adding exactly one entry and one payload row; a type missing either does not compile. Types retired from the registry still render generically so old rows never crash the feed.
_Avoid_: event list, event enum, event type union (in prose)

### Files & assignments

**Classroom files**:
The records that live in the classroom folder tree — teacher material and student work, whatever folder they sit in. The teacher's classroom-files page browses them all; a student sees only their own work plus teacher material.
_Avoid_: student files

**Distributed file**:
A file a teacher has made available to a grade and subject through a distribution. Stored once, no matter how many places it surfaces.
_Avoid_: shared file

**Assignment**:
A distributed file that students submit work against — one that carries a category and a due date. Its lifecycle is open → closed (due date passed, every student submitted, or a teacher closed it manually).
_Avoid_: shared file, project, homework

**Submission**:
The work one student has submitted for an assignment. A student may submit more than once; each upload is its own submission.
_Avoid_: student file, uploaded file

**Stored file**:
The bytes behind any file record, kept in the app's file storage. Where those bytes live is the storage module's concern, never the caller's.
_Avoid_: upload path, uploads folder (in code)

### Reports

**Report card**:
The printable per-student card a teacher generates: learner and school details, one row per subject with the term's marks and NSC achievement level, overall average and level, and the generation date. Assembled from performance marks for a grade, stream, and term.
_Avoid_: report data, report entry, report payload

### Development operations

**Reset**:
The dev-only operation that erases all classroom data in one step — every table except Teacher sign-in and the activity log, plus every Stored file's bytes. The wipe list is derived from the schema against an explicit keep-list; it is never hand-listed. Reached only through the db:reset script; nothing in the deployed app can trigger it.
_Avoid_: clear all folders, wipe (in code)

**Seed**:
The dev-only creation of first-run data: the Folder skeleton for every grade (grade × subject × Homeworks/Assignments/Projects). Reached only through the db:seed script; a classroom that already has folders refuses to be seeded.
_Avoid_: bootstrap (in code)

## Retired

**Chat**: retired — the chat domain's tables were dropped from the schema (2026-11-15); no term is defined here, the word is simply avoided.
