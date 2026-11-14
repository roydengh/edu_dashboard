# Classroom

A teacher/student classroom tool: teachers distribute files and assignments to grade streams, students submit work, and teachers track performance and generate report cards.

## Language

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
