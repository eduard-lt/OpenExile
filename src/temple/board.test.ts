import { useOnRoom } from "./medallions.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bestSpots,
  poweredPaths, PATH_CARDS,
  emptyBoard,
  index,
  legalSpots,
  loadBoard,
  openTiles,
  pathArms,
  place,
  planHand,
  roomStates,
  rushScore,
  saveBoard,
  type Board,
  type Options,
} from "./board.ts";
import { roomModifier, findRoom, roomByName, tierTitle } from "./rules.ts";

const options: Options = { goal: "loot", tier4: false, arteries: false };
const rush: Options = { goal: "rush", tier4: false, arteries: false };

/** A board from short codes: E entrance, p path, x off, letters for rooms. */
function board(rows: string[]): Board {
  const codes: Record<string, Board["tiles"][number]> = {
    ".": { kind: "empty" },
    x: { kind: "off" },
    E: { kind: "entrance" },
    p: { kind: "path" },
    G: { kind: "room", room: "garrison" },
    C: { kind: "room", room: "commander" },
    A: { kind: "room", room: "armoury" },
    D: { kind: "room", room: "generator" },
    S: { kind: "room", room: "smithy" },
    L: { kind: "room", room: "alchemy" },
    T: { kind: "room", room: "thaumaturge" },
    R: { kind: "room", room: "sacrificial", tier: 3 },
    Y: { kind: "room", room: "synthflesh" },
    U: { kind: "room", room: "surgeon" },
    P: { kind: "room", room: "spymaster" },
    K: { kind: "architect" },
  };
  const tiles = emptyBoard().tiles.map(() => ({ kind: "empty" }) as Board["tiles"][number]);
  let atziri = emptyBoard().atziri;
  rows.forEach((line, r) =>
    [...line].forEach((ch, c) => {
      // Z marks the empty tile in front of Atziri's door.
      if (ch === "Z") atziri = index(r, c);
      tiles[index(r, c)] = ch === "Z" ? { kind: "empty" } : codes[ch];
    }),
  );
  return { tiles, atziri };
}

test("Room Card names are the Tier 1 names of a room family", () => {
  assert.equal(roomByName("Bronzeworks")?.id, "smithy");
  assert.equal(roomByName("Dynamo")?.id, "generator");
  assert.equal(roomByName("Guardhouse")?.id, "garrison");
  assert.equal(roomByName("Altar of Sacrifice")?.id, "sacrificial");
  assert.equal(roomByName("smithy")?.id, "smithy");
});

test("cards go only next to the part of the temple joined to the Entrance", () => {
  const b = board([".........", ".........", "...G.....", ".........", "....p....", "....E...."]);
  const open = openTiles(b);
  assert.ok(open.includes(index(3, 4))); // above the path
  assert.ok(open.includes(index(5, 3))); // beside the entrance
  assert.ok(!open.includes(index(3, 3))); // next to the loose Garrison only
});

test("a Commander gains tiers from Garrisons next to it: 2 for Tier 2, 3 for Tier 3", () => {
  const two = roomStates(board(["...", ".GCG", "...."]), options);
  assert.equal(two.get(index(1, 2))!.tier, 2);
  assert.equal(two.get(index(1, 2))!.name, "Commander's Hall");
  const three = roomStates(board(["..G", ".GCG", "...."]), options);
  assert.equal(three.get(index(1, 2))!.tier, 3);
});

test("a Smithy counts Generators in reach along joined tiles, and a Generator's reach grows with its tier", () => {
  // Generator 4 steps away along the Paths: out of Tier 1 reach (3), in reach at Tier 2.
  const far = roomStates(board(["SpppD"]), options);
  assert.equal(far.get(index(0, 0))!.tier, 1);
  assert.equal(far.get(index(0, 0))!.unpowered, true);
  const lifted = roomStates(board(["SpppDT", ".....R"]), options);
  assert.equal(lifted.get(index(0, 4))!.tier, 2); // one Thaumaturge next to it
  assert.equal(lifted.get(index(0, 5))!.tier, 3); // matches the Altar
  assert.equal(lifted.get(index(0, 0))!.tier, 2);
  assert.equal(lifted.get(index(0, 0))!.unpowered, false);
});

test("a Flesh Surgeon matches the best Synthflesh Lab next to it", () => {
  const states = roomStates(board(["pD", "YU"]), options);
  // Lab: one Generator in range and one Surgeon next to it = Tier 3. Surgeon stops at 3.
  assert.equal(states.get(index(1, 0))!.tier, 3);
  assert.equal(states.get(index(1, 1))!.tier, 3);
  assert.equal(states.get(index(1, 1))!.name, "Surgeon's Symphony");
});

