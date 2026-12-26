// Rebuilds src/app/favicon.ico, src/app/apple-icon.png and public/icon-*.png. Run: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import sharp from "sharp"; // installed with Next.js

const mark = `
  <path d="M42.5 42.5 53 53" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/>
  <circle cx="28" cy="28" r="19" fill="none" stroke="#fff" stroke-width="5.5"/>
  <path d="M20 35v-6M28 35V24M36 35V19" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>`;
const tile = (radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#0b0d12"/>${mark}</svg>`;

// Two bars on whole pixels: three blur together at this size.
const tiny = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
  <rect width="16" height="16" rx="3" fill="#0b0d12"/>
  <path d="M11 11 14 14" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="7" cy="7" r="5.2" fill="none" stroke="#fff" stroke-width="1.6"/>
  <path d="M4 7h2v3H4zM8 4h2v6H8z" fill="#38bdf8"/></svg>`;

const png = (svg, size) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toBuffer();

const images = [
  [16, await png(tiny, 16)],
  [32, await png(tile(14), 32)],
  [48, await png(tile(14), 48)],
];
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach(([size, data], i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size, at);
  header.writeUInt8(size, at + 1);
  header.writeUInt16LE(1, at + 4); // color planes
  header.writeUInt16LE(32, at + 6); // bits per pixel
  header.writeUInt32LE(data.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
writeFileSync("src/app/favicon.ico", Buffer.concat([header, ...images.map(([, data]) => data)]));
// Phones round the corners themselves, so this one is a full square.
writeFileSync("src/app/apple-icon.png", await png(tile(0), 180));
// For the app manifest, when someone installs the site on their phone or computer.
for (const size of [192, 512]) writeFileSync(`public/icon-${size}.png`, await png(tile(0), size));
