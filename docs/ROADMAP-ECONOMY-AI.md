# Roadmap: economy view and optional AI

Written 2026-12-16 and updated the same day with the owner's answers (see
[Owner answers](#owner-answers-2026-12-16)). A plan for after 0.1. Nothing here is built
or tested.

Sources were read on 2026-12-16. Read them again before building: these sites change
without notice.

## Summary

1. **Economy view:** prices and price history with charts, for the current league only.
   The app fetches them straight from public APIs, with no collector of our own:
   - **poe2scout's public API:** item and currency price history.
   - **GGG's currency exchange endpoint:** official hourly currency trades.
   - **poe.ninja's documented endpoints:** used lightly or as links, because poe.ninja
     asks desktop apps not to call it from every PC.

   A GitHub Actions collector stays as a fallback, used only if the APIs stop working
   for us.
2. **Price check in the overlay (0.2):** uses the trade site's search and "fetch
   listings" endpoints, under the same one-press limits as the 0.1 trade search (owner,
   2026-12-16).
3. **Optional AI, any provider.** It is off by default. Turning it on asks the player to
   pick a provider: Claude, OpenAI (Codex), DeepSeek and others. The app has no default
   provider. There are two ways in:
   - **OpenExile as an MCP tool server:** any AI app that supports MCP (Claude Desktop,
     Claude Code, Codex, opencode, pi and others) can use our prices, the copied item and
     builds. MCP is a standard way to give an AI tools.
   - **Chat inside the app,** with the player's own API key for the provider they
     picked.
4. **Build maths** comes from the open-source Path of Building PoE2 engine run inside
   the app, not from the AI's guess.
5. **LAYA** is a research item. We look for a real use case before building anything.
6. The AI never touches the game: no key presses, no clicks, no screen reading on its
   own.

## Owner answers (2026-12-16)

| # | Question | Answer |
|---|---|---|
| 1 | Hourly GitHub price collector? | No, use the public APIs. A collector only if there is really no other option |
| 2 | Which economy data first? | Current league only, for now |
| 3 | LAYA | Not sure yet. Research where it has a real use case |
| 4 | Claude first, players pay the provider? | Yes, and not only Claude: also Codex, pi, opencode, DeepSeek API keys and others |
| 5 | Default AI model | None. AI is off by default; turning it on in Settings asks the player to pick a provider |
| 6 | Price check with the trade site's fetch endpoint | Yes |

## Other tools we looked at

The owner named these. We studied what they do, in our own words, under the clean-room
rules in [RULES.md](RULES.md). We copy no code, text, layout or artwork from closed tools.

