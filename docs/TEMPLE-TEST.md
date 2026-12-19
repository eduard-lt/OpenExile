# Temple planner test

For the **Temple planner** page. Nothing here touches the game: you copy the board by
hand and place the cards yourself. The main job of this test is to check the room rules
against the game, because guides disagree.

Write down anything that looks wrong, with a screenshot of the game and of the page.

## 1. Copy a board

- [ ] Open **Temple planner** (In game group). The guide is open the first time. Walk
      through it with **Next**; the two video buttons open YouTube in your browser.
      Is anything in the guide wrong for 1.0?
- [ ] A 9 by 9 diamond shows, the Entrance in the lower-left wall and Atziri's door in the
      upper-right wall. Are they on the same tiles as in your Console? If not, move them
      (**Entrance** and **Atziri's door** under Board).
- [ ] Mark tiles that are not part of your board with **Not on the board**.
- [ ] Type a name from a room's tooltip (for example Chamber of Iron) in **Or type a
      name from the game**: it picks the right room. Point at a room on the page: the
      name and "Smithy Tier 2" line should match the game's tooltip.
- [ ] Draw each Path with its shape (crossing, straight ╱, straight ╲). Do they look like
      the game's? Are there corner or T-shaped Path cards too?
- [ ] Draw your Paths and rooms. Each room shows its tier as I, II, III. Do the tiers
      match the game (the room name in the game changes with the tier)? Note every room
      where they differ.
- [ ] Close and reopen the app: the board is still there.

## 2. Plan your cards

- [ ] Add the Room Cards you hold (the names are the ones on the cards).
- [ ] Pick a goal. **Where to place them** lists the cards in order with a tile and a
      reason; the numbers on the board show the tiles.
- [ ] Tiles with a dotted edge are where some card can go. Point at one: it lists which
      of your cards fit there. Does the game agree? Try a card the planner says does not
      fit (for example a Dynamo next to a room): does the game refuse it?
- [ ] Place the cards in the game as suggested. Do the tiers in the game match what the
      reasons promised?
- [ ] **I placed them** puts them on the board and empties the hand.

## 3. Rush to Atziri

- [ ] Mark the Architect where he is this run. Pick the goal **Rush to Atziri**. The
      strip above the board says how many tiles are left to Atziri's door; the road shows
      as lighter tiles.
- [ ] Does the plan lead the road toward the door and put spare rooms to the side?

## 4. Rules to check

Each line of **Rules to check in the game** at the bottom of the page: right, wrong, or
not seen. A wrong rule is a one-line fix in `src/temple/rules.ts`.

## Result

Note the date, the league, your Temple Atlas passives, and the rules you checked.
