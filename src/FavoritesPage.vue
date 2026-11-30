<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { checkUrl, displayName, move, type Favorite } from "./quick/favorites.ts";

// Saved links. Opening one starts the default browser; the app itself fetches nothing.

const props = defineProps<{ favorites: Favorite[]; listKey: string }>();
const emit = defineEmits<{ "update:favorites": [favorites: Favorite[]] }>();

const name = ref("");
const url = ref("");
const formError = ref("");
/** Index of the favorite being edited, if any. */
const editing = ref<number>();
const editName = ref("");
const editUrl = ref("");
const editError = ref("");
/** Index of the favorite whose Delete was clicked once. */
const deleting = ref<number>();
const openError = ref("");

function add() {
  const checked = checkUrl(url.value);
  if ("error" in checked) {
    formError.value = checked.error;
    return;
  }
  formError.value = "";
  emit("update:favorites", [...props.favorites, { name: name.value.trim(), url: checked.url }]);
  name.value = "";
  url.value = "";
}

function startEdit(index: number) {
  editing.value = index;
  deleting.value = undefined;
  editName.value = props.favorites[index].name;
  editUrl.value = props.favorites[index].url;
  editError.value = "";
}

function saveEdit(index: number) {
  const checked = checkUrl(editUrl.value);
  if ("error" in checked) {
    editError.value = checked.error;
    return;
  }
  const next = [...props.favorites];
  next[index] = { name: editName.value.trim(), url: checked.url };
  emit("update:favorites", next);
  editing.value = undefined;
}

function remove(index: number) {
  if (deleting.value !== index) {
    deleting.value = index;
    return;
  }
  deleting.value = undefined;
  editing.value = undefined;
  emit(
    "update:favorites",
    props.favorites.filter((_, at) => at !== index),
  );
}

function reorder(index: number, step: -1 | 1) {
  editing.value = undefined;
  deleting.value = undefined;
  emit("update:favorites", move(props.favorites, index, step));
}

async function open(favorite: Favorite) {
  openError.value = "";
  try {
    await invoke("open_favorite", { url: favorite.url });
  } catch (reason) {
    openError.value = String(reason);
  }
}
</script>

<template>
  <section>
    <h2>Favorites</h2>
    <p class="muted">
      Links you use often: build guides, poe.ninja pages, trade searches you made on the trade
      site, wiki pages. They open in your browser. In game, they are at the bottom of the list on
      <template v-if="listKey">{{ listKey }}</template
      ><template v-else>the saved searches key (not set)</template>.
    </p>
    <p v-if="openError" class="notice" role="alert">{{ openError }}</p>

    <p v-if="favorites.length === 0" class="muted empty">No favorites yet. Add one below.</p>
    <ul>
      <li v-for="(favorite, index) in favorites" :key="index" class="favorite">
        <form v-if="editing === index" class="edit" @submit.prevent="saveEdit(index)">
          <input v-model="editName" aria-label="Name" placeholder="Name" />
          <input v-model="editUrl" aria-label="Link" placeholder="https://" />
          <p v-if="editError" class="error" role="alert">{{ editError }}</p>
          <div class="actions">
            <button type="submit">Save</button>
            <button type="button" @click="editing = undefined">Cancel</button>
          </div>
        </form>
        <template v-else>
          <div class="text">
            <div class="name">{{ displayName(favorite) }}</div>
            <div class="muted url" :title="favorite.url">{{ favorite.url }}</div>
          </div>
          <div class="actions">
            <button type="button" @click="open(favorite)">Open</button>
            <button type="button" @click="startEdit(index)">Edit</button>
            <button
              type="button"
              class="small"
              :disabled="index === 0"
              :aria-label="`Move ${displayName(favorite)} up`"
              @click="reorder(index, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              class="small"
              :disabled="index === favorites.length - 1"
              :aria-label="`Move ${displayName(favorite)} down`"
              @click="reorder(index, 1)"
            >
              ↓
            </button>
            <button
              type="button"
              :class="{ danger: deleting === index }"
              @click="remove(index)"
              @blur="deleting = undefined"
            >
              {{ deleting === index ? "Sure?" : "Delete" }}
            </button>
          </div>
        </template>
      </li>
    </ul>

    <h2>Add a favorite</h2>
    <form class="add" @submit.prevent="add">
      <input v-model="name" aria-label="Name" placeholder="Name, such as My build guide" />
      <input v-model="url" aria-label="Link" placeholder="https://" />
      <button type="submit">Add</button>
    </form>
    <p v-if="formError" class="error" role="alert">{{ formError }}</p>
  </section>
</template>

<style scoped>
.favorite {
  align-items: center;
}

.text {
  flex: 1;
  min-width: 0;
}

.url {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  flex: none;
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
  opacity: 0.4;
  cursor: default;
}

button.danger {
  border-color: #f0b45a;
  color: #f0b45a;
}

.edit,
.add {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px;
}

.edit input,
.add input {
  flex: 1 1 180px;
}

.edit .actions {
  flex-basis: 100%;
}

.add button {
  min-width: 80px;
}

input {
  padding: 6px 8px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
}

input:focus {
  border-color: #3fd0c9;
  outline: none;
}

.error {
  flex-basis: 100%;
  color: #f0b45a;
}

.empty {
  margin-top: 8px;
}
</style>
