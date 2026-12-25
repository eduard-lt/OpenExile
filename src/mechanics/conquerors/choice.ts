// What the player chose in the army picker. The army and the troops they don't have are kept
// on the PC; the enemy is new every battle, so it only lasts while the app is open.
import { ref, watch } from "vue";
import { armies, troopNamed, type Army, type EnemyType } from "./army.ts";

const store = "openexile.conquerors.v1";

function read(): { army: Army; without: string[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(store) ?? "{}") as { army?: unknown; without?: unknown };
    return {
      army: armies.find(({ id }) => id === saved.army)?.id ?? "campaign",
      without: Array.isArray(saved.without) ? saved.without.filter((name) => !!troopNamed(name)) : [],
    };
  } catch {
    return { army: "campaign", without: [] };
  }
}

const saved = read();
export const army = ref<Army>(saved.army);
export const without = ref<string[]>(saved.without);
export const types = ref<EnemyType[]>([]);
/** The chosen battle's name, empty when the player taps the enemy in. */
export const battleName = ref("");

watch([army, without], () => {
  try {
    localStorage.setItem(store, JSON.stringify({ army: army.value, without: without.value }));
  } catch {
    // Storage full or blocked: the choice still holds while the app is open.
  }
});
