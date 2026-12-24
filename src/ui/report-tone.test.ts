import assert from "node:assert/strict";
import { test } from "node:test";
import { keyHelp, reportTone } from "./report-tone.ts";

test("messages that report success", () => {
  assert.equal(reportTone("Item copied. Previous clipboard restored."), "ok");
  assert.equal(reportTone("Trade search opened: 248 found in Standard."), "ok");
  assert.equal(reportTone("Trade search opened as a link in Standard."), "ok");
});

test("messages that need a look", () => {
  assert.equal(reportTone("Item copied, but the previous clipboard could NOT be fully restored."), "warn");
  assert.equal(reportTone("Opened as a link instead: rate limited."), "warn");
  assert.equal(reportTone("Opened as a link instead: the request failed."), "warn");
  assert.equal(reportTone("Trade search opened: 3 found in Standard. 1 modifier has no trade stat and was left out."), "warn");
});

test("price check messages", () => {
  assert.equal(reportTone("Price check: 248 found in Conquerors of Wraeclast."), "ok");
  assert.equal(reportTone("Price check: nothing listed in Conquerors of Wraeclast."), "warn");
  assert.equal(reportTone("Price check: 12 found, but the listings could not be read: HTTP 500."), "warn");
  assert.equal(reportTone("Price check failed: could not reach the trade site (timeout)."), "error");
});

test("the exchange price alone is an answer, not an error", () => {
  assert.equal(reportTone("Exchange price only: no trade site listings in Standard."), "info");
  assert.equal(reportTone("Exchange price only. Trade site: the request failed."), "info");
});

test("messages that report a failure", () => {
  assert.equal(reportTone("The game copied nothing. Hover an item and try again."), "error");
  assert.equal(reportTone("No trade search: unknown item."), "error");
  assert.equal(reportTone("The game copied something that is not text."), "error");
});

test("anything else stays neutral", () => {
  assert.equal(reportTone("Ready."), "info");
});

test("splits the key help line", () => {
  assert.deepEqual(keyHelp("F6 show/hide · Ctrl+Shift+F6 quit"), [
    { keys: "F6", does: "show/hide" },
    { keys: "Ctrl+Shift+F6", does: "quit" },
  ]);
  assert.deepEqual(keyHelp(""), []);
});

test("a trade whisper stays neutral whatever the buyer is called", () => {
  assert.equal(reportTone("Trade whisper: FailedHero wants to buy Headhunter Leather Belt."), "info");
});

test("a loose price check match is a warning", () => {
  assert.equal(reportTone("Price check: 10000 found in Standard. Loose match: searched by base type only, no modifier was matched."), "warn");
});

test("currency priced far under the exchange is a warning", () => {
  assert.equal(
    reportTone("Price check: 808 found in Standard. The cheapest listings are far under the exchange price: for currency, go by the exchange price below."),
    "warn",
  );
  assert.equal(reportTone("Price check: 808 found in Standard. Exchange price unknown: trade site listings for currency can be far under the in-game Currency Exchange."), "warn");
});
