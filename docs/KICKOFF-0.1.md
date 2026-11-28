# Prompt to start 0.1

Open a new session in the OpenExile folder and paste this:

```text
We are starting OpenExile 0.1. Read CLAUDE.md, docs/PLAN.md and docs/RULES.md first.

Do only step 1 of the 0.1 build order, the overlay test (go or no-go):
1. Check the tools Tauri 2 needs on this PC (Rust, MSVC build tools, WebView2, Node)
   and tell me what is missing before installing anything.
2. Set up a Tauri 2 + Vue 3 + TypeScript project in this repo without overwriting the
   existing documents.
3. Build the smallest test: a transparent always-on-top overlay over the PoE2 window
   that lets clicks pass through, and one global hotkey that shows or hides it. On a
   second hotkey pressed over an item, send one copy command, read the clipboard once
   and show the item text in the overlay. Put the previous clipboard content back.
4. Give me a short checklist to test it in the game (windowed fullscreen), including
   focus, click-through, multiple monitors and display scaling.

Done means: it builds, I have tested it in game, and the result (works, or what fails)
is written in docs/PLAN.md. Do not start the app shell or other features.
Work on a branch and ask before pushing.
```
