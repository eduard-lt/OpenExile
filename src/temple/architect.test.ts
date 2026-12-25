import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyBoard, legalSpots, place, planHand } from "./board.ts";
import { chooseOffer, newConsole, placeReward, rankTargets, remaining } from "./architect.ts";

test("the Architect accepts only marked empty tiles, separately from the ordinary hand", () => {
  const b = emptyBoard();
  const state = newConsole();
  state.offers[0] = { room: "royal", targets: [1, 5, 76, 5] };
  assert.deepEqual(legalSpots(b, "royal"), []);
  assert.deepEqual(planHand(b, ["currency"], { goal: "loot", tier4: false, arteries: false }).steps, []);
  const choices = rankTargets(b, state.offers[0]);
  assert.deepEqual(choices.map(c => c.index), [5, 1]);
  assert.equal(choices[0].door, 1);
  assert.equal(choices[0].paths, choices[0].route.length);
  assert.equal(placeReward(b, state, 76), undefined);
  assert.equal(placeReward(b, state, 67), undefined);
  const placed = placeReward(b, state, 5)!;
  assert.equal(remaining(placed.state), 0);
  assert.deepEqual(placed.board.tiles[5], {kind:"room",room:"royal"});
  assert.equal(b.tiles[5].kind, "empty");
  assert.equal(remaining(state), 1);
  assert.deepEqual(rankTargets(placed.board, state.offers[0]), []);
});

test("separate duplicate offers require fresh highlights after spending an extra placement", () => {
  const state = newConsole();
  state.offers[0] = { room:"lineage", targets:[1] };
  state.offers[1] = { room:"lineage", targets:[5] };
  const first = placeReward(emptyBoard(), state, 1)!;
  assert.deepEqual(first.state.offers[1].targets, []);
  first.state.offers[1].targets = [5];
  assert.equal(placeReward(first.board, first.state, 5), undefined);
  first.state.extra++;
  const second = placeReward(first.board, first.state, 5)!;
  assert.equal(remaining(second.state), 0);
  assert.equal(second.board.tiles.filter(t => t.kind === "room").length, 2);
});

test("route preview follows Path exits and treats unreachable offers as placeable", () => {
  const b = place(emptyBoard(), 67, "path-ns");
  b.tiles[75] = b.tiles[77] = b.tiles[58] = { kind:"off" };
  const state = newConsole();
  state.offers[0] = {room:"currency", targets:[68]};
  assert.equal(rankTargets(b, state.offers[0])[0].paths, Infinity);
  assert.ok(placeReward(b, state, 68));
  assert.equal(rankTargets(place(b, 67, "path"), state.offers[0])[0].paths, 0);
});

test("a Terraforming Research on offer allows one more placement, of any room", () => {
  let state = chooseOffer(newConsole(), 0, "terraforming");
  assert.equal(remaining(state), 2);
  state = chooseOffer(state, 0, "terraforming");
  assert.equal(remaining(state), 2);
  state = chooseOffer(state, 1, "currency");
  assert.equal(remaining(state), 2);
  state.offers[1].targets = [1];
  const placed = placeReward(emptyBoard(), state, 1)!;
  assert.equal(remaining(placed.state), 1);
  assert.equal(remaining(chooseOffer(placed.state, 0, null)), 0);
});
