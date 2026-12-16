# Roadmap: economy view and optional AI

Written 2026-12-16. A plan for after 0.1, not a decision. Items marked **Owner decides**
wait for Eduard. Nothing here is built or tested.

Sources were read on 2026-12-16 unless a date is given. Read them again before building,
since these sites change without notice.

## Summary

1. **Economy view.** Prices and price history with charts, for currency first, then
   uniques and other items. The best plan uses two sources: GGG's own public currency
   exchange history, and poe.ninja's documented economy endpoints. Neither gives item
   price history for PoE2 ready to use, so OpenExile would keep its own history. poe.ninja
   asks desktop apps not to call it from every player's PC, so a small scheduled job on
   GitHub Actions would collect prices once an hour and publish them as files the app
   downloads. That is not a server we run, and it costs nothing.
2. **Optional AI, in three levels, each off until the player turns it on:**
   - **OpenExile as a tool for Claude** (smallest step): Claude Desktop or Claude Code
     can use OpenExile's prices, the copied item and builds through MCP (a standard way
     to give an AI tools). The player uses their own Claude plan, so OpenExile needs no
     API key and pays nothing.
   - **Build maths with Path of Building:** run the open-source Path of Building PoE2
     engine inside OpenExile so numbers come from real calculations, not from the AI's
     guess. The AI can then compare builds and check "is this item an upgrade".
   - **Chat inside the app** with the player's own Anthropic API key.
   - **LAYA** (a small yes or no decision model) as an experiment later, only for
     decisions we can write down clearly. See [LAYA](#laya) for what it is and why it
     comes last.
3. The AI never touches the game: no key presses, no clicks, no reading the screen on
   its own. It only sees what the player gives it or asks for.

## Part 1: Economy view

### What the player gets

- A list of currencies and items with their current price, a small trend line, and the
  change over 24 hours and 7 days.
- A page per currency or item with a price chart (hourly for recent days, daily for the
  league), and how much traded where the source says so.
- League picker (current league, Standard, Hardcore where the source has them), defaulting
  to the current league, as the trade search now does.
- Later, from the 0.2 roadmap: economy overlay, heatmap and "top 50 early-league
  investments" read the same data.

### Data sources

| Source | PoE2 | History | Terms that matter | Fit |
|---|---|---|---|---|
| [GGG currency exchange API](https://www.pathofexile.com/developer/docs/reference) (`/api/currency-exchange/poe2`) | Yes, realm `poe2` | Yes: hourly digests of all trades in the in-game Currency Exchange: volume, lowest and highest ratio, stock | Public, no login. Never the current hour. GGG may remove old hours later. Identifiable User-Agent required | **Best source for currency.** Official, and has history |
| [poe.ninja economy endpoints](https://poe.ninja/docs/api) | Yes: leagues, exchange overview, stash item overview | None documented, only "current" | Cache, respect ETags, User-Agent with contact. Updates about hourly for PoE2. **Desktop apps should go through their own backend, not call from players' PCs.** Unversioned, can change | **Best source for items** (uniques and so on), as snapshots we store ourselves |
| [poe2scout](https://github.com/poe2scout/poe2scout) API | Yes | Yes (keeps price logs) | MIT code. Asks for a User-Agent with contact. No stated limits or data terms | Backup, or to fill history from before our collector started. Ask its authors first |
| Official trade site search and fetch | Yes | No | Not approved for price data. Our 0.1 decision covers only the search endpoint, one request per key press. Showing prices in the overlay would also need the "fetch listings" endpoint, a second unapproved one | Price checker only, and only after its own decision (question 6 below) |
| Account stash API | PoE1 only | | GGG is not accepting new API applications | Blocked |

Others seen and not proposed: unofficial copies of poe.ninja's site API (undocumented,
against [RULES.md](RULES.md)), and paid price APIs.

### How the data reaches the app

The plan already says "no server until community features need one". A scheduled GitHub
Actions job is a middle way: it is code in our repository, runs on GitHub, and needs no
machine of ours.

1. **Collector (GitHub Actions, once an hour):** reads the newest hour from GGG's
   currency exchange endpoint and one poe.ninja snapshot per category, with our
   User-Agent, and respects their caching and rate-limit headers.
2. **Storage:** small compressed JSON files: hourly points for the last 14 days and one
   point per day for the whole league, per league. Published to a `prices` branch or
   GitHub Pages. History grows only by a few megabytes a league. The exact size is to
   measure.
3. **App:** downloads the latest files at most once an hour while the economy page or a
   price feature is open, keeps them on the PC, and works offline with the last copy.
   The app never calls poe.ninja or GGG for prices itself.

Why: one request per hour from us instead of one from every player, which is what
poe.ninja asks for, and history exists even when the player's PC is off.

Risks: GitHub can pause scheduled jobs in a repository with no activity for 60 days;
GGG or poe.ninja can change or block access; history before the collector starts is
missing unless poe2scout agrees to share.

### Checked against RULES.md and GGG's policy

- No game memory, files, screen or clipboard are involved. Price data is public web data.
- poe.ninja: only the documented economy endpoints, cached, with a User-Agent, and
  through our own job as they ask. RULES.md needs one change: the plan's current line
  "poe.ninja endpoints, cached on the user's PC" becomes "cached by our collector, then
  on the user's PC".
- GGG currency exchange: a documented public endpoint, so it is not reverse engineering.
  Use the User-Agent GGG asks for, and stay well under its rate limits (to check from
  the owner's PC: the cloud sandbox cannot reach `web.poecdn.com`).
- Data belongs to GGG and to the sites that made the snapshots. Charts credit
  "poe.ninja" and "Path of Exile Currency Exchange (GGG)". No ads or paid features
  around the data.

## Part 2: Optional AI

### What Eduard asked for, in our words

- A **yes or no helper** for a decision, which Eduard calls LAYA.
- **Claude as a co-player:** chat, design builds, check the numbers, and simulate builds
  and choices (for example "is this item worth 3 divines for my build?").
- Both **installable on request**, not in the base app.

### LAYA

What it is, as far as we can tell: [LAYA](https://www.eesel.ai/blog/laya-ai) is an
open "decision model" from Convai Innovations (Apache 2.0; weights at
`convaiinnovations/laya` on Hugging Face, code at `NandhaKishorM/laya` on GitHub). It is
not a chatbot. It reads a text "state" plus typed questions and returns a choice, a
score or a yes or no with a probability, in about 33 ms on a GPU. The English model has
about 421 million parameters. This comes from blog posts about the project, not our own
test. **Owner decides:** confirm this is the LAYA you mean.

Honest fit for PoE2:

- It does not know the game. It judges the text we give it, so every useful decision
  needs the numbers (prices, DPS, resistances) worked out first.
- Many game decisions are maths ("sell this or keep it", "is this an upgrade"). A plain
  rule with real numbers from prices and Path of Building is more reliable and can show
  its working. A trained yes or no model fits fuzzy calls, such as "does this item fit a
  cold build", and only after testing on examples we label ourselves.
- It runs in Python. Shipping Python with a Tauri app is heavy. It may run from Rust
  through ONNX instead; to check whether the model can be exported.
- Download size around 1 GB (estimate from the parameter count), so it must be an
  optional download, never in the installer.

So LAYA comes last, as an experiment with a list of real decisions.

### Claude: three ways in

| Way | What the player needs | Cost to the player | Work for us | Notes |
|---|---|---|---|---|
| **A. OpenExile as an MCP server** for Claude Desktop or Claude Code | A Claude account and the Claude app | Their existing Claude plan | Small: expose a few read-only tools | Chat happens in Claude's app, not in game. Good first step |
| **B. Chat inside OpenExile** | An Anthropic API key, pasted once | Pay per use (see below) | Medium: chat window, tool loop, key storage | Works next to the game |
| **C. Hosted by us** | Nothing | Free to the player | We pay for every message, need a server and abuse limits | Not proposed: costs money every month, and the plan says no server |

Tools the AI would get (the same list for A and B):

- `prices`: current price and history for an item or currency (from our cached files).
- `copied_item`: the last item the player copied with F7 or F10 (already parsed).
- `load_build`: a Path of Building code or pobb.in link the player pastes.
- `calc_build`, `compare_builds`, `try_item`: run Path of Building (next section).
- `search_regex`: make a waystone or vendor search with our builders.

Every tool is read-only towards the game. None presses keys or clicks.

### Build maths: Path of Building PoE2

- [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)
  is open source (MIT; game data belongs to GGG) and actively updated with the game. It
  is written in Lua.
- It can run without its window. The MIT project
  [pob-mcp](https://github.com/juddisjudd/pob-mcp) already does this: it starts PoB's
  own Lua code with LuaJIT and asks it for stats over a simple text channel, for PoE2
  builds. We would do the same from Rust: ship LuaJIT and a pinned PoB version as an
  optional download, update it after each PoB release.
- This also serves the 1.0 roadmap items "PoB import" and "compare item", so the work is
  not only for AI.
- "Simulate" means PoB's numbers (DPS, life, resistances, effective HP) before and after
  a change. It is not a combat simulation; PoB does not simulate fights.

### Cost of option B (estimates, Anthropic API prices on 2026-12-16)

| Model | Input per million tokens | Output per million tokens | One build question (~20k in, ~1.5k out) |
|---|---|---|---|
| Claude Haiku 5.5 | $0.10 | $0.50 | about $0.003 |
| Claude Sonnet 5.5 | $2 | $10 | about $0.06 |
| Claude Opus 5.5 | $4 | $20 | about $0.11 |

A build (items, tree, PoB stats) can be tens of thousands of tokens, and a long chat
sends it again each turn. Prompt caching makes repeated parts about ten times cheaper.
The app should show the running cost of the chat. Default model: **Owner decides**
(Sonnet 5.5 is a good balance; the player can pick).

### Where the API key lives

- In Windows Credential Manager (Rust `keyring` crate), never in `settings.json`, never
  in logs.
- Sent only to `api.anthropic.com`, from the Rust side. The web pages of the app never
  see it.
- A **Remove key** button, and a link to the Anthropic console to set a spending limit.

### Privacy

- Off by default. Turning it on shows what will be sent: the chat, the items and builds
  the player shares, prices. Never files, the screen or logs on its own.
- Builds and items can contain character and account names. Strip them before sending.
- Anthropic's own data rules apply to what is sent; link to them on the settings page.
- LAYA (if built) runs on the PC and sends nothing.

### Checked against RULES.md and GGG's policy

- Macros and overlays: the AI never invokes a game action, so the macro rules are not
  touched. Clipboard and screen stay "once per manual key press"; the AI can only read
  the item the player already copied.
- No game memory or files.
- Commercial use: OpenExile does not sell AI. The player pays Anthropic directly for
  their own use. No paid tier, no AI behind donations.
- GGG's developer docs say nothing about AI tools (read 2026-12-16). Read them again
  before building.
- Clean room: our own prompts and tools; PoB used as a library under its MIT license
  with its notice kept.

## Phases after 0.1

Each phase ends with something the owner can test. Order is a proposal.

| Phase | Goal | Done when |
|---|---|---|
| **E1** Price collector | GitHub Actions job saves hourly currency exchange data and poe.ninja snapshots | A week of history in the repo, under the size budget |
| **E2** Economy page, currency | Currency list and charts in the main window from E1 files | Owner checks numbers against the in-game exchange |
| **E3** Items | Uniques and other poe.ninja categories, search, 24 h and 7 d change | Owner tests in a live league |
| **E4** Economy in 0.2 features | Price checker, economy overlay, heatmap, investments read E1 data | Per the 0.2 plan |
| **A1** MCP tools | OpenExile exposes `prices`, `copied_item`, `search_regex` to Claude Desktop | Owner asks Claude about a copied item and gets the price |
| **A2** PoB engine | Headless PoB PoE2 runs a pasted build and returns stats (shared with 1.0 PoB import) | Numbers match the PoB app for 3 builds |
| **A3** Build tools | `load_build`, `calc_build`, `compare_builds`, `try_item` for Claude | "Is this item an upgrade?" answered with PoB numbers |
| **A4** In-app chat | Chat window with the player's API key, cost shown, key in Credential Manager | Owner uses it next to the game for a session |
| **A5** LAYA trial | Test LAYA on 50 labeled decisions against a plain rule | Keep only if it beats the rule |

E1 to E3 fit inside 0.2. A1 can start any time after E1. A2 belongs with 1.0's PoB work.

## Screens needed (design is for the UI thread)

- Economy: list page, item or currency page with chart, league picker.
- AI settings: turn on, choose MCP or API key, model, what is sent, remove key, optional
  downloads (PoB engine, LAYA).
- Chat panel (A4), with tool results such as a price chart or PoB stat table inline.
- Build compare view: before and after stats.

## Questions only the owner can settle

1. **Price collector:** OK to run an hourly GitHub Actions job that collects prices and
   publishes them from our repository? The alternative, every PC calling poe.ninja, goes
   against poe.ninja's request.
2. **Economy first:** currency, uniques, or both at once? Which leagues?
3. **LAYA:** is it the Convai Innovations model? Which decisions should it answer yes or
   no? Two or three real examples help most.
4. **Claude:** start with the MCP route (players use their Claude plan) before in-app
   chat with an API key? Is it fine that players pay Anthropic themselves?
5. **Default model** for in-app chat, if built.
6. **Price check in the overlay (0.2):** listings for one item need the trade site's
   "fetch listings" endpoint as well as the search. GGG has not approved it, as with the
   search. Use it under the same limits (one press, one search plus one fetch, rate-limit
   headers respected), or show only economy prices and open the trade site in the
   browser?
