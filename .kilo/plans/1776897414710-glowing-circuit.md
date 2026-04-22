# Frontend Debug Plan — School Dashboard App

## App Overview

A Next.js school file management app with two roles:
- **Student** (`/student`): Select grade → select stream → browse folders/files → download (once per session) → upload submissions (only into leaf folders)
- **Teacher** (`/teacher`): Login with 4-digit passcode (`1234`) → `/teacher/dashboard` → manage files & folders (CRUD), manage streams, seed data

Key flows: grade/stream selection, folder navigation (breadcrumb + back), file upload/download, teacher auth, stream management.

---

## Debugging Methodology

For each page/flow, we run through the three test case categories:

| Category | Description |
|---|---|
| **1. Perfect Input** | Ideal conditions — all data present, valid inputs, correct sequences |
| **2. Standard Input** | Typical real-world usage — may include edge cases like long names, common typos, normal file sizes |
| **3. Negative Input** | Invalid, missing, or malicious inputs — empty fields, wrong types, unauthorized access, boundary values |

---

## A. Home Page (`/`)

### 1. Perfect Input
- Navigate to `/` — two cards (Student, Teacher) render correctly
- Click Student card → navigates to `/student`
- Click Teacher card → navigates to `/teacher`
- Both cards have correct hover states and descriptions

### 2. Standard Input
- Load page, verify header nav links highlight correctly
- Toggle dark/light mode via `ModeToggle`
- Verify responsive layout (mobile single column, desktop two columns)

### 3. Negative Input
- Directly visit non-existent route (e.g. `/foo`) — verify 404 page renders
- Navigate to `/teacher/dashboard` without auth — should redirect to `/teacher`

---

## B. Student Page (`/student`)

### 1. Perfect Input
- **Grade Selection**: All 3 grade cards (10, 11, 12) render. Click Grade 10 → stream selection appears.
- **Stream Selection**: Streams display with correct icons/colors. Click a stream → folder view loads.
- **Folder Navigation**: Root folders display filtered by stream subjects. Click folder → subfolders/files load. Breadcrumb updates. Back button works.
- **Download**: Click download on a file → file downloads. Click again → "already downloaded" toast.
- **Upload** (only in leaf folder with no subfolders): Dialog opens, enter name + select file → upload succeeds, file appears in list.

### 2. Standard Input
- **Session persistence**: Select grade/stream, refresh page → sessionStorage restores selections.
- **Change Grade/Stream buttons**: Reset state and return to selection views.
- **File sizes**: Show correctly formatted (B/KB/MB).
- **Breadcrumb clicks**: Navigate to intermediate path levels correctly.
- **Empty folder**: Shows "This folder is empty" with upload hint if `canUpload`.

### 3. Negative Input
- **Upload with empty name**: Submit button disabled when name is empty → verify it stays disabled.
- **Upload with no file selected**: Submit button disabled → verify.
- **Upload to non-leaf folder**: "Submit File" button should NOT appear when folder has subfolders.
- **Download same file twice (server-side)**: Second download returns 429 error — verify toast message.
- **Session cleared mid-navigation**: Clear sessionStorage, verify app state doesn't crash (grade becomes null → shows grade selection).
- **No streams configured**: Streams view should show "No streams available" message.
- **Rapidly click folders**: Clicking multiple folders quickly shouldn't corrupt breadcrumb/path state.

---

## C. Teacher Login (`/teacher`)

### 1. Perfect Input
- Enter passcode `1234` → redirects to `/teacher/dashboard`.
- Input is masked (type=password), centered with wide tracking.
- Auto-focus on mount.

### 2. Standard Input
- Type fewer than 4 digits → "Sign In" button disabled.
- Type non-numeric chars — input has `pattern="[0-9]*"` and `inputMode="numeric"` — verify browser soft keyboard shows numeric layout.
- Wrong passcode (e.g. `0000`) → error message "Invalid passcode" displayed.

### 3. Negative Input
- **Empty input**: Button disabled, cannot submit.
- **Non-numeric input**: Pattern should restrict to digits only — verify behavior.
- **SQL injection / XSS in passcode**: Input `<script>alert(1)</script>` or `' OR 1=1 --` — verify no code execution, just "Invalid passcode".
- **Direct dashboard access**: Visit `/teacher/dashboard` without cookie → redirects to `/teacher`.
- **Expired session**: Wait for cookie to expire (maxAge 8h) — verify redirect.
- **Rapid submissions**: Submit form multiple times quickly — verify no double-login race condition.

---

## D. Teacher Dashboard (`/teacher/dashboard`)

