// The Temple guide shown on the Temple planner page: how the temple works and how to rush
// Atziri, step by step. Written in our own words from two community videos the owner
// picked (linked on the page, opened through the fixed `open_guide` command) and the
// guides listed in rules.ts. Game facts here may change with a patch; the planner's own
// rules live in rules.ts.

export interface GuideStep {
  title: string;
  /** Short paragraphs. */
  text: string[];
  /** A short list of things to do or remember. */
  points?: string[];
  /** Ask the page to show this part while the step is open. */
  shows?: "board" | "cards" | "goal" | "plan" | "rooms";
}

export interface GuideChapter {
  id: string;
  title: string;
  /** One line under the title in the chapter list. */
  blurb: string;
  steps: GuideStep[];
}

export interface GuideVideo {
  /** Name the `open_guide` command knows. */
  id: "temple-mechanics" | "temple-rush";
  title: string;
  by: string;
  about: string;
}

export const VIDEOS: GuideVideo[] = [
  {
    id: "temple-mechanics",
    title: "How the temple works",
    by: "Scorpius",
    about: "Crystals, Room Cards, Medallions, destabilising and the Architect.",
  },
  {
    id: "temple-rush",
    title: "Rushing Atziri",
    by: "GhazzyTV",
    about: "A straight road to Atziri, edge blockers and the two-run loop.",
  },
];

export const CHAPTERS: GuideChapter[] = [
  {
    id: "basics",
    title: "How the temple works",
    blurb: "Crystals, Room Cards, tiers.",
    steps: [
      {
        title: "The Console is a map you build",
        text: [
          "The Temple Console is a 9 by 9 diamond. You enter from the Entrance in the lower-left wall, and Atziri waits behind a door in the upper-right wall.",
          "Each run you place Room Cards on the board. A placed room stays for later runs, so the temple grows run by run until something removes rooms.",
        ],
        points: [
          "Six crystals open the temple; you can hold up to 60.",
          "You get Room Cards as you play. The card shows the room's Tier 1 name, for example Bronzeworks is a Smithy and Dynamo is a Generator.",
          "Only clear the rooms you want rewards from; you do not have to clear all of them.",
        ],
        shows: "board",
      },
      {
        title: "Rooms must join the road",
        text: [
          "A card can only go next to something that is already joined to the Entrance, and only next to a room it may join. A Path joins only other Paths. A Commander's Chamber joins only a Garrison or a Path. A Dynamo joins only a Path.",
          "Paths come in shapes: a crossing, or a straight corridor one way or the other. A Path only joins on its open sides, so a straight Path beside a room does not join it.",
          "On the board here, tiles with a dotted edge are where at least one card can go. The planner only offers tiles the game allows.",
        ],
        shows: "board",
      },
      {
        title: "Neighbours raise tiers",
        text: [
          "Most rooms gain a tier from the right neighbours. A Garrison with a Commander or an Armoury beside it is Tier 2, with both it is Tier 3. Tier 3 opens most room devices, such as the forge or the gem bench.",
          "Some rooms need power from a Generator. Power runs along the corridors, so reach is counted in joined tiles, not straight distance, and it grows with the Generator's tier.",
        ],
        points: [
          "Hold Alt on the Console in the game to see what each room upgrades.",
          "The Room guide below lists what joins and raises each room.",
        ],
        shows: "rooms",
      },
    ],
  },
  {
    id: "change",
    title: "Medallions and losing rooms",
    blurb: "What removes rooms, and how to keep them.",
    steps: [
      {
        title: "The temple destabilises",
        text: [
          "When a run ends, some rooms are removed: the temple destabilises. More rooms go when you leave without finishing, when you kill the Architect, and when you kill Atziri (about a third of the rooms).",
          "Doing all of those in one run removes most of the temple, close to a reset. Since patch 0.5, a room whose loss would cut the temple in two turns into a Path instead.",
        ],
      },
      {
        title: "Medallions",
        text: [
          "Medallions drop in the temple. They can reroll your cards, raise a room's tier, or lock a room so it is not removed.",
          "The Sacrificial Chamber grants Sacrifice Room cards. Play it on any dead end of the temple (a room or Path joined to one tile only; the game lights them green): that tile is removed and the Chamber gains a tier. Pick the dead end you miss least.",
          "Save a lock for the room that matters most, for example the one that joins your road to Atziri, or a Tier 3 Corruption Chamber.",
        ],
      },
      {
        title: "The Architect",
        text: [
          "The Architect sits somewhere on the board and moves after each kill. Clearing enough rooms opens the way to him. Killing him removes more rooms, but always gives a Medallion and a restricted room card.",
          "Restricted rooms, such as the Royal Access Chamber, can only be placed after an Architect kill and stay until you complete them.",
        ],
        points: ["Mark the Architect on the board here, so the planner can lead the road to him."],
        shows: "board",
      },
    ],
  },
  {
    id: "rush",
    title: "Rush to Atziri",
    blurb: "A road straight to the boss, in two runs.",
    steps: [
      {
        title: "Plan a straight road",
        text: [
          "Build a road three tiles wide from the Entrance straight to Atziri's door. Rooms on the road are fine; what matters is a short, sturdy way through.",
          "Pick the goal \"Rush to Atziri\" here. The planner then rewards cards that bring the road closer to her door and that widen it.",
        ],
        shows: "goal",
      },
      {
        title: "Fill the edges with spare rooms",
        text: [
          "Rooms you do not care about go on the outer edges. They take up the space where the Architect and the restricted rooms would otherwise land, so those land nearer your road.",
          "Spare rooms also take the hits when the temple destabilises, so the road is more likely to stay.",
        ],
        points: ["Generators, Depots and Commanders in the middle of the road can block it; keep them to the side."],
      },
      {
        title: "Run A: the Architect",
        text: [
          "Clear the rooms you need to open the way to the Architect (the game shows how many, for example 7). Kill him.",
          "Place the Royal Access Chamber he gives you one step off the road, so the next run can join it easily.",
        ],
      },
      {
        title: "Run B: Atziri",
        text: [
          "Join the road to the Royal Access Chamber and to Atziri's door. Clear the rooms the Access Chamber asks for, kill the Architect again and place the next Royal Access Chamber, then kill Atziri.",
          "Done this way, Atziri dies about every second run.",
        ],
        points: ["Lock the room that joins the road to Atziri if you have a Medallion for it."],
      },
      {
        title: "Rewards worth the detour",
        text: [
          "Some reward rooms pay for themselves: the tablet research vault, the currency vault, a Tier 3 Corruption Chamber (raised by a Thaumaturge or the Sacrificial Chamber).",
          "Leave a Terraforming room unjoined until the Atziri run: it goes away once you can reach it.",
        ],
      },
    ],
  },
  {
    id: "planner",
    title: "Using this planner",
    blurb: "Copy, add cards, place in order.",
    steps: [
      {
        title: "1. Copy the board",
        text: [
          "Pick a room or a Path on the left and click tiles to draw what your Console shows. Right-click clears a tile. Move the Entrance or Atziri's door if yours sit elsewhere.",
        ],
        shows: "board",
      },
      {
        title: "2. Add your Room Cards",
        text: ["Click each card you hold, by the name printed on the card, and pick a goal."],
        shows: "cards",
      },
      {
        title: "3. Place them in order",
        text: [
          "The numbered ivory tiles are the plan. Place the cards in the game in that order, then press \"I placed them\" to put them on this board for next time.",
          "Each step says why it was picked. The rules come from guides and may be off after a patch; the list at the bottom says what to check in the game.",
        ],
        shows: "plan",
      },
    ],
  },
];
