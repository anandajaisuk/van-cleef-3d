/* Packs a small copy of every frame into img/seq/preview.bin and inlines frame 0 in index.html.
   Run from the website folder after rendering new frames: node tools/build-preview.mjs (needs cwebp and ffmpeg).
   Layout: 310 pairs of uint32 (frame, byte length), little endian, then the WebP files in that same order. */
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FRAMES = 310, INTRO = 36;
// The intro in playing order, then the rest from coarse to fine, so a half-finished download already covers the whole film.
const order = Array.from({ length: INTRO }, (_, i) => i), have = new Set(order);
for (const step of [16, 8, 4, 2, 1]) for (let i = INTRO; i < FRAMES; i++) if (i % step === 0 && !have.has(i)) { have.add(i); order.push(i); }

const dir = mkdtempSync(join(tmpdir(), 'preview-')), png = join(dir, 'f.png'), out = join(dir, 'f.webp');
const files = order.map(i => {
  execSync(`ffmpeg -v error -y -i "img/seq/1200/${String(i).padStart(4, '0')}.webp" "${png}"`);
  execSync(`cwebp -quiet -m 6 -q 35 -alpha_q 60 -resize 480 0 "${png}" -o "${out}"`);
  return readFileSync(out);
});
rmSync(dir, { recursive: true });

const head = Buffer.alloc(FRAMES * 8);
order.forEach((f, i) => { head.writeUInt32LE(f, i * 8); head.writeUInt32LE(files[i].length, i * 8 + 4); });
writeFileSync('img/seq/preview.bin', Buffer.concat([head, ...files]));

const html = readFileSync('index.html', 'utf8');
writeFileSync('index.html', html.replace(/(id="first"[^>]*? src=")[^"]*/, `$1data:image/webp;base64,${files[0].toString('base64')}`));
