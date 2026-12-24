// Conquerors of Wraeclast: the troops, the campaign battles and who holds the castles. Tags,
// numbers and abilities are the game's own, read from PoE2DB
// (https://poe2db.tw/us/Conquerors_of_Wraeclast_league) on 2026-12-24 by hand, not by the app.
// The act a troop first joins in, the back-row shooters and the healers come from player
// guides. No Vue here, so it is tested with `npm test`.

/** The game's tags that some troops deal double damage to. */
export type Tag = "human" | "beast" | "undead" | "huge" | "light";
export type Element = "fire" | "cold" | "lightning";
export type Faction = "ezomyte" | "maraketh" | "karui";
/** The vampires of the endgame story: only ever the enemy here. */
export type Owner = Faction | "sanguar";

export type Trait =
  | "shield" // takes 75% less from archers and casters
  | "hard" // takes 50% to 90% less physical damage
  | "breaker" // enemies next to it can't block
  | "hunter" // shoots the enemy's back row
  | "dazeFront"
  | "dazeBack"
  | "healer" // heals the troops next to it
  | "empower"; // adds fire or lightning to the melee troops next to it

export interface Troop {
  name: string;
  tags: Tag[];
  ranged?: true;
  /** Whose stronghold trains it. Left out for troops any faction can hire. */
  army?: Owner;
  power: number;
  life: number;
  damage: number;
  /** Has a price at Recruitment Outposts on the Atlas. */
  outpost?: true;
  /** The campaign act it first joins in. Left out when it can't be hired there. */
  act?: number;
  element?: Element;
  /** Takes double damage from these. */
  weak?: Element[];
  /** Deals double damage to these. */
  strong?: Tag;
  traits?: Trait[];
}

