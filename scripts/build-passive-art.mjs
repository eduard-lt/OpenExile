// node scripts/build-passive-art.mjs <PoB directory containing src>
// Convert PoB's DDS arrays to a browser-readable atlas. Layer numbers are 1-based.
import { readFileSync, writeFileSync } from "node:fs";
import { zstdDecompressSync } from "node:zlib";
import { join } from "node:path";
import sharp from "sharp";
import { decode_bc1, decode_bc7 } from "texture2ddecoder-wasm";
import assert from "node:assert/strict";

const root = join(process.argv[2], "src", "TreeData", "1_0");
const tree = readFileSync(join(root, "tree.lua"), "utf8");
const icons = {};
const tiles = [];
const size = 72;
const columns = 32;
for (const [,file,section] of tree.matchAll(/\["((?:skills|mastery-active-effect|legion|ascendancy-background_1500)_\w+\.dds\.zst)"\]=\{([\s\S]*?)\n\t\t\}/g)) {
  const dds = zstdDecompressSync(readFileSync(join(root,file)));
  const w = dds.readUInt32LE(16), h = dds.readUInt32LE(12);
  const layers = dds.readUInt32LE(140);
  const stride = (dds.length - 148) / layers; // includes mipmaps
  assert(Number.isInteger(stride));
  const bc7 = file.includes("BC7");
  for (const [,quoted,plain,number,layer] of section.matchAll(/(?:\["([^"]+)"\]|(Classes\w+))=(?:(\d+)|\{[^}]*?\[5\]=(\d+))/g)) {
    const name = quoted || plain;
    const start = 148 + (Number(number ?? layer)-1)*stride;
    const blocks = dds.subarray(start,start+w*h/(bc7 ? 1 : 2));
    const pixels = await (bc7 ? decode_bc7 : decode_bc1)(blocks,w,h);
    assert(pixels);
    for (let i=0;i<pixels.length;i+=4) [pixels[i],pixels[i+2]] = [pixels[i+2],pixels[i]];
    const input = await sharp(pixels,{raw:{width:w,height:h,channels:4}}).resize(size,size).png().toBuffer();
    const index = tiles.length;
    icons[name] = index;
    tiles.push({ input,left:index%columns*size,top:Math.floor(index/columns)*size });
  }
}
assert(tiles.length > 600);
await sharp({create:{width:size*columns,height:Math.ceil(tiles.length/columns)*size,channels:4,background:"#0000"}})
  .composite(tiles).webp({quality:93}).toFile("src/lab/art/passives.webp");
writeFileSync("src/lab/art/passives.json",JSON.stringify({size,columns,icons}));
console.log(tiles.length,"passive textures");
