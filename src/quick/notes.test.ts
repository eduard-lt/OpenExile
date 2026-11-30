import assert from "node:assert/strict";
import { test } from "node:test";
import { newNoteName, shownAfterDelete, shownAfterMove } from "./notes.ts";

test("deleting a note before the shown one keeps the same note shown", () => {
  assert.equal(shownAfterDelete(2, 0, 3), 1);
});

test("deleting the shown note shows the one that took its place, or the new last", () => {
  assert.equal(shownAfterDelete(1, 1, 3), 1);
  assert.equal(shownAfterDelete(2, 2, 3), 1);
  assert.equal(shownAfterDelete(0, 0, 1), 0);
});

test("deleting a note after the shown one changes nothing", () => {
  assert.equal(shownAfterDelete(0, 2, 3), 0);
});

test("moving follows the shown note", () => {
  assert.equal(shownAfterMove(1, 1, 0), 0);
  assert.equal(shownAfterMove(0, 1, 0), 1);
  assert.equal(shownAfterMove(2, 1, 0), 2);
});

test("new notes get a free name", () => {
  assert.equal(newNoteName([]), "Note 1");
  assert.equal(newNoteName([{ name: "Note 2", text: "" }]), "Note 3");
  assert.equal(
    newNoteName([
      { name: "a", text: "" },
      { name: "note 3", text: "" },
    ]),
    "Note 4",
  );
});
