// Dev-only Reset entry (GLOSSARY.md): erases all classroom data, keeps
// teacher sign-in and the activity log. Runs outside the Next server —
// nothing in the app can trigger a Reset. All logic lives in
// lib/classroom-reset; this file only wires the real dependencies.
import "dotenv/config";
import { db } from "@my-better-t-app/db";
import { blob } from "../src/lib/classroom-blob";
import { resetClassroomData } from "../src/lib/classroom-reset";
import { logActivity } from "../src/app/actions/activity";

const result = await resetClassroomData({ db, blobStore: blob, log: logActivity });

console.log(`Reset complete: wiped ${result.tablesWiped} tables and all Stored file bytes.`);
process.exit(0);
