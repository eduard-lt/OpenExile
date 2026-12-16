# Trading helper test

For the whisper pop-up and the market line under **F10**. Play in windowed or windowed
fullscreen. Back up `%APPDATA%\io.github.eduard-lt.openexile\settings.json` first; your
settings keep everything, and **Show the market price when someone whispers to buy** is on.

Write down anything that looks wrong, with a screenshot of the overlay.

## 1. Without a real buyer (safe, no game input)

Point the helper at a test file, so nobody has to whisper you.

- [ ] On the **Price check** page, under **Trade whispers**, set **Game log** to a test
      file, for example `C:\Users\<you>\Documents\whisper-test.txt` (create it empty
      first). Within two seconds the help text says "Reading …" with that path.
- [ ] Start the game and click into it. In a PowerShell window (not the game), add a
      whisper line:

      ```powershell
      Add-Content "$HOME\Documents\whisper-test.txt" '2026/12/16 20:00:00 1 abc [INFO Client 1] @From TestBuyer: Hi, I would like to buy your Headhunter Leather Belt listed for 1 divine in Standard (stash tab "Sell"; position: left 3, top 5)'
      ```

      Click back into the game. The overlay shows "Trade whisper: TestBuyer wants to buy
      Headhunter Leather Belt.", the item as a label, "Offer 1 div", the stash position,
      the market price with its picture, the day and week change, and a yellow
      "…% under today's market price." Note what it says.
- [ ] Try a currency whisper:
      `… @From TestBuyer: Hi, I'd like to buy your 10 Divine Orb for my 2000 Exalted Orb in Standard.`
      Note the verdict and whether it makes sense.
- [ ] Try a rare: `… @From TestBuyer: Hi, I would like to buy your Gale Coil Sapphire Ring listed for 5 exalted in Standard (stash tab "Sell"; position: left 1, top 1)`.
      The card says poe2scout has no price for it.
- [ ] A line that is not a buy whisper (`… @From TestBuyer: hello`) and an outgoing one
      (`… @To TestBuyer: Hi, I would like to buy your …`) show nothing.
- [ ] Turn **Show the market price…** off, add a whisper line: nothing shows. Turn it back on.
- [ ] Clear **Game log** so it is empty again. With the game running, the help text shows
      the game's own `logs\Client.txt`.

## 2. With a real buyer

- [ ] List a cheap unique or some currency on the trade site. When someone whispers, the
      card shows up. Note how long it took and if the offer and stash position match.
- [ ] If nothing shows, copy the whisper line from `logs\Client.txt` (search for
      `@From`) into your notes, so the wording can be fixed.

## 3. Market line on F10

- [ ] F10 over a **unique**: under the listings, "Market" with the price (in divines once
      it is worth one, the exact amount in ex next to it), the changes, how many are
      listed, and a verdict comparing the cheapest listing.
- [ ] F10 over a **currency** stack: the market price only, no verdict.
- [ ] F10 over a **rare**: no market line.

When done, put your settings file back.
