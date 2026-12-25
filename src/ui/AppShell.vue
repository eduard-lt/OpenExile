<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Icon, { type IconName } from "./Icon.vue";
import PinButton from "./PinButton.vue";
import TitleBar from "./TitleBar.vue";
import { isPinned, readIds, saveIds } from "./pins.ts";

// The main window's frame: our own title bar on top, then a rail of grouped pages on the
// left. Narrow windows (under 760 px) hide the rail and show a page menu button in the
// title bar that opens the same list. The GGG notice stays visible in both.

/** A page listed under another. Its picture comes from the `picture` slot. */
export interface NavChild {
  id: string;
  name: string;
  /** A thin line parts one shelf from the next. */
  shelf: string;
}
export interface NavPage {
  id: string;
  name: string;
  icon: IconName;
  /** Opens and closes under the page. Pinned ones and the open one always show. */
  children?: NavChild[];
}
export interface NavGroup {
  title: string;
  pages: NavPage[];
}

const props = defineProps<{ groups: NavGroup[]; current: string; version: string }>();
const emit = defineEmits<{ navigate: [id: string] }>();

/** A page inside another, such as "mechanics/temple", keeps its parent marked in the rail. */
function isCurrent(id: string) {
  return props.current === id || props.current.startsWith(`${id}/`);
}

const menuOpen = ref(false);
const menuButton = ref<HTMLButtonElement>();
const content = ref<HTMLElement>();
const currentPage = computed(() =>
  props.groups.flatMap((group) => group.pages).find((page) => isCurrent(page.id)),
);

// Groups fold shut when their title is clicked, and stay that way on the next start. The
// group holding the open page always shows, so the label never hides. A group with no
// title (Start) never folds.
const foldKey = "openexile.nav.folded.v1";
const folded = ref(new Set(readIds(foldKey)));

function isOpen(group: NavGroup) {
  return (
    !group.title ||
    !folded.value.has(group.title) ||
    group.pages.some((page) => isCurrent(page.id))
  );
}

function listId(group: NavGroup) {
  return `nav-${group.title.toLowerCase().replace(/\W+/g, "-")}`;
}

function toggle(group: NavGroup) {
  const next = new Set(folded.value);
  if (isOpen(group)) next.add(group.title);
  else next.delete(group.title);
  folded.value = next;
  saveIds(foldKey, next);
}

// A page's own list starts closed and stays as the player left it.
const listKey = "openexile.nav.lists-open.v1";
const openLists = ref(new Set(readIds(listKey)));

function toggleList(page: NavPage) {
  const next = new Set(openLists.value);
  if (!next.delete(page.id)) next.add(page.id);
  openLists.value = next;
  saveIds(listKey, next);
}

function shownChildren(page: NavPage) {
  const all = page.children ?? [];
  if (openLists.value.has(page.id)) return all;
  return all.filter((child) => isPinned(child.id) || isCurrent(child.id));
}

function startsShelf(page: NavPage, i: number) {
  const all = page.children!;
  return openLists.value.has(page.id) && i > 0 && all[i].shelf !== all[i - 1].shelf;
}

/** Taking a pin off a closed list removes its row, so the keyboard moves on to the arrow. */
async function afterPin(page: NavPage, event: Event) {
  const row = (event.currentTarget as HTMLElement).closest("ul")?.parentElement;
  await nextTick();
  if (document.activeElement === document.body) row?.querySelector<HTMLElement>(".nav-open")?.focus();
}

function go(id: string) {
  menuOpen.value = false;
  emit("navigate", id);
}

// A new page starts at its top, and keyboard users land on its heading.
watch(
  () => props.current,
  async () => {
    content.value?.scrollTo({ top: 0 });
    await nextTick();
    content.value?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  },
);

function closeMenu(event: KeyboardEvent) {
  if (event.key === "Escape" && menuOpen.value) {
    menuOpen.value = false;
    menuButton.value?.focus();
  }
}
</script>

