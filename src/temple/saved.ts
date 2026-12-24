// What the Temple planner keeps between visits. The overlay reads it too, for the player's
// goal and Atlas passives (src/TempleCard.vue).
import { newConsole, type ConsoleState } from "./architect.ts";
import { emptyBoard, isPath, saveBoard, type Card } from "./board.ts";
import { CHAPTERS } from "./guide.ts";
import { restoreDrops, type Drop } from "./medallions.ts";
import { GOALS, ROOM, type GoalId, type RoomId } from "./rules.ts";

export const STORE = "openexile.temple.v1";

export interface Saved {
  architect: ConsoleState;
  board: string;
  hand: Card[];
  medals: Drop[];
  modifiers: number;
  goal: GoalId;
  tier4: boolean;
  arteries: boolean;
  guide: { open: boolean; chapter: number; step: number };
  /** When the last reading from the game that was used was taken (import.ts). */
  read: number;
}

export function restorePlanner(): Saved {
  const fresh: Saved = {
    board: saveBoard(emptyBoard()), architect: newConsole(),
    hand: [], medals: [], modifiers: 0,
    goal: "balanced",
    tier4: false,
    arteries: false,
    guide: { open: false, chapter: 0, step: 0 },
    read: 0,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Saved> | null;
    if (!saved) return fresh;
    const guide = saved.guide;
    const architect = newConsole();
    const previous = saved.architect;
    if (previous?.offers?.length === 6) {
      architect.extra = Number.isInteger(previous.extra) ? Math.min(5, Math.max(0, previous.extra)) : 0;
      architect.selected = Number.isInteger(previous.selected) && previous.offers[previous.selected] ? previous.selected : 0;
      previous.offers.forEach((o,k) => {
        if (!o?.room || !ROOM.get(o.room)?.restricted) return;
        architect.offers[k] = { room:o.room, targets:Array.isArray(o.targets) ? o.targets.filter(Number.isInteger) : [],
          placed: Number.isInteger(o.placed) ? o.placed : undefined };
      });
    } else {
      // Older versions mixed Architect rewards into the normal hand.
      saved.hand?.filter(c => ROOM.get(c as RoomId)?.restricted).slice(0,6)
        .forEach((c,k) => { architect.offers[k].room = c as RoomId; });
    }
    return {
      architect,
      medals: restoreDrops(saved.medals),
      modifiers: saved.modifiers ?? 0,
      board: saved.board ?? fresh.board,
      hand: (saved.hand ?? []).filter((card) => isPath(card) || card === "sacrifice" || (ROOM.has(card as RoomId) && !ROOM.get(card as RoomId)?.restricted)),
      goal: GOALS.some((goal) => goal.id === saved.goal) ? saved.goal! : "balanced",
      tier4: !!saved.tier4,
      arteries: !!saved.arteries,
      read: Number(saved.read) || 0,
      guide:
        guide && CHAPTERS[guide.chapter]?.steps[guide.step]
          ? { open: !!guide.open, chapter: guide.chapter, step: guide.step }
          : { ...fresh.guide, open: !!guide?.open || !saved.board },
    };
  } catch {
    return fresh;
  }
}
