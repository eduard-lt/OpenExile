import assert from "node:assert/strict";
import { test } from "node:test";
import { newConsole } from "./architect.ts";
import { emptyBoard, index, legalSpots, roomStates, type Board } from "./board.ts";
import { importReading, nextMove, type Planner, type TempleReading } from "./import.ts";
import sample from "./sample-reading.json" with { type: "json" };

const fresh = (): Planner => ({ board: emptyBoard(), hand: [], medals: [], architect: newConsole(), tier4: false });
/** What the app reads from the owner's screenshot (temple_read.rs has the same in its test). */
const owner = sample as TempleReading;
const tier = (board: Board, i: number) => (board.tiles[i] as { tier?: number }).tier;

test("the owner's temple fills the whole planner", () => {
  const now = importReading(fresh(), owner);
  assert.deepEqual(now.notes, []);
  assert.deepEqual(now.found, ["4 rooms", "7 Paths", "6 Room Cards", "5 Medallions"]);
  assert.equal(now.board.tiles[index(8, 4)].kind, "entrance");
  assert.equal(now.board.tiles[25].kind, "architect");
  assert.deepEqual(now.medals[0], { medal: "Uromoti", room: "commander" });
  assert.deepEqual(now.medals[1], { medal: "Puhuarte" });
  // Every room is joined to the Entrance, as in the game, and shows the game's tier.
  const states = roomStates(now.board, { tier4: false });
  assert.ok([...states.values()].every((room) => !room.cut));
  assert.deepEqual([13, 21, 22, 30].map((i) => states.get(i)!.tier), [1, 1, 3, 2]);
  // The planner's own rules give these tiers, so none has to be set by hand.
  assert.equal(tier(now.board, 22), undefined);
  assert.equal(tier(now.board, 30), undefined);
  const next = nextMove(now, { goal: "balanced", tier4: false, arteries: false })!;
  assert.ok(legalSpots(now.board, next.card).includes(next.index));
});

test("a tier the rules do not give is set by hand, and only that one", () => {
  const reading = structuredClone(owner);
  const room = reading.board!.tiles[0];
  if (room.kind === "room") room.tier = 2;
  const now = importReading(fresh(), reading);
  assert.equal(tier(now.board, 13), 2);
  assert.equal(tier(now.board, 22), undefined);
});

test("a Tier 4 room turns the Atlas passive on", () => {
  const reading = structuredClone(owner);
  const room = reading.board!.tiles[2];
  if (room.kind === "room") room.tier = 4;
  const now = importReading(fresh(), reading);
  assert.equal(now.tier4, true);
  assert.equal(roomStates(now.board, now).get(22)!.tier, 4);
});

test("a protected or raised room stays so when it is still there", () => {
  const before = fresh();
  before.board.tiles[13] = { kind: "room", room: "armoury", protected: true, boosted: true };
  before.board.tiles[21] = { kind: "room", room: "smithy", protected: true };
  const reading = structuredClone(owner);
  const room = reading.board!.tiles[0];
  if (room.kind === "room") room.tier = 2;
  const now = importReading(before, reading);
  assert.deepEqual(now.board.tiles[13], { kind: "room", room: "armoury", protected: true, boosted: true });
  assert.deepEqual(now.board.tiles[21], { kind: "room", room: "spymaster" });
});

test("what was not recognised is named, never guessed", () => {
  const now = importReading(fresh(), {
    at: 2,
    board: { atziri: null, tiles: [{ index: 40, kind: "unknown" }, { index: 41, kind: "room", room: "smithy", tier: null }] },
    cards: ["path", null],
    medals: [null, { medal: "Zantipi", room: null }],
    medal_count: 3,
  });
  assert.deepEqual(now.board.tiles[40], { kind: "room", room: "other" });
  assert.deepEqual(now.hand, ["path"]);
  assert.equal(now.notes.length, 4);
  assert.match(now.notes[0], /row 5, column 5/);
  assert.match(now.notes[1], /tier at row 5, column 6/);
  assert.match(now.notes[2], /Room Card 2/);
  assert.match(now.notes[3], /2 Medallions not recognised/);
});

test("parts not on the picture stay as they were", () => {
  const before: Planner = { ...fresh(), hand: ["smithy"], medals: [{ medal: "Hayoxi" }] };
  before.board.tiles[40] = { kind: "path", shape: "cross" };
  const now = importReading(before, { at: 3, board: null, cards: [], medals: [], medal_count: null });
  assert.equal(now.board, before.board);
  assert.deepEqual(now.hand, ["smithy"]);
  assert.deepEqual(now.medals, [{ medal: "Hayoxi" }]);
  assert.equal(now.notes.length, 3);
  // "Medallions (0/6)" says there are none, so the list is emptied.
  assert.deepEqual(importReading(before, { at: 4, board: null, cards: [], medals: [], medal_count: 0 }).medals, []);
});

test("rewards after the Architect go to the Architect's offers, not the hand", () => {
  const now = importReading(fresh(), { ...owner, cards: ["royal", "terraforming", "lineage"] });
  assert.deepEqual(now.hand, []);
  assert.deepEqual(now.architect.offers.map((offer) => offer.room), ["royal", "terraforming", "lineage", null, null, null]);
  assert.equal(now.architect.extra, 1);
});