<template>
  <div class="shell" @keydown="closeMenu">
    <TitleBar class="titlebar" :version="version">
      <button
        ref="menuButton"
        type="button"
        class="btn page-menu"
        :aria-expanded="menuOpen"
        aria-controls="app-nav"
        @click="menuOpen = !menuOpen"
      >
        <Icon v-if="currentPage" :name="currentPage.icon" />
        <span>{{ currentPage?.name ?? "Pages" }}</span>
        <Icon name="chevron" class="chevron" />
      </button>
    </TitleBar>

    <nav id="app-nav" class="rail" :class="{ open: menuOpen }" aria-label="Pages">
      <div v-for="group in groups" :key="group.title" class="nav-group">
        <h2 v-if="group.title" class="nav-title">
          <button
            type="button"
            class="nav-fold"
            :aria-expanded="isOpen(group)"
            :aria-controls="listId(group)"
            :disabled="isOpen(group) && group.pages.some((page) => isCurrent(page.id))"
            @click="toggle(group)"
          >
            <span>{{ group.title }}</span>
            <Icon name="chevron" :size="12" class="fold-chevron" />
          </button>
        </h2>
        <ul v-show="isOpen(group)" :id="listId(group)">
          <li v-for="page in group.pages" :key="page.id">
            <button
              v-if="!page.children"
              type="button"
              class="nav-item"
              :aria-current="isCurrent(page.id) ? 'page' : undefined"
              @click="go(page.id)"
            >
              <Icon :name="page.icon" />
              <span>{{ page.name }}</span>
            </button>
            <template v-else>
              <div class="nav-row" :class="{ current: current === page.id, inside: current !== page.id && isCurrent(page.id) }">
                <button
                  type="button"
                  class="nav-item"
                  :aria-current="current === page.id ? 'page' : undefined"
                  @click="go(page.id)"
                >
                  <Icon :name="page.icon" />
                  <span>{{ page.name }}</span>
                </button>
                <button
                  type="button"
                  class="nav-open"
                  :aria-expanded="openLists.has(page.id)"
                  :aria-controls="`nav-list-${page.id}`"
                  :aria-label="`All ${page.name.toLowerCase()}`"
                  :title="openLists.has(page.id) ? 'Close the list' : 'Open the list'"
                  @click="toggleList(page)"
                >
                  <Icon name="chevron" class="fold-chevron" />
                </button>
              </div>
              <ul :id="`nav-list-${page.id}`" class="nav-children">
                <li
                  v-for="(child, i) in shownChildren(page)"
                  :key="child.id"
                  class="nav-row"
                  :class="{ current: current === child.id, 'new-shelf': startsShelf(page, i) }"
                >
                  <button
                    type="button"
                    class="nav-item"
                    :aria-current="current === child.id ? 'page' : undefined"
                    :title="child.name"
                    @click="go(child.id)"
                  >
                    <slot name="picture" :child="child" :current="current === child.id" />
                    <span>{{ child.name }}</span>
                  </button>
                  <PinButton :id="child.id" :name="child.name" @click="afterPin(page, $event)" />
                </li>
              </ul>
            </template>
          </li>
        </ul>
      </div>
      <footer class="rail-foot">
        <p>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</p>
        <p>Free and open source under GPL-3.0.</p>
      </footer>
    </nav>
    <div v-if="menuOpen" class="scrim" aria-hidden="true" @click="menuOpen = false"></div>

    <main ref="content" class="content">
      <div class="notices"><slot name="notices" /></div>
      <slot />
      <footer class="content-foot">
        <p>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</p>
        <p>Free and open source under GPL-3.0. Version {{ version }}.</p>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  height: 100vh;
  background: var(--wood-1);
}

/* Rail ------------------------------------------------------------------------------ */

.rail {
  display: flex;
  flex-direction: column;
  gap: var(--s3);
  min-height: 0;
  padding: var(--s4) var(--s3);
  overflow-y: auto;
  border-right: 1px solid var(--grain);
  background: var(--wood-0);
}

.nav-title {
  margin: 0 0 var(--s1);
  font-size: var(--text-xs);
  font-weight: 600;
}

.nav-fold {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 22px;
  padding: 0 var(--s2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-3);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: color var(--fast) var(--ease);
}

.nav-fold:hover:not(:disabled) {
  color: var(--text);
}

/* The group holding the open page can't fold, so it shows no arrow to click. */
.nav-fold:disabled {
  cursor: default;
}

.nav-fold:disabled .fold-chevron {
  visibility: hidden;
}

.fold-chevron {
  transition: transform var(--fast) var(--ease);
}

