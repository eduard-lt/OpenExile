// Build lab, step 4: the AI connection's build tools, carried out in the main window (mechanics,
// Temple, prices and crafting are in src/ai). The local
// MCP server (src-tauri/src/mcp_server.rs) sends each call as the `mcp://call` event; this
// file runs it with the same engine commands the Build lab page uses and answers through
// `mcp_reply`. create_build starts a plan and save_proposal adds a version (on a
// new branch by default). Nothing is ever deleted, and nothing here touches the game.
import { shallowRef } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { branchFrom, commit, compare, findVersion, modelWarnings, newId, startBuild, writeBuild, type LabBuild, type Snapshot, type Summary, type Version, type VersionSource } from "./history.ts";
import { exclusive, refreshVersion, storedBuilds as allBuilds, updateBuild } from "./engine-queue.ts";
import { sameFight, snapshotOf as snapshot, type EngineReply } from "./numbers.ts";
import { freeBranchName, GOALS, makeGoal, type PassivePick, type RemovedPick, type SupportSwap } from "./explore.ts";
import { GAME_TOOLS } from "../ai/tools.ts";
import { detail, findGem, findSkill, overview, pickByName, statChanges, unreadNotables, versionView } from "./mcp-view.ts";

interface Proposal {
  buildId: string;
  branch: string;
  baseVersionId: string;
  xml: string;
  snapshot: Snapshot;
  note: string;
}

type Args = Record<string, unknown>;

/** Lets other parts of the app know the AI saved a version (the My builds page reloads). */
export const LAB_CHANGED = "openexile:lab-changed";

const proposals = new Map<string, Proposal>();
const MAX_PROPOSALS = 30;
let market: Promise<unknown> = Promise.resolve();

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function getBuild(args: Args): Promise<LabBuild> {
  const id = text(args.build_id);
  const build = (await allBuilds()).find((b) => b.id === id);
  if (!build) throw new Error(`There is no build "${id}" under My builds. Call list_builds for the ids.`);
  return build;
}

function branchOf(build: LabBuild, args: Args): string {
  const branch = text(args.branch) || build.current;
  if (!(branch in build.branches)) throw new Error(`There is no branch called "${branch}". Branches: ${Object.keys(build.branches).join(", ")}.`);
  return branch;
}

/** Opens the newest version of a branch in Path of Building. */
async function open(build: LabBuild, branch: string): Promise<{ version: Version; reply: EngineReply }> {
  const version = findVersion(build, build.branches[branch]);
  if (!version) throw new Error("That branch has no versions.");
  const xml = await invoke<string>("lab_read_xml", { id: build.id, version: version.id });
  const reply = await invoke<EngineReply>("pob_load_xml", { xml });
  return { version, reply };
}

function propose(build: LabBuild, branch: string, base: Version, xml: string, snap: Snapshot, note: string): string {
  const id = newId();
  proposals.set(id, { buildId: build.id, branch, baseVersionId: base.id, xml, snapshot: snap, note: note.slice(0, 200) });
  while (proposals.size > MAX_PROPOSALS) proposals.delete(proposals.keys().next().value!);
  return id;
}

function goalLabel(stat: string): string {
  return GOALS.find((g) => g.stat === stat)?.label.toLowerCase() ?? stat;
}