test("tiers stop at 3 unless the Temple Atlas Tier 4 passive is on", () => {
  const b = board(["..G", ".GCG", "..G"]);
  assert.equal(roomStates(b, options).get(index(1, 2))!.tier, 3);
  assert.equal(roomStates(b, { ...options, tier4: true }).get(index(1, 2))!.tier, 4);
});

test("a Garrison next to a Synthflesh Lab becomes Transcendent Barracks", () => {
  const states = roomStates(board(["GY"]), options);
  assert.equal(states.get(index(0, 0))!.becomes, "Transcendent Barracks");
});

test("forbidden spots are left out: a second Armoury next to a Garrison, a second Altar", () => {
  const b = board(["........", "...A....", "...G....", "...p....", "...E...."]);
  const spots = legalSpots(b, "armoury");
  // The Garrison already has one Armoury next to it, so no tile touching it is offered.
  assert.ok(spots.length > 0);
  assert.ok(!spots.includes(index(2, 2)) && !spots.includes(index(2, 4)));
  assert.ok(legalSpots(b, "commander").includes(index(2, 2)));
  const altar = place(board(["....", "..p.", "..E."]), index(0, 2), "sacrificial");
  assert.ok(!legalSpots(altar, "sacrificial").length);
});

test("the planner puts an Armoury where it lifts a Garrison", () => {
  // Garrison at (6,4) above the path; the best Armoury tile is next to it.
  const b = board([".........", ".........", ".........", ".........", ".........", ".........", "....G....", "....p....", "....E...."]);
  const [best] = bestSpots(b, "armoury", options);
  assert.ok([index(5, 4), index(6, 3), index(6, 5)].includes(best.index));
  assert.ok(best.reasons.some((reason) => reason.includes("Raises Guardhouse to Tier 2")));
});

test("planning a whole hand beats placing the same cards one by one in a bad order", () => {
  const b = board([".........", ".........", ".........", ".........", ".........", ".........", ".........", "....p....", "....E...."]);
  const plan = planHand(b, ["garrison", "garrison", "commander", "path"], { ...options, goal: "xp" });
  assert.equal(plan.steps.length, 4);
  // The Commander should end up with two Garrisons next to it.
  let at = b;
  for (const step of plan.steps) at = place(at, step.index, step.card);
  const commander = [...roomStates(at, options).values()].find((s) => s.room === "commander")!;
  assert.ok(commander.tier >= 2, `Commander tier ${commander.tier}`);
});

test("the board survives a save and load; broken text gives an empty board", () => {
  const b = board(["x.R", ".pG", ".E."]);
  assert.deepEqual(loadBoard(saveBoard(b)), b);
  assert.equal(loadBoard("nonsense").tiles.filter((t) => t.kind === "entrance").length, 1);
});

test("a Path goes only next to a Path; a room only next to a Path or a room it joins", () => {
  const b = board([".....", "..G..", "..p..", "..E.."]);
  const paths = legalSpots(b, "path");
  assert.ok(paths.includes(index(2, 1)) && paths.includes(index(3, 1)));
  assert.ok(!paths.includes(index(1, 1))); // only touches the Garrison
  assert.ok(legalSpots(b, "commander").includes(index(1, 1))); // Commander joins a Garrison
  assert.ok(!legalSpots(b, "generator").includes(index(1, 1))); // a Dynamo joins only a Path
  assert.ok(legalSpots(b, "generator").includes(index(2, 1)));
});

test("rooms that do not connect are not joined to the Entrance", () => {
  // The Commander touches only the Armoury, and those two do not connect.
  const states = roomStates(board(["..C..", "..A..", "..p..", "..E.."]), options);
  assert.equal(states.get(index(1, 2))!.cut, false);
  assert.equal(states.get(index(0, 2))!.cut, true);
});

test("a Garrison needs a Commander and an Armoury for Tier 3, one kind gives Tier 2", () => {
  assert.equal(roomStates(board([".C.", ".G."]), options).get(index(1, 1))!.tier, 2);
  assert.equal(roomStates(board([".A.", ".G."]), options).get(index(1, 1))!.tier, 2);
  assert.equal(roomStates(board([".A.", ".G.", ".C."]), options).get(index(1, 1))!.tier, 3);
});

test("a Garrison may not have both a Spymaster and a Commander next to it", () => {
  const b = board([".....", ".PG..", "..p..", "..E.."]);
  const spots = legalSpots(b, "commander");
  assert.ok(!spots.includes(index(0, 2)) && !spots.includes(index(1, 3)));
});

