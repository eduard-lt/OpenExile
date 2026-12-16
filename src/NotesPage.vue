<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { move } from "./quick/favorites.ts";
import { newNoteName, shownAfterDelete, shownAfterMove, type Note } from "./quick/notes.ts";
import ConfirmButton from "./ui/ConfirmButton.vue";
import EmptyState from "./ui/EmptyState.vue";
import Icon from "./ui/Icon.vue";
import Keys from "./ui/Keys.vue";
import PageHeader from "./ui/PageHeader.vue";

// Plain-text notes. The chosen one shows over the game on the notes hotkey.

const props = defineProps<{
  notes: Note[];
  shownNote: number;
  notesKey: string;
  nextKey: string;
}>();
const emit = defineEmits<{ update: [notes: Note[], shownNote: number]; navigate: [page: string] }>();

const selected = ref(0);
// What is being typed; saved shortly after typing stops, and when leaving the note.
const draftName = ref("");
const draftText = ref("");
const saving = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
// The note shown in game; an old choice past the end means the last note (as in notes.rs).
const shownIndex = computed(() => Math.min(props.shownNote, props.notes.length - 1));

function loadDraft() {
  const note = props.notes[selected.value];
  draftName.value = note?.name ?? "";
  draftText.value = note?.text ?? "";
}

function changed(): boolean {
  const note = props.notes[selected.value];
  return note !== undefined && (note.name !== draftName.value || note.text !== draftText.value);
}

/** Saves the draft now, if it differs from what is stored. */
function flush() {
  clearTimeout(timer);
  timer = undefined;
  saving.value = false;
  if (!changed()) return;
  const next = [...props.notes];
  next[selected.value] = { name: draftName.value, text: draftText.value };
  emit("update", next, props.shownNote);
}

function typed() {
  clearTimeout(timer);
  saving.value = true;
  timer = setTimeout(flush, 600);
}

function select(index: number) {
  flush();
  selected.value = index;
  loadDraft();
}

function add() {
  flush();
  const next = [...props.notes, { name: newNoteName(props.notes), text: "" }];
  // The first note is the one shown in game.
  emit("update", next, props.notes.length === 0 ? 0 : props.shownNote);
  selected.value = next.length - 1;
  draftName.value = next[selected.value].name;
  draftText.value = "";
}

function remove() {
  clearTimeout(timer);
  timer = undefined;
  saving.value = false;
  const index = selected.value;
  const next = props.notes.filter((_, at) => at !== index);
  emit("update", next, shownAfterDelete(props.shownNote, index, props.notes.length));
  selected.value = Math.min(index, Math.max(next.length - 1, 0));
}

function reorder(step: -1 | 1) {
  flush();
  const from = selected.value;
  const to = from + step;
  if (to < 0 || to >= props.notes.length) return;
  emit("update", move(props.notes, from, step), shownAfterMove(props.shownNote, from, to));
  selected.value = to;
}

function showInGame() {
  flush();
  emit("update", props.notes, selected.value);
}

// After saving, the stored notes come back from the app. Reload the draft only when no
// unsaved typing would be lost, such as after a delete or a move.
watch(
  () => props.notes,
  () => {
    if (selected.value >= props.notes.length) selected.value = Math.max(props.notes.length - 1, 0);
    if (timer === undefined) loadDraft();
  },
  { immediate: true },
);

const lines = computed(() => (draftText.value ? draftText.value.split("\n").length : 0));

onBeforeUnmount(flush);
</script>

