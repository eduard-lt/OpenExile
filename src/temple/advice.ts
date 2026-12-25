import { remaining, type ConsoleState } from "./architect.ts";
import {
  bestSpots, cardName, forms, legalSpots, place, roomStates, score, tileName,
  type Board, type Card, type Options,
} from "./board.ts";
import { CAPACITY, roomTargetError, useOnRoom, type Drop } from "./medallions.ts";
import { ROMAN, ROOM, TIER_WORTH } from "./rules.ts";

export interface Advice {
  slot: number;
  when: "Before opening" | "After the Architect" | "Play first" | "Save" | "Check";
  action: string;
  reason: string;
  target?: number;
  priority: number;
}

interface Context {
  board: Board;
  options: Options;
  drops: Drop[];
  hand: Card[];
  modifiers: number;
  architect: ConsoleState;
  atArchitect: boolean;
}

// Priorities order decisions, not expected loot. Never mutate the board or spend a drop.
export function medallionAdvice({board, options, drops, hand, modifiers, architect, atArchitect}: Context): Advice[] {
  if (!drops.length) return [];
  const full = drops.length === CAPACITY;
  const states = roomStates(board, options);
  const base = score(board, options, states);
  const playable = [...new Set(hand.flatMap(forms))].map(card => ({card, spots: legalSpots(board, card)}))
    .filter(c => c.spots.length);
  const rooms = [...states.values()].filter(s => !s.broken && !s.cut && s.room !== "other");

  // If a card already in hand gives this tier, use that before spending Quipolatl.
  const raisedBy = new Map<number, Card>();
  if (drops.some(d => d.medal === "Quipolatl")) {
    for (const {card, spots} of playable) {
      for (const i of spots) {
        const after = roomStates(place(board, i, card), options);
        for (const s of rooms) {
          if ((after.get(s.index)?.tier ?? 0) > s.tier) raisedBy.set(s.index, card);
        }
      }
    }
  }

  type Tip = Omit<Advice, "slot">;
  function save(reason: string): Tip {
    return {when:"Save", action:"Hold for later", reason, priority:0};
  }
  function upgrade(): Tip {
    let best: Tip | undefined;
    for (const s of rooms) {
      if (s.unpowered || roomTargetError(board, s.index, "Quipolatl", states, options)) continue;
      const result = useOnRoom(board, s.index, "Quipolatl", options);
      if (typeof result === "string") continue;
      const after = roomStates(result, options);
      const gain = score(result, options, after) - base;
      if (gain <= 0) continue;
      const next = after.get(s.index)!;
      const card = raisedBy.get(s.index);
      const also = rooms.filter(r => r.index !== s.index && after.get(r.index)!.tier > r.tier);
      const cascade = also.map(r => r.name + " to " + ROMAN[after.get(r.index)!.tier - 1]).join(", ");
      const wait = !full && playable.length > 0 && !also.length;
      const priority = card ? 12 : (wait ? 25 : 55) + gain + (also.length ? 18 : 0) + (next.tier >= 3 ? 8 : 0);
      if (best && best.priority >= priority) continue;
      best = card ? {
        when:"Play first", priority, action:"Try " + cardName(card),
        reason:"A legal placement can raise " + s.name + " without spending this upgrade. Recheck after placement.",
      } : wait ? {
        when:"Play first", priority, action:"Place your room cards first",
        reason:"Keep the upgrade for " + s.name + " (" + ROMAN[s.tier-1] + " → " + ROMAN[next.tier-1] + ") unless your new layout offers a better target.",
      } : {
        when:"Before opening", priority, target:s.index,
        action:"Upgrade " + s.name + " at " + tileName(s.index),
        reason: ROMAN[s.tier-1] + " → " + ROMAN[next.tier-1] + " (" + next.name + "). " +
          (cascade ? "Also raises " + cascade + "." : ROOM.get(s.room)!.effect + "."),
      };
    }
    return best ?? save("Wait for a connected room below its tier cap that benefits your goal.");
  }

  function advise(drop: Drop): Tip {
    switch (drop.medal) {
      case "Quipolatl": return upgrade();
      case "Juatalotli": {
        const value = (s: typeof rooms[number]) => ROOM.get(s.room)!.value[options.goal] * TIER_WORTH[s.tier-1];
        const s = rooms.filter(r => !r.unpowered && !ROOM.get(r.room)?.restricted && value(r) > 0 &&
          !roomTargetError(board, r.index, drop.medal, states, options))
          .sort((a,b) => value(b) - value(a))[0];
        if (!s || (s.tier < 2 && !full)) return save("Keep protection for a valuable connected room before a run.");
        return {when:"Before opening", priority:s.tier >= 3 ? 58 : 28, target:s.index,
          action:"Protect " + s.name + " at " + tileName(s.index),
          reason:"Preserve this Tier " + ROMAN[s.tier-1] + " room through its next destabilisation."};
      }
      case "Uromoti": {
        if (!drop.room) return {when:"Check", priority:16, action:"Choose the printed room",
          reason:"Select its room card to compare placements without spending the medallion."};
        const name = ROOM.get(drop.room)!.tiers[0];
        if (hand.includes(drop.room)) return save("You already hold " + name + ". Try that card before adding a duplicate.");
        const [spot] = bestSpots(board, drop.room, options, 1);
        if (!spot || spot.gain <= 0) return save("Wait for a useful opening for " + name + ". Try extending your Paths first.");
        if (!full && playable.length) return save("Place your current cards first, then check whether " + name + " still improves your layout.");
        return {when:"Before opening", priority:40 + spot.gain, target:spot.index,
          action:"Place " + name + " at " + tileName(spot.index),
          reason:spot.reasons.find(r => r.startsWith("Raises")) ?? spot.reasons[0] ?? "This placement improves your plan."};
      }
      case "Puhuarte":
        if (!hand.length) return save("Enter your Room Cards first. Reroll only when the remaining draw is unhelpful.");
        if (playable.length) return save("Play useful cards first. Rerolling replaces the remaining ordinary cards.");
        return {when:"Before opening", priority:70, action:"Reroll the remaining hand",
          reason:"No recorded card fits. Check the board, then reroll and enter the new cards."};
      case "Estazunti": {
        if (!atArchitect || remaining(architect) > 0 || architect.extra >= 5)
          return save("After the Architect, use your included placements first. Spend only for an additional reward.");
        const offer = architect.offers.find(o => o.room && o.placed === undefined);
        if (!offer?.room) return save("Check the remaining Architect offers before buying an extra placement.");
        return {when:"After the Architect", priority:90, action:"Add a reward placement",
          reason:ROOM.get(offer.room)!.family + " is still offered. Confirm a useful green tile in game first."};
      }
      case "Hayoxi":
        return save("Only reroll a restricted reward you do not want. The replacement is random.");
      // The planner does not know the player's current limits, so it cannot say more than this.
      case "Xopec":
        return {when:"Check", priority:full ? 24 : 8, action:"Raise your crystal limit",
          reason:"Adds six to the most crystals you can hold. Use it if you hold fewer than 60."};
      case "Azcapa":
        return {when:"Check", priority:full ? 26 : 10, action:"Raise your Medallion limit",
          reason:"Lets you hold one more Medallion. Use it if your limit is below six."};
      case "Zantipi":
        if (modifiers >= 8) return save("Already at eight modifiers. Wait for one to expire.");
        return {when:"Check", priority:full ? 22 : 5, action:"Consider a Waystone modifier",
          reason:"Adds a random modifier (" + modifiers + " → " + (modifiers+1) + "). Use only if you accept the added risk."};
    }
  }

  // Duplicate items have the same advice until the first is spent.
  const cache = new Map<string, Tip>();
  return drops.map((drop, slot) => {
    const key = drop.medal + ":" + (drop.room ?? "");
    const tip = cache.get(key) ?? (atArchitect && drop.medal !== "Estazunti"
      ? save("Finish choosing Architect rewards. Recheck the surviving layout before the next run.")
      : advise(drop));
    cache.set(key, tip);
    return { ...tip, slot };
  }).sort((a,b) => b.priority - a.priority);
}
