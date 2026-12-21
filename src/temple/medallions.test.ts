import { test } from "node:test";
import assert from "node:assert/strict";
import { restoreDrops, roomTargetError, useOnRoom, type Medal } from "./medallions.ts";
import { emptyBoard, place, roomStates, type Options } from "./board.ts";

test("legacy drops and distinct printed cards survive inventory loading", () => {
  const saved = ["Puhuarte", { medal: "Uromoti", room: "spymaster" }, { medal: "Uromoti", room: "smithy" }];
  assert.deepEqual(restoreDrops(saved), [{ medal:"Puhuarte" }, saved[1], saved[2]]);
  assert.deepEqual(restoreDrops([null, "unknown", {medal: "Uromoti", room: "royal"}]), [{medal: "Uromoti"}]);
  assert.equal(restoreDrops(Array(8).fill("Zantipi")).length, 6);
});

test("board highlights match valid room medallion targets", () => {
  const options: Options = {goal: "balanced", tier4: false, arteries: false};
  const b = place(place(emptyBoard(), 67, "generator"), 66, "royal");
  b.tiles[65] = {kind: "room", room:"smithy", tier:3, protected:true};
  const states = roomStates(b, options);
  for (const medal of ["Quipolatl", "Juatalotli"] as Medal[]) {
    for (const i of [65,66,67,68,76]) {
      const error = roomTargetError(b, i, medal, states, options);
      assert.equal(typeof useOnRoom(b,i,medal,options) === "string", !!error);
    }
    assert.ok(roomTargetError(b,65,medal,states,options));
    assert.equal(roomTargetError(b,67,medal,states,options), undefined);
  }
});