async function explore(args: Args) {
  const build = await getBuild(args);
  const branch = branchOf(build, args);
  const kind = text(args.kind);
  // Older AI setups may still send CombinedDPS, which misses poison on skills rated per use.
  const asked = text(args.goal) || "FightDamage";
  const stat = asked === "CombinedDPS" ? "MainDamage" : asked;
  if (!GOALS.some((g) => g.stat === stat)) throw new Error(`goal must be one of ${GOALS.map((g) => g.stat).join(", ")}.`);
  const { version, reply: now } = await open(build, branch);
  const goal = makeGoal(stat, { keepResists: args.keep_resists !== false, keepLife: args.keep_life !== false }, now.stats);
  const kept = goal.limits.map((l) => `${l.stat} at least ${l.min}`);

  if (kind === "supports") {
    const reply = await invoke<{ start: number; skill?: string; swaps: SupportSwap[]; tried: number; timedOut: boolean }>("pob_explore", { kind, goal });
    return {
      goal: stat,
      kept,
      skill: reply.skill,
      start: reply.start,
      tried: reply.tried,
      timed_out: reply.timedOut,
      swaps: reply.swaps.slice(0, 12).map((s) => ({
        skill: s.group,
        replace: s.from,
        with: s.to,
        gain: Math.round(s.gain * 10) / 10,
        new_value: Math.round(s.value * 10) / 10,
        breaks_limits: s.broken.length ? s.broken : undefined,
        lineage: s.lineage || undefined,
      })),
      next: "To keep one, call try_changes with {action:'swap_support', skill, from: replace, to: with}, then save_proposal.",
    };
  }

  if (kind !== "passives" && kind !== "ascendancy" && kind !== "respec") throw new Error("kind must be passives, supports, ascendancy or respec.");
  const points = Math.max(1, Math.min(40, Math.round(Number(args.points) || 5)));
  const reply = await invoke<{
    start: number;
    finish?: number;
    removed?: RemovedPick[];
    plan: PassivePick[];
    pointsSpent: number;
    tried: number;
    timedOut: boolean;
    unread?: { passive: string; cost: number; lines: string[] }[];
    result?: EngineReply & { xml: string };
  }>("pob_explore", { kind, goal, points: kind === "ascendancy" ? null : points, depth: 3 });
  const out: Record<string, unknown> = {
    goal: stat,
    kept,
    start: reply.start,
    tried: reply.tried,
    timed_out: reply.timedOut,
    removed: reply.removed?.map((r) => ({ passive: r.name, with: r.passives, points: r.cost, loss: Math.round(r.loss * 10) / 10 })),
    plan: reply.plan.map((p) => ({ passive: p.name, path: p.path, points: p.cost, gain: Math.round(p.gain * 10) / 10, breaks_limits: p.broken.length ? p.broken : undefined })),
    points_spent: reply.pointsSpent,
    not_judged: unreadNotables(reply.unread),
  };
  if (reply.result) {
    const names = reply.plan.map((p) => p.name).join(", ");
    const what = kind === "respec" ? `moved points for ${goalLabel(stat)}` : `${reply.pointsSpent} ${kind === "ascendancy" ? "ascendancy " : ""}points for ${goalLabel(stat)}`;
    out.stats = statChanges(now.stats, reply.result.stats);
    out.proposal_id = propose(build, branch, version, reply.result.xml, snapshot(reply.result, version.summary), `AI explorer: ${what}: ${names}`);
  } else {
    out.note = "Nothing found that helps the goal while keeping the limits.";
  }
  return out;
}

async function addFitting(group: number, gem: unknown): Promise<EngineReply> {
  const { supports } = await invoke<{ supports: { id: string; name: string }[] }>("pob_edit", { action: "list_supports", args: { group } });
  const pick = pickByName(supports, gem);
  if (!pick) throw new Error(`"${gem}" does not fit skill ${group} (or one of its family is already there). Call fitting_supports for the list.`);
  return invoke<EngineReply>("pob_edit", { action: "add_support", args: { group, gemId: pick.id } });
}

