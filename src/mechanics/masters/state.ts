// The chosen goal and how many rows of each Master are open, kept on the PC.
import { ref, watch } from "vue";
import { goals, masters, type GoalId, type MasterId } from "./masters.ts";

const store = "openexile.masters.v1";

function read(): { goal: GoalId; open: Record<MasterId, number> } {
  const open: Record<MasterId, number> = { doryani: 4, hilda: 4, jado: 4 };
  try {
    const saved = JSON.parse(localStorage.getItem(store) ?? "{}") as { goal?: unknown; open?: Record<string, unknown> };
    for (const { id } of masters) {
      const rows = saved.open?.[id];
      if (typeof rows === "number" && Number.isInteger(rows) && rows >= 0 && rows <= 4) open[id] = rows;
    }
    return { goal: goals.find(({ id }) => id === saved.goal)?.id ?? "allround", open };
  } catch {
    return { goal: "allround", open };
  }
}

const saved = read();
export const goalId = ref<GoalId>(saved.goal);
export const open = ref<Record<MasterId, number>>(saved.open);

watch([goalId, open], () => {
  try {
    localStorage.setItem(store, JSON.stringify({ goal: goalId.value, open: open.value }));
  } catch {
    // Storage full or blocked: the choice still holds while the app is open.
  }
});
