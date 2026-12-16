# Scroll features test

For stash tab scroll and scroll click (0.1 step 5). Start the app as usual and play in
windowed or windowed fullscreen. Your settings file keeps everything from before; both
scroll features start off.

Write down anything that looks wrong. Screenshots are fine. If your mouse has a
free-spinning wheel mode, note which mouse it is.

## 1. Off by default

- [ ] Open the **Scroll features** page. Both switches are off: stash tab
      scroll shows **Hold Ctrl**, scroll click shows **Hold Ctrl**.
- [ ] In game, open your stash. Hold **Ctrl** and turn the wheel. The game behaves as
      it does without OpenExile (no tab switch, no click from us).

## 2. Stash tab scroll

- [ ] On the Scroll features page, turn on **Stash tab scroll** (Hold Ctrl).
- [ ] In game with the stash open, hold **Ctrl** and turn the wheel down one notch. The
      stash moves exactly one tab to the right. One notch up: one tab to the left.
- [ ] Turn the wheel slowly, notch by notch, over 5 notches. Each notch moves exactly one
      tab; none is skipped and none moves two.
- [ ] Turn it fast. Note whether some notches are skipped. (Notches less than 30 ms
      apart are skipped on purpose; a normal quick turn should mostly count.)
- [ ] With Ctrl held, does the game also do anything else (scroll, zoom)? It should not:
      the notch is kept from the game.
- [ ] Without Ctrl, the wheel works as in the game alone.
- [ ] After letting go of Ctrl, Ctrl is not stuck: walk and click normally, and press
      Ctrl+C on an item (or F7) to check Ctrl still works.
- [ ] Note whether the game shows anything odd from Ctrl being let go and pressed again
      around each arrow key (the app does this so the game gets a plain arrow, not
      Ctrl+arrow).
- [ ] Hold Ctrl and turn the wheel with the mouse outside the game window (second
      monitor or with the game windowed). Nothing happens from us.
- [ ] Alt+Tab to another program, hold Ctrl and scroll there. It works as normal (for
      example, zooms a browser page).
- [ ] Change the key to **Hold Shift**. Shift+wheel switches tabs, Ctrl+wheel no longer
      does.

## 3. Scroll click

- [ ] On the Scroll features page, turn on **Scroll click**. Since stash tab scroll uses Ctrl, scroll click
      gets another key (Shift) by itself. Set stash tab scroll to **Hold Shift** and
      scroll click to **Hold Ctrl**: it saves. Setting both to the same key is refused
      with a message.
- [ ] Turn stash tab scroll off. With the stash and inventory open, put the mouse over an
      item in your inventory, hold **Ctrl** and turn the wheel one notch. The item moves
      to the stash (one Ctrl+click). One notch, one item.
- [ ] Move the mouse over several items one by one, one notch each. Each moves once.
- [ ] Hold Ctrl over one spot and turn the wheel several notches. Each notch is one click
      there; note what the game does with repeated clicks on the same spot.
- [ ] Turn the wheel fast. Note whether some notches are skipped.
- [ ] Without Ctrl, the wheel scrolls as normal and nothing is clicked.
- [ ] With both features on (for example stash tabs on Shift, click on Ctrl), each key
      does only its own feature. Holding both keys gives a click, not a tab switch.
- [ ] Outside the game window or in another program, nothing is clicked.

## 4. Everything else still works

- [ ] F6, F7, F8 and F9 work as before.
- [ ] Turn both features off. The wheel works in game as without OpenExile.
- [ ] Close and start the app again. The scroll settings are kept.
