// node scripts/build-temple-icons.mjs <cache folder>
// Packs the Temple Console's room and medallion pictures into one sheet that the Temple
// reader (src-tauri/src/temple_read.rs) compares the player's screen with. Downloads each
// missing picture from the PoE2DB CDN once. Artwork © Grinding Gear Games. The order of
// ROOMS and MEDALS must match the lists in temple_read.rs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOMS = [
  "Garrison", "TranscendentBarracks", "ViperLegionBarracks", "Commander", "Armoury", "Generator", "Synthflesh",
  "FleshSurgeon", "GolemWorks", "Smithy", "AlchemyLab", "Thaumaturge", "Corruption", "SacrificialChamber",
  "ViperSpymaster", "AccessChamber", "RewardCurrency", "RewardGem", "RewardSocketable", "RewardTablet", "RewardUnique",
  "RewardExtract", "BiomeDesert", "BiomeForest", "BiomeGrass", "BiomeMountain", "BiomeSwamp", "BiomeWater", "Vault",
  "Architect", "Atziri",
].map((name) => `RoomIcons/Icon${name}`);
const MEDALS = [
  "LevelUpRoom", "PreventDeletionOfRoom", "BonusRoom", "RerollRemainingRewardRoom", "RerollRewardRoom",
  "ExtraRewardRoom", "RandomWaystoneModifier", "IncreaseMaxTokens", "IncreaseMaxMedallions",
].map((name) => `Medallion${name}`);

const cache = process.argv[2];
if (!cache) throw Error("Give a cache folder.");
mkdirSync(cache, { recursive: true });

async function picture(path) {
  const file = join(cache, path.split("/").pop() + ".webp");
  if (!existsSync(file)) {
    const response = await fetch(`https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Incursion2/${path}.webp`);
    if (!response.ok) throw Error(`${path}: ${response.status}`);
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return readFileSync(file);
}

/** One row of `size` pixel squares. */
async function sheet(paths, size, out) {
  const tiles = [];
  for (const [i, path] of paths.entries()) {
    const input = await sharp(await picture(path)).ensureAlpha().toBuffer();
    const { width, height } = await sharp(input).metadata();
    if (width !== size || height !== size) throw Error(`${path} is ${width} by ${height}, not ${size}.`);
    tiles.push({ input, left: i * size, top: 0 });
  }
  await sharp({ create: { width: size * paths.length, height: size, channels: 4, background: "#0000" } })
    .composite(tiles)
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(out, paths.length);
}

await sheet(ROOMS, 59, "src-tauri/data/temple-rooms.png");
await sheet(MEDALS, 139, "src-tauri/data/temple-medals.png");
