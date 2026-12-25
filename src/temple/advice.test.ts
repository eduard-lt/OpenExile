import { test } from "node:test";
import assert from "node:assert/strict";
import { newConsole } from "./architect.ts";
import { emptyBoard, place } from "./board.ts";
import { medallionAdvice } from "./advice.ts";
import { useOnRoom } from "./medallions.ts";

function context(): Parameters<typeof medallionAdvice>[0] {
  return {
    board: emptyBoard(), hand: [], options: { goal:"balanced", tier4:false, arteries:false },
    drops: [], modifiers:0, architect:newConsole(), atArchitect:false,
  };
}

test("full belt prioritises a double upgrade and rechecks the hand before spending another", () => {
  const c = context();
  c.drops = [{medal:"Uromoti",room:"smithy"},{medal:"Puhuarte"},{medal:"Quipolatl"},
    {medal:"Uromoti",room:"synthflesh"},{medal:"Uromoti",room:"garrison"},{medal:"Quipolatl"}];
  c.hand = ["path-se","generator","smithy","garrison","path-ew","path-ns"];
  for (const i of [19,28,29,38,39,40,49,58,57,67]) c.board = place(c.board,i,"path");
  c.board.tiles[1] = {kind:"room",room:"sacrificial",tier:2};
  c.board = place(place(c.board,10,"thaumaturge"),11,"alchemy");
  const before = JSON.stringify(c);
  const choices = medallionAdvice(c);
  assert.equal(choices[0].target, 1);
  assert.equal(choices[0].slot, 2);
  assert.match(choices[0].reason,/Cuttery to III/);
  assert.equal(choices.find(a => a.slot === 1)?.when,"Save");
  assert.equal(JSON.stringify(c),before);
  const result = useOnRoom(c.board,1,"Quipolatl",c.options);
  assert.ok(typeof result !== "string");
  c.board = result;
  c.drops.splice(2,1);
  assert.equal(medallionAdvice(c)[0].when,"Play first");
  c.hand = [];
  assert.equal(medallionAdvice(c).find(a => a.slot === 4)?.target,11);
});

test("do not waste a tier bonus when a held room could give it for free", () => {
  const c = context();
  c.board = place(place(c.board,67,"path"),58,"garrison");
  c.hand = ["commander"];
  c.drops = [{medal:"Quipolatl"}];
  assert.equal(medallionAdvice(c)[0].when,"Play first");
  c.board.tiles[67] = {kind:"empty"};
  assert.equal(medallionAdvice(c)[0].when,"Save");
});

test("a full inventory does not force ineligible or random uses", () => {
  const c = context();
  c.modifiers = 8;
  c.drops = [{medal:"Puhuarte"},{medal:"Quipolatl"},{medal:"Juatalotli"},{medal:"Hayoxi"},{medal:"Zantipi"},{medal:"Estazunti"}];
  assert.ok(medallionAdvice(c).every(a => a.when === "Save"));
  c.atArchitect = true;
  c.architect.offers[0] = {room:"royal",targets:[5],placed:5};
  c.architect.offers[1].room = "currency";
  assert.equal(medallionAdvice(c)[0].slot,5);
  c.architect.extra++;
  assert.ok(medallionAdvice(c).every(a => a.when === "Save"));
});

test("reroll only a blocked hand, and distinguish unidentified bonus rooms", () => {
  const c = context();
  c.hand = ["path-nw"];
  c.board.tiles[75] = c.board.tiles[77] = {kind:"off"};
  c.drops = [{medal:"Uromoti"},{medal:"Puhuarte"}];
  assert.equal(medallionAdvice(c)[0].slot,1);
  c.hand = ["path"];
  assert.equal(medallionAdvice(c)[0].when,"Check");
});

test("limit medallions say when they are useful", () => {
  const c = context();
  c.drops = [{medal:"Xopec"},{medal:"Azcapa"}];
  assert.deepEqual(medallionAdvice(c).map(a => [a.slot, a.when]), [[1,"Check"],[0,"Check"]]);
});
