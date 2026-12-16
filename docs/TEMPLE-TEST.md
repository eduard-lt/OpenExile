# Temple planner test

For the **Temple planner** page. Nothing here touches the game: you copy the board by
hand and place the cards yourself. The main job of this test is to check the room rules
against the game, because guides disagree.

Write down anything that looks wrong, with a screenshot of the game and of the page.

## 1. Copy a board

- [ ] Open **Temple planner** (In game group). A 9 by 9 diamond shows, with the Entrance
      at the lower edge.
- [ ] Open the Temple Console in the game. Is it 9 by 9? Where is the Entrance? Move the
      Entrance on the page to the same tile (pick **Entrance**, click the tile).
- [ ] Mark tiles that are not part of your board with **Not on the board**.
- [ ] Draw your Paths and rooms. Each room shows its tier in the corner. Do the tiers
      match the game (the room name in the game changes with the tier)? Note every room
      where they differ.
- [ ] Close and reopen the app: the board is still there.

## 2. Plan your cards

- [ ] Add the Room Cards you hold (the names are the ones on the cards).
- [ ] Pick a goal. **Where to place them** lists the cards in order with a tile and a
      reason; the numbers on the board show the tiles.
- [ ] Are the green tiles the same tiles the game lets you place on? Note any that differ.
- [ ] Place the cards in the game as suggested. Do the tiers in the game match what the
      reasons promised?
- [ ] **I placed them** puts them on the board and empties the hand.

## 3. Rules to check

Each line of **Rules to check in the game** at the bottom of the page: right, wrong, or
not seen. A wrong rule is a one-line fix in `src/temple/rules.ts`.

## Result

Note the date, the league, your Temple Atlas passives, and the rules you checked.
