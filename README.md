# Van Cleef 3D

A scroll-driven product story for the Sweet Alhambra pendant: the piece comes apart, shows what is inside, and goes back together.

**Live:** https://anandajaisuk.github.io/van-cleef-3d/

An unofficial concept piece. It is not affiliated with or endorsed by Van Cleef & Arpels; the name and design belong to their owner. The 3D model was built from scratch in Blender and may differ from the real product.

## How it works

- 310 frames rendered in Blender (Cycles), drawn to a canvas and driven by scroll
- Two seamless loop films: a clover-shaped orbit of beads, and malachite water with clover ripples
- GSAP, ScrollTrigger and Lenis, with plain CSS and no build step
- Opens after a one-second loader (`LOADER_MS` in `js/main.js`) and never waits for the full download: the first frame and the styles are inside `index.html`, small previews of every frame stream in from one file, and the full frames follow, nearest to the playhead first
- After rendering new frames, run `node tools/build-preview.mjs`
- Reduced-motion settings are respected

Open `index.html` to run it locally.
