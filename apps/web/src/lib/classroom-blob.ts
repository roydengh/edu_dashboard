// Internal seam of the classroom-files module: the Stored-file lifecycle
// (see GLOSSARY.md) — put, get, copy, remove, clear against the app's file
// storage. Only classroom-files.ts, the delete paths in the actions, the
// Reset (lib/classroom-reset), and these tests import it; everything else
// goes through lib/classroom-files.
//
// Ownership rule: the row that wrote the bytes owns them. Only the owner's
// deletion removes a Stored file — deleting a reference (a distributed copy)
// never touches a blob it does not own.

import { copyFile, mkdir, readFile, rm, unlink, writeFile } from "fs/promises";
import { join } from "path";

export type BlobKind = "classroom" | "teacher" | "shared";

// Storage roots relative to the app root. `classroom` is the historical
// uploads/ directory; `teacher` and `shared` are its subdirectories.
const RELATIVE_ROOTS: Record<BlobKind, string> = {
  classroom: "uploads",
  teacher: join("uploads", "teacher"),
  shared: join("uploads", "shared"),
};

export type BlobRef = { kind: BlobKind; name: string };

export interface BlobStore {
  put(ref: BlobRef, data: Uint8Array): Promise<void>;
  get(ref: BlobRef): Promise<Buffer>;
  remove(ref: BlobRef): Promise<void>;
  copy(from: BlobRef, to: BlobRef): Promise<void>;
  /** Erase every Stored file this store holds; the roots are left empty. */
  clear(): Promise<void>;
}

// Stored names are server-generated; the bytes' location comes from the kind,
// never from the name. This keeps join() from escaping the storage root.
function assertSafeStoredName(name: string): void {
  if (!name || name.includes("..") || name.includes("/") || name.includes("\\")) {
    throw new Error(`Unsafe stored file name: ${name}`);
  }
}

/**
 * Rows written before the storage seam may encode their location in the name
 * column ("shared/<uuid>"). Interpret, don't migrate: `shared` rows strip the
 * prefix; every other kind's names are already bare.
 */
export function interpretStoredName(kind: BlobKind, rawName: string): string {
  if (kind === "shared" && rawName.startsWith("shared/")) {
    return rawName.slice("shared/".length);
  }
  return rawName;
}

function notFoundError(what: string): NodeJS.ErrnoException {
  const err = new Error(`Stored file not found: ${what}`) as NodeJS.ErrnoException;
  err.code = "ENOENT";
  return err;
}

export function createFsBlobStore(baseDir: string = process.cwd()): BlobStore {
  const root = (kind: BlobKind) => join(baseDir, RELATIVE_ROOTS[kind]);
  return {
    async put(ref, data) {
      assertSafeStoredName(ref.name);
      const dir = root(ref.kind);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, ref.name), data);
    },
    async get(ref) {
      assertSafeStoredName(ref.name);
      return readFile(join(root(ref.kind), ref.name));
    },
    async remove(ref) {
      assertSafeStoredName(ref.name);
      try {
        await unlink(join(root(ref.kind), ref.name));
      } catch (err) {
        // Already gone is fine — deletion is idempotent by policy.
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      }
    },
    async copy(from, to) {
      assertSafeStoredName(from.name);
      assertSafeStoredName(to.name);
      const toDir = root(to.kind);
      await mkdir(toDir, { recursive: true });
      await copyFile(join(root(from.kind), from.name), join(toDir, to.name));
    },
    async clear() {
      // The storage module owns where bytes live (GLOSSARY.md): the Reset
      // wipes through this seam and never touches a path itself.
      for (const dir of Object.values(RELATIVE_ROOTS)) {
        const abs = join(baseDir, dir);
        await rm(abs, { recursive: true, force: true });
        await mkdir(abs, { recursive: true });
      }
    },
  };
}

/** In-memory store for tests — the second adapter that makes the seam real. */
export function createMemoryBlobStore(): BlobStore {
  const blobs = new Map<string, Buffer>();
  const key = (ref: BlobRef) => `${ref.kind}/${ref.name}`;
  const safe = (ref: BlobRef) => {
    assertSafeStoredName(ref.name);
    return ref;
  };
  return {
    async put(ref, data) {
      blobs.set(key(safe(ref)), Buffer.from(data));
    },
    async get(ref) {
      const data = blobs.get(key(safe(ref)));
      if (!data) throw notFoundError(key(ref));
      return data;
    },
    async remove(ref) {
      blobs.delete(key(safe(ref)));
    },
    async copy(from, to) {
      const data = blobs.get(key(safe(from)));
      if (!data) throw notFoundError(key(from));
      blobs.set(key(safe(to)), Buffer.from(data));
    },
    async clear() {
      blobs.clear();
    },
  };
}

/** The real store the app runs on. */
export const blob = createFsBlobStore();
