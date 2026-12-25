import assert from "node:assert/strict";
import { test } from "node:test";
import { progressShare, progressText } from "./engine.ts";

test("progress text words each stage", () => {
  assert.equal(progressText({ stage: "download", done: 25, total: 1487, bytes: 3_250_000 }), "Downloading: 25 of 1,487 files (3.3 MB)");
  assert.equal(progressText({ stage: "download", done: 0, total: 0, bytes: 0 }), "Nothing new to download.");
  assert.equal(progressText(null), "");
});

test("progress share for the bar", () => {
  assert.equal(progressShare({ stage: "download", done: 50, total: 200, bytes: 0 }), 0.25);
  assert.equal(progressShare({ stage: "test", done: 0, total: 1, bytes: 0 }), 1);
  assert.equal(progressShare({ stage: "download", done: 0, total: 0, bytes: 0 }), null);
});