### 1. Perfect Input
- **Grade/Stream selection**: Same as student — select grade → select stream → file view loads.
- **Create folder**: Click "New Folder" → enter name → folder created, appears in list.
- **Rename folder**: Click pencil icon → dialog opens with current name → rename → updated in list.
- **Delete folder**: Click trash → confirm dialog → folder and contents deleted.
- **Upload file**: Click "Upload" → file picker → file uploads, appears in list.
- **Download file**: Click download icon → file downloads.
- **Delete file**: Click trash → confirm → file removed from list.
- **Seed subjects**: Click "Setup Subjects" → confirm → 26 folders x 3 subfolders created.
- **Clear all**: Click "Clear All" → confirm → all data deleted.
- **Streams tab**: Switch to "Manage Streams" tab. Create stream, add/remove subjects, delete stream.
- **Seed default streams**: Click "Setup Default Streams" → 4 streams created.

### 2. Standard Input
- **Tab switching**: Toggle between Files and Streams tabs — state preserved per tab.
- **Change Grade/Stream mid-navigation**: Resets folder path correctly.
- **Breadcrumb navigation**: Click breadcrumb levels to jump back.
- **Long folder names**: Create folder with long name (50+ chars) — verify UI doesn't break.
- **Multiple files upload**: Upload several files in sequence.
- **Submission count**: Files show correct download/submission counts.
- **Logout**: Click logout → redirects to home.

### 3. Negative Input
- **Create folder with empty name**: Button disabled when name is empty.
- **Create folder with whitespace-only name**: Trimmed, button disabled if empty after trim.
- **Rename to empty**: Rename button disabled.
- **Delete confirmation cancel**: Click cancel on confirm dialog — nothing deleted.
- **Upload oversized file** (>50MB): Server returns 413 — verify error toast.
- **Upload with no folder selected** (root level): Should still work (folderId null).
- **Unauthorized stream operations**: If cookie expired, stream CRUD should return "Unauthorized" errors.
- **Duplicate stream keys**: Create two streams with same key — verify behavior (no unique constraint visible in code — potential bug).
- **Add duplicate subject to stream**: Adding same subject twice — verify no duplicate entries appear.
- **Delete stream with subjects**: Verify subject assignments are also cleaned up.
- **Concurrent operations**: Rapidly create/delete folders — verify no stale state.
- **Direct API calls**: POST to `/api/upload` without auth as teacher role — should return 401.

---

## E. Global / Cross-cutting Concerns

### 1. Perfect Input
- Dark/light theme toggle persists via next-themes.
- Header nav highlights active route correctly (`pathname === to`).

### 2. Standard Input
- Mobile responsiveness across all pages.
- Toast notifications appear and auto-dismiss.

### 3. Negative Input
- **`/teacher/dashboard` pathname in header**: Header link to `/teacher` is active when on `/teacher/dashboard` (pathname is `/teacher/dashboard` !== `/teacher`) — may not highlight correctly.
- **Browser back/forward**: Navigate with browser history — verify state consistency.
- **Network errors**: Simulate offline — verify error toasts on failed API calls.
- **`downloadedThisSession` module-level Set**: This is a module-level variable shared across renders. If the student page re-renders, the Set persists. Verify it clears correctly on page reload (module re-evaluation in dev, but in production builds it persists across navigations — potential bug).

---

## Suspected Bugs to Investigate

1. **`downloadedThisSession` never clears** (`student/page.tsx:42`): Module-level `Set` persists for entire app lifecycle. A student who navigates away and comes back can't re-download files even though the page "reset". This only resets on full page reload.

2. **Header active link mismatch** (`header.tsx:24`): Uses strict equality `pathname === to`. When on `/teacher/dashboard`, the "Teacher" link won't be highlighted because `"/teacher/dashboard" !== "/teacher"`. Should use `pathname.startsWith(to)` (with special case for `/`).

3. **No duplicate prevention on stream keys** (`streams.ts:41`): `createStream` doesn't check if a stream with the same key already exists. Creating duplicate keys could cause issues in stream selection UI.

4. **No duplicate prevention on subject-to-stream** (`streams.ts:62`): `addSubjectToStream` doesn't check if the subject is already assigned. Could create duplicate entries.

5. **Student upload naming — no validation**: The `studentName` input accepts any string. Could submit with special characters, very long names, etc.

6. **`checkTeacherAuth` not called for folder/file operations**: `createFolder`, `renameFolder`, `deleteFolder`, `deleteFile` in `actions/folders.ts` and `actions/files.ts` have no auth checks. Any client could call these server actions directly.

7. **Download race condition**: `checkDownloadAllowed` and `recordDownload` are separate calls — a user could potentially trigger two simultaneous downloads before the first record is written.

---

## Execution Order

1. Start dev server (`bun dev`)
2. Run through **Section A** (Home) — all 3 categories
3. Run through **Section B** (Student) — all 3 categories
4. Run through **Section C** (Teacher Login) — all 3 categories
5. Run through **Section D** (Teacher Dashboard) — all 3 categories
6. Run through **Section E** (Cross-cutting) — all 3 categories
7. Document all bugs found with: page, test case type, steps to reproduce, expected vs actual behavior, severity (critical/high/medium/low)
8. Prioritize fixes based on severity
