// What a click on the passive tree does, worked out before the click from what the engine
// sent with the character (bridge.lua `treePaths`). The path shown is the path taken.
import type { Character, TreeNode } from "./character.ts";
import type { Summary } from "./history.ts";

/** 0 spends normal points, 1 and 2 spend points of that weapon set. */
export type PointMode = 0 | 1 | 2;
type Passive = Summary["passives"][number];

export interface TreePaths {
  /** The next passive on the way to the player's tree; negative for the one it joins. */
  next: Record<string, number>;
  /** Whole paths that do not follow `next`. */
  detour: Record<string, number[]>;
  /** Weapon set passives that become normal when a normal path joins them. */
  promote: Record<string, number[]>;
  /** What Path of Building says hangs on this passive, itself included. */
  refund: Record<string, number[]>;
  /** `next` for paths with weapon set I and II points. */
  setNext: Record<string, number>[];
  /** Item in each filled jewel socket. */
  jewels: Record<string, number>;
  /** The most points a weapon set can have. */
  setLimit: number;
}

export interface PointCounts { main: number; one: number; two: number; ascendancy: number }

/** A weapon set I point also buys one for set II, so only the larger list costs points. */
export const pointsSpent = (c: PointCounts) => c.main + Math.max(c.one, c.two);

const always = (n: TreeNode | undefined) => n?.kind === "Keystone" || n?.kind === "Socket";

function count(passives: Iterable<Passive>, nodes: Map<number, TreeNode>): PointCounts {
  const c = { main: 0, one: 0, two: 0, ascendancy: 0 };
  for (const p of passives) {
    if (p.free) continue;
    if (p.ascendancy) {
      if (!nodes.get(p.id)?.choice) c.ascendancy++;
    }
    else if (p.weaponSet === 1) c.one++;
    else if (p.weaponSet === 2) c.two++;
    else c.main++;
  }
  return c;
}

export const treeCounts = (character: Character, nodes: Map<number, TreeNode>) => count(character.summary.passives, nodes);

export interface ClickPlan {
  kind: "take" | "remove";
  /** The passives taken, or taken back. */
  ids: number[];
  /** Weapon set passives that turn into normal ones. */
  promoted: number[];
  /** Passive points spent (take) or returned (remove). */
  points: number;
  ascendancy: number;
  /** Campaign rewards and passives granted by items that would go. */
  free: number;
  after: PointCounts;
}

function walk(next: Record<string, number>, id: number): { path: number[]; root: number } | undefined {
  const path: number[] = [];
  let at = id;
  while (path.length < 200) {
    const to = next[at];
    if (to === undefined) return undefined;
    path.push(at);
    if (to <= 0) return { path, root: -to };
    at = to;
  }
  return undefined;
}

/** The passives that connect to a start. A weapon set passive may lean on normal ones, not the other way round. */
function connected(have: Map<number, Passive>, nodes: Map<number, TreeNode>, starts: number[]): Set<number> {
  const found = new Set<number>();
  for (const set of [0, 1, 2]) {
    const queue = [...starts, ...[...have.values()].filter((p) => p.free).map((p) => p.id)];
    const seen = new Set(queue);
    for (const at of queue) {
      found.add(at);
      for (const to of nodes.get(at)?.links ?? []) {
        const p = have.get(to);
        if (!p || seen.has(to) || (p.weaponSet && p.weaponSet !== set)) continue;
        seen.add(to);
        queue.push(to);
      }
    }
  }
  return found;
}

/** What a click on this passive does, or why it cannot be taken. */
export function planClick(character: Character, nodes: Map<number, TreeNode>, id: number, mode: PointMode): ClickPlan | string {
  const node = nodes.get(id);
  const { tree } = character;
  const have = new Map(character.summary.passives.map((p) => [p.id, p]));
  const before = count(have.values(), nodes);
  if (!node || node.start || node.kind === "OnlyImage") return "";
  if (have.has(id)) {
    const gone = new Set(tree.refund[id] ?? [id]);
    // Path of Building leaves out weapon set passives behind a normal one, then drops them.
    const starts = character.nodes.filter((n) => nodes.get(n)?.start);
    const held = connected(have, nodes, starts);
    const still = connected(new Map([...have].filter(([n]) => !gone.has(n))), nodes, starts);
    for (const n of held) if (have.has(n) && !still.has(n)) gone.add(n);
    const ids = [...gone];
    const after = count([...have.values()].filter((p) => !gone.has(p.id)), nodes);
    return { kind: "remove", ids, promoted: [], points: pointsSpent(before) - pointsSpent(after), ascendancy: before.ascendancy - after.ascendancy, free: ids.filter((n) => have.get(n)?.free).length, after };
  }
  // Campaign rewards serve both weapon sets.
  if (node.free) mode = 0;
  if (node.setOnly && !mode) return "Choose weapon set I or II first. This passive only takes weapon set points.";
  if (mode && always(node)) return "Keystones and jewel sockets only take normal points.";
  const way = mode ? walk(tree.setNext[mode - 1], id) : tree.detour[id] ? { path: tree.detour[id], root: 0 } : walk(tree.next, id);
  if (!way) return mode ? "Out of reach for this weapon set." : "Out of reach.";
  const path = mode ? way.path : [...way.path, ...(tree.promote[way.root] ?? []).filter((n) => !way.path.includes(n))];
  const then = new Map(have);
  for (const step of path) {
    const n = nodes.get(step);
    const global = always(n) || (n?.ascendancy && !n.setOnly);
    then.set(step, { ...(have.get(step) ?? { id: step, name: n?.name ?? "", kind: n?.kind ?? "Normal", ascendancy: n?.ascendancy, free: n?.free }), weaponSet: global || !mode ? undefined : mode });
  }
  const after = count(then.values(), nodes);
  return {
    kind: "take", ids: path.filter((n) => !have.has(n)), promoted: path.filter((n) => have.has(n)),
    points: pointsSpent(after) - pointsSpent(before), ascendancy: after.ascendancy - before.ascendancy, free: 0, after,
  };
}

/** Passives that are new or gone since another step. */
export function treeChanges(now: Summary, before: Summary): { added: Set<number>; gone: Set<number> } {
  const a = new Set(now.passives.map((p) => p.id)), b = new Set(before.passives.map((p) => p.id));
  return { added: new Set([...a].filter((id) => !b.has(id))), gone: new Set([...b].filter((id) => !a.has(id))) };
}
