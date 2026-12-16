<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Icon, { type IconName } from "./Icon.vue";

// The main window's frame. Wide windows get a rail of grouped pages on the left; narrow
// ones (under 760 px) get a top bar whose button opens the same list. The GGG notice
// stays visible in both.

export interface NavPage {
  id: string;
  name: string;
  icon: IconName;
}
export interface NavGroup {
  title: string;
  pages: NavPage[];
}

const props = defineProps<{ groups: NavGroup[]; current: string; version: string }>();
const emit = defineEmits<{ navigate: [id: string] }>();

const menuOpen = ref(false);
const menuButton = ref<HTMLButtonElement>();
const content = ref<HTMLElement>();
const currentPage = computed(() =>
  props.groups.flatMap((group) => group.pages).find((page) => page.id === props.current),
);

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
    <header class="topbar">
      <span class="brand">
        <span class="mark" aria-hidden="true"></span>
        OpenExile
      </span>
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
    </header>

    <nav id="app-nav" class="rail" :class="{ open: menuOpen }" aria-label="Pages">
      <div class="brand rail-brand">
        <span class="mark" aria-hidden="true"></span>
        <span>OpenExile</span>
        <span class="version">{{ version }}</span>
      </div>
      <div v-for="group in groups" :key="group.title" class="nav-group">
        <h2 class="nav-title">{{ group.title }}</h2>
        <ul>
          <li v-for="page in group.pages" :key="page.id">
            <button
              type="button"
              class="nav-item"
              :aria-current="current === page.id ? 'page' : undefined"
              @click="go(page.id)"
            >
              <Icon :name="page.icon" />
              <span>{{ page.name }}</span>
            </button>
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
  height: 100vh;
  background: var(--wood-1);
}

/* Rail ------------------------------------------------------------------------------ */

.rail {
  display: flex;
  flex-direction: column;
  gap: var(--s4);
  min-height: 0;
  padding: var(--s4) var(--s3);
  overflow-y: auto;
  border-right: 1px solid var(--grain);
  background: var(--wood-0);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--s2);
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.01em;
}

.rail-brand {
  padding: 0 var(--s2) var(--s1);
}

/* The app's mark: a small specimen tag. */
.mark {
  position: relative;
  width: 14px;
  height: 18px;
  border-radius: 3px 3px 5px 5px;
  background: var(--label);
}

.mark::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 5px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--wood-0);
}

.version {
  margin-left: auto;
  color: var(--text-3);
  font-family: var(--font);
  font-size: var(--text-xs);
  font-weight: 400;
}

.nav-title {
  margin: 0 0 var(--s1);
  padding: 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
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

.topbar,
.scrim {
  display: none;
}

/* Narrow window: top bar and a page menu ------------------------------------------- */

@media (max-width: 759px) {
  .shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s3);
    padding: var(--s2) var(--s4);
    border-bottom: 1px solid var(--grain);
    background: var(--wood-0);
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
    top: 49px;
    right: var(--s3);
    width: min(280px, calc(100vw - 24px));
    max-height: calc(100vh - 61px);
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

  .rail-brand,
  .rail-foot {
    display: none;
  }

  .scrim {
    display: block;
    position: fixed;
    z-index: 10;
    inset: 49px 0 0;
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