test("rushing: the road counts tiles still to go to Atziri, and the planner heads there", () => {
  const b = board(["....Z....", ".........", ".........", ".........", ".........", ".........", ".........", "....p....", "....E...."]);
  assert.equal(rushScore(b).toGo, 7); // rows 6 to 0 of column 4, the door tile included
  const plan = planHand(b, ["path", "path", "garrison", "commander"], rush);
  let at = b;
  for (const step of plan.steps) at = place(at, step.index, step.card);
  assert.ok(rushScore(at).toGo <= 3, `to go ${rushScore(at).toGo}`);
  assert.ok(plan.steps.some((step) => step.reasons.some((r) => r.includes("closer to Atziri"))));
  const near = board(["....p....", "....p....", "....p....", "....p....", "....p....", "....p....", "....p....", "....p....", "....E...."]);
  assert.equal(rushScore(near).reached, true);
});

test("any tier name from the game finds its room and tier", () => {
  const iron = findRoom("Chamber of Iron")!;
  assert.equal(iron.room.id, "smithy");
  assert.equal(iron.tier, 2);
  assert.equal(tierTitle(iron.room, iron.tier), "Smithy Tier 2");
  assert.equal(findRoom("hall of  offerings")?.room.id, "sacrificial");
  assert.equal(findRoom("Hall of Offerings")?.tier, 2);
  assert.equal(findRoom("Bronzeworks")?.tier, 1);
  assert.equal(findRoom("nothing like this"), undefined);
});

test("Paths have shapes: a straight Path joins only along its line", () => {
  const b = board([".....", "..G..", ".pp..", "..p..", "..E.."]);
  b.tiles[index(2, 2)] = { kind: "path", shape: "ns" }; // up and down only
  assert.deepEqual(pathArms(b, index(2, 2)), { up: true, right: false, down: true, left: false });
  // The cross Path at (2,1) touches only the straight Path's closed side: not joined.
  assert.equal(roomStates(b, options).get(index(1, 2))!.cut, false);
  assert.ok(!legalSpots(b, "path").includes(index(2, 3))); // closed side of the straight Path
  assert.ok(!legalSpots(b, "commander").includes(index(2, 3))); // nothing to join there
  assert.ok(legalSpots(b, "path-ew").includes(index(3, 3))); // off the crossing's open side
  assert.ok(!legalSpots(b, "path-ns").includes(index(3, 3))); // its own sides face away
});

test("owner's board: power follows the corridors, so the Smithy behind a straight Path stays Tier 1", () => {
  // Dynamo at (5,3) joins the crossing Path below-left of it; the straight Path at (5,4)
  // runs up-down and does not open to the Dynamo or to the Smithy at (5,5).
  const b = board([
    ".........",
    ".........",
    ".........",
    ".........",
    ".........",
    "...Dp....",
    "..GppR...",
    "...Sp....",
    "....Ep...",
  ]);
  b.tiles[index(5, 5)] = { kind: "room", room: "smithy" };
  b.tiles[index(5, 4)] = { kind: "path", shape: "ns" };
  b.tiles[index(6, 5)] = { kind: "room", room: "sacrificial", tier: 2 };
  const states = roomStates(b, options);
  assert.equal(states.get(index(7, 3))!.tier, 2); // two steps along the corridor
  assert.equal(states.get(index(5, 5))!.tier, 1); // not reached by the power
});

test("a tier set by hand wins over the rules, and Generator power counts once for a Smithy", () => {
  const b = board(["SpDpS"]);
  assert.equal(roomStates(b, options).get(index(0, 0))!.tier, 2);
  b.tiles[index(0, 4)] = { kind: "room", room: "smithy", tier: 1 };
  const set = roomStates(b, options);
  assert.equal(set.get(index(0, 4))!.tier, 1);
  assert.equal(set.get(index(0, 4))!.fixed, true);
  // Two Generators in reach still give a Smithy only one tier from power.
  assert.equal(roomStates(board(["DpSpD"]), options).get(index(0, 2))!.tier, 2);
});

test("a straight Path card in hand is tried both ways round", () => {
  const b = board([".....", ".....", "..p..", "..E.."]);
  const plan = planHand(b, ["path-line"], options);
  assert.equal(plan.steps.length, 1);
  assert.ok(["path-ns", "path-ew"].includes(plan.steps[0].card));
  const spots = legalSpots(b, "path-line");
  assert.ok(spots.includes(index(1, 2)) && spots.includes(index(2, 1)));
});