export const troops: Troop[] = [
  { name: "Azak Spearfighter", tags: ["human"], power: 7, life: 611, damage: 57, outpost: true, act: 3, weak: ["fire"], strong: "huge" },
  { name: "Azak Throatcutter", tags: ["human"], power: 3, life: 336, damage: 27, outpost: true, act: 3, weak: ["fire"] },
  { name: "Azak Mauler", tags: ["human", "huge"], power: 11, life: 1360, damage: 95, outpost: true, act: 3, weak: ["fire"] },
  { name: "Azak Shaman", tags: ["human"], ranged: true, power: 7, life: 184, damage: 21, outpost: true, act: 3, weak: ["fire"], traits: ["empower"] },
  { name: "Elephant Tortoise", tags: ["beast", "huge"], power: 32, life: 3392, damage: 120, outpost: true, act: 4, weak: ["lightning"], strong: "light" },
  { name: "Quadrilla", tags: ["beast"], power: 10, life: 816, damage: 87, outpost: true, act: 3, weak: ["lightning"], traits: ["breaker"] },
  { name: "Lost Men Brute", tags: ["human"], power: 6, life: 789, damage: 38, outpost: true, act: 2, weak: ["fire"], traits: ["shield"] },
  { name: "Lost Men Zealot", tags: ["human"], ranged: true, power: 7, life: 184, damage: 14, outpost: true, act: 2, element: "lightning", weak: ["fire"], traits: ["empower"] },
  { name: "Drudge Osseodon", tags: ["beast", "huge"], power: 12, life: 2368, damage: 76, outpost: true, act: 2, weak: ["lightning"] },
  { name: "Wardrum Kin", tags: ["light"], power: 9, life: 144, damage: 8, outpost: true, act: 4 },
  { name: "Shaman Kin", tags: ["light"], ranged: true, power: 5, life: 128, damage: 13, outpost: true, act: 4 },
  { name: "Feral Kin", tags: ["light"], power: 2, life: 288, damage: 8, outpost: true, act: 4 },
  { name: "Subdued Behemoth", tags: ["beast", "huge"], power: 18, life: 1216, damage: 37, outpost: true, act: 4, weak: ["lightning"] },
  { name: "Gargoyle Demon", tags: [], power: 8, life: 825, damage: 42, outpost: true, act: 1, traits: ["shield", "hard"] },
  { name: "Spined Necromancer", tags: [], power: 6, life: 672, damage: 54, outpost: true, act: 4 },
  { name: "Gemling Sniper", tags: ["human"], ranged: true, power: 9, life: 144, damage: 18, outpost: true, act: 5, weak: ["fire"], traits: ["hunter"] },
  { name: "Gemling Shieldbearer", tags: ["human"], power: 11, life: 2038, damage: 42, outpost: true, act: 5, weak: ["fire"], traits: ["shield"] },
  { name: "Faithful Archer", tags: ["human"], ranged: true, power: 9, life: 144, damage: 24, element: "fire", weak: ["fire"] },
  { name: "Righteous Axewielder", tags: ["human"], power: 9, life: 672, damage: 61, element: "fire", weak: ["fire"] },
  { name: "Twilight Order Priest", tags: ["human"], ranged: true, power: 7, life: 1168, damage: 17, weak: ["fire"], traits: ["healer"] },
  { name: "Twilight Order Officer", tags: ["human"], power: 8, life: 736, damage: 52, weak: ["fire"] },
  { name: "Twilight Order Soldier", tags: ["human"], power: 6, life: 533, damage: 50, weak: ["fire"], traits: ["shield"] },
  { name: "Ezomyte Soldier", tags: ["human"], army: "ezomyte", power: 4, life: 512, damage: 26, outpost: true, act: 1, weak: ["fire"], traits: ["shield"] },
  { name: "Ezomyte Champion", tags: ["human"], army: "ezomyte", power: 8, life: 1024, damage: 52, weak: ["fire"], traits: ["shield"] },
  { name: "Ezomyte Sharpshooter", tags: ["human"], ranged: true, army: "ezomyte", power: 4, life: 160, damage: 10, outpost: true, act: 1, element: "fire", weak: ["fire"] },
  { name: "Hedge Knight", tags: ["human"], army: "ezomyte", power: 8, life: 608, damage: 54, outpost: true, act: 1, weak: ["fire"], strong: "undead" },
  { name: "Royal Knight", tags: ["human"], army: "ezomyte", power: 12, life: 912, damage: 73, weak: ["fire"], strong: "undead" },
  { name: "Ezomyte Longbowman", tags: ["human"], army: "ezomyte", power: 9, life: 144, damage: 12, element: "fire", weak: ["fire"], traits: ["hunter"] },
  { name: "Cultist Archer", tags: ["human", "light"], ranged: true, army: "ezomyte", power: 7, life: 64, damage: 19, outpost: true, act: 1, weak: ["fire"], strong: "beast" },
  { name: "Ezomyte Cleaver", tags: ["human"], army: "ezomyte", power: 6, life: 736, damage: 52, outpost: true, act: 1, weak: ["fire"] },
  { name: "Adventurer", tags: ["human"], army: "ezomyte", power: 9, life: 1208, damage: 56, weak: ["fire"] },
  { name: "Iron Thaumaturgist", tags: ["human"], ranged: true, army: "ezomyte", power: 8, life: 176, damage: 21, outpost: true, act: 1, element: "fire", weak: ["fire"] },
  { name: "Iron Pyromancer", tags: ["human"], ranged: true, army: "ezomyte", power: 13, life: 298, damage: 33, element: "fire" },
  { name: "Seraph of Blind Devotion", tags: [], army: "ezomyte", power: 40, life: 9000, damage: 200, outpost: true },
  { name: "Skeleton Spriggan", tags: [], ranged: true, army: "ezomyte", power: 6, life: 192, damage: 23, outpost: true, act: 3, weak: ["fire"], traits: ["healer"] },
  { name: "Druidic Spriggan", tags: [], ranged: true, army: "ezomyte", power: 9, life: 192, damage: 35, weak: ["fire"], traits: ["healer"] },
  { name: "Cultist Witch", tags: ["human"], ranged: true, army: "ezomyte", power: 6, life: 96, damage: 24, outpost: true, act: 1, weak: ["fire"] },
  { name: "Cultist Soothsayer", tags: ["human"], ranged: true, army: "ezomyte", power: 10, life: 128, damage: 32, weak: ["fire"] },
  { name: "Faridun Spearwoman", tags: ["human", "light"], army: "maraketh", power: 5, life: 464, damage: 32, outpost: true, act: 2, weak: ["fire"], strong: "beast" },
  { name: "Faridun Javelineer", tags: ["human"], army: "maraketh", power: 5, life: 464, damage: 24, outpost: true, act: 2, weak: ["fire"] },
  { name: "Faridun Impaler", tags: ["human"], army: "maraketh", power: 11, life: 752, damage: 76, act: 2, element: "lightning", weak: ["fire"] },
  { name: "Faridun Heavy Infantry", tags: ["human"], army: "maraketh", power: 7, life: 1163, damage: 33, act: 2, weak: ["fire"], traits: ["shield"] },
  { name: "Faridun Swordsman", tags: ["human"], army: "maraketh", power: 6, life: 352, damage: 32, outpost: true, act: 2, weak: ["fire"] },
  { name: "Faridun Butcher", tags: ["human"], army: "maraketh", power: 13, life: 400, damage: 100, act: 2, weak: ["fire"], strong: "human" },
  { name: "Faridun Corpse Strider", tags: ["undead"], army: "maraketh", power: 21, life: 2448, damage: 62, act: 2, element: "lightning" },
  { name: "Faridun Tormentor", tags: ["undead"], ranged: true, army: "maraketh", power: 7, life: 80, damage: 10, outpost: true, act: 2, traits: ["dazeBack"] },
  { name: "Faridun Plaguebringer", tags: ["undead"], ranged: true, army: "maraketh", power: 11, life: 144, damage: 18, traits: ["dazeBack"] },
  { name: "Serpent Clan", tags: ["beast"], army: "maraketh", power: 6, life: 704, damage: 28, outpost: true, act: 2, weak: ["lightning"], traits: ["dazeFront"] },
  { name: "Bewitching Serpent", tags: ["beast"], army: "maraketh", power: 11, life: 1360, damage: 70, act: 2, weak: ["lightning"], traits: ["dazeFront"] },
  { name: "Chained Chimera", tags: ["beast", "huge"], army: "maraketh", power: 31, life: 4912, damage: 78, outpost: true, act: 5, element: "fire", weak: ["lightning"] },
  { name: "Tasalio Trawler", tags: ["human"], army: "karui", power: 7, life: 592, damage: 46, outpost: true, act: 4, element: "cold", weak: ["fire"], strong: "beast" },
  { name: "Honoured Warmaster", tags: [], army: "karui", power: 13, life: 1568, damage: 89 },
  { name: "Spearfisher", tags: ["human"], army: "karui", power: 7, life: 304, damage: 26, outpost: true, act: 4, weak: ["fire"], strong: "beast" },
  { name: "Jade Spearwoman", tags: [], army: "karui", power: 15, life: 587, damage: 80 },
  { name: "Karui Warrior", tags: ["human"], army: "karui", power: 6, life: 1376, damage: 32, outpost: true, act: 4, weak: ["fire"] },
  { name: "Jade Warrior", tags: [], army: "karui", power: 11, life: 1995, damage: 44 },
  { name: "Ancestral Hornbearer", tags: ["human"], army: "karui", power: 7, life: 720, damage: 40, outpost: true, act: 4, weak: ["fire"] },
  { name: "Ancestral Warrior", tags: ["human"], army: "karui", power: 9, life: 1760, damage: 45, outpost: true, act: 4, weak: ["fire"], traits: ["breaker"] },
  { name: "Blackbark Demolisher", tags: [], army: "karui", power: 16, life: 2928, damage: 64, element: "fire", traits: ["breaker"] },
  { name: "Ancestral Channeler", tags: [], ranged: true, army: "karui", power: 8, life: 224, damage: 31, outpost: true, act: 4, element: "cold", weak: ["fire", "cold", "lightning"], traits: ["hard"] },
  { name: "Ancestral Guide", tags: [], ranged: true, army: "karui", power: 14, life: 480, damage: 45, element: "cold", weak: ["fire", "cold", "lightning"], traits: ["hard"] },
  { name: "Primal Spirit", tags: ["beast"], army: "karui", power: 10, life: 1560, damage: 70, outpost: true, weak: ["lightning"] },
  { name: "Ngamahu Ravager", tags: ["beast"], army: "karui", power: 16, life: 1880, damage: 90, element: "fire", weak: ["lightning"] },
  { name: "Ngamahu Devastator", tags: ["beast"], army: "karui", power: 26, life: 1936, damage: 152, element: "fire", weak: ["lightning"] },
  { name: "Skulking Ghoul", tags: ["undead"], power: 1, life: 144, damage: 8, outpost: true, act: 1 },
  { name: "Winged Horror", tags: ["undead"], ranged: true, army: "sanguar", power: 4, life: 64, damage: 16, element: "lightning" },
  { name: "Blood Horde", tags: ["undead"], army: "sanguar", power: 7, life: 1392, damage: 44 },
  { name: "Blood Army", tags: ["undead"], army: "sanguar", power: 14, life: 2304, damage: 103 },
  { name: "Sanguar Chimera", tags: ["undead"], army: "sanguar", power: 36, life: 3600, damage: 125 },
  { name: "Bloodbound Archer", tags: ["undead"], ranged: true, army: "sanguar", power: 13, life: 160, damage: 40 },
  { name: "Execratus Poleaxe", tags: ["undead"], army: "sanguar", power: 7, life: 328, damage: 21 },
  { name: "Bloodbound Axewielder", tags: ["undead"], army: "sanguar", power: 13, life: 1616, damage: 280 },
  { name: "Bloodbound Priest", tags: ["undead"], ranged: true, army: "sanguar", power: 15, life: 2160, damage: 40 },
  { name: "Bloodbound Officer", tags: ["undead"], army: "sanguar", power: 10, life: 1664, damage: 48 },
  { name: "Bloodbound Retinue", tags: ["undead"], army: "sanguar", power: 15, life: 2800, damage: 100 },
  { name: "Bloodbound Soldier", tags: ["undead"], army: "sanguar", power: 6, life: 918, damage: 32, traits: ["shield"] },
  { name: "Wyvern Bat", tags: ["undead"], army: "sanguar", power: 25, life: 2816, damage: 87, traits: ["dazeFront"] },
];

