import test from "node:test";
import assert from "node:assert/strict";
import { validate, read, maxBytes } from "./read.js";
test("accepts up to 50 MiB per file and rejects oversized uploads", () => {
  assert.equal(maxBytes, 52428800);
  for (const name of ["paper.jpg", "rubric.pdf", "paper.docx", "paper.txt"]) {
    validate([{ name, size: maxBytes }]);
    assert.throws(() => validate([{ name, size: maxBytes + 1 }]), /50 MB/);
  }
});
test("allows ordered photo sets but rejects mixed document batches", () => {
  validate(
    ["first.JPEG", "second.png", "camera.HEIC", "photo.webp"].map((name) => ({
      name,
      size: maxBytes,
    })),
  );
  assert.throws(
    () => validate([{ name: "first.pdf" }, { name: "second.jpg" }]),
    /one document/,
  );
});
test("text upload still works", async () => {
  const doc = await read(
    [{ name: "draft.txt", size: 5, text: async () => "Paper" }],
    () => {},
    new AbortController().signal,
  );
  assert.equal(doc.text, "Paper");
  assert.equal(doc.scanned, 0);
});
