# Contributing

Thanks for helping. OpenExile is free for every player, and it stays that way.

## Before you start

1. Read [docs/RULES.md](docs/RULES.md). A change that could get players banned is not
   accepted, however useful it is.
2. Read [docs/PLAN.md](docs/PLAN.md) for what is planned and why.
3. Open an issue first for anything bigger than a small fix, so we can agree on the
   approach before you spend time on it.

## Setting up

You need Node.js 24, Rust and the
[Tauri 2 prerequisites for Windows](https://tauri.app/start/prerequisites/). The app
builds only on Windows.

```sh
npm ci
npm run tauri dev
```

## Making a change

1. Work on a branch and open a pull request against `main`.
2. Run the tests before you push: `npm test`, and `cargo test` in `src-tauri`. Add tests
   for logic you add where it can be tested without the game.
3. The pull request check builds the installer. You can download it from the check's
   page to try your change.
4. Every pull request is reviewed before it is merged.

## Features that touch the game

For anything that sends input to the game, reads the screen, the clipboard or a log, or
uses outside data:

- Say in the pull request how it follows [docs/RULES.md](docs/RULES.md): what starts it,
  and that one key press (or wheel notch) does at most one thing in the game.
- Add a short checklist in `docs/` so it can be tested in the real game, and say what
  you could and could not test yourself. Do not describe in-game behavior as working
  until someone has tested it in the game.

## What we accept

- Only work you wrote, or code under a license compatible with GPL-3.0, with its notice
  kept.
- Clean room: you may use other tools to learn what a feature does, but describe it in
  your own words and design from that. No decompiling, and no copying of another closed
  tool's code, name, artwork, layout, texts, guides or presets.
- No GGG logos, and nothing that presents the app as official.
- No paid features, ads or tracking.

## Writing style

Write user-facing text and documents in plain language, short sentences, for players
who are not programmers.
