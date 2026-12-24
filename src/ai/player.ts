// What the player ticked and typed on the Mechanics tabs, for the AI connection. Only what is
// already in the app: asking for it reads nothing from the game.
import { build, TRAITS, type BuildTrait } from "../mechanics/build.ts";
import type { Owned } from "../mechanics/bosses/bosses.ts";
import { owned } from "../mechanics/bosses/state.ts";
import type { Army } from "../mechanics/conquerors/army.ts";
import { army, without } from "../mechanics/conquerors/choice.ts";
import { now, restore, STORE as FOG, type Readings } from "../mechanics/delirium/fog.ts";
import type { GoalId, MasterId } from "../mechanics/masters/masters.ts";
import { goalId, open } from "../mechanics/masters/state.ts";
import { readCuts, type Cuts } from "../mechanics/ritual/spend.ts";
import { boons, late, taken } from "../mechanics/trials/run.ts";

export interface Player {
  build: readonly BuildTrait[];
  bossKeys: Owned;
  army: Army;
  withoutTroops: readonly string[];
  atlasGoal: GoalId;
  /** How many rows of each Master are open. */
  masterRows: Record<MasterId, number>;
  fog: Readings;
  ritual: Cuts;
  chaosTaken: readonly string[];
  sekhemasBoons: readonly string[];
  sekhemasLate: boolean;
}

/** Nothing ticked yet. */
export const NOBODY: Player = {
  build: [], bossKeys: {}, army: "campaign", withoutTroops: [], atlasGoal: "allround",
  masterRows: { doryani: 4, hilda: 4, jado: 4 }, fog: [10], ritual: { devotion: false, tablets: 0 },
  chaosTaken: [], sekhemasBoons: [], sekhemasLate: false,
};

function saved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function currentPlayer(): Player {
  return {
    build: build.value, bossKeys: owned.value, army: army.value, withoutTroops: without.value,
    atlasGoal: goalId.value, masterRows: open.value, fog: restore(saved(FOG)), ritual: readCuts(),
    chaosTaken: taken.value, sekhemasBoons: boons.value, sekhemasLate: late.value,
  };
}

/** The same in words, for get_player_state. */
export function playerView(player: Player) {
  return {
    note: "Only what the player entered in OpenExile. Empty or default values usually mean they never filled it in: ask before you rely on them.",
    build_traits: player.build.map((id) => ({ id, name: TRAITS[id] })),
    boss_key_pieces: player.bossKeys,
    conquerors: { army: player.army, troops_they_lack: player.withoutTroops },
    atlas_masters: { goal: player.atlasGoal, open_rows: player.masterRows },
    delirium_fog_bank: { percent_now: now(player.fog), readings: player.fog },
    ritual: { patient_devotion: player.ritual.devotion, cheaper_deferring_tablets: player.ritual.tablets },
    trial_of_chaos: { penalties_taken: player.chaosTaken },
    trial_of_the_sekhemas: { boons: player.sekhemasBoons, few_rooms_left: player.sekhemasLate },
    elsewhere: "The Temple board is in get_temple, the simulator's crafting item in craft_odds, builds in list_builds.",
  };
}
