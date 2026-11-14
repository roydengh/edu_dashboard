# Per-teacher identity over shared passcode

Teachers sign in with individual username + password accounts (server-tracked sessions), even though this is a solo-built, low-traffic tool where a single shared passcode would be simpler. We chose per-teacher identity for real attribution in the activity log and for an auth seam that is actually verifiable (the passcode model's cookie was checked against a constant string, so it protected issuance only). Identity is for sign-in and attribution only: **all teachers see all data** — there is deliberately no per-teacher ownership scoping on files, folders, streams, or submissions. Students keep identifier-only sign-in without passwords.

## Considered Options

- Shared passcode (rejected: unverifiable credential, no attribution; was the incumbent)
- Signed-stateless teacher cookie (rejected: server-tracked sessions were wanted for revocation and symmetry with `studentSessions`)
- Per-teacher data ownership (rejected: unnecessary partitioning for one school's staff)
