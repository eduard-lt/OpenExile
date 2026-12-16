<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { checkUrl, displayName, move, type Favorite } from "./quick/favorites.ts";
import ConfirmButton from "./ui/ConfirmButton.vue";
import EmptyState from "./ui/EmptyState.vue";
import Icon from "./ui/Icon.vue";
import Notice from "./ui/Notice.vue";
import PageHeader from "./ui/PageHeader.vue";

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
  editing.value = undefined;
  emit(
    "update:favorites",
    props.favorites.filter((_, at) => at !== index),
  );
}

function reorder(index: number, step: -1 | 1) {
  editing.value = undefined;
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

const host = (link: string) => link.replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
</script>

<template>
  <PageHeader title="Favorites">
    Links you use often: build guides, poe.ninja pages, trade searches you made on the trade
    site, wiki pages. They open in your browser. In game, they are at the bottom of the list on
    <template v-if="listKey">{{ listKey }}</template
    ><template v-else>the saved searches key (not set)</template>.
  </PageHeader>

  <Notice v-if="openError" tone="error" class="spaced">{{ openError }}</Notice>

  <form class="add" aria-label="Add a favorite" @submit.prevent="add">
    <input
      v-model="name"
      class="input"
      aria-label="Name"
      placeholder="Name, such as My build guide"
    />
    <input
      v-model="url"
      class="input link"
      aria-label="Link"
      placeholder="https://"
      :aria-invalid="formError ? 'true' : undefined"
      @input="formError = ''"
    />
    <button type="submit" class="btn btn-primary"><Icon name="plus" />Add</button>
    <p v-if="formError" class="error" role="alert">{{ formError }}</p>
  </form>

  <EmptyState v-if="favorites.length === 0" icon="star" title="No favorites yet">
    Paste a link above and press Add. A name is optional: without one, the site's name is used.
  </EmptyState>

  <ol v-else class="list">
    <li v-for="(favorite, index) in favorites" :key="index" class="favorite">
      <form v-if="editing === index" class="edit" @submit.prevent="saveEdit(index)">
        <input v-model="editName" class="input" aria-label="Name" placeholder="Name" />
        <input
          v-model="editUrl"
          class="input link"
          aria-label="Link"
          placeholder="https://"
          :aria-invalid="editError ? 'true' : undefined"
        />
        <div class="edit-actions">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-quiet" @click="editing = undefined">Cancel</button>
        </div>
        <p v-if="editError" class="error" role="alert">{{ editError }}</p>
      </form>
      <template v-else>
        <button type="button" class="open" :title="`Open ${favorite.url}`" @click="open(favorite)">
          <span class="site" aria-hidden="true">{{ host(favorite.url).replace(/^www\./, "").slice(0, 2) }}</span>
          <span class="text">
            <span class="name">{{ displayName(favorite) }}</span>
            <span class="url">{{ favorite.url }}</span>
          </span>
          <Icon name="external" class="ext" />
        </button>
        <div class="actions">
          <button
            type="button"
            class="btn btn-quiet btn-icon btn-sm"
            :aria-label="`Edit ${displayName(favorite)}`"
            title="Edit"
            @click="startEdit(index)"
          >
            <Icon name="pencil" />
          </button>
          <button
            type="button"
            class="btn btn-quiet btn-icon btn-sm"
            :disabled="index === 0"
            :aria-label="`Move ${displayName(favorite)} up`"
            title="Move up"
            @click="reorder(index, -1)"
          >
            <Icon name="up" />
          </button>
          <button
            type="button"
            class="btn btn-quiet btn-icon btn-sm"
            :disabled="index === favorites.length - 1"
            :aria-label="`Move ${displayName(favorite)} down`"
            title="Move down"
            @click="reorder(index, 1)"
          >
            <Icon name="down" />
          </button>
          <ConfirmButton :what="displayName(favorite)" small @confirm="remove(index)" />
        </div>
      </template>
    </li>
  </ol>
</template>

<style scoped>
.spaced {
  margin-bottom: var(--s4);
}

.add,
.edit {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
}

.add {
  margin-bottom: var(--s4);
  padding: var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.add .input,
.edit .input {
  flex: 1 1 180px;
  min-width: 0;
}

.add .link,
.edit .link {
  flex-grow: 2;
}

.error {
  flex-basis: 100%;
  margin: 0;
  color: var(--avoid);
  font-size: var(--text-sm);
}

.list {
  margin: 0;
  padding: 0;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  list-style: none;
  overflow: hidden;
}

.favorite {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  padding: var(--s2) var(--s2) var(--s2) var(--s2);
}

.favorite + .favorite {
  border-top: 1px solid var(--grain);
}

.open {
  display: flex;
  flex: 1 1 260px;
  align-items: center;
  gap: var(--s3);
  min-width: 0;
  padding: var(--s1) var(--s2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.open:hover {
  border-color: var(--grain-strong);
  background: var(--wood-2);
}

/* A little ivory tag with the site's first letters. */
.site {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--label-edge);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-sm);
  font-weight: 700;
  text-transform: capitalize;
}

.text {
  display: grid;
  min-width: 0;
}

.name,
.url {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.url {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.ext {
  margin-left: auto;
  color: var(--text-3);
  opacity: 0;
  transition: opacity var(--fast) var(--ease);
}

.open:hover .ext,
.open:focus-visible .ext {
  opacity: 1;
}

.actions {
  display: flex;
  flex: none;
  gap: 2px;
  margin-left: auto;
}

.edit {
  flex: 1;
  padding: var(--s1);
}

.edit-actions {
  display: flex;
  gap: var(--s2);
}
</style>
