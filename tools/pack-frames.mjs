/* Packs img/seq/1200/*.webp, unchanged, into img/seq/frames.bin, so the page makes one request instead of 310.
   Run from the website folder after rendering new frames: node tools/pack-frames.mjs
   Layout: 310 pairs of uint32 (frame, byte length), little endian, then the files in that same order. */
import { readFileSync, writeFileSync } from 'node:fs';

const FRAMES = 310, INTRO = 36;
// The opening turn in playing order, then the rest from coarse to fine: a part-way download already spans the whole film.
const order = Array.from({ length: INTRO }, (_, i) => i), have = new Set(order);
for (const step of [8, 4, 2, 1]) for (let i = INTRO; i < FRAMES; i++) if (i % step === 0 && !have.has(i)) { have.add(i); order.push(i); }

const files = order.map(i => readFileSync(`img/seq/1200/${String(i).padStart(4, '0')}.webp`));
const head = Buffer.alloc(FRAMES * 8);
order.forEach((f, i) => { head.writeUInt32LE(f, i * 8); head.writeUInt32LE(files[i].length, i * 8 + 4); });
writeFileSync('img/seq/frames.bin', Buffer.concat([head, ...files]));