.nav-fold[aria-expanded="false"] .fold-chevron {
  transform: rotate(-90deg);
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: var(--s3);
  width: 100%;
  min-height: 32px;
  padding: 0 var(--s2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background var(--fast) var(--ease),
    color var(--fast) var(--ease);
}

.nav-item:hover {
  background: var(--wood-2);
  color: var(--text);
}

/* The open drawer carries the label. */
.nav-item[aria-current="page"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

/* A row with a second button: the label and the hover cover both. */
.nav-row {
  position: relative;
  display: flex;
  align-items: center;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  transition: background var(--fast) var(--ease);
}

.nav-row .nav-item {
  flex: 1;
  min-width: 0;
  min-height: 30px;
  border: 0;
}

.nav-row .nav-item:hover {
  background: transparent;
}

.nav-row:hover {
  background: var(--wood-2);
}

.nav-row.inside .nav-item {
  color: var(--text);
}

.nav-row.current {
  border-color: var(--label-edge);
  background: var(--label);
}

.nav-row.current :deep(button) {
  color: var(--ink);
}

.nav-open {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
}

.nav-open:hover {
  color: var(--text);
}

.nav-open[aria-expanded="false"] .fold-chevron {
  transform: rotate(-90deg);
}

.nav-children {
  padding-left: var(--s2);
}

.nav-children .nav-item {
  min-height: 28px;
  gap: var(--s2);
  padding: 0 0 0 6px;
  font-size: var(--text-sm);
}

/* One line each; the tip has the whole name. */
.nav-children .nav-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-children :deep(.pin) {
  width: 24px;
}

.nav-children .new-shelf {
  margin-top: 9px;
}

.nav-children .new-shelf::before {
  content: "";
  position: absolute;
  top: -6px;
  right: 6px;
  left: 6px;
  border-top: 1px solid var(--grain);
}

/* A pin shows once it is set, or when the row is under the mouse or the keyboard. */
.nav-children .nav-row:not(:hover, :focus-within, .current) :deep(.pin[aria-pressed="false"]) {
  width: 0;
  opacity: 0;
}

.rail-foot {
  margin-top: auto;
  padding: var(--s3) var(--s2) 0;
  border-top: 1px solid var(--grain);
  color: var(--text-3);
  font-size: var(--text-xs);
}

.rail-foot p {
  margin: 0 0 var(--s1);
}

/* Content --------------------------------------------------------------------------- */

.content {
  min-width: 0;
  min-height: 0;
  padding: var(--s5) var(--s6) var(--s5);
  overflow-y: auto;
  scroll-padding-top: var(--s4);
}

.content :deep(h1) {
  outline: none;
}

.notices:not(:empty) {
  display: grid;
  gap: var(--s2);
  margin-bottom: var(--s4);
}

.content-foot {
  display: none;
  margin-top: var(--s6);
  padding-top: var(--s3);
  border-top: 1px solid var(--grain);
  color: var(--text-3);
  font-size: var(--text-xs);
}

.content-foot p {
  margin: 0 0 var(--s1);
}

.titlebar {
  grid-column: 1 / -1;
}

.page-menu,
.scrim {
  display: none;
}

/* Narrow window: top bar and a page menu ------------------------------------------- */

@media (max-width: 759px) {
  .shell {
    grid-template-columns: minmax(0, 1fr);
  }

  .page-menu {
    display: inline-flex;
    height: 26px;
    min-height: 0;
  }

  .page-menu .chevron {
    transition: transform var(--fast) var(--ease);
  }

  .page-menu[aria-expanded="true"] .chevron {
    transform: rotate(180deg);
  }

  .rail {
    position: fixed;
    z-index: 20;
    top: 40px;
    right: var(--s3);
    width: min(280px, calc(100vw - 24px));
    max-height: calc(100vh - 52px);
    border: 1px solid var(--grain-strong);
    border-radius: var(--radius);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    visibility: hidden;
    opacity: 0;
    transform: translateY(-4px);
    transition:
      opacity var(--fast) var(--ease),
      transform var(--fast) var(--ease),
      visibility 0s linear var(--fast);
  }

  .rail.open {
    visibility: visible;
    opacity: 1;
    transform: none;
    transition:
      opacity var(--fast) var(--ease),
      transform var(--fast) var(--ease);
  }

  .rail-foot {
    display: none;
  }

  .scrim {
    display: block;
    position: fixed;
    z-index: 10;
    inset: 33px 0 0;
    background: rgba(0, 0, 0, 0.35);
  }

  .content {
    padding: var(--s4);
  }

  .content-foot {
    display: block;
  }
}
</style>
