# Temple planner checks

Use a copy of the console. The planner makes no changes in the game.

## Copy and inspect

- [ ] Start with **Board**. Place the Entrance and Atziri’s door to match the console. Use **Hide tile** again to restore a hidden tile.
- [ ] Copy a crossing, both straights, four bends and four forks. Check the direction of every opening against the corresponding card.
- [ ] Search for Chamber of Iron and choose Bronzeworks. Place a Dynamo and Bronzeworks on opposite sides of a crossing. Check for Tier II, 10% construct effectiveness and 30% more chest rarity.
- [ ] Replace the crossing with a bend facing away from the Smithy. Check that the Smithy loses power. Inspect a room to set its tier, then switch back to Automatic.
- [ ] Check that Flesh Surgeon matches the highest neighbouring Synthflesh Lab and Thaumaturge matches the neighbouring Sacrificial Chamber.
- [ ] Reload and verify the layout, exact path orientations and tier overrides.

## Plan cards

- [ ] Under **Cards**, enter the hand as shown. Pick a goal and check the numbered placements against the console.
- [ ] Select one card in the hand. Check the highlighted targets, place it and undo. Confirm the hand and board both return.
- [ ] Apply all moves. Unplaced cards should remain in the hand.
- [ ] Mark the Architect and select **Rush to Atziri**. A closed exit facing the door should not count as a complete route.

## Architect rewards

- [ ] Select **Architect defeated** and enter Royal Access plus two copies of Vault of Reverence. Mark row 1 columns 2 and 6 for Royal Access on the default board. Column 6 should rank first.
- [ ] Switch offers and verify each retains its own marks. Check the gold dots for a possible route, then choose a marked tile. Only the chosen offer should be placed.
- [ ] Undo the placement, reload and reopen **Architect defeated**. Check the six slots and green marks.
- [ ] Use Estazunti for a second placement. Copy the new highlights from the game. Choose **New kill** and check that placed rooms remain.
- [ ] Check that ordinary Cards excludes restricted rewards and Board → Copy rewards can reproduce a room from a previous visit.

- [ ] With Secrets of the Ancients, enter each **Terraforming Research** on offer. Each adds one
      placement for any room. Does **Total placements this kill** match the console?

## Read it with F2

Open the Temple Console and keep the mouse off the board. Not tried in the game yet.

- [ ] Press **F2**. Within about two seconds the overlay shows your board and a next move.
- [ ] Compare the board: every room, its tier, and which way each Path opens.
- [ ] Compare the Room Cards and the Medallions, one by one.
- [ ] Open **Mechanics**, **Temple**: the planner holds the same. **Put back what I had** brings
      back your old board.
- [ ] Place a room in the game and press **F2** again: the planner follows.
- [ ] Press **F2** while the mouse is on a tile, so its description covers the board. It should
      say what it could not read, never show a wrong room.
- [ ] A room of Tier IV, and a room of Tier I: is the tier right? The screenshot had neither.
- [ ] After the Architect, with restricted cards in hand: are they read?
- [ ] With only one or two cards, and with no Medallion: nothing is made up.

If something is wrong, a screenshot of the Console at that moment is all I need.

## Medallions

- [ ] Record six drops above the board, including duplicates. A seventh should be unavailable.
- [ ] Enter two different Uromoti rooms. Place one on a highlighted tile and add the other to Cards. Undo and reload to check each printed room is preserved.
- [ ] Set Total placements this kill to two without consuming a medallion. Verify Estazunti adds one more if used separately.
- [ ] Use Quipolatl on a Dynamo. Check the increased range. A second attempt on the same room should preserve the item.
- [ ] Apply Juatalotli and reload. Mark protection used after the room survives destabilisation.
- [ ] Check that Puhuarte retains restricted cards, Uromoti adds the chosen card, and Hayoxi replaces only a restricted room.
- [ ] Check the eight-modifier limit with Zantipi. Adjust the count after the game removes a modifier.

## Sources and unresolved assumptions

[Room Upgrades and Power](https://poe2db.tw/us/Room_Upgrades) describes power delivery and matching tiers.
[Atziri’s Temple](https://poe2db.tw/us/Atziris_Temple) lists per-tier values, transformed barracks, medallions and capacity changes.
[The community wiki](https://www.poe2wiki.net/wiki/Temple_of_Atziri) describes generator distance and placement restrictions.

Checked again for patch 1.0.1 on 2026-12-24. Tiers, upgraders, power and room effects on PoE2DB
match the planner, so its layout rules stay. What changed or was added:

- [Secrets of the Ancients](https://poe2db.tw/us/Secrets_of_the_Ancients) (1.0.1): each Terraforming
  Research on offer allows one more restricted room, of any kind. The planner now has that reward and
  counts it.
- Royal Access needs a temple of level 75 or higher, and rewards you can reach are always lost after
  the run ([PoE2DB](https://poe2db.tw/us/Atziris_Temple)).
- Lost first: rooms at the end of a chain ([Raiddex](https://raiddex.com/en/path-of-exile-2/guides/atziris-temple)).
- Architect and Atziri in separate runs ([Guides Factory](https://guides-factory.com/guides/poe2-temple-guide)); one
  source, and the rush video the guide uses kills both.

Compare the in-app **Planner assumptions and limits** against a live console. Record the patch, Atlas passives and screenshots for disagreements, especially range endpoints and Tier IV thresholds.