<template>
  <PageHeader title="Notes">
    Plain text, such as a leveling route or a crafting recipe. In game,
    <Keys v-if="notesKey" :keys="notesKey" size="sm" /><template v-else>the notes key (not set)</template>
    shows the chosen note over the game; press it again to hide it. The note cannot be clicked
    and does not take the focus.
    <template v-if="nextKey"><Keys :keys="nextKey" size="sm" /> switches to the next note.</template>
    <template v-else>
      A key to switch to the next note can be set on the
      <button type="button" class="inline-link" @click="emit('navigate', 'hotkeys')">Hotkeys page</button>.
    </template>
    <template v-if="notes.length" #actions>
      <button type="button" class="btn btn-primary" @click="add"><Icon name="plus" />New note</button>
    </template>
  </PageHeader>

  <EmptyState v-if="notes.length === 0" icon="note" title="No notes yet">
    Notes are for things you want to glance at while playing: a route, a recipe, a boss's moves.
    <template #action>
      <button type="button" class="btn" @click="add"><Icon name="plus" />Write the first note</button>
    </template>
  </EmptyState>

  <div v-else class="notes-frame"><div class="notes">
    <nav class="list" aria-label="Notes">
      <button
        v-for="(note, index) in notes"
        :key="index"
        type="button"
        class="note-tab"
        :aria-current="selected === index ? 'true' : undefined"
        @click="select(index)"
      >
        <span class="name">{{ note.name.trim() || "Untitled note" }}</span>
        <span v-if="shownIndex === index" class="badge" title="Shown in game">
          <Icon name="eye" :size="12" />in game
        </span>
      </button>
    </nav>

    <div class="editor">
      <input
        v-model="draftName"
        class="input title"
        aria-label="Note name"
        placeholder="Name"
        @input="typed"
        @blur="flush"
      />
      <textarea
        v-model="draftText"
        class="textarea"
        aria-label="Note text"
        placeholder="Write your note here."
        spellcheck="false"
        @input="typed"
        @blur="flush"
      ></textarea>
      <div class="bar">
        <button
          type="button"
          class="btn"
          :class="{ 'btn-primary': shownIndex !== selected }"
          :disabled="shownIndex === selected"
          @click="showInGame"
        >
          <Icon :name="shownIndex === selected ? 'check' : 'eye'" />
          {{ shownIndex === selected ? "Shown in game" : "Show this one in game" }}
        </button>
        <span class="faint status" role="status">
          {{ saving ? "Saving…" : `Saved · ${lines} ${lines === 1 ? "line" : "lines"}` }}
        </span>
        <div class="tools">
          <button
            type="button"
            class="btn btn-quiet btn-icon btn-sm"
            :disabled="selected === 0"
            aria-label="Move note up"
            title="Move up"
            @click="reorder(-1)"
          >
            <Icon name="up" />
          </button>
          <button
            type="button"
            class="btn btn-quiet btn-icon btn-sm"
            :disabled="selected === notes.length - 1"
            aria-label="Move note down"
            title="Move down"
            @click="reorder(1)"
          >
            <Icon name="down" />
          </button>
          <ConfirmButton :what="draftName.trim() || 'this note'" small @confirm="remove" />
        </div>
      </div>
    </div>
  </div></div>
</template>

<style scoped>
.notes-frame {
  container: notes / inline-size;
}

.notes {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--s3);
}

.list {
  display: flex;
  gap: var(--s1);
  padding-bottom: var(--s1);
  overflow-x: auto;
}

.note-tab {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--s2);
  max-width: 220px;
  min-height: 32px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: var(--wood-2);
  color: var(--text-2);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.note-tab:hover {
  border-color: var(--grain-strong);
  color: var(--text);
}

.note-tab[aria-current="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  color: var(--brass);
  font-size: var(--text-xs);
  font-weight: 600;
}

[aria-current="true"] .badge {
  color: var(--ink-2);
}

.editor {
  display: flex;
  flex-direction: column;
  gap: var(--s2);
  min-width: 0;
}

.title {
  font-weight: 600;
}

.textarea {
  min-height: 300px;
  font-size: var(--text-md);
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2) var(--s3);
}

.tools {
  display: flex;
  gap: 2px;
  margin-left: auto;
}

/* Wide: the notes become a column of drawer labels on the left. */
@container notes (min-width: 640px) {
  .notes {
    grid-template-columns: 200px minmax(0, 1fr);
    gap: var(--s4);
  }

  .list {
    flex-direction: column;
    padding: 0;
    overflow: visible;
  }

  .note-tab {
    max-width: none;
  }

  .textarea {
    min-height: 360px;
  }
}
</style>
