// The AI connection's game knowledge tools: mechanics, Temple, prices, crafting. They only
// read. Names and inputs for the AI are in src-tauri/src/mcp_protocol.rs. Everything heavy is
// loaded on the first call, so the app starts as fast as without them.
import { invoke } from "@tauri-apps/api/core";
import type { Fetched } from "../economy/types.ts";
import { only, type Args } from "./input.ts";
import type { SavedPrices } from "./prices.ts";

async function craft() {
  const [{ simulatorNow }, tools, data] = await Promise.all([import("./simulator.ts"), import("./craft.ts"), import("../data/craft-data.json")]);
  const game = data.default as unknown as Parameters<typeof tools.craftOdds>[0];
  return { ...tools, game, simulator: simulatorNow(game) };
}

export const GAME_TOOLS: Record<string, (args: Args) => Promise<unknown>> = {
  async list_mechanics() {
    return (await import("./mechanics.ts")).listMechanics();
  },
  async get_mechanic(args) {
    only(args, ["mechanic"]);
    return (await import("./mechanics.ts")).getMechanic(args);
  },
  async mechanic_helper(args) {
    only(args, ["mechanic", "input"]);
    const [{ mechanicHelper }, { currentPlayer }] = await Promise.all([import("./mechanics.ts"), import("./player.ts")]);
    return mechanicHelper(args, currentPlayer());
  },
  async get_player_state() {
    const { currentPlayer, playerView } = await import("./player.ts");
    return playerView(currentPlayer());
  },
  async get_temple(args) {
    const [{ templeNow, templeView }, { restorePlanner }] = await Promise.all([import("./temple.ts"), import("../temple/saved.ts")]);
    // The last F2 reading, in case the Temple tab was not open since. Without one the saved board does.
    const reading = await invoke("temple_reading").catch(() => null);
    return templeView(templeNow(restorePlanner(), reading), args);
  },
  async item_prices(args) {
    only(args, ["names"]);
    const { HOW_TO_GET_PRICES, namesOf, pricesView } = await import("./prices.ts");
    const names = namesOf(args);
    let saved: Fetched<SavedPrices>;
    try {
      saved = await invoke<Fetched<SavedPrices>>("economy_saved", { names });
    } catch (reason) {
      throw new Error(`${reason} ${HOW_TO_GET_PRICES}`);
    }
    return pricesView(names, saved, Date.now());
  },
  async find_modifiers(args) {
    const { findModifiers, game, simulator } = await craft();
    return findModifiers(game, args, simulator);
  },
  async craft_odds(args) {
    const { craftOdds, game, simulator } = await craft();
    return craftOdds(game, args, simulator);
  },
};
