// node scripts/build-character-art.mjs <cache folder>
// PoB 0.27.0 IDs → game art paths from PoE2DB's English equipment and gem pages.
// Source artwork © Grinding Gear Games. No network requests from the editor.
import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import sharp from "sharp";
import sources from "./character-art.json" with { type: "json" };

const cache = join(process.argv[2], "icons");
mkdirSync(cache,{recursive:true});
const index = {};
const output = "src/lab/art/";
async function icon(path) {
  const url = "https://cdn.poe2db.tw/image/" + path;
  const key = createHash("sha256").update(url).digest("hex").slice(0,20);
  const target = join(cache,key+".webp");
  if (!existsSync(target)) {
    await pause(250);
    const response = await fetch(url);
    if (!response.ok) throw Error(url + " returned " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.toString("ascii",8,12) !== "WEBP") throw Error("Invalid icon " + url);
    writeFileSync(target,bytes);
  }
  return readFileSync(target);
}

for (const [prefix,groups,size] of [["gear",["b","u"],160],["skills",["g"],80]]) {
  const paths = [...new Set(groups.flatMap(group => Object.values(sources[group])))];
  const columns = Math.ceil(Math.sqrt(paths.length));
  const ratios = [];
  const tiles = [];
  for (const [i,path] of paths.entries()) {
    const { data:input,info } = await sharp(await icon(path))
      .resize(size-4,size-4,{fit:"inside"}).png().toBuffer({resolveWithObject:true});
    const {width,height} = info;
    ratios.push([width,height]);
    tiles.push({input,top:Math.floor(i/columns)*size+2,left:i%columns*size+2});
  }
  const side = size*columns;
  await sharp({create:{width:side,height:side,channels:4,background:"#0000"}})
    .composite(tiles).webp({quality:93,alphaQuality:100}).toFile(output+prefix+".webp");
  for (const group of groups) index[group] = Object.fromEntries(
    Object.entries(sources[group]).map(([id,path])=>[id,paths.indexOf(path)]));
  index[prefix] = {size,columns,ratios};
  console.log(prefix,paths.length,"distinct images");
}
writeFileSync(output+"catalog.json",JSON.stringify(index));
