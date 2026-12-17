<script setup lang="ts">
// The temple tutorial: chapters on the left, one step at a time on the right, Back and
// Next to walk through. The page highlights the part a step talks about. The two videos
// open in the browser through the fixed `open_guide` command.
import { invoke } from "@tauri-apps/api/core";
import { computed, ref } from "vue";
import { CHAPTERS, VIDEOS, type GuideStep } from "../../temple/guide.ts";
import Icon from "../../ui/Icon.vue";

const props = defineProps<{ chapter: number; step: number }>();
const emit = defineEmits<{ go: [chapter: number, step: number]; close: [] }>();

const current = computed(() => CHAPTERS[props.chapter] ?? CHAPTERS[0]);
const step = computed<GuideStep>(() => current.value.steps[props.step] ?? current.value.steps[0]);
const isFirst = computed(() => props.chapter === 0 && props.step === 0);
const isLast = computed(() => props.chapter === CHAPTERS.length - 1 && props.step === current.value.steps.length - 1);
const videoError = ref("");

function next() {
  if (props.step < current.value.steps.length - 1) emit("go", props.chapter, props.step + 1);
  else if (props.chapter < CHAPTERS.length - 1) emit("go", props.chapter + 1, 0);
  else emit("close");
}
function back() {
  if (props.step > 0) emit("go", props.chapter, props.step - 1);
  else if (props.chapter > 0) emit("go", props.chapter - 1, CHAPTERS[props.chapter - 1].steps.length - 1);
}

async function watch(id: string) {
  videoError.value = "";
  try {
    await invoke("open_guide", { id });
  } catch (reason) {
    videoError.value = String(reason);
  }
}
</script>

<template>
  <section class="guide" aria-labelledby="temple-guide-title">
    <nav class="chapters" aria-label="Guide chapters">
      <h2 id="temple-guide-title">Temple guide</h2>
      <ol>
        <li v-for="(chapter, k) in CHAPTERS" :key="chapter.id">
          <button
            type="button"
            class="chapter"
            :class="{ on: k === props.chapter }"
            :aria-current="k === props.chapter ? 'step' : undefined"
            @click="emit('go', k, 0)"
          >
            <span class="num">{{ k + 1 }}</span>
            <span>
              <strong>{{ chapter.title }}</strong>
              <span class="blurb">{{ chapter.blurb }}</span>
            </span>
          </button>
        </li>
      </ol>
      <div class="videos">
        <p class="caption">From the videos</p>
        <button v-for="video in VIDEOS" :key="video.id" type="button" class="video" @click="watch(video.id)">
          <Icon name="play" />
          <span>
            <strong>{{ video.title }}</strong>
            <span class="blurb">{{ video.by }} on YouTube. {{ video.about }}</span>
          </span>
        </button>
        <p v-if="videoError" class="error">{{ videoError }}</p>
      </div>
    </nav>

    <article class="step" aria-live="polite">
      <p class="where">
        {{ current.title }} · step {{ props.step + 1 }} of {{ current.steps.length }}
      </p>
      <h3>{{ step.title }}</h3>
      <p v-for="line in step.text" :key="line">{{ line }}</p>
      <ul v-if="step.points" class="points">
        <li v-for="point in step.points" :key="point">{{ point }}</li>
      </ul>
      <div class="dots" aria-hidden="true">
        <i v-for="(_, k) in current.steps" :key="k" :class="{ on: k === props.step }" />
      </div>
      <div class="nav">
        <button type="button" class="btn btn-sm" :disabled="isFirst" @click="back">
          <Icon name="left" /> Back
        </button>
        <button type="button" class="btn btn-sm" @click="next">
          {{ isLast ? "Done" : "Next" }} <Icon v-if="!isLast" name="right" />
        </button>
        <button type="button" class="btn btn-sm btn-quiet hide" @click="emit('close')">Hide the guide</button>
      </div>
    </article>
  </section>
</template>

<style scoped>
.guide {
  display: grid;
  grid-template-columns: minmax(200px, 260px) 1fr;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  margin-bottom: var(--s5);
  overflow: hidden;
}
@container temple (max-width: 640px) {
  .guide {
    grid-template-columns: 1fr;
  }
}
.chapters {
  padding: var(--s4);
  background: var(--wood-1);
  border-right: 1px solid var(--grain);
}
h2 {
  margin: 0 0 var(--s3);
  font-size: var(--text-lg);
  font-weight: 600;
}
ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: var(--s1);
}
.chapter,
.video {
  display: flex;
  align-items: flex-start;
  gap: var(--s2);
  width: 100%;
  padding: var(--s2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text);
  text-align: left;
  font: inherit;
  cursor: pointer;
}
.chapter:hover,
.video:hover {
  background: var(--wood-3);
}
.chapter.on {
  background: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
}
.chapter.on .blurb {
  color: var(--ink-2);
}
.chapter strong,
.video strong {
  display: block;
  font-size: var(--text-sm);
  font-weight: 600;
}
.blurb {
  display: block;
  font-size: var(--text-xs);
  color: var(--text-2);
}
.num {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid currentColor;
  font-size: var(--text-xs);
  font-weight: 700;
}
.videos {
  margin-top: var(--s4);
  padding-top: var(--s3);
  border-top: 1px solid var(--grain);
}
.video .icon {
  flex: none;
  margin-top: 2px;
  color: var(--text-2);
}
.caption {
  margin: 0 0 var(--s1);
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.error {
  margin: var(--s1) 0 0;
  font-size: var(--text-sm);
  color: var(--avoid);
}
.step {
  padding: var(--s5);
  max-width: 68ch;
}
.where {
  margin: 0;
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
h3 {
  margin: var(--s1) 0 var(--s3);
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.25;
}
.step p {
  margin: 0 0 var(--s3);
  color: var(--text);
}
.points {
  margin: 0 0 var(--s3);
  padding-left: var(--s4);
  color: var(--text-2);
  font-size: var(--text-sm);
}
.points li + li {
  margin-top: var(--s1);
}
.dots {
  display: flex;
  gap: 6px;
  margin: var(--s4) 0 var(--s3);
}
.dots i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--grain-strong);
}
.dots i.on {
  background: var(--text);
}
.nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
}
.hide {
  margin-left: auto;
}
</style>
