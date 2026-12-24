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
          "New cards need an open connection to the Entrance network. Extend Paths from Paths or the Entrance. A Commander can also join a Garrison. Place a Dynamo beside a Path exit.",
          "Match the exits on each card. Straight sections, bends, forks and crossings have distinct orientations. A closed side blocks the route.",
          "In Board mode, green outlines suggest where the selected card fits. You can copy a layout in any order. In Cards, select a card in your hand to see its available targets.",
        ],
        shows: "board",
      },
      {
        title: "Neighbours raise tiers",
        text: [
          "Most rooms gain a tier from the right neighbours. A Garrison with a Commander or an Armoury beside it is Tier 2, with both it is Tier 3. Tier 3 opens most room devices, such as the forge or the gem bench.",
          "Generators send power along connected Paths. An open exit can supply a Smithy, Golem Works, Synthflesh Lab or Transcendent Barracks. Rooms do not relay power.",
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
          "Destabilisation removes rooms at the end of a run, the ends of your chains first. Killing the Architect or Atziri increases losses.",
          "A room that would disconnect the temple can turn into a Path instead. Update the board to match what survived.",
        ],
      },
      {
        title: "Medallions",
        text: [
          "Use Record drop above the board to track up to six medallions. Select Quipolatl or Juatalotli and click a highlighted room to preview the upgrade or protection. Apply it before opening the temple.",
          "For Uromoti, pick the room printed on the medallion. Click a green tile to place it immediately or use Add to hand to plan it with your other cards.",
          "Set Total placements this kill to the number allowed by the console. Every Terraforming Research on offer adds one, for any room; entering it counts it for you. Use Estazunti only if the extra placement is not yet included in that total.",
          "The Sacrificial Chamber grants Sacrifice Room cards. Play it on any dead end of the temple (a room or Path joined to one tile only; the game lights them green): that tile is removed and the Chamber gains a tier. Pick the dead end you miss least.",
          "Save a lock for the room that matters most, for example the one that joins your road to Atziri, or a Tier 3 Corruption Chamber.",
        ],
      },
      {
        title: "The Architect",
        text: [
          "Choose Architect defeated. Enter a reward, then mark the green squares shown for that card. Each of the six offers can have different targets. A second copy can go in its own slot.",
          "Restricted rooms such as Royal Access Chamber are lost after the run in which you can reach them. Complete Royal Access to unlock Atziri.",
          "Royal Access is only offered in a temple of level 75 or higher.",
        ],
        points: ["Gold dots estimate a Path route. Use New kill to clear the offers for the next Architect without removing placed rooms."],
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
          "If Royal Access is offered, compare the highlighted tiles for both a short connection and proximity to Atziri’s door.",
        ],
      },
      {
        title: "Run B: Atziri",
        text: [
          "Join the road to the Royal Access Chamber and to Atziri's door. Clear the rooms the Access Chamber asks for, then kill Atziri.",
          "Leave the Architect alone in this run: each of the two kills costs extra rooms. Some players kill both to place the next Royal Access Chamber at once, and accept the loss.",
          "This is a routing strategy. Timing depends on your draws and which rooms survive.",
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
        text: ["Switch to Cards and choose a goal. Add each card by its printed name or Path shape."],
        shows: "cards",
      },
      {
        title: "3. Place them in order",
        text: [
          "The numbered tiles show the proposed order. Click the glowing tile or Apply next move to record one placement. Apply all moves keeps unplaced cards in hand.",
          "To choose your own placement, select a card in your hand and click a highlighted tile. Undo restores the previous layout and hand.",
        ],
        shows: "plan",
      },
    ],
  },
];
