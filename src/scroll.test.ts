import assert from "node:assert/strict";
import { test } from "node:test";
import { type Scroll, scrollProblem, withFeature } from "./scroll.ts";

const off: Scroll = { stashTabs: false, stashTabsKey: "Ctrl", scrollClick: false, scrollClickKey: "Ctrl" };
const apart: Scroll = { ...off, scrollClickKey: "Shift" };

test("the defaults are valid", () => {
  assert.equal(scrollProblem(off), null);
});

test("the same key for both features is refused only when both are on", () => {
  const same = off;
  assert.equal(scrollProblem(same), null);
  assert.equal(scrollProblem({ ...same, stashTabs: true }), null);
  assert.match(scrollProblem({ ...same, stashTabs: true, scrollClick: true }) ?? "", /different keys/);
});

test("turning a feature on keeps its key when it is free", () => {
  assert.deepEqual(withFeature(off, "stashTabs", true), { ...off, stashTabs: true });
  const clickOn = { ...apart, scrollClick: true };
  assert.deepEqual(withFeature(clickOn, "stashTabs", true), { ...clickOn, stashTabs: true });
});

test("turning a feature on with a taken key picks a free one", () => {
  const both = { ...off, stashTabs: true };
  const next = withFeature(both, "scrollClick", true);
  assert.equal(next.scrollClick, true);
  assert.equal(next.scrollClickKey, "Shift");
  assert.equal(scrollProblem(next), null);
});

test("turning a feature off never changes keys", () => {
  const on = { ...apart, stashTabs: true, scrollClick: true };
  assert.deepEqual(withFeature(on, "scrollClick", false), { ...on, scrollClick: false });
});
