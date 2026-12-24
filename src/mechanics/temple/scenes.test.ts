import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBoard, index, joined, roomStates, type Tile } from "../../temple/board.ts";
import { ROOM, type RoomId } from "../../temple/rules.ts";
import { layout, SCENES } from "./scenes.ts";

// The picture must not teach what the planner calls wrong.
test("the rooms in the picture have the tiers the planner works out", () => {
  const board = emptyBoard();
  for (const { row, col, kind, room } of SCENES[0].tiles) {
    board.tiles[index(row, col)] = (kind === "path" ? { kind: "path" } : { kind: "room", room }) as Tile;
  }
  const states = roomStates(board, { tier4: false });
  for (const { row, col, tier } of SCENES[0].tiles) if (tier) assert.equal(states.get(index(row, col))?.tier, tier);
});

test("every room that can be lost was joined to the Entrance", () => {
  const board = emptyBoard();
  board.tiles = board.tiles.map(() => ({ kind: "empty" }));
  for (const { row, col, kind, room } of SCENES[1].tiles) {
    board.tiles[index(row, col)] = (kind === "room" ? { kind, room } : { kind }) as Tile;
  }
  assert.equal(joined(board).size, SCENES[1].tiles.length);
});

test("tiles are centred and Paths reach their neighbours", () => {
  for (const scene of SCENES) {
    for (const tile of layout(scene)) {
      if (tile.kind === "path") assert.ok(tile.arms.length >= 2, scene.title);
      if (tile.room && tile.room !== "architect" && tile.room !== "atziri") assert.ok(ROOM.has(tile.room as RoomId));
    }
  }
});
