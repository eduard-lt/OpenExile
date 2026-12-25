// The lines a player reads on an item, from Path of Building's item text: no ids, tags or
// level lines, and rolled values instead of ranges. Tested in item-lines.test.ts.

const META = /^(Rarity|Unique ID|Item Level|LevelReq|Implicits|Crafted|Prefix|Suffix|Sockets|Rune|Quality|League|Source|Variant|Selected Variant|Has Alt Variant|Radius|Limited to|Charm Slots|Spirit|Armour|Evasion|Energy Shield|Ward|Block chance|Requires|[A-Za-z]+BasePercentile|Catalyst\w*): ?/;

/** "(8-12)% increased" at range 0.5 is "10% increased". */
function rolled(line: string): string {
  const range = Number(/\{range:([\d.]+)\}/.exec(line)?.[1] ?? 0.5);
  return line.replace(/\{[^}]*\}/g, "").replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, min: string, max: string) => {
    const digits = Math.max(...[min, max].map((n) => n.split(".")[1]?.length ?? 0));
    return String(Number((Number(min) + range * (Number(max) - Number(min))).toFixed(digits)));
  });
}

export interface ItemText {
  name: string;
  base?: string;
  lines: string[];
}

export function itemText(raw: string): ItemText {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^-+$/.test(l));
  const rarity = /^Rarity: (\w+)/i.exec(lines[0] ?? "")?.[1]?.toUpperCase();
  const rest = rarity ? lines.slice(1) : lines;
  const named = rarity === "RARE" || rarity === "UNIQUE";
  return {
    name: rest[0] ?? "",
    base: named ? rest[1] : undefined,
    lines: rest.slice(named ? 2 : 1).filter((l) => !META.test(l)).map(rolled),
  };
}
