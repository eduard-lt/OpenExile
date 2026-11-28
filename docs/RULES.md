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
- GGG does not allow its intellectual property to generate commercial revenue. Donations
  stay optional and unlock nothing.
- Show this notice in a visible place: "This product isn't affiliated with or endorsed by
  Grinding Gear Games in any way."
- Do not use GGG logos or present the app as official.

## Data rules

- From poe.ninja, use only the [documented economy endpoints](https://poe.ninja/docs/api).
  Cache results and send an identifiable app User-Agent.

## Clean-room rules

OpenExile is written from scratch.

- Using another app to learn what a feature does is fine. Describe the behavior in our
  own words and design from that.
- No decompiling.
- No copying another closed tool's code, name, artwork, layout, texts, guides or presets.
