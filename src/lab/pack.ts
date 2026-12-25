// How a build's history is written to disk. Every change is a saved step, and most steps
// share nearly all their passives, skills and items, so each distinct one is stored once in
// a pool and the steps point at it. Pure functions, tested in steps.test.ts.
import type { LabBuild, Version } from "./history.ts";
import type { Numbers } from "./numbers.ts";

const SUMMARY = ["passives", "skills", "items"] as const;
const NUMBERS = ["skills", "slots", "inventory", "assumptions"] as const;

type Refs<K extends string> = Record<K, number[]>;
type PackedVersion = Omit<Version, "summary" | "numbers"> & {
  summary: Refs<(typeof SUMMARY)[number]>;
  numbers?: Refs<(typeof NUMBERS)[number]>;
};
export interface PackedBuild extends Omit<LabBuild, "versions"> {
  pool: unknown[];
  versions: PackedVersion[];
}

export function pack(build: LabBuild): PackedBuild {
  const pool: unknown[] = [];
  const places = new Map<string, number>();
  const put = (value: unknown): number => {
    const key = JSON.stringify(value);
    let at = places.get(key);
    if (at === undefined) {
      at = pool.push(value) - 1;
      places.set(key, at);
    }
    return at;
  };
  const refs = <K extends string>(keys: readonly K[], from: Record<K, unknown[]>) =>
    Object.fromEntries(keys.map((k) => [k, from[k].map(put)])) as Refs<K>;
  const versions = build.versions.map(({ numbers, ...v }) => ({
    ...v,
    summary: refs(SUMMARY, v.summary),
    ...(numbers && { numbers: refs(NUMBERS, numbers) }),
  }));
  return { ...build, pool, versions };
}

export function unpack({ pool, ...build }: PackedBuild): LabBuild {
  const get = <K extends string>(keys: readonly K[], from: Refs<K>) =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        from[k].map((at) => {
          if (!(at in pool)) throw new Error("The build file is damaged.");
          return pool[at];
        }),
      ]),
    );
  return {
    ...build,
    versions: build.versions.map(({ numbers, ...v }) => ({
      ...v,
      summary: get(SUMMARY, v.summary) as unknown as Version["summary"],
      ...(numbers && { numbers: get(NUMBERS, numbers) as unknown as Numbers }),
    })),
  };
}
