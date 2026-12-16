<script setup lang="ts">
// Every building block of the OpenExile UI in its states, for designing new features.
// Open with `npm run dev`, then http://localhost:1420/design/gallery/. Not shipped.
import { ref } from "vue";
import BuilderLayout from "../../src/ui/BuilderLayout.vue";
import ChoiceToggle from "../../src/ui/ChoiceToggle.vue";
import ConfirmButton from "../../src/ui/ConfirmButton.vue";
import EmptyState from "../../src/ui/EmptyState.vue";
import FilterField from "../../src/ui/FilterField.vue";
import Group from "../../src/ui/Group.vue";
import HotkeyField from "../../src/ui/HotkeyField.vue";
import Icon, { type IconName } from "../../src/ui/Icon.vue";
import ItemCard from "../../src/ui/ItemCard.vue";
import Keys from "../../src/ui/Keys.vue";
import Notice from "../../src/ui/Notice.vue";
import OverlayPanel from "../../src/ui/OverlayPanel.vue";
import PageHeader from "../../src/ui/PageHeader.vue";
import Row from "../../src/ui/Row.vue";
import Select from "../../src/ui/Select.vue";
import SearchLabel from "../../src/ui/SearchLabel.vue";
import Toggle from "../../src/ui/Toggle.vue";

const colours = [
  ["--wood-0", "Rail, overlay list"],
  ["--wood-1", "Page"],
  ["--wood-2", "Group, hover"],
  ["--wood-3", "Control"],
  ["--grain", "Hairline"],
  ["--grain-strong", "Control border"],
  ["--text", "Text"],
  ["--text-2", "Secondary text"],
  ["--text-3", "Faint text"],
  ["--label", "Label stock"],
  ["--ink", "Ink on label"],
  ["--brass", "Focus"],
  ["--avoid", "Avoid, error"],
  ["--warn", "Needs a look"],
  ["--ok", "Done, on"],
  ["--rarity-magic", "Magic"],
  ["--rarity-rare", "Rare"],
  ["--rarity-unique", "Unique"],
];
const icons: IconName[] = [
  "home", "waystone", "tablet", "relic", "campaign", "vendor", "trade", "star", "note", "scroll",
  "keyboard", "gear", "copy", "check", "plus", "up", "down", "trash", "pencil", "external",
  "close", "menu", "chevron", "search", "eye", "info", "warn",
];

const on = ref(true);
const choice = ref<string>("want");
const hotkey = ref("Ctrl+KeyD");
const filter = ref("");
const options = [
  { value: "want", label: "Want", tone: "want" as const },
  { value: "avoid", label: "Avoid", tone: "avoid" as const },
];

const unique = `Item Class: Body Armours
Rarity: Unique
Bramblejack
Rusted Cuirass
--------
Armour: 412
--------
Requires: Level 33, 54 Str
--------
Item Level: 68
--------
+15 to Strength (rune)
--------
120% increased Armour
+60 to maximum Life
Thorns damage is doubled
--------
Corrupted`;

const magic = `Item Class: Waystones
Rarity: Magic
Penetrating Waystone (Tier 12) of the Prism
--------
Waystone Tier: 12
--------
Item Level: 74
--------
Monster Damage Penetrates 15% Elemental Resistances
+25% Monster Elemental Resistances`;

const currency = `Item Class: Stackable Currency
Rarity: Currency
Exalted Orb
--------
Stack Size: 7/20
--------
Augments a Rare item with a new random modifier`;
</script>