async function change(c: Args, summary: Summary): Promise<{ reply: EngineReply; done: string }> {
  const action = text(c.action);
  switch (action) {
    case "add_support": {
      const group = findSkill(summary, c.skill);
      return { reply: await addFitting(group, c.gem), done: `added ${c.gem} to skill ${group}` };
    }
    case "swap_support": {
      const group = findSkill(summary, c.skill);
      const slot = findGem(summary, group, c.from);
      const name = summary.skills[group - 1].gems[slot - 1].name;
      await invoke("pob_edit", { action: "remove_gem", args: { group, slot } });
      return { reply: await addFitting(group, c.to), done: `${c.to} instead of ${name} in skill ${group}` };
    }
    case "remove_gem": {
      const group = findSkill(summary, c.skill);
      const slot = findGem(summary, group, c.gem);
      const name = summary.skills[group - 1].gems[slot - 1].name;
      return { reply: await invoke<EngineReply>("pob_edit", { action: "remove_gem", args: { group, slot } }), done: `removed ${name}` };
    }
    case "set_main_skill": {
      const group = findSkill(summary, c.skill);
      return { reply: await invoke<EngineReply>("pob_edit", { action: "set_main", args: { group } }), done: `main skill is skill ${group}` };
    }
    case "take_passive": {
      const wanted = text(c.passive);
      const { passives } = await invoke<{ passives: { id: number; name: string; allocated: boolean; cost?: number }[] }>("pob_edit", { action: "search_passives", args: { text: wanted } });
      const open = passives.filter((p) => !p.allocated);
      const pick = open.find((p) => p.name.toLowerCase() === wanted.toLowerCase()) ?? open.find((p) => p.name.toLowerCase().includes(wanted.toLowerCase()));
      if (!pick) throw new Error(passives.length ? `"${wanted}" is already taken.` : `No passive called "${wanted}". Call search_passives.`);
      const reply = await invoke<EngineReply>("pob_edit", { action: "alloc", args: { node: pick.id } });
      return { reply, done: `took ${pick.name} (${pick.cost ?? "?"} points)` };
    }
    case "remove_passive": {
      const wanted = text(c.passive).toLowerCase();
      // Campaign rewards cost no point, so taking one back frees nothing.
      const spent = summary.passives.filter((p) => !p.free);
      const node = spent.find((p) => p.name.toLowerCase() === wanted) ?? spent.find((p) => p.name.toLowerCase().includes(wanted));
      if (!wanted || !node) throw new Error(`The build has no passive called "${c.passive}".`);
      const reply = await invoke<EngineReply>("pob_edit", { action: "dealloc", args: { node: node.id } });
      return { reply, done: `removed ${node.name} and what hung on it` };
    }
    case "set_level": {
      const level = Math.max(1, Math.min(100, Math.round(Number(c.level) || 0)));
      return { reply: await invoke<EngineReply>("pob_edit", { action: "set_level", args: { level } }), done: `level ${level}` };
    }
    case "set_fight": {
      const second = c.second_skill === undefined ? undefined : /^none$/i.test(text(c.second_skill)) ? "" : text(c.second_skill);
      const args = { second, share: typeof c.share === "number" ? c.share : undefined, ambush: typeof c.from_stealth === "boolean" ? c.from_stealth : undefined, broken: typeof c.armour_broken === "boolean" ? c.armour_broken : undefined };
      const said = [second !== undefined && (second ? `also hits with ${second}` : "no second skill"), args.share !== undefined && `${Math.round(args.share * 100)}% of the time`, args.ambush !== undefined && (args.ambush ? "from Stealth" : "not from Stealth"), args.broken !== undefined && (args.broken ? "enemy armour broken" : "enemy armour not broken")];
      return { reply: await invoke<EngineReply>("pob_edit", { action: "set_fight", args }), done: `fight: ${said.filter(Boolean).join(", ")}` };
    }
    default:
      throw new Error(`Unknown action "${action}". Use add_support, swap_support, remove_gem, set_main_skill, take_passive, remove_passive, set_level or set_fight.`);
  }
}

async function tryChanges(args: Args) {
  const build = await getBuild(args);
  const branch = branchOf(build, args);
  const changes = Array.isArray(args.changes) ? (args.changes as Args[]) : [];
  if (!changes.length || changes.length > 20) throw new Error("Give 1 to 20 changes.");
  const { version, reply: opened } = await open(build, branch);
  let reply = opened;
  let summary = opened.summary ?? version.summary;
  const done: string[] = [];
  for (const [i, c] of changes.entries()) {
    try {
      const step = await change(c ?? {}, summary);
      reply = { ...step.reply, summary: step.reply.summary ?? summary };
      summary = reply.summary!;
      done.push(step.done);
    } catch (reason) {
      throw new Error(`Change ${i + 1} (${text(c?.action) || "?"}): ${reason instanceof Error ? reason.message : reason}${done.length ? ` Done before it: ${done.join("; ")}.` : ""}`);
    }
  }
  const xml = await invoke<string>("pob_save_xml");
  const snap = snapshot(reply, summary);
  const after = { ...version, ...snap } as Version;
  return {
    done,
    stats: statChanges(opened.stats, reply.stats),
    not_modelled: modelWarnings(after),
    proposal_id: propose(build, branch, version, xml, snap, `AI: ${done.join("; ")}`),
  };
}

