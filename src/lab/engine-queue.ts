// One Path of Building engine serves the Build lab page, its background refresh and the AI
// connection. Work that opens a build and then asks about it must not be interleaved, so it
// goes through this queue.
import { invoke } from "@tauri-apps/api/core";
import { findVersion, readBuild, writeBuild, type LabBuild } from "./history.ts";
import { withNumbers, type EngineReply } from "./numbers.ts";

let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

export function exclusive<T>(task: () => Promise<T>): Promise<T> {
  waiting++;
  const start = () => {
    waiting--;
    return task();
  };
  const next = queue.then(start, start);
  queue = next.catch(() => undefined);
  return next;
}

export async function storedBuilds(): Promise<LabBuild[]> {
  const list: LabBuild[] = [];
  for (const text of await invoke<string[]>("lab_list")) {
    try {
      list.push(readBuild(text));
    } catch {
      // A damaged or newer file stays on disk untouched.
    }
  }
  return list;
}

let filing: Promise<unknown> = Promise.resolve();

/**
 * Changes a stored build: reads it again, applies `change` and saves the result. These run
 * one after another but do not wait for the engine, so undo is immediate while Path of
 * Building works. Nothing is saved when `change` returns nothing.
 */
export function updateBuild(id: string, change: (build: LabBuild) => LabBuild | undefined): Promise<LabBuild | undefined> {
  const task = async () => {
    const next = change(await storedBuild(id));
    if (next) await invoke("lab_write", { id, json: writeBuild(next) });
    return next;
  };
  const next = filing.then(task, task);
  filing = next.catch(() => undefined);
  return next;
}

/** One stored build, read again from disk, so a change never overwrites a newer one. */
export async function storedBuild(id: string): Promise<LabBuild> {
  return readBuild(await invoke<string>("lab_read", { id }));
}

type NumbersReply = EngineReply & { more?: boolean };

/** Every skill of the build, or nothing when other work is waiting for the engine. */
async function everySkill(xml: string, giveWay: boolean): Promise<EngineReply | undefined> {
  let reply = await invoke<NumbersReply>("pob_numbers", { xml, count: giveWay ? 1 : undefined });
  while (reply.more) {
    if (giveWay && waiting) return undefined;
    reply = await invoke<NumbersReply>("pob_numbers", { count: 1 });
  }
  return reply;
}

/**
 * Works out a stored version again and saves the result. `full` adds every skill, which
 * takes a few seconds; with `giveWay` it stops with "later" when other work is waiting. Call
 * it inside `exclusive`.
 */
export async function refreshVersion(buildId: string, versionId: string, full: boolean, giveWay = false): Promise<LabBuild | "later" | undefined> {
  const xml = await invoke<string>("lab_read_xml", { id: buildId, version: versionId });
  const reply = full ? await everySkill(xml, giveWay) : await invoke<EngineReply>("pob_load_xml", { xml });
  if (!reply) return "later";
  // The build may have changed, or be gone, since the engine started.
  return updateBuild(buildId, (build) => (findVersion(build, versionId) ? withNumbers(build, versionId, reply) : undefined)).catch(() => undefined);
}
