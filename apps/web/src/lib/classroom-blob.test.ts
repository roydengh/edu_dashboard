// Blob seam tests: the filesystem adapter runs against a throwaway temp dir;
// the memory adapter is the second adapter that makes the seam real.

import { describe, test, expect, afterAll } from "bun:test";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import {
  createFsBlobStore,
  createMemoryBlobStore,
  interpretStoredName,
} from "./classroom-blob";

// One throwaway storage root for the whole run; removed at the end.
const baseDir = await mkdtemp(join(tmpdir(), "ap2-blob-"));
afterAll(async () => {
  await rm(baseDir, { recursive: true, force: true });
});

for (const [label, makeStore] of [
  ["filesystem", () => createFsBlobStore(baseDir)],
  ["memory", () => createMemoryBlobStore()],
] as const) {
  describe(`blob store (${label})`, () => {
    test("put → get roundtrips bytes per kind", async () => {
      const store = makeStore();
      await store.put({ kind: "teacher", name: "a.bin" }, new Uint8Array([1, 2, 3]));
      await store.put({ kind: "shared", name: "a.bin" }, new Uint8Array([9]));
      expect([...(await store.get({ kind: "teacher", name: "a.bin" }))]).toEqual([1, 2, 3]);
      expect([...(await store.get({ kind: "shared", name: "a.bin" }))]).toEqual([9]);
    });

    test("copy moves bytes across kinds without touching the source", async () => {
      const store = makeStore();
      await store.put({ kind: "teacher", name: "src.bin" }, new Uint8Array([4, 5]));
      await store.copy({ kind: "teacher", name: "src.bin" }, { kind: "shared", name: "dst.bin" });
      expect([...(await store.get({ kind: "shared", name: "dst.bin" }))]).toEqual([4, 5]);
      expect([...(await store.get({ kind: "teacher", name: "src.bin" }))]).toEqual([4, 5]);
    });

    test("remove is idempotent", async () => {
      const store = makeStore();
      await store.put({ kind: "classroom", name: "gone.bin" }, new Uint8Array([7]));
      await store.remove({ kind: "classroom", name: "gone.bin" });
      await expect(store.remove({ kind: "classroom", name: "gone.bin" })).resolves.toBeUndefined();
      await expect(store.get({ kind: "classroom", name: "gone.bin" })).rejects.toMatchObject({ code: "ENOENT" });
    });

    test("get of a missing stored file rejects with ENOENT", async () => {
      const store = makeStore();
      await expect(store.get({ kind: "classroom", name: "nope.bin" })).rejects.toMatchObject({
        code: "ENOENT",
      });
    });

    test("names cannot escape the storage root", async () => {
      const store = makeStore();
      await expect(store.put({ kind: "classroom", name: "../escape.bin" }, new Uint8Array())).rejects.toThrow(
        "Unsafe stored file name",
      );
      await expect(store.put({ kind: "classroom", name: "sub/dir.bin" }, new Uint8Array())).rejects.toThrow(
        "Unsafe stored file name",
      );
    });
  });
}

describe("filesystem layout", () => {
  test("teacher files land under <base>/uploads/teacher", async () => {
    const store = createFsBlobStore(baseDir);
    await store.put({ kind: "teacher", name: "placed.bin" }, new Uint8Array([1]));
    const bytes = await Bun.file(join(baseDir, "uploads", "teacher", "placed.bin")).bytes();
    expect([...bytes]).toEqual([1]);
  });
});

describe("interpretStoredName", () => {
  test("strips the legacy shared/ prefix from shared rows", () => {
    expect(interpretStoredName("shared", "shared/abc-123.pdf")).toBe("abc-123.pdf");
  });

  test("leaves bare names and other kinds untouched", () => {
    expect(interpretStoredName("shared", "abc-123.pdf")).toBe("abc-123.pdf");
    expect(interpretStoredName("classroom", "shared/abc-123.pdf")).toBe("shared/abc-123.pdf");
    expect(interpretStoredName("teacher", "abc-123.pdf")).toBe("abc-123.pdf");
  });
});