async function fittingSupports(args: Args) {
  const build = await getBuild(args);
  const { version, reply } = await open(build, branchOf(build, args));
  const summary = reply.summary ?? version.summary;
  const group = findSkill(summary, args.skill);
  const { supports } = await invoke<{ supports: { id: string; name: string; lineage?: boolean }[] }>("pob_edit", { action: "list_supports", args: { group } });
  const active = summary.skills[group - 1].gems.find((g) => !g.support)?.name;
  return { skill: group, active_gem: active, supports: supports.map((s) => (s.lineage ? `${s.name} (lineage)` : s.name)) };
}

async function searchPassives(args: Args) {
  const build = await getBuild(args);
  await open(build, branchOf(build, args));
  const reply = await invoke<{ passives: { name: string; kind: string; allocated: boolean; cost?: number; stats?: string[]; status?: string[] }[] }>("pob_edit", { action: "search_passives", args: { text: text(args.text) } });
  return { passives: reply.passives.map((p) => ({ name: p.name, kind: p.kind, taken: p.allocated, points_to_take: p.cost, does: p.stats?.map((line, i) => ({ line, is: p.status?.[i] ?? "counted" })) })) };
}

async function saveProposal(args: Args) {
  const id = text(args.proposal_id);
  const p = proposals.get(id);
  if (!p) throw new Error("That proposal is unknown or too old (they are kept until OpenExile closes). Run explore or try_changes again.");
  const now = Date.now();
  const note = text(args.note).slice(0, 200) || p.note;
  const vid = newId();
  let branch = p.branch;
  await invoke("lab_write_xml", { id: p.buildId, version: vid, xml: p.xml });
  const saved = await updateBuild(p.buildId, (build) => {
    if (args.new_branch === false) {
      if (build.branches[branch] !== p.baseVersionId) {
        throw new Error(`Branch "${branch}" has a newer version than the one the proposal started from. Save it on a new branch instead.`);
      }
      return commit(build, p.snapshot, vid, now, note, "ai" satisfies VersionSource, branch);
    }
    const next = branchFrom(build, text(args.branch_name) || freeBranchName(Object.keys(build.branches), "ai"), p.baseVersionId, now);
    branch = next.current;
    // The player stays on the step they are looking at.
    return { ...commit(next, p.snapshot, vid, now, note, "ai", branch), current: build.current, at: build.at };
  }).catch(async (reason) => {
    await invoke("lab_delete_xml", { id: p.buildId, versions: [vid] });
    throw reason;
  });
  proposals.delete(id);
  window.dispatchEvent(new Event(LAB_CHANGED));
  return { saved: true, build_id: p.buildId, branch, version_id: vid, note, main_build_unchanged: branch !== saved?.current };
}

async function compareVersions(args: Args) {
  const build = await getBuild(args);
  const from = findVersion(build, text(args.from_version));
  const to = findVersion(build, text(args.to_version));
  if (!from || !to) throw new Error("One of those versions is not in this build. get_build lists the version ids.");
  const result = compare(from, to);
  return {
    ...result,
    stats: statChanges(from.stats, to.stats),
    fair_comparison: sameFight(from, to) ? undefined : "No: the two versions have different fight choices or assumptions, so their damage does not compare. Give both the same with set_fight first.",
    to_version: versionView(to),
  };
}