/** A battle and how many of each troop the enemy brings. */
export interface Battle {
  name: string;
  /** The campaign act. Left out for castles, where only the kinds of troop are known. */
  act?: number;
  enemies: [name: string, count: number][];
}

export const battles: Battle[] = [
  { name: "Forest Outpost", act: 1, enemies: [["Ezomyte Soldier", 16], ["Ezomyte Sharpshooter", 8]] },
  { name: "Corrupted Hamlet", act: 1, enemies: [["Ezomyte Soldier", 10], ["Ezomyte Sharpshooter", 10], ["Ezomyte Cleaver", 13]] },
  { name: "Threatened Village", act: 1, enemies: [["Ezomyte Soldier", 12], ["Ezomyte Sharpshooter", 18], ["Ezomyte Cleaver", 15], ["Iron Thaumaturgist", 3]] },
  { name: "Crimson Cemetery", act: 1, enemies: [["Gargoyle Demon", 6], ["Skulking Ghoul", 80], ["Spined Necromancer", 9]] },
  { name: "Ogham Prison", act: 1, enemies: [["Ezomyte Soldier", 28], ["Ezomyte Sharpshooter", 9], ["Skulking Ghoul", 107], ["Ezomyte Cleaver", 9], ["Iron Thaumaturgist", 13]] },
  { name: "Bandit Caravan", act: 2, enemies: [["Faridun Butcher", 4], ["Faridun Javelineer", 28], ["Faridun Spearwoman", 14], ["Faridun Heavy Infantry", 12]] },
  { name: "Sacred Temple", act: 2, enemies: [["Bewitching Serpent", 18], ["Faridun Tormentor", 22], ["Faridun Javelineer", 24], ["Faridun Swordsman", 10]] },
  { name: "Arid Reservoir", act: 2, enemies: [["Faridun Corpse Strider", 8], ["Faridun Heavy Infantry", 45], ["Faridun Javelineer", 29], ["Faridun Butcher", 7]] },
  { name: "Serpent Clan Stronghold", act: 2, enemies: [["Lost Men Brute", 11], ["Bewitching Serpent", 19], ["Serpent Clan", 39]] },
  { name: "Fortified Gate", act: 2, enemies: [["Faridun Javelineer", 40], ["Faridun Tormentor", 12], ["Faridun Spearwoman", 25]] },
  { name: "Azak Village", act: 3, enemies: [["Azak Throatcutter", 81], ["Azak Shaman", 28], ["Azak Mauler", 23], ["Azak Spearfighter", 20]] },
  { name: "Imperilled Encampment", act: 3, enemies: [["Azak Spearfighter", 44], ["Azak Shaman", 32], ["Azak Throatcutter", 62]] },
  { name: "Menacing Ritual Site", act: 3, enemies: [["Quadrilla", 41], ["Cultist Archer", 23], ["Skeleton Spriggan", 52], ["Cultist Witch", 18]] },
  { name: "Foreboding Village", act: 3, enemies: [["Quadrilla", 21], ["Skeleton Spriggan", 71], ["Cultist Archer", 59], ["Cultist Witch", 26]] },
  { name: "Kinfolk Bestiary", act: 4, enemies: [["Drudge Osseodon", 8], ["Wardrum Kin", 66], ["Subdued Behemoth", 11], ["Shaman Kin", 50], ["Elephant Tortoise", 8]] },
  { name: "Lost Men Ritual Site", act: 4, enemies: [["Lost Men Brute", 45], ["Bewitching Serpent", 14], ["Lost Men Zealot", 48], ["Drudge Osseodon", 44]] },
  { name: "Raider Village", act: 4, enemies: [["Blackbark Demolisher", 26], ["Karui Warrior", 63], ["Spearfisher", 74], ["Ancestral Channeler", 28], ["Primal Spirit", 16]] },
  { name: "Embattled Tribe", act: 4, enemies: [["Tasalio Trawler", 23], ["Spearfisher", 46], ["Karui Warrior", 37], ["Ancestral Hornbearer", 13], ["Ancestral Warrior", 24], ["Primal Spirit", 23], ["Ancestral Channeler", 24]] },
  { name: "Garrisoned Estate", act: 5, enemies: [["Gemling Shieldbearer", 89], ["Gemling Sniper", 76]] },
  { name: "Twilight Watchtower", act: 5, enemies: [["Twilight Order Soldier", 74], ["Faithful Archer", 55], ["Twilight Order Officer", 67], ["Twilight Order Priest", 52]] },
  { name: "Enslavement Quarry", act: 5, enemies: [["Faithful Archer", 78], ["Twilight Order Soldier", 70], ["Righteous Axewielder", 58]] },
  { name: "Heretical Temple", act: 5, enemies: [["Gemling Shieldbearer", 104], ["Gemling Sniper", 94]] },
];

