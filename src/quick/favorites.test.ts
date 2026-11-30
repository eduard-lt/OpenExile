import assert from "node:assert/strict";
import { test } from "node:test";
import { checkUrl, displayName, move } from "./favorites.ts";

test("web links are accepted, without surrounding spaces", () => {
  for (const url of [
    "https://poe.ninja/poe2/builds",
    "http://example.com",
    "HTTPS://www.pathofexile.com/trade2/search/poe2/Standard/abc123",
    "https://poe2wiki.net/wiki/Waystone?x=1#Tiers",
  ]) {
    assert.deepEqual(checkUrl(url), { url });
  }
  assert.deepEqual(checkUrl("  https://poe.ninja  "), { url: "https://poe.ninja" });
});

test("other kinds of links are refused (same list as links.rs)", () => {
  for (const url of [
    "",
    "   ",
    "poe.ninja",
    "file:///C:/Windows/System32/calc.exe",
    "C:\\Windows\\notepad.exe",
    "javascript:alert(1)",
    "ftp://example.com",
    "mailto:someone@example.com",
    "https://",
    "https:///path",
    "https://user@evil.example",
    "https://exa mple.com",
    'https://example.com/"quoted"',
    "https:\\\\example.com",
    "https://example.com\\@evil.example",
    "https://example.com/\nsecond",
    `https://example.com/${"a".repeat(2048)}`,
  ]) {
    assert.ok("error" in checkUrl(url), `${JSON.stringify(url)} should be refused`);
  }
});

test("an empty name shows the site instead", () => {
  assert.equal(displayName({ name: "  ", url: "https://www.poe.ninja/builds" }), "poe.ninja");
  assert.equal(displayName({ name: " Guide ", url: "https://x.com" }), "Guide");
});

test("moving swaps with the neighbour and ignores moves past the ends", () => {
  assert.deepEqual(move(["a", "b", "c"], 1, -1), ["b", "a", "c"]);
  assert.deepEqual(move(["a", "b", "c"], 1, 1), ["a", "c", "b"]);
  assert.deepEqual(move(["a", "b"], 0, -1), ["a", "b"]);
  assert.deepEqual(move(["a", "b"], 1, 1), ["a", "b"]);
});
