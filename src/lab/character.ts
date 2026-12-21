import { invoke } from "@tauri-apps/api/core";
import type { Summary } from "./history.ts";

export interface TreeNode {
  id: number;
  name: string;
  kind: string;
  icon?: string;
  x: number;
  y: number;
  cx?: number;
  cy?: number;
  links?: number[];
  stats?: string[];
  start: boolean;
}
export interface GemChoice { id: string; name: string }
export interface Catalog {
  gems: GemChoice[];
  bases: { name: string; kind: string }[];
  nodes: TreeNode[];
}
export interface Character {
  xml: string;
  class: string;
  ascendancy?: string;
  version: string;
  level: number;
  stats: Record<string, number>;
  summary: Summary;
  weapon: number;
  calculatedSet: number;
  equippedSlot?: string;
  skillSets: { set: number; locked: boolean; granted: boolean }[];
  slots: { name: string; item: number; set?: number }[];
  inventory: { id: number; name: string; raw: string; fits: string[]; kind?: string; rarity?: string; baseId?: string; title?: string }[];
  nodes: number[];
  costs: Record<number, number>;
  pointsUsed: number;
  ascendancyPointsUsed: number;
}
export function character<T = Character>(op: string, xml?: string, details: Record<string, unknown> = {}) {
  return invoke<T>("pob_edit", { action: "character", args: { ...details, op, xml } });
}
