# Rules OpenExile must follow

Source: [GGG developer docs](https://www.pathofexile.com/developer/docs), read on
2026-11-29. Read them again before each release.

## Game rules

- **Macros** are started by the user by hand. No timers, file changes or screen reading
  as triggers.
- Each macro has one fixed function. It does not cycle between actions.
- One invocation does at most one action that affects the game.
- **Screen and clipboard** are read once per manual key press, and the user knows what
  happens with the data. The same overlay rules cover game logs.
- Never read or change game memory or game files.
- Do not reverse-engineer undocumented GGG endpoints. Price checking with trade site
  endpoints is common among community tools but is not approved; decide on it openly
  before 0.2.
- **Decided (owner, 2026-12-15):** the item trade search may send its search to the
  trade site's search endpoint, as many community tools do. Accepted risk: GGG has not
  approved it and can change or block it. Limits: one request per manual key press,
  never retried or repeated; nothing is sent while the trade site's rate-limit headers
  say to wait; the app names itself in its User-Agent; no login and no cookies. A
  setting turns it off, and then the search only goes inside the link. The stat and
  item lists come from the trade site's data endpoints once per game update, by hand
  (`npm run trade-data`), not while the app runs. Price checking for 0.2 needs its own
  decision.
- **Decided (owner, 2026-12-16):** the 0.2 price check may also use the trade site's
  fetch endpoint for the first listings, under the same limits: one search and one fetch
  per manual key press, never retried; nothing sent while either endpoint's rate-limit
  headers say to wait; User-Agent, no login, no cookies; a setting turns it off. See
  [ROADMAP-ECONOMY-AI.md](ROADMAP-ECONOMY-AI.md).
- **Decided (owner, 2026-12-16):** the price check gets the features of Awakened PoE
  Trade and Exiled Exchange 2, starting with turning modifiers on and off before
  searching. In the price check window, each click on Search is a manual action like a
  key press: one search and one fetch, never retried, under the same limits. Changing
  a modifier or filter sends nothing by itself. Open on trade site only opens a link.
- **Decided (owner, 2026-12-16):** the trading helper may follow the game log
  (`Client.txt`) to show a pop-up when a trade whisper arrives. Exception to "logs read
  once per key press", for this use only: only new lines are read, only trade whispers
  are used, the pop-up shows information and never acts in the game, a setting turns it
  off, and nothing from the log leaves the PC except the normal price lookup for that
  item. Replying, inviting or trading for the player stays a separate macro decision.
- **My listings (owner's to-do list, 2026-12-16; roadmap Part 4c):** the My listings
  page searches the trade site for the player's own account name, under the price check
  limits: each click on Load or Refresh is one search and one fetch, each "Show 10 more"
  is one fetch, each "Check price" is one price check; never retried, never on a timer,
  nothing sent while the rate-limit headers say to wait. The account name is typed by
  the player and sent only in that search. No login, no cookies, no stash access.
- **Decided (owner, 2026-12-16): screen reading by key press.** A helper may take one
  picture of the game when the player presses its key, read the text on it with Windows'
  built-in text recognition, and show information in the overlay. Limits: one picture per
  manual key press, never on a timer and never by watching the screen; the picture stays
  in memory for that one reading and is never saved or sent; nothing is sent to the game;
  our own overlay is hidden for the picture. First use: Runeshape reward prices (roadmap
  Part 4e); second: the Ritual Favours highlight (4f), which also draws frames over the
  game for two minutes after the press; third: the Temple Console (owner, 2026-12-24),
  where the board, Room Cards and Medallions are also told apart by their icons.
- GGG does not allow its intellectual property to generate commercial revenue. Donations
  stay optional and unlock nothing.
- Show this notice in a visible place: "This product isn't affiliated with or endorsed by
  Grinding Gear Games in any way."
- Do not use GGG logos or present the app as official.

## Data rules

- poe2scout's public API and GGG's currency exchange history (owner, 2026-12-16): asked
  only while a page that shows prices is open, never on a timer; answers cached on the PC
  (at least 15 minutes for lists, an hour for history); our own cap of 30 poe2scout
  requests a minute; stop asking a source while its 429 or rate-limit headers say to
  wait; an identifiable User-Agent; credit both sources next to the prices.
- **Build files (proposed 2026-12-17, build tracker; owner to confirm):** guide pages on
  Mobalytics and Maxroll are never fetched by the app (Mobalytics' terms forbid robots and
  data mining). The player downloads the guide's Build Planner file and gives it to the app.
  The app reads `*.build` files from `Documents\My Games\Path of Exile 2\BuildPlanner` only
  when the player clicks "Look in the game's folder", and writes there only when the player
  clicks "Show in the game", never replacing another file. That folder is where GGG's
  developer docs tell third-party tools to put builds; it holds no game files.
- **Build share links (proposed 2026-12-18, build lab; owner to confirm):** the app downloads
  a build code only from a link the player pastes, one request per paste, from the same
  address Path of Building itself uses for that site: pobb.in, pob.codes, Maxroll's
  Path of Building links (`maxroll.gg/poe2/pob/...`) and poe2db. No other pages on those
  sites are read, nothing is uploaded, and poe.ninja build links are not fetched (poe.ninja
  asks other apps not to use its internal endpoints). Builds stay on the PC in the app data
  folder.
- **Local AI connection (proposed 2026-12-18, build lab step 4; owner to confirm):** off by
  default. When the player turns it on, OpenExile listens on 127.0.0.1 only, asks for a
  secret token, and refuses web pages (any Origin header) and foreign Host names. The tools
  read builds and try changes in Path of Building; the only writes are creating a build and
  adding a version (on a new branch by default). They never delete and never touch the game,
  the screen or the clipboard. The only one that leads to a request is the trade search, and
  only when the player clicks Search. What the AI app does with the replies is up to the AI
  app the player chose.
  Since 2026-12-24 (proposed too) the AI can also read the mechanics facts, what the player
  ticked on the Mechanics tabs, the Temple board and the crafting simulator's item, and
  change none of them. Prices come only from what is already saved on the PC, with their
  age: an AI never causes a price request. Personal notes are not shared.
- From poe.ninja, use only the [documented economy endpoints](https://poe.ninja/docs/api).
  Cache results and send an identifiable app User-Agent.

## Clean-room rules

OpenExile is written from scratch.

- Using another app to learn what a feature does is fine. Describe the behavior in our
  own words and design from that.
- No decompiling.
- No copying another closed tool's code, name, artwork, layout, texts, guides or presets.