| Tool | What it offers around economy and AI | Where its prices come from | Model |
|---|---|---|---|
| [poe2scout](https://poe2scout.com/poe2/conquerors/economy) | Economy site: currency and unique prices, history charts, currency pairs | Its own workers query the trade site (search and fetch) and the currency exchange. [Open source, MIT](https://github.com/poe2scout/poe2scout) | Free |
| [PoE Overlay (PoE2)](https://www.poeoverlay.com/poe2) | Overlay with price check (machine-learning estimate "from real sales"), market with live listings and 7-day history, stash value for exchange currency | Its own model plus the currency exchange. It says its price checks do not query the trade site | Free with ads, Premium removes ads. Closed source |
| [PoE2 MultiTool](https://poe2mt.com/) | 41 overlays and tools: price checker, economy overlay, poe.ninja heatmap, currency flipping, top 50 investments. No AI | poe.ninja, and trade-aware searches | Free tier, paid tiers through Patreon. Closed source |
| [poe.ninja](https://poe.ninja/poe2/economy) | Economy pages, builds and characters | Its own collection | Free. Only the economy endpoints are documented for others |

What this means for us:

- Charts with history are expected: poe2scout and PoE Overlay both have them.
- Several of the features MultiTool charges for are planned free in OpenExile, such as
  top 50 investments, currency flipping and compare item.
- poe.ninja's build and character data would be useful, but poe.ninja says those
  endpoints are internal and not for other apps. Link to its pages instead.
- None of these tools has an AI assistant, so that part is new ground.

## Part 1: Economy view

### What the player gets

- A list of currencies and items in the **current league**, with the price, a small trend
  line, and the change over 24 hours and 7 days.
- A page per currency or item with a price chart, and the traded volume where the source
  gives it.
- League follows the app's league setting, which defaults to the current league as the
  trade search does. Standard and other leagues can come later.
- Later, from the 0.2 roadmap: the economy overlay, heatmap and top 50 early-league
  investments read the same data.

### Data sources

| Source | What we use | Limits and terms | Role |
|---|---|---|---|
| **[poe2scout API](https://api.poe2scout.com/swagger)** | Leagues, currencies and uniques by category, item price history (`Items/{id}/History`, `DailyStatsHistory`), currency pair history, exchange snapshots | Public, no key. 60 requests per minute per IP, with no queue (from its [source code](https://github.com/poe2scout/poe2scout), 2026-12-16). Asks for a User-Agent with contact for sustained use. No other written terms | **Main source for charts and item prices** |
| **[GGG currency exchange](https://www.pathofexile.com/developer/docs/reference)** (`/api/currency-exchange/poe2`) | Hourly digests of the in-game Currency Exchange: volume, lowest and highest ratio | Public, documented, no login. Never the current hour. Old hours may be removed. Identifiable User-Agent | **Official cross-check for currency.** Rate limits still to read from its headers on the owner's PC |
| **[poe.ninja economy endpoints](https://poe.ninja/docs/api)** | Exchange overview and stash item overview (current prices only) | Cache, ETags, User-Agent with contact. Asks desktop apps to use their own backend instead of calling from each PC | **Links only, at first.** Direct calls only if the owner decides to after other sources fall short |
| Trade site search and fetch | Listings for one item, for the price check | Not approved by GGG (see [RULES.md](RULES.md)) | Price check only, one press at a time |
| Account stash API | | PoE1 only, and GGG is not taking new API applications | Blocked |

### How the data reaches the app

1. The app asks poe2scout and GGG directly, only while the economy page, an overlay or a
   price feature is open, and with our User-Agent.
2. It caches every answer on the PC: lists for 15 minutes, history for an hour. Both
   sources only change about once an hour. It works offline with the last copy.
3. One player opening the economy page makes a handful of requests, far under
   poe2scout's 60 per minute. Item pages load history only when opened.
4. If poe2scout slows down or goes away, the page shows the cached data and its age.

Courtesy step for the owner: tell poe2scout's author that OpenExile will use the API,
with our User-Agent. Many players calling it is a different load than one website.

**Fallback (only if needed):** an hourly GitHub Actions job that collects the same data
and publishes files for the app, as in the first version of this plan. It needs no
server, but the owner prefers not to have it.

### Checked against RULES.md and GGG's policy

- No game memory, files, screen or clipboard. Price data is public web data.
- poe2scout: a public API whose author invites use with a contact User-Agent. Its own
  data comes from trade site endpoints that GGG has not approved. That is its risk, and
  we note it, as we do for RePoE.
- GGG currency exchange: documented, public. User-Agent required, rate limits respected.
- poe.ninja: only documented economy endpoints, and only after a decision, because of
  its backend request. RULES.md keeps its existing poe.ninja rule.
- Charts credit their source, such as "Prices: poe2scout" and "Path of Exile Currency
  Exchange (GGG)". No ads or paid features around the data.

## Part 2: Price check in the overlay (0.2)

Decided by the owner on 2026-12-16: the price check may use the trade site's "fetch
listings" endpoint as well as the search, under the 0.1 limits:

- One key press sends one search and one fetch of the first listings, never retried or
  repeated.
- Nothing is sent while the rate-limit headers say to wait. Fetch has its own limits,
  which are read from its headers.
- The app names itself in its User-Agent. No login and no cookies.
- A setting turns the price check off, and then the search only opens in the browser.

The overlay shows the cheapest listings and the poe2scout price for uniques and currency
where one exists.

## Part 2b: Trading helper overlay

Asked by the owner on 2026-12-16: an overlay that pops up while trading and helps the
player make a good economic decision. Decided the same day: it opens by hotkey and also
pops up on trade whispers read from the game log (see [RULES.md](RULES.md)).

### When a player trades in PoE2

| Moment | What the player needs to know | What we can see |
|---|---|---|
| **Someone whispers to buy** an item the player listed | Is my listed price still fair, or did the market move? | The whisper line in the game log (`Client.txt`): item, price, league, stash position. To confirm on the owner's PC that PoE2 writes it there |
| **Currency Exchange** (in-game window) | Is this ratio good, which way is the price going, how much trades? | Nothing by itself: the window is only on screen. The player picks the pair, or we remember the last one |
| **Pricing an item to sell** | What to list it for, and whether to sell now or hold | The copied item (F7 or F10) plus the price check |
| **Buying** on the trade site | Is this listing a good deal? | Happens in the browser, not the game. The price check covers it |

### What the helper shows

One small panel, the same for every moment:

- **Market price** now (poe2scout, or the price check's cheapest listings), with its age.
- **Trend:** 24 h and 7 d change and a small chart. Clearly labelled as past movement,
  not a forecast.
- **Liquidity:** traded volume, so the player knows if it sells fast or slowly.
- **Verdict:** a plain line with the reason, for example "Listed 18% under market, price
  up 12% this week". For a Currency Exchange ratio the player types: "4% better than
  this hour's average".
- Nothing is advice to buy or sell automatically. The player decides.

Smart parts, in order of value:

1. **Underpriced warning on whispers:** the most common real loss is selling something
   listed days ago at an old price. The helper compares the whisper's price with today's
   market and warns.
2. **Fair ratio for the Currency Exchange:** the hour's lowest and highest ratios from
   GGG's own data show the real range, so a bad ratio stands out.
3. **Sell now or hold:** for items with a clear multi-day trend and enough volume only.
   Otherwise it says "not enough data" instead of guessing.
4. Later, with optional AI: "explain this" sends the panel's numbers to the player's
   chosen AI.

### Triggers and RULES.md

- **Hotkey (fits today's rules):** one key opens the helper for the copied item or the
  last Currency Exchange pair. One press, one read of the clipboard, no game action.
- **Whisper pop-up (decided by the owner, 2026-12-16):** the app would follow the game log and show the
  helper when a trade whisper arrives. GGG allows reading logs while the user knows what
  is done with them. Our [RULES.md](RULES.md) was stricter, so it now has an exception
  for this use only: read new log lines for trade
  whispers only, show information only, never act in the game, a setting turns it off,
  and nothing leaves the PC except the normal price lookup.
- **Never:** reading the Currency Exchange window from the screen on its own, typing
  replies, inviting players or clicking for them. Those would be screen reading as a
  trigger or macros. A "reply" button that types `/invite` would be a separate macro
  decision.

### How other tools approach it

- PoE1 tools such as MercuryTrade showed incoming trade whispers from the game log with
  quick-reply buttons. In PoE2, price check overlays (Exiled Exchange 2, PoE Overlay) show
  prices on a key press. PoE Overlay also offers in-game buying. We found none that warns
  when a listing is under today's market. Learn from behaviour only (clean-room rules).

## Part 3: Optional AI

### What the owner asked for, in our words

- A **yes or no helper** for decisions (LAYA): first find what it is good for.
- **An AI co-player:** chat, design builds, check the numbers, and compare builds and
  choices. It works with the provider the player already uses, not only Claude.
- Off until the player turns it on. No default provider.

### Two ways in

| Way | What the player needs | Cost | Work for us |
|---|---|---|---|
| **A. OpenExile as an MCP server** | An AI app that supports MCP: Claude Desktop or Claude Code, OpenAI's Codex, opencode, pi (owner confirmed, 2026-12-16), and others | The player's existing plan with that app | Small: a few read-only tools, one setup page per app |
| **B. Chat inside OpenExile** | An API key from the chosen provider | Pay per use, to the provider | Medium: chat window, tool loop, key storage, two provider adapters |

Not proposed: a hosted AI paid by us. It costs money every month and needs a server.

### Providers for in-app chat

The chat needs two adapters:

1. **Anthropic Messages API:** Claude.
2. **OpenAI-compatible chat API with tool calls:** OpenAI, DeepSeek, OpenRouter (many
   models behind one key), and local models through Ollama or LM Studio (free, private,
   weaker at tool use).

When the player turns AI on in Settings, they pick a provider. Then they paste a key or,
for a local model, its address, and pick a model from the provider's list. Each provider
card links to that provider's prices and data policy. Data rules differ by provider and
country, so the card says where requests go. Provider and model names are not
hard-coded beyond a starter list, because they change often.

Cost example, Claude on 2026-12-16, for one build question of about 20k tokens in and
1.5k out: Haiku 5.5 about $0.003, Sonnet 5.5 about $0.06, Opus 5.5 about $0.11. Other
providers differ. The chat shows its running cost when the provider reports token
counts.

### Tools the AI gets (the same for A and B)

- `prices`: current price and history for an item or currency (from our cache).
- `copied_item`: the last item the player copied with F7 or F10.
- `price_check`: the overlay price check for that item, under its one-press limits.
  The AI can only ask, and the player confirms with a click.
- `load_build`: a Path of Building code or link the player pastes.
- `calc_build`, `compare_builds`, `try_item`: Path of Building numbers.
- `search_regex`: make a waystone or vendor search with our builders.

Every tool is read-only towards the game. None presses keys or clicks.

### Build maths: Path of Building PoE2

- [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)
  is open source (MIT; game data belongs to GGG), written in Lua, and kept up to date
  with the game.
- It can run without its window. The MIT project
  [pob-mcp](https://github.com/juddisjudd/pob-mcp) does this for PoE2 builds: it runs
  PoB's own Lua with LuaJIT and asks it for stats. We would do the same from Rust,
  shipping LuaJIT and a pinned PoB version as an optional download.
- This also serves the 1.0 items "PoB import" and "compare item".
- "Simulate" means PoB's numbers (DPS, life, resistances, effective HP) before and after
  a change. PoB does not simulate fights.

### LAYA: research first

What it is, as far as we can tell: [LAYA](https://www.eesel.ai/blog/laya-ai) is an open
decision model from Convai Innovations (Apache 2.0, about 421 million parameters, runs in
Python). It reads a text "state" plus typed questions and returns a choice, a score or a
yes or no with a probability. It does not know the game, and it needs the numbers worked
out first.

Places to test it, once the economy data and PoB engine exist:

- **Loot triage:** "Is this rare worth a price check?" from the copied item text. Labels
  come from the price checks the player already did.
- **Build fit:** "Does this item fit my build?" from the item and the build summary.
- **Flip or hold:** "Is this currency likely up tomorrow?" from the price history. A
  plain statistics rule probably beats it here, and the trial checks that.

Each trial: label about 50 real cases, compare LAYA with a plain rule, and keep LAYA only
if it wins. It would be an optional download of about 1 GB (estimate), and it runs on the
PC, sending nothing.

### API keys and privacy

- Keys live in Windows Credential Manager (Rust `keyring` crate). They are never stored
  in `settings.json` or logs, and are only sent to the chosen provider, from the Rust
  side.
- Turning AI on shows what can be sent: the chat, items and builds the player shares, and
  prices. Never files, the screen or logs on its own.
- Character and account names are removed from items and builds before sending.
- A **Remove key** button, and each provider's spending-limit page linked.

### Checked against RULES.md and GGG's policy

- The AI never starts a game action, so the macro rules are untouched. The clipboard and
  screen stay "once per manual key press". The AI only sees the item the player already
  copied, and a trade request needs the player's click.
- No game memory or files.
- Commercial use: OpenExile sells no AI. Players pay their provider directly. No paid
  tier.
- GGG's developer docs say nothing about AI tools (read 2026-12-16). Read again before
  building.

## Part 4: Player helpers (temple, exchange routes, inventory, listing price)

Asked by the owner on 2026-12-16 as a to-do list. This part is a feasibility study:
nothing is built or decided yet. Sources were read on 2026-12-16; the game changes these
systems between patches, so every rule below must be checked in the game by the owner.

### At a glance

| Idea | Can we do it? | Allowed by GGG's rules? | Effort |
|---|---|---|---|
| **4a** Temple Console planner and "where do I place this card" | Yes | Yes, when the player enters the board by hand. Reading the board from the screen is only allowed once per key press | Medium, plus keeping the room rules current each patch |
| **4b** Currency Exchange route check (direct vs through a third currency) | Yes | Yes. It uses GGG's own public, documented exchange data | Small: the app already downloads this data for the economy page |
| **4c** Sync inventory and stash into the app | Not as asked | GGG's stash API is Path of Exile 1 only, and GGG is not accepting new apps. Logging in with the website cookie is not allowed by our rules | Small for the allowed parts below |
| **4d** React when "Set Item Price" opens and suggest a price | Not automatically | No: watching the screen and reacting to it is screen reading as a trigger. A key press that suggests a price is allowed | Small, on top of the price check |
| **4e** Prices on the Runeshape Combinations menu | Yes, by hotkey | Yes with one screenshot per key press; not by watching the screen | Medium: first screen text reading in the app |
| **4f** Ritual Favours: highlight the valuable item | Yes: price on hover now, watch list, grid highlight by hotkey later | Yes, by key press; not by watching the screen | Small for the first two, large for grid highlight |

### 4a. Temple Console helper

**What the content is.** The Temple of Atziri (from 0.4, Fate of the Vaal) is built on
the Temple Console: a diamond-shaped grid where the player places room and path cards.
Each run hands out a few Room Cards (guides say six). Paths must connect to existing
paths; named rooms go next to a path or next to a room they upgrade. Rooms gain tiers from
the right neighbours (for example a Guardhouse/Garrison is upgraded by a Commander's
Chamber or Depot/Armoury next to it, Bronzeworks/Smithy by a Workshop/Golem Works), some
need a Dynamo/Generator in range, and some pairs are not allowed. Ending a run
"destabilises" the temple and removes some rooms at random. Room names changed between
patches (the owner's screenshot shows Path, Bronzeworks, Dynamo, Altar of Sacrifice and
Guardhouse, while launch guides use Garrison, Smithy and Generator), so our rules must
come from the current game, not old guides.

**What we would build.**

1. **Planner page:** the grid, a palette of rooms and paths, and each room's tier shown
   live from its neighbours. Goal presets from guides, written in our own words:
   currency and rarity, experience, boss and Atziri rush, balanced.
2. **"Place my cards":** the player marks the current board and the cards in hand. The
   app tries every legal spot for each card and ranks them by the chosen goal: tier
   gains, rooms that unlock, generator coverage, and how much a room is at risk from
   destabilisation. It shows the top 3 with the reason in plain words.
3. **Rules file:** rooms, upgrade neighbours, ranges and forbidden pairs in one data file
   per patch, so a rule change is a data edit, not a code change. Filled from the wiki,
   guides and videos, then checked by the owner in the game.

**AI or not.** The rules are exact and the board is small, so a plain search gives the
right answer every time and runs offline. An AI would guess and could be wrong. Our
recommendation: no AI in the solver. With the optional AI from Part 3, an "explain this
layout" button can send the board and the ranked options to the player's chosen AI.

**Reading the board.** Entering the board by hand takes about a minute per run, which may
be too slow. GGG allows reading the screen once per manual key press, so a later step
could be one hotkey that takes one screenshot of the Temple Console and recognises the
room icons on the grid. Never on its own, never repeated. This is harder (the grid is
drawn at an angle, and icons differ by tier) and should come only after the planner
proves useful.

**Other tools.** A free web planner exists (the "PoE2 Temple Planner" on
poe2temple.blog, not open source as far as we can tell). Under the clean-room rules we can
learn what it does, but not copy its layouts, texts or presets. A simple first step is a
link to it from our guides page.

**Rules check.** Manual entry: no game data read at all. Screenshot hotkey: fits "screen
read once per manual key press" in [RULES.md](RULES.md). The app never places rooms in the
game.

### 4b. Currency Exchange route check

**The owner's example.** Selling 1 Divine Orb: going straight to Exalted Orbs might give
25, while going Divine to Chaos and Chaos to Exalted might give 3 x 7 = 21. The direct
route earns 4 more Exalted Orbs. Sometimes it is the other way round, and then the detour
wins.

**Data we already have.** GGG's public currency exchange endpoint (no login, documented)
gives, for every currency pair traded in the last finished hour, how much of each side
changed hands and the lowest and highest ratio. The economy page (E1) already downloads
it, so this feature needs no new source. poe2scout's currency pair history is a second
source for the trend.

**What we would build.**

- A small **"Exchange check"** panel (page and overlay): "I have [1] [Divine Orb], I want
  [Exalted Orb]".
- It shows the direct rate and the best route through one other currency (Chaos,
  Exalted, Divine, Annulment and the other common ones), each with its traded volume.
- One line verdict, for example: "Direct gives about 25 ex. Through Chaos gives about 21
  ex. Trade directly: +4 ex (19%)."
- A box to **type the ratio the game shows you right now.** The app then says how that
  offer compares with the last hour, and whether a detour beats it.

**Limits to show to the player.**

- The data is up to an hour old, not the live order book. A small edge can be gone by
  the time you trade, so the panel only calls a route better when the gap is larger than
  the hour's spread between lowest and highest ratio.
- Each extra step is another order: more gold fees, more waiting for fills, and thin
  pairs may not fill at all. Routes through pairs with little volume are hidden.
- It never places orders. The player trades by hand.

**Reading the in-game ratio.** Like 4a, a later hotkey could read the ratio from the open
exchange window with one screenshot per press. Typing the number is the first step.

**Rules check.** Public documented GGG data, our existing cache and rate limits, no
game input. Allowed.

### 4c. Syncing inventory and stash

**Short answer: not the way PoE1 tools do it.**

- GGG's account API has stash tabs only for Path of Exile 1. For PoE2 characters it gives
  equipment, jewels, skills and passives, but not the inventory or stash (developer
  reference, read 2026-12-16).
- Every account API needs an OAuth app registered with GGG, and the developer page says
  GGG is "currently unable to process new applications".
- Some tools ask for the website session cookie (POESESSID) and read the website's
  internal stash pages. GGG warns players never to share that cookie, and it uses
  undocumented endpoints, which [RULES.md](RULES.md) forbids. We will not do this.
- Reading game memory or files is forbidden.

**What is possible.**

1. **"My listings":** items in a merchant tab or a public premium tab are on the trade
   site under the player's account name. One button (one manual search and fetch, the
   same limits as the price check) lists them with today's market price beside each, and
   flags the ones listed under market. This is the useful core of "sync", for selling.
2. **"Keep this item":** a key press on a hovered item (Ctrl+C, once per press) saves it
   to a list in the app, for comparing gear or planning a craft.
3. **Character gear, later:** if GGG opens OAuth applications again, ask for
   `account:characters` (read-only) to load equipped gear and skills. We would apply then.

### 4d. Suggesting a price when "Set Item Price" opens

**Can the app notice the dialog by itself?** Only by watching the screen all the time.
GGG's rules say screen reading may happen once per manual key press, and reading the
screen is not an allowed trigger. So the app must not open the price suggestion just
because the dialog appeared. The same goes for typing the price into the box for you:
that is game input, a macro, and needs its own decision.

**What is allowed and almost as fast.** With the dialog open, hover the item (or hover it
in the stash just before listing) and press the price check key. One clipboard read,
one search and fetch. The price check then adds a **"List at"** line:

- A suggested price from comparable listings: just under the cheapest listings that look
  like real offers, ignoring obvious outliers and price fixers, rounded the way players
  price (whole Divine Orbs, or Exalted Orbs below 1 Divine).
- Shown in the currency the player usually picks in the dropdown (a setting), with the
  other currency beside it.
- A "low confidence" note when there are few similar listings.
- Then the player types it in. Merchant tab listings cannot be changed for a while after
  listing, so a clear confidence note matters.

This builds directly on the price check in the "Build economy view and price check"
work (E4 and the Awakened PoE Trade parity steps), so it should be done there, after its
modifier and filter step, not as separate code.

**Rules check.** One key press, one clipboard read, one search and fetch: the decided
price check limits. Allowed.

### 4e. Prices on the Runeshape Combinations menu

Asked by the owner on 2026-12-16 with a screenshot. The in-game "Runeshape Combinations"
window lists rewards such as "3x Greater Orb of Augmentation", "1x Uncut Spirit Gem
(Level 19)", "1x Lesser Jeweller's Orb", "3x Regal Orb" and "2x Exalted Orb". The player
wants each reward's value next to it, to pick the best one.

**Can the app notice the window by itself?** No, for the same reason as 4d: watching the
screen is not an allowed trigger. The window shows no item to copy with Ctrl+C.

**What is allowed.**

1. **Hotkey (main option):** with the window open, one key press takes one screenshot of
   the game, reads the reward lines with Windows' built-in text recognition (the lines
   are plain, large text), and shows an overlay list: each reward, its quantity times the
   poe2scout or exchange price, and the best one marked. Nothing is read again until the
   next press. This is "screen read once per manual key press" in [RULES.md](RULES.md),
   the first screenshot feature in the app, so it needs the owner's go-ahead (same
   question as H5).
2. **Without screen reading:** an in-app or overlay list where the player types or picks
   the rewards from a search box. Slower, but needs no new rule.

Prices come from the economy data the app already has (currency and gems). Items with no
market price show "no price" instead of a guess. Where this window comes from (which
mechanic, how often it appears) is to be confirmed by the owner in the game.

**Rules check.** One screenshot per key press, information only, no game input.

### 4f. Ritual Favours: spot the valuable item

Asked by the owner on 2026-12-16 with a screenshot of the **Favours** window (Ritual:
Tribute, reroll, defer, "Offer Tribute to the King"). He wants the app to highlight a
special item there and to know the mechanic's best deals.

**How Favours work (guides read 2026-12-16; check in game).**

- Tribute comes from killing the revived monsters at Ritual altars on a map. Unspent
  Tribute is lost when you leave the map, so it must be spent or offered to the King.
- Each Favour has a Tribute price. You can **buy** it, **defer** it (pay a fee of roughly
  10 to 15% so it comes back cheaper in a later Ritual; it must be deferred again each
  time or its price climbs back), **reroll** the whole offer (about 1,000 Tribute; one free
  reroll per Ritual map, cheaper with tablets and atlas passives), or offer leftover
  Tribute towards **An Audience with the King**, the item that opens the King in the Mists
  fight.
- Since 0.5, normal altars offer only Uniques and Omens (the currency filler was removed).
  The full offer only appears after every altar on the map is done.

**What the best deals are, in our own words.**

- The chase rewards are the Ritual-only Omens: guides name Omen of Dextral and Sinistral
  Annulment, Dextral Erasure and Whittling. Their market price changes through the league,
  so the app should rank by today's price, not a fixed list.
- Most Uniques offered are cheap. A few are worth a lot; that is exactly what a price
  check tells apart.
- Common advice: finish all altars first; defer only the valuable items you cannot afford
  yet; reroll after deferring; keep about 1,000 to 1,500 Tribute for the last page; then
  buy cheap useful Favours and offer the rest to the King. Audience with the King itself
  is tradeable and has a market price.
- The useful number is **value per Tribute**: market price divided by Tribute cost, so the
  player buys the item that gives the most currency for the Tribute they have.

**What the app can do, under the rules.**

1. **Price check on hover (works with today's rules):** Favours are real items, so hovering
   one and pressing the price check key should copy it like any item (to confirm in game).
   The price check would then add a **Ritual line**: the poe2scout price, and, if the player
   types the Tribute cost, the value per Tribute.
2. **Ritual watch list (no screen reading):** an app page listing every Ritual Omen and the
   Ritual-only Uniques with today's price, sorted, with a "worth deferring" mark above a
   price the player sets. The player glances at it before deciding. Highlights come from
   our price data, so they stay correct when the market moves.
3. **Highlight on the grid (hotkey, later):** one key press takes one screenshot of the
   Favours window, finds the item icons on the grid, matches them against known Omen and
   Unique art, and draws a frame on the overlay around the valuable ones with their price.
   Never by watching the screen; nothing is read again until the next press. This is the
   hardest option (icon matching, many item pictures, resolution and UI scale) and belongs
   in the same screenshot-hotkey step as 4a, 4b and 4e, after the owner's go-ahead.

**Rules check.** Options 1 and 2 need no new rule. Option 3 is one screenshot per key
press, information only. The app never buys, defers or rerolls for the player.

### Suggested order

Owner (2026-12-16): build in this order, one at a time, each in its own thread, starting
with the exchange route check (H1).

| Step | What | Depends on |
|---|---|---|
| **H1** | Exchange check panel with typed ratio (4b) | E1 data, already built |
| **H2** | "List at" suggestion in the price check (4d) | Price check parity work |
| **H3** | "My listings" with market price (4c.1) | Price check search and fetch |
| **H4** | Temple planner and "place my cards" (4a) | Room rules checked by the owner |
| **H4b** | Ritual line in the price check and Ritual watch list (4f) | Price check, economy data |
| **H5** | Screenshot hotkeys: temple board, exchange ratio, Runeshape rewards (4e), Favours highlight (4f) | H1 and H4 proven useful; a decision on screen reading by key press |


## Part 5: Crafting simulator

Asked by the owner on 2026-12-17: a crafting helper and simulator in the app, like
[Craft of Exile](https://www.craftofexile.com/?game=poe2), that helps players craft their
gear. The owner also asked whether LAYA or the optional AI fits here.

### What it does (first version, C1)

- Pick an item class, a base and an item level. The page lists every prefix and suffix
  that base can roll at that level, with its tiers, and how often each family comes up.
- Mark what you want: a family at a tier or better ("T2 or better life").
- Use currency on a pretend item: Transmutation, Augmentation, Regal, Alchemy, Exalted,
  Chaos, Annulment, Fracturing, each with Greater and Perfect grades where they exist, and
  the crafting omens (Sinistral and Dextral Exaltation, Coronation, Annulment, Erasure;
  Greater and Homogenising Exaltation; Homogenising Coronation; Whittling).
- Next to each orb: the chance to gain a wanted modifier, the chance to lose one, and the
  best next step. Odds are exact where the list of results is small, and estimated from
  4000 simulated tries for Alchemy and Greater Exaltation. Undo and a list of steps.
- Plain maths, no AI. Nothing is read from or sent to the game, so the macro rules do not
  apply.
- Round 2 (same PR, 2026-12-17): essences (the player picks the modifier the essence
  names, because the essence list is not in RePoE's PoE2 export), Abyssal bones with a
  hidden desecrated modifier and a reveal of three options, the Crystallisation, Necromancy, Abyssal Echoes, lord and Light omens, and
  starting from a real item pasted from an advanced copy (Ctrl+Alt+C).
- Bones corrected (2026-12-24): the three options also hold the base's ordinary modifiers,
  so bones work below item level 65 and on armour prefixes, and the lord Omens are refused
  on anything but weapons and jewellery. No source says how often ordinary and lord
  modifiers come up, so the simulator gives no odds for what a bone brings: it says "not
  known", unless a wanted option is certain or impossible, and shows an example draw. A
  plan with such a bone is not counted. Sources: [ABYSS-TEST.md](ABYSS-TEST.md).
- Not yet: Divine and Vaal, catalysts, Omen of Putrefaction, essence-only modifiers, and
  multi-step plans ("cheapest way to this item").

### Data: the pools are fine, the weights are the problem

- **Pools, tiers, item levels, text:** the RePoE PoE2 export we already use for the
  search builders (`mods_by_base`, `mods`, `base_items`). `npm run craft-data` turns it
  into `src/data/craft-data.json` (about 550 KB, loaded only when the page opens). Same
  notice and accepted risk as the regex data. Game version 1.0.1.2.2 on 2026-12-24.
  Saved items and plans name modifiers by id, so a data update cannot mix them up.
- **Weights are not in the game files.** RePoE's PoE2 spawn weights are only 1 (can roll)
  or 0 (cannot); GGG keeps the real ones on its servers. Every weight players use is a
  community estimate: counted from mass crafting and recombinator results in Early Access,
  and from trade listings since (conquestcapped "Mod Weights and Tiers Explained", read
  2026-12-17). Desecrated mods have no published weights at all.
- Who has estimates: Craft of Exile and poe2db. Neither publishes them under a licence.
  [pyoe2-craftpath](https://docs.rs/crate/pyoe2-craftpath) (MIT) uses Craft of Exile's
  weights with their permission; POE2 How To Craft (AGPL) uses poe2db's. Our clean-room
  rules say we do not copy another tool's data without permission.
- Until there is a source we may use, `src/data/craft-weights.json` is empty and every tier
  counts as equally likely. The page says so in a warning. This makes top tiers look far
  more common than they are, so the odds are for comparing orbs, not exact.
- Owner's choice (2026-12-17): ask Craft of Exile for permission; the owner talks to them.
  If they say no, we remake the weights ourselves.
- Built so either way plugs in (round 3, 2026-12-17): `src/craft/weights.ts` and a
  Weights section on the page. Sources: shipped files in `src/data/craft-weights.json`
  (`sources[]`: id, name, credit, url, weights by mod id, fallback; empty for now),
  "Counted on this PC", and "Equal". The player picks one.
- Our own weights ("remake"): switch on "Record real crafts", use an orb in the game and
  pick what it gave. Each record stores the item before, the orb and the result. Weights are
  estimated from all records with the Luce choice model (each roll picks from the
  candidates the engine works out, with chance w / sum of w), solved by the
  minorise-maximise update, with a small pull towards equal. Records can be copied as a
  file and added from others; collected records can become a shipped "OpenExile community"
  source. Tested: 1500 simulated records recover a 10x weight within the expected range.

### LAYA or the AI assistant?

- **LAYA: no.** Crafting odds are exact maths over pools and weights. A yes or no model
  would only guess at numbers we can work out, and it would need the same weights to learn
  from. It stays a research item for Part 3's trials.
- **The optional AI: yes, as a planner on top of the engine.** The engine becomes MCP
  tools (Part 3, way A): `craft_pool` (what can roll on a base), `craft_odds` (chance of
  each orb from an item state) and `craft_simulate` (run a step list many times: average
  cost and hit rate). The player asks "how do I make a 3-res, high-life body armour for
  under 5 divines?"; the AI proposes a plan and the engine checks every number, so the AI
  never invents odds. Off by default, the player's own provider, as in Part 3.

### Steps

| Step | What | Done when |
|---|---|---|
| **C1** Simulator | Pools, wants, orbs, omens, odds, undo (this PR) | The owner checks the rules list on the page in the game |
| **C2** Weights | Swappable sources and recorded crafts (done in PR 32); Craft of Exile's file if they agree, else a community file from records | Odds for 3 common crafts match real counts within a few percent |
| **C3** More crafting | Essences, desecration and its omens, start from a copied item (done in PR 32); catalysts, Divine and Vaal (to do) | The owner's own crafts can all be replayed |
| **C4** Plans | Run a step list many times: hit rate, average orbs (done in PR 32, 1000 tries, steps repeat once, until a wanted mod, or until done); cost in exalts from the economy prices (to do) | A plan's cost is close to the owner's real attempts |
| **C5** AI planner | MCP tools above (needs A1); `find_modifiers` and `craft_odds` for the next step done 2026-12-24, whole plans to do | The owner asks an AI for a plan and the numbers come from the engine |

## Phases after 0.1

| Phase | Goal | Done when |
|---|---|---|
| **E1** Price client | Rust client for poe2scout and the GGG currency exchange, with cache and User-Agent | Unit tests, and the owner's PC shows the real rate-limit headers |
| **E2** Economy page, currency | Currency list and charts for the current league | The owner checks numbers against the in-game exchange |
| **E3** Items | Uniques and other categories, search, 24 h and 7 d change | The owner tests in the live league |
| **E4** Price check | Overlay price check with search and fetch (Part 2) | The owner's in-game test |
| **E5** Economy in other 0.2 features | Economy overlay, heatmap, top 50 investments | Per the 0.2 plan |
| **E6** Trading helper | Hotkey helper panel and whisper pop-up (Part 2b) | The owner uses it for a few real trades |
| **A1** MCP tools | `prices` (done 2026-12-24 as `item_prices`, saved prices only), `copied_item`, `search_regex` for MCP apps | The owner asks Claude Desktop and one other app about a copied item |
| **A2** PoB engine | Headless PoB PoE2 runs a pasted build (shared with 1.0 PoB import) | Numbers match the PoB app for 3 builds |
| **A3** Build tools | `load_build`, `calc_build`, `compare_builds`, `try_item` | "Is this item an upgrade?" answered with PoB numbers |
| **A4** In-app chat | Provider picker, both adapters, keys in Credential Manager, cost shown | The owner uses it with two providers next to the game |
| **A5** LAYA trials | The three trials above | Keep only what beats the plain rule |
| **H1-H5** Player helpers | Part 4: exchange check, "List at", my listings, temple planner, screenshot hotkeys, Runeshape prices, Ritual Favours | Each one tested by the owner in the game |

E1 to E5 fit in 0.2. A1 can start after E1. A2 goes with the 1.0 PoB work.

## Screens needed (design is for the UI thread)

- Exchange check panel, temple planner grid, "My listings" list (Part 4).

- Economy: list page, currency or item page with chart.
- Price check panel in the overlay.
- Trading helper panel (Part 2b): price, trend, volume, verdict; and the whisper pop-up.
- AI settings: turn on, pick a provider, key or local address, model, what is sent,
  remove key, optional downloads (PoB engine, LAYA), MCP setup steps per app.
- Chat panel, with tool results such as a chart or a PoB stat table inline.
- Build compare view: before and after stats.

## Open questions

- Part 4: build our own temple planner, or link to an existing one first?
- Part 4: allow screenshot hotkeys (one screenshot per key press) for the temple board
  and the exchange ratio, or stay with typed input?
- Part 4: "List at" suggestion only, or also a macro that types the price? (Plan:
  suggestion only.)

- Trading helper: show a verdict line, or only the numbers? (Plan: verdict with its
  reason.)

- Does poe2scout's author agree to many players calling the API? (The owner may want
  to ask.)
- The GGG currency exchange rate limits, read from the owner's PC.
