<script setup lang="ts">
// How the player fights with the main skill: what else they hit with and whether they attack
// from Stealth. Impales need a second hit to pay off, so this decides what they are worth.
import { computed } from "vue";
import { headline, short, type Numbers } from "../lab/numbers.ts";

const props = defineProps<{ numbers: Numbers; busy: boolean }>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string, topic: string] }>();

const fight = computed(() => props.numbers.fight);
const main = computed(() => props.numbers.skills.find((s) => s.main)?.name ?? "The main skill");
const others = computed(() => [...new Set(props.numbers.skills.filter((s) => s.enabled && !s.main && !s.copy && !s.spirit && headline(s)).map((s) => s.name ?? ""))].filter(Boolean));
const each = (n: number) => (n < 10 ? n.toFixed(1) : String(Math.round(n)));

function choose(change: { second?: string; share?: number; ambush?: boolean; broken?: boolean }, note: string) {
  const now = fight.value;
  emit("edit", "fight", { second: now?.second ?? "", share: now?.share || 0.25, ambush: !!now?.ambush, broken: !!now?.broken, ...change }, note, "fight");
}
function second(event: Event) {
  const name = (event.target as HTMLSelectElement).value;
  choose({ second: name }, name ? `Also hits with ${name}` : "Hits with the main skill only");
}
function share(event: Event) {
  const value = Number((event.target as HTMLSelectElement).value);
  choose({ share: value }, `${fight.value?.second} for ${Math.round(value * 100)}% of the time`);
}
function ambush(event: Event) {
  const on = (event.target as HTMLInputElement).checked;
  choose({ ambush: on }, on ? "Attacks from Stealth" : "Does not attack from Stealth");
}
function broken(event: Event) {
  const on = (event.target as HTMLInputElement).checked;
  choose({ broken: on }, on ? "Enemy armour is broken" : "Enemy armour is not broken");
}
</script>

<template>
  <section v-if="fight" class="fight" aria-label="How you fight">
    <template v-if="fight.puts">
      <p class="sum"><span>Impale per second <small>worked out by OpenExile</small></span><strong>{{ short(fight.impale) }}</strong></p>
      <p v-if="!fight.takes" class="warn">Your hits put Impales in, but none of them can take one out. A hit that can Impale never does. Choose a second skill without Impale.</p>
      <p v-else class="muted">Puts in {{ each(fight.puts) }} and takes out {{ each(Math.min(fight.puts, fight.takes)) }} per second.{{ fight.stacks ? ` The enemy stays at ${fight.stacks} Impales.` : "" }}</p>
    </template>
    <template v-if="fight.whispers">
      <p class="sum"><span>Whispers of the Damned per second <small>worked out by OpenExile</small></span><strong>{{ short(fight.whispers) }}</strong></p>
      <p class="muted">{{ Math.round((fight.empowered ?? 0) * 100) }}% of attacks are Empowered and gain {{ Math.round(fight.chaosGain ?? 0) }}% as Chaos damage, if you use it whenever it is ready. Their poison is stronger too.</p>
    </template>
    <div class="row">
      <label>Also hit with
        <select class="select" :disabled="busy" :value="fight.second ?? ''" @change="second">
          <option value="">nothing else</option>
          <option v-for="name in others" :key="name" :value="name">{{ name }}</option>
        </select>
      </label>
      <label v-if="fight.second">for
        <select class="select" :disabled="busy" :value="fight.share" @change="share">
          <option v-for="n in [0.05, 0.1, 0.25, 0.5, 0.75]" :key="n" :value="n">{{ n * 100 }}% of the time</option>
        </select>
      </label>
      <label><input type="checkbox" :checked="fight.ambush" :disabled="busy" @change="ambush" /> Always attack from Stealth</label>
      <label><input type="checkbox" :checked="fight.broken" :disabled="busy" @change="broken" /> Enemy armour is fully broken</label>
    </div>
    <p v-if="fight.second" class="muted">Damage above is {{ main }} for {{ Math.round((1 - fight.share) * 100) }}% of the time and {{ fight.second }} for the rest. Poison, bleed and ignite keep going in between.</p>
  </section>
</template>

<style scoped>
.fight { display: grid; gap: var(--s2); padding: var(--s2) 0; border-top: 1px solid var(--grain); }
p { margin: 0; font-size: var(--text-sm); }
.sum { display: flex; justify-content: space-between; }
.sum small { color: var(--text-2); }
.muted { color: var(--text-2); }
.warn { color: var(--warn); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); font-size: var(--text-sm); }
.row label { display: inline-flex; align-items: center; gap: var(--s2); }
</style>
