<script setup lang="ts">
// Build lab, step 4: lets AI apps on this PC (Claude Desktop, Claude Code, Codex, opencode,
// pi...) use the Build lab's tools through a local MCP server (src-tauri/src/mcp_server.rs).
// Off by default. The address only answers this PC and asks for a secret token.
import { invoke } from "@tauri-apps/api/core";
import { computed, onMounted, onUnmounted, ref } from "vue";
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Notice from "../ui/Notice.vue";
import Row from "../ui/Row.vue";
import Toggle from "../ui/Toggle.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [ai: Settings["ai"]] }>();

interface McpStatus {
  running: boolean;
  port: number | null;
  error: string | null;
  calls: number;
}

const DEFAULT_AI: Settings["ai"] = { mcp: false, port: 39217, token: "" };
const ai = computed(() => props.settings.ai ?? DEFAULT_AI);
const status = ref<McpStatus>();
const portText = ref(String(ai.value.port));
const copied = ref("");
const shown = ref(false);
let timer: number | undefined;

const url = computed(() => `http://127.0.0.1:${ai.value.port}/mcp`);
const codex = computed(() => `[mcp_servers.openexile]
url = "${url.value}"
http_headers = { Authorization = "Bearer ${ai.value.token}" }
tool_timeout_sec = 150`);
const claudeCode = computed(() => `claude mcp add --transport http openexile ${url.value} --header "Authorization: Bearer ${ai.value.token}"`);
const desktopJson = computed(() =>
  JSON.stringify(
    {
      mcpServers: {
        openexile: {
          command: "npx",
          // mcp-remote's own advice: no spaces in args on Windows, so the token goes in env.
          args: ["-y", "mcp-remote", url.value, "--header", "Authorization:${AUTH_HEADER}"],
          env: { AUTH_HEADER: `Bearer ${ai.value.token}` },
        },
      },
    },
    null,
    2,
  ),
);
const otherApps = computed(() => `Address: ${url.value}\nHeader: Authorization: Bearer ${ai.value.token}`);

/** The setups on screen hide the secret unless "Show" is on; Copy always copies it. */
function masked(text: string): string {
  return shown.value || !ai.value.token ? text : text.split(ai.value.token).join("•".repeat(16));
}

function makeToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function turn(on: boolean) {
  emit("save", { ...ai.value, mcp: on, token: ai.value.token || makeToken() });
  setTimeout(refresh, 400);
}

function newToken() {
  emit("save", { ...ai.value, token: makeToken() });
}

function setPort() {
  const port = Math.round(Number(portText.value));
  if (port >= 1024 && port <= 65535 && port !== ai.value.port) {
    emit("save", { ...ai.value, port });
    setTimeout(refresh, 400);
  } else {
    portText.value = String(ai.value.port);
  }
}

async function copy(what: string, text: string) {
  await navigator.clipboard.writeText(text);
  copied.value = what;
  setTimeout(() => (copied.value = ""), 1500);
}

async function refresh() {
  try {
    status.value = await invoke<McpStatus>("mcp_status");
  } catch {
    status.value = undefined;
  }
}

onMounted(() => {
  void refresh();
  timer = window.setInterval(refresh, 5000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <Group id="lab-ai" title="Connect an AI">
    <template #help>
      Lets an AI app on this PC (Claude Desktop, Claude Code, Codex, opencode and others that
      speak MCP) use what OpenExile knows: every mechanic and its tool, what you ticked there,
      your Temple board, crafting odds, prices already saved on this PC, and your builds. The
      AI asks, OpenExile and Path of Building do the maths. AI can create builds, add versions
      and prepare trade links. It cannot change your Temple, your ticks or your crafting.
      For live prices, click Search in OpenExile within 45 seconds. Only the search filters
      go to the trade site. The AI cannot buy items or contact sellers.
    </template>

    <Row label="Allow AI apps on this PC">
      <template #help>Off by default. Only programs on this PC that know the secret below can connect.</template>
      <Toggle :checked="ai.mcp" label="On" @change="turn" />
    </Row>

    <template v-if="ai.mcp">
      <div class="pad">
        <Notice v-if="status?.error" tone="error">{{ status.error }}</Notice>
        <p v-else-if="status?.running" class="muted" role="status">
          Listening on {{ url }}. {{ status.calls }} tool call{{ status.calls === 1 ? "" : "s" }} since OpenExile started.
        </p>
        <p v-else class="muted" role="status">Starting…</p>
      </div>

      <Row label="Port" for="lab-ai-port">
        <template #help>Change it only if another program already uses {{ ai.port }}.</template>
        <input id="lab-ai-port" v-model="portText" class="input num" inputmode="numeric" @change="setPort" />
      </Row>

      <Row label="Secret">
        <template #help>Like a password for the AI app. Make a new one to lock out apps you set up before.</template>
        <code class="secret">{{ shown ? ai.token : "•".repeat(16) }}</code>
        <button type="button" class="btn btn-sm btn-quiet" @click="shown = !shown">{{ shown ? "Hide" : "Show" }}</button>
        <button type="button" class="btn btn-sm" @click="newToken">New secret</button>
      </Row>

      <div class="pad setups">
        <h3>Codex</h3>
        <p class="muted">Add this to ~/.codex/config.toml, then restart Codex. Keep the file private.</p>
        <pre>{{ masked(codex) }}</pre>
        <button type="button" class="btn btn-sm" @click="copy('codex', codex)">{{ copied === "codex" ? "Copied" : "Copy" }}</button>

        <h3>Claude Code</h3>
        <p class="muted">Run this once in a terminal:</p>
        <pre>{{ masked(claudeCode) }}</pre>
        <button type="button" class="btn btn-sm" @click="copy('code', claudeCode)">{{ copied === "code" ? "Copied" : "Copy" }}</button>

        <h3>Claude Desktop</h3>
        <p class="muted">
          Settings, Developer, Edit Config, then add this to claude_desktop_config.json (needs
          Node.js) and restart Claude Desktop:
        </p>
        <pre>{{ masked(desktopJson) }}</pre>
        <button type="button" class="btn btn-sm" @click="copy('desktop', desktopJson)">{{ copied === "desktop" ? "Copied" : "Copy" }}</button>

        <h3>Other AI apps</h3>
        <p class="muted">Add a "streamable HTTP" MCP server with:</p>
        <pre>{{ masked(otherApps) }}</pre>
        <button type="button" class="btn btn-sm" @click="copy('other', otherApps)">{{ copied === "other" ? "Copied" : "Copy" }}</button>

        <p class="muted try">
          Then ask, for example: "Look at my Assassin build in OpenExile and find 10 passive
          points that raise damage without losing resistances."
        </p>
      </div>
    </template>
  </Group>
</template>

<style scoped>
.pad {
  padding: 0 var(--s4) var(--s3);
}

.secret {
  font-family: var(--font-mono, monospace);
  margin-right: var(--s2);
}

.num {
  width: 8ch;
}

.setups h3 {
  margin: var(--s4) 0 var(--s1);
  font-size: 1em;
}

.setups p {
  margin: 0 0 var(--s2);
}

.setups pre {
  white-space: pre-wrap;
  word-break: break-all;
  font-family: var(--font-mono, monospace);
  font-size: 0.85em;
  padding: var(--s2) var(--s3);
  margin: 0 0 var(--s2);
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.25);
}

.try {
  margin-top: var(--s4) !important;
}
</style>
