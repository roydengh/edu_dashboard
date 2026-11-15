// Throwaway smoke test for the route's zip mechanics: archiver + Readable.toWeb
// must produce a valid zip whose entries carry the expected names. No DB, no
// app imports beyond the route's own naming helper logic (duplicated here).
// Run: bun .scratch/zip-smoke.ts
import archiver from "../apps/web/node_modules/archiver/index.js";
import { Readable } from "stream";

function safeFlatName(raw: string): string {
  return raw.replace(/[/\\]/g, "_").replace(/["\u0000-\u001f]/g, "").trim() || "submissions";
}

const zip = archiver("zip", { zlib: { level: 9 } });
const chunks: Buffer[] = [];
zip.on("data", (c: Buffer) => chunks.push(c));
const drained = new Promise<void>((resolve) => zip.on("end", resolve));

const entries = [
  { username: "ana", originalName: "ana_ST123456_report.pdf" },
  { username: "ben", originalName: "ben_ST654321_essay.docx" },
  { username: "we/ird", originalName: "quote\"name.png" },
];
for (const e of entries) {
  zip.append(Buffer.from(`bytes-of-${e.username}`), {
    name: safeFlatName(`${e.username}-${e.originalName}`),
  });
}
void zip.finalize();
await drained;

const buf = Buffer.concat(chunks);
console.log("zip size:", buf.length);
console.log("magic:", buf.subarray(0, 4).toString("latin1")); // PK\x03\x04

const text = buf.toString("latin1");
for (const e of entries) {
  const name = safeFlatName(`${e.username}-${e.originalName}`);
  console.log(`entry "${name}":`, text.includes(name) ? "PRESENT" : "MISSING");
}
// The separator must not have survived: a "/" in a name would nest entries.
console.log("no slash entry:", text.includes("we/ird") ? "LEAKED" : "clean");
// EOCD record marks a complete archive.
console.log("central dir:", text.includes("PK\x05\x06") ? "EOCD present" : "TRUNCATED");
