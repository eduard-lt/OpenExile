<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { move } from "./quick/favorites.ts";
import { newNoteName, shownAfterDelete, shownAfterMove, type Note } from "./quick/notes.ts";

// Plain-text notes. The chosen one shows over the game on the notes hotkey.

const props = defineProps<{
  notes: Note[];
  shownNote: number;
  notesKey: string;
  nextKey: string;
}>();
const emit = defineEmits<{ update: [notes: Note[], shownNote: number] }>();

const selected = ref(0);
// What is being typed; saved shortly after typing stops, and when leaving the note.
const draftName = ref("");
const draftText = ref("");
const deleting = ref(false);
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
  if (!changed()) return;
  const next = [...props.notes];
  next[selected.value] = { name: draftName.value, text: draftText.value };
  emit("update", next, props.shownNote);
}

function typed() {
  clearTimeout(timer);
  timer = setTimeout(flush, 600);
}

function select(index: number) {
  flush();
  deleting.value = false;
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
  if (!deleting.value) {
    deleting.value = true;
    return;
  }
  clearTimeout(timer);
  timer = undefined;
  deleting.value = false;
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

onBeforeUnmount(flush);
</script>

<template>
  <section>
    <h2>Notes</h2>
    <p class="muted">
      Plain text, such as a leveling route or a crafting recipe. In game,
      <template v-if="notesKey">{{ notesKey }}</template
      ><template v-else>the notes key (not set)</template>
      shows the chosen note over the game; press it again to hide it. The note cannot be clicked
      and does not take the focus.
      <template v-if="nextKey">{{ nextKey }} switches to the next note.</template>
      <template v-else>A key to switch to the next note can be set on the Settings page.</template>
    </p>

    <div class="notes">
      <nav class="list" aria-label="Notes">
        <button
          v-for="(note, index) in notes"
          :key="index"
          type="button"
          :aria-current="selected === index ? 'true' : undefined"
          @click="select(index)"
        >
          <span class="name">{{ note.name.trim() || "Untitled note" }}</span>
          <span v-if="shownIndex === index" class="badge">in game</span>
        </button>
        <button type="button" class="add" @click="add">+ New note</button>
      </nav>

      <div v-if="notes.length" class="editor">
        <input
          v-model="draftName"
          aria-label="Note name"
          placeholder="Name"
          @input="typed"
          @blur="flush"
        />
        <textarea
          v-model="draftText"
          aria-label="Note text"
          placeholder="Write your note here."
          spellcheck="false"
          @input="typed"
          @blur="flush"
        ></textarea>
        <div class="actions">
          <button type="button" :disabled="shownIndex === selected" @click="showInGame">
            {{ shownIndex === selected ? "Shown in game" : "Show this one in game" }}
          </button>
          <button
            type="button"
            class="small"
            :disabled="selected === 0"
            aria-label="Move note up"
            @click="reorder(-1)"
          >
            ↑
          </button>
          <button
            type="button"
            class="small"
            :disabled="selected === notes.length - 1"
            aria-label="Move note down"
            @click="reorder(1)"
          >
            ↓
          </button>
          <button
            type="button"
            :class="{ danger: deleting }"
            @click="remove"
            @blur="deleting = false"
          >
            {{ deleting ? "Sure?" : "Delete" }}
          </button>
        </div>
      </div>
      <p v-else class="muted empty">No notes yet. Click "+ New note" to write one.</p>
    </div>
  </section>
</template>

<style scoped>
.notes {
  display: flex;
  gap: 12px;
  margin-top: 10px;
}

.list {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 4px;
  width: 150px;
}

.list button {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  padding: 6px 10px;
  text-align: left;
}

.list button[aria-current="true"] {
  border-color: #3fd0c9;
}

.list .name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.badge {
  flex: none;
  margin-left: auto;
  color: #3fd0c9;
  font-size: 11px;
}

.list .add {
  border-style: dashed;
  color: #9aa3ad;
}

.editor {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

input,
textarea {
  padding: 6px 8px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
}

textarea {
  min-height: 260px;
  resize: vertical;
  line-height: 1.4;
}

input:focus,
textarea:focus {
  border-color: #3fd0c9;
  outline: none;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.actions button {
  min-width: 0;
  padding: 4px 10px;
}

.actions button.small {
  padding: 4px 8px;
}

button:disabled {
  opacity: 0.5;
  cursor: default;
}

button.danger {
  border-color: #f0b45a;
  color: #f0b45a;
}

.empty {
  flex: 1;
}
</style>