/** Endgame castles by who holds them. */
export const castles: Battle[] = [
  { name: "Ezomyte castle", enemies: [["Ezomyte Soldier", 1], ["Ezomyte Sharpshooter", 1], ["Hedge Knight", 1], ["Ezomyte Longbowman", 1], ["Cultist Archer", 1], ["Ezomyte Cleaver", 1], ["Iron Thaumaturgist", 1], ["Seraph of Blind Devotion", 1], ["Skeleton Spriggan", 1], ["Cultist Witch", 1], ["Druidic Spriggan", 1]] },
  { name: "Maraketh castle", enemies: [["Faridun Spearwoman", 1], ["Faridun Javelineer", 1], ["Faridun Impaler", 1], ["Faridun Heavy Infantry", 1], ["Faridun Swordsman", 1], ["Faridun Butcher", 1], ["Faridun Corpse Strider", 1], ["Faridun Tormentor", 1], ["Serpent Clan", 1], ["Bewitching Serpent", 1], ["Chained Chimera", 1]] },
  { name: "Karui castle", enemies: [["Tasalio Trawler", 1], ["Honoured Warmaster", 1], ["Spearfisher", 1], ["Jade Spearwoman", 1], ["Karui Warrior", 1], ["Ancestral Hornbearer", 1], ["Ancestral Warrior", 1], ["Blackbark Demolisher", 1], ["Ancestral Channeler", 1], ["Primal Spirit", 1], ["Ngamahu Ravager", 1]] },
  { name: "Sanguar castle", enemies: [["Blood Horde", 1], ["Blood Army", 1], ["Sanguar Chimera", 1], ["Bloodbound Archer", 1], ["Execratus Poleaxe", 1], ["Bloodbound Axewielder", 1], ["Bloodbound Priest", 1], ["Bloodbound Officer", 1], ["Bloodbound Soldier", 1], ["Wyvern Bat", 1]] },
];