async function createBuild(args: Args) {
  const name = text(args.name);
  const ascendancy = text(args.class);
  const level = args.level ?? 1;
  const skills = args.skills ?? [];
  if (!name || name.length > 100 || !ascendancy) throw new Error("Give a build name (up to 100 characters) and a class or ascendancy.");
  if (typeof level !== "number" || !Number.isInteger(level) || level < 1 || level > 100) throw new Error("Level must be 1 to 100.");
  if (!Array.isArray(skills) || skills.length > 12 || skills.some((s) => !text(s))) throw new Error("Give up to 12 active skill names.");
  const reply = await invoke<EngineReply>("pob_from_planner", { request: { name, ascendancy, level, activeNames: skills.map(text) } });
  if (skills.length && reply.summary?.skills.length !== skills.length) throw new Error("PoB could not load every skill. No build was saved.");
  const xml = await invoke<string>("pob_save_xml");
  const id = newId();
  const version = newId();
  const build = startBuild(id, name, Date.now(), snapshot(reply), version, "ai", "AI build plan");
  await invoke("lab_write_xml", { id, version, xml });
  await invoke("lab_write", { id, json: writeBuild(build) });
  window.dispatchEvent(new Event(LAB_CHANGED));
  return detail(build, build.current);
}

export const pendingMarket = shallowRef<{ label: string; decide: (approved: boolean) => void }>();

async function searchMarket({ live, ...args }: Args) {
  const preview = await invoke<{ league: string; url: string; live_available: boolean }>("mcp_market", { args, approved: false });
  if (live !== true || !preview.live_available) return preview;
  // Only an explicit click sends a search. A hidden window or timeout returns the link.
  const approved = await new Promise<boolean>((resolve) => {
    const decide = (ok: boolean) => {
      clearTimeout(timer);
      pendingMarket.value = undefined;
      resolve(ok);
    };
    const timer = window.setTimeout(() => decide(false), 45_000);
    const filters = Array.isArray(args.mods) ? args.mods.map((m) => [m.text, m.min != null ? "min " + m.min : "", m.max != null ? "max " + m.max : ""].filter(Boolean).join(" ")) : [];
    const budget = args.max_price ? "up to " + args.max_price + " " + args.currency : "";
    const label = [args.item, preview.league, args.listing ?? "available", ...filters, budget].filter(Boolean).join(" · ");
    pendingMarket.value = { label, decide };
  });
  return approved ? invoke("mcp_market", { args, approved: true }) : preview;
}

const TOOLS: Record<string, (args: Args) => Promise<unknown>> = {
  list_classes: async () => invoke("pob_classes"),
  create_build: createBuild,
  search_market: searchMarket,
  list_builds: async () => ({ builds: (await allBuilds()).map(overview) }),
  get_build: async (args) => {
    let build = await getBuild(args);
    const branch = branchOf(build, args);
    const head = findVersion(build, build.branches[branch]);
    if (head && !head.numbers) {
      const done = await refreshVersion(build.id, head.id, true);
      if (done && done !== "later") build = done;
      window.dispatchEvent(new Event(LAB_CHANGED));
    }
    return detail(build, branch);
  },
  compare_versions: compareVersions,
  explore,
  try_changes: tryChanges,
  fitting_supports: fittingSupports,
  search_passives: searchPassives,
  save_proposal: saveProposal,
};

/**
 * Runs one tool. The build tools go one after another, since they share one Path of Building;
 * the game knowledge tools (src/ai) don't use it and answer at once.
 */
export function runTool(name: string, args: Args): Promise<unknown> {
  if (Object.hasOwn(GAME_TOOLS, name)) return GAME_TOOLS[name](args ?? {});
  const tool = TOOLS[name];
  const run = () => (tool ? tool(args ?? {}) : Promise.reject(new Error(`Unknown tool: ${name}`)));
  // A market search waits for the player's click and does not use the engine.
  if (name === "search_market") {
    const next = market.then(run, run);
    market = next.catch(() => undefined);
    return next;
  }
  return exclusive(run);
}

/** Answers the AI connection's calls; called once by the main window. */
export async function listenForTools() {
  await listen<{ id: number; name: string; arguments: Args }>("mcp://call", async (event) => {
    const { id, name } = event.payload;
    try {
      const result = await runTool(name, event.payload.arguments ?? {});
      await invoke("mcp_reply", { id, ok: true, result });
    } catch (reason) {
      await invoke("mcp_reply", { id, ok: false, result: reason instanceof Error ? reason.message : String(reason) });
    }
  });
}