<template>
  <div class="gallery">
    <PageHeader title="OpenExile components">
      The building blocks every window uses, in their states. New features start here: pick the
      template that fits, then the controls. See DESIGN.md for the rules behind them.
    </PageHeader>

    <Group id="g-colour" title="Colour">
      <template #help>Walnut grounds, ivory labels for what is chosen, one colour per meaning.</template>
      <div class="swatches">
        <div v-for="[name, use] in colours" :key="name" class="swatch">
          <span class="chip" :style="{ background: `var(${name})` }"></span>
          <code>{{ name }}</code>
          <span class="faint">{{ use }}</span>
        </div>
      </div>
    </Group>

    <Group id="g-type" title="Type">
      <div class="type">
        <p style="font-size: var(--text-xl); font-family: var(--font-display); font-weight: 600">Page title, 20</p>
        <p style="font-size: var(--text-lg); font-weight: 600">Group title, 16</p>
        <p>Body and controls, 14. Values like 143 / 250 use even-width figures.</p>
        <p class="muted">Help text, 13: what a setting does to the game, the clipboard or the internet.</p>
        <p class="faint">Caption, 12</p>
        <p class="mono">"!pen|urs" "ed m|hao" (search text and item text only)</p>
      </div>
    </Group>

    <Group id="g-icons" title="Icons">
      <template #help>16 px grid, 1.5 px line. Always next to a word, or with an aria-label.</template>
      <div class="icons">
        <span v-for="name in icons" :key="name" class="icon-cell" :title="name"><Icon :name="name" /><span class="faint">{{ name }}</span></span>
      </div>
    </Group>

    <Group id="g-buttons" title="Buttons">
      <template #help>One primary action per view. Quiet buttons for the rest of a row.</template>
      <div class="button-line">
        <button class="btn btn-primary"><Icon name="plus" />Primary</button>
        <button class="btn">Default</button>
        <button class="btn btn-quiet">Quiet</button>
        <button class="btn" disabled>Disabled</button>
        <button class="btn btn-sm">Small</button>
        <button class="btn btn-quiet btn-icon" aria-label="Edit"><Icon name="pencil" /></button>
        <ConfirmButton what="the example" />
        <span class="muted">Sentence with an <button class="inline-link">inline link</button>.</span>
      </div>
    </Group>

    <Group id="g-inputs" title="Inputs and choices">
      <Row label="Text" for="g-text"><input id="g-text" class="input" placeholder="Placeholder" /></Row>
      <Row label="Invalid"><input class="input" aria-invalid="true" value="ftp://nope" aria-label="Invalid" /></Row>
      <Row label="Select"><Select aria-label="Select"><option>Hold Ctrl</option><option>Hold Shift</option></Select></Row>
      <Row label="Filter"><FilterField v-model="filter" label="Find a modifier" /></Row>
      <Row>
        <template #text><Toggle :checked="on" label="Switch" @change="on = $event" /></template>
        <template #help>Settings that turn something on or off.</template>
      </Row>
      <Row label="Want or avoid">
        <template #help>Pressing the pressed one clears it.</template>
        <ChoiceToggle :options="options" :value="choice" group-label="Example" @choose="choice = choice === $event ? '' : $event" />
      </Row>
      <Row label="Hotkey">
        <template #help>Click, then press keys. Esc cancels, Backspace clears.</template>
        <HotkeyField :keys="hotkey" @change="hotkey = $event" />
      </Row>
      <Row label="Keycaps">
        <Keys keys="Ctrl+Shift+F6" /> <Keys keys="F9" size="sm" /> <Keys keys="" />
      </Row>
    </Group>

    <Group id="g-labels" title="The label">
      <template #help>What the player made, ready to take into the game. Empty, filled, copied, too long.</template>
      <div class="labels">
        <SearchLabel search="" :max="250" too-long-hint="" />
        <SearchLabel search='"!pen|urs" "ed m|hao"' :max="250" too-long-hint="" />
        <SearchLabel :search="'&quot;rari|qua|pack|exp&quot; '.repeat(13)" :max="250" too-long-hint="Remove some modifiers." />
      </div>
    </Group>

    <Group id="g-feedback" title="Feedback">
      <div class="stack">
        <Notice>A hint about how something works.</Notice>
        <Notice tone="warn">Another program is using F8. Choose a different key.</Notice>
        <Notice tone="error">Could not save settings: the file is read-only.</Notice>
        <EmptyState icon="star" title="No favorites yet">
          Says what will be here and the first step.
          <template #action><button class="btn"><Icon name="plus" />Add the first one</button></template>
        </EmptyState>
      </div>
    </Group>

    <Group id="g-builder" title="Template: builder page">
      <template #help>A long list of choices with the result kept in view. Narrow windows stack them.</template>
      <BuilderLayout>
        <template #result>
          <SearchLabel search='"mov"' :max="250" too-long-hint="" />
          <div class="result-options"><Toggle :checked="false" label="Need all chosen stats" /></div>
        </template>
        <section class="mod-section">
          <h2>Movement <span class="faint">2</span></h2>
          <ul>
            <li class="mod-row want"><div class="mod-text"><div class="mod-effect">X% increased Movement Speed</div><div class="mod-meta">searches <code>mov</code></div></div><ChoiceToggle :options="options" value="want" group-label="Movement" /></li>
            <li class="mod-row avoid"><div class="mod-text"><div class="mod-effect">X% reduced Movement Speed</div><div class="mod-meta">searches <code>red mov</code></div></div><ChoiceToggle :options="options" value="avoid" group-label="Slow" /></li>
          </ul>
        </section>
      </BuilderLayout>
    </Group>

    <Group id="g-items" title="Template: copied item">
      <template #help>For the price check and item info overlays in 0.2.</template>
      <div class="items">
        <ItemCard :text="unique" />
        <ItemCard :text="magic" />
        <ItemCard :text="currency" />
      </div>
    </Group>

    <Group id="g-overlays" title="Template: overlay panel">
      <template #help>
        Fixed width, reports its size, no outer shadow, no blur. Head, body and an optional foot.
      </template>
      <div class="game">
        <OverlayPanel size-command="panel_size" :width="300">
          <template #head><strong>New overlay</strong><span class="faint" style="margin-left: auto">1 / 4</span></template>
          <p style="margin: 0">Body text that reads over a bright game scene.</p>
          <template #foot><Keys keys="F11" size="sm" /> hides it</template>
        </OverlayPanel>
      </div>
    </Group>
  </div>
</template>

<style>
body {
  background: var(--wood-1);
}

.gallery {
  max-width: 1040px;
  margin: 0 auto;
  padding: var(--s6) var(--s5);
}

.swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: var(--s3);
  padding: var(--s3) 0;
}

.swatch {
  display: grid;
  gap: 2px;
}

.chip {
  height: 40px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
}

.swatch code {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
}

.type p {
  margin: var(--s2) 0;
}

.icons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s3);
  padding: var(--s3) 0;
}

.icon-cell {
  display: grid;
  justify-items: center;
  gap: 4px;
  width: 64px;
}

.button-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  padding: var(--s3) 0;
}

.labels,
.items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--s4);
  align-items: start;
  padding: var(--s3) 0 var(--s3) 6px;
}

.stack {
  display: grid;
  gap: var(--s2);
  padding: var(--s3) 0;
}

.game {
  padding: var(--s5);
  border-radius: var(--radius);
  background: linear-gradient(135deg, #3b3326, #1d2a22 40%, #5a4a2e 70%, #22201c);
}
</style>