test("the Sacrifice Room card removes a dead end hanging off the Sacrificial Chamber and raises it", () => {
  const b = board([".....", "..p..", ".pR..", "..p..", "..E.."]);
  b.tiles[index(2, 2)] = { kind: "room", room: "sacrificial", tier: 1 };
  b.tiles[index(2, 3)] = { kind: "room", room: "generator" }; // joins only the Altar: a dead end
  // (1,2) is a Path off the Altar too, (2,1) is joined to nothing else either.
  const spots = legalSpots(b, "sacrifice");
  assert.ok(spots.includes(index(2, 3)));
  assert.ok(!spots.includes(index(3, 2))); // joins the Entrance's Path too: not a dead end
  const after = place(b, index(2, 3), "sacrifice");
  assert.equal(after.tiles[index(2, 3)].kind, "empty");
  assert.equal(roomStates(after, options).get(index(2, 2))!.tier, 2);
  const plan = planHand(b, ["sacrifice"], options);
  assert.equal(plan.steps.length, 1);
  assert.ok(plan.steps[0].reasons.some((r) => r.startsWith("Removes")));
});

test("the Sacrifice Room card may take any dead end of the temple, not only one next to the Chamber", () => {
  // Entrance at the bottom, a Path up, the Altar on the left of it, a Garrison far up the corridor.
  const b = board([".....", "..g..", "..p..", ".Rp..", "..E.."]);
  b.tiles[index(3, 1)] = { kind: "room", room: "sacrificial", tier: 1 };
  b.tiles[index(1, 2)] = { kind: "room", room: "garrison" };
  const spots = legalSpots(b, "sacrifice");
  assert.ok(spots.includes(index(1, 2)), "the Garrison at the end of the corridor");
  assert.ok(spots.includes(index(3, 1)) === false, "never the Chamber itself");
  const after = place(b, index(1, 2), "sacrifice");
  assert.equal(after.tiles[index(1, 2)].kind, "empty");
  assert.equal(roomStates(after, options).get(index(3, 1))!.tier, 2);
  assert.deepEqual(legalSpots(board(["..p..", "..E.."]), "sacrifice"), [], "no Chamber, no card");
});

test("each orientation survives saving and has the expected number of exits", () => {
  assert.equal(PATH_CARDS.length, 11);
  const seen = new Set<string>();
  for (const {card,shape} of PATH_CARDS) {
    const b = loadBoard(saveBoard(place(emptyBoard(), 40, card)));
    const arms = pathArms(b, 40);
    seen.add(JSON.stringify(arms));
    assert.equal(Object.values(arms).filter(Boolean).length, shape === "cross" ? 4 : shape.length);
    assert.equal(legalSpots(emptyBoard(), card).includes(67), arms.down);
  }
  assert.equal(seen.size, 11);
});

test("power follows an elbow and stops at closed exits and rooms", () => {
  const b = place(board(["D.S", ".S."]), 1, "path-sw");
  const states = roomStates(b, options);
  assert.deepEqual([...poweredPaths(b, states)], [1]);
  assert.equal(states.get(10)!.tier, 2);
  assert.equal(states.get(2)!.tier, 1);
  assert.equal(roomStates(board(["DS"]), options).get(1)!.power, 0);
  assert.equal(roomStates(board(["DpSY"]), options).get(3)!.power, 0);
  assert.equal(roomStates(board(["YU"]), options).get(1)!.tier, 2);
  assert.equal(roomStates(board(["DpGY"]), options).get(2)!.tier, 3);
});

test("room medallions persist, reject invalid targets and preserve automatic upgrades", () => {
  const b = board(["SpppD"]);
  const raised = useOnRoom(b, 4, "Quipolatl", options);
  assert.ok(typeof raised !== "string");
  assert.equal(roomStates(raised, options).get(0)!.tier, 2);
  assert.equal(typeof useOnRoom(raised, 4, "Quipolatl", options), "string");
  assert.equal(typeof useOnRoom(b, 2, "Juatalotli", options), "string");
  const locked = useOnRoom(raised, 4, "Juatalotli", options);
  assert.ok(typeof locked !== "string");
  assert.deepEqual(loadBoard(saveBoard(locked)), locked);
  assert.equal(roomStates(place(locked, 13, "thaumaturge"), options).get(4)!.tier, 3);
  assert.equal(typeof useOnRoom(board(["R"]), 0, "Quipolatl", options), "string");
});

test("the path at the doorstep needs an exit toward Atziri", () => {
  const b = board([".Z", ".E"]);
  assert.equal(rushScore(place(b, 1, "path-sw")).reached, false);
  assert.equal(rushScore(place(b, 1, "path-ns")).reached, true);
});

test("Dynamo and Chamber of Iron show the base effects from the console", () => {
  const states = roomStates(board(["DpS"]), options);
  assert.equal(roomModifier("generator", states.get(0)!.tier), "+10% construct effectiveness");
  assert.equal(roomModifier("smithy", states.get(2)!.tier), "+30% more chest item rarity");
});
