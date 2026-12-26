/* Sweet Alhambra: a Blender image sequence scrubbed by scroll.
   Frames: 0-35 intro turn (plays once), 35-100 come apart, 100-130 hold with labels,
   130-190 pearl close-up, 190-250 reassemble, 250-305 full turn. */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = s => document.querySelector(s);
  const FRAMES = 310, HERO = 35;
  const portrait = matchMedia('(max-aspect-ratio:1/1)');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 900 || portrait.matches && innerWidth < 700;
  const src = i => `img/seq/${small ? 720 : 1200}/${String(i).padStart(4, '0')}.webp`;

  /* ---------- smooth scrolling ---------- */
  // Lenis eases the wheel; touch keeps its native feel. One ticker drives Lenis, GSAP and the canvas.
  const smooth = !calm && matchMedia('(pointer:fine)').matches;
  const lenis = calm ? null : new Lenis({ autoRaf: false, lerp: .085, wheelMultiplier: .9 });
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  const jump = (target, options = {}) => {
    if (lenis) lenis.scrollTo(target, options);
    else if (target === 0) scrollTo(0, 0); else $(target).scrollIntoView();
  };
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const id = a.getAttribute('href');
    jump(id === '#top' ? 0 : id, { duration: 2.4 });
  }));

  /* ---------- sequence player ---------- */
  const stage = $('#stage'), canvas = $('#canvas'), ctx = canvas.getContext('2d');
  const images = new Array(FRAMES), bitmaps = new Map(), pending = new Set();
  const view = { frame: calm ? HERO : 0 };
  let shown = -1, S = 0;

  // Decoding every frame up front would need gigabytes, so only a window around the playhead stays decoded.
  const REACH = 12;
  function decodeAround(f) {
    for (const k of bitmaps.keys()) if (Math.abs(k - f) > REACH + 6) { bitmaps.get(k).close(); bitmaps.delete(k); }
    for (let d = 0; d <= REACH; d++) for (const k of d ? [f + d, f - d] : [f]) {
      if (k < 0 || k >= FRAMES || !images[k] || bitmaps.has(k) || pending.has(k) || pending.size > 6) continue;
      pending.add(k);
      createImageBitmap(images[k]).then(b => {
        if (Math.abs(k - Math.round(view.frame)) > REACH + 6) b.close(); else bitmaps.set(k, b);
      }).catch(() => { images[k] = null; }).finally(() => pending.delete(k));
    }
  }
  function draw() {
    const f = Math.round(view.frame);
    decodeAround(f);
    let best = -1;
    for (const k of bitmaps.keys()) if (best < 0 || Math.abs(k - f) < Math.abs(best - f)) best = k;
    if (best < 0 || best === shown) return;
    shown = best;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmaps.get(best), 0, 0, canvas.width, canvas.height);
  }
  function resize() {
    S = $('.film__pin').clientHeight;
    document.documentElement.style.setProperty('--s', S + 'px');
    // Frames are 4:5; the top fifth is spare chain above the screen, so the piece can be lowered without a cut end.
    gsap.set(stage, { width: S, height: S * 1.25, xPercent: -50 });
    const px = Math.min(small ? 720 : 1200, Math.round(S * Math.min(devicePixelRatio, 2)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round(px * 1.25); shown = -1; }
  }

  /* ---------- labels that follow the 3D parts ---------- */
  // Image-space positions exported from Blender, every 4th frame from 96 to 136.
  const ANCHORS = {
    chain: Array(11).fill([.436, .042]),
    bail: [...Array(10).fill([.512, .155]), [.512, .145]],
    ring: [...Array(10).fill([.516, .243]), [.517, .235]],
    pearl: [[.417,.385],[.417,.384],[.416,.383],[.416,.382],[.415,.38],[.414,.377],[.414,.374],[.415,.371],[.416,.369],[.417,.367],[.417,.368]],
    bezel: [[.379,.577],[.379,.577],[.379,.576],[.378,.573],[.377,.57],[.376,.565],[.376,.56],[.377,.555],[.378,.551],[.38,.548],[.379,.554]],
    bead: [[.66,.539],[.66,.539],[.661,.54],[.663,.543],[.666,.548],[.668,.554],[.67,.561],[.67,.567],[.669,.573],[.668,.577],[.669,.588]],
    back: [[.385,.754],[.385,.755],[.384,.753],[.383,.751],[.382,.747],[.382,.742],[.382,.737],[.383,.731],[.384,.727],[.385,.724],[.385,.728]]
  };
  const NS = 'http://www.w3.org/2000/svg', svg = $('#callouts svg');
  const labels = [...document.querySelectorAll('#callouts p')].map(el => {
    const line = svg.appendChild(document.createElementNS(NS, 'path'));
    const dot = svg.appendChild(document.createElementNS(NS, 'circle'));
    dot.setAttribute('r', 2.5);
    return { el, line, dot, side: el.dataset.side, part: el.dataset.part, path: ANCHORS[el.dataset.part], t: 0 };
  });
  function placeLabels() {
    const active = labels.some(l => l.t > 0);
    if (!active && !placeLabels.on) return;
    placeLabels.on = active;
    const W = innerWidth, tall = portrait.matches, inset = edge();
    const box = stage.getBoundingClientRect();
    const u = Math.max(0, Math.min(9.999, (view.frame - 96) / 4)), i = u | 0, k = u - i;
    for (const l of labels) {
      // and the chain is pointed at lower down, where its label has room.
      const [a, b] = tall && l.part === 'chain' ? [[.47, .087], [.47, .087]] : [l.path[i], l.path[i + 1]];
      const x = box.left + (a[0] + (b[0] - a[0]) * k) * box.width;
      const y = box.top + (.2 + (a[1] + (b[1] - a[1]) * k) * .8) * box.height;
      // On narrow or short screens the ring's label moves left, clear of the bail's label just above it,
      const left = l.side === 'l' || (tall || S < 640) && l.part === 'ring';
      const w = l.w, dir = left ? -1 : 1;
      // Landscape: text sits beside the line. Portrait: text sits on top of it, at the screen edge.
      const end = tall ? (left ? inset : W - inset) : W / 2 + dir * box.width * .27;
      const reach = x + (end - x) * l.t;
      l.line.setAttribute('d', `M${x} ${y}H${reach}`);
      l.dot.setAttribute('cx', x); l.dot.setAttribute('cy', y); l.dot.style.opacity = l.t;
      const tx = tall ? (left ? inset : W - inset - w) : (left ? end - 14 - w : end + 14);
      l.el.style.transform = `translate(${tx}px,${tall ? y - l.h - 9 : y - 16}px)`;
      l.el.style.textAlign = tall ? (left ? 'left' : 'right') : '';
      l.el.style.opacity = Math.max(0, l.t * 2 - 1);
    }
  }
  const edge = () => parseFloat(getComputedStyle($('.bar')).paddingLeft);
  const measure = () => labels.forEach(l => { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; });

  /* ---------- looping films ---------- */
  const films = [...document.querySelectorAll('video')].map(el => ({ el, on: false, name: '' }));
  const blobs = {};
  let silkOn = false, ready = false;
  // Each film is fetched whole before the page opens. Browsers block that when the page is opened as a file,
  // so there the video element buffers from disk instead.
  function loadFilm(f) {
    const name = f.el.dataset[portrait.matches ? 'tall' : 'wide'];
    if (name === f.name) return Promise.resolve();
    f.name = name;
    f.el.poster = `video/${name}.webp`;
    if (calm) return load(f.el.poster).catch(() => {});
    const url = `video/${name}.mp4`;
    const file = blobs[name] || (blobs[name] = location.protocol === 'file:' ? Promise.resolve(url)
      : fetch(url).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => url));
    return file.then(s => new Promise(ok => {
      if (f.name !== name) return ok();
      f.el.addEventListener('canplaythrough', ok, { once: true });
      f.el.addEventListener('error', ok, { once: true });
      setTimeout(ok, 6000); // phones in low-power mode may never report ready; the poster covers that
      f.el.preload = 'auto'; f.el.src = s; f.el.load();
    })).then(playFilms);
  }
  // Only the film on screen runs.
  function playFilms() {
    if (calm || !ready) return;
    for (const f of films) {
      const on = f.on && (!silk.contains(f.el) || silkOn);
      if (on && f.el.paused) f.el.play().catch(() => {}); else if (!on && !f.el.paused) f.el.pause();
    }
  }
  const seen = new IntersectionObserver(es => {
    es.forEach(e => { films.find(f => f.el === e.target).on = e.isIntersecting; });
    playFilms();
  });

  /* ---------- clover-shaped reveal ---------- */
  const silk = $('#silk'), mask = { r: 0 };
  function paintMask() {
    const w = mask.r * Math.max(innerWidth, S) * 4.6;
    const cy = S * stageY();
    silk.style.visibility = mask.r > 0 ? 'visible' : 'hidden';
    silkOn = mask.r > 0; playFilms();
    const size = `${w}px ${w}px`, pos = `${innerWidth / 2 - w / 2}px ${cy - w / 2}px`;
    silk.style.maskSize = silk.style.webkitMaskSize = size;
    silk.style.maskPosition = silk.style.webkitMaskPosition = pos;
  }
  const stageY = () => .615 * (gsap.getProperty(stage, 'scaleX') || 1);

  /* ---------- scroll film ---------- */
  function buildFilm() {
    const mm = gsap.matchMedia();
    mm.add({ tall: '(max-aspect-ratio:1/1)', wide: '(min-aspect-ratio:1/1)' }, c => {
      const tall = c.conditions.tall, pin = '.film__pin';
      const heroScale = tall ? .84 : 1, ratio = innerWidth / S;
      // Parts view: bail to back plate spans .10-.74 of the frame, so its middle (.42) goes to the middle of the screen.
      // On tall screens the chain fills the top, so the balance point sits slightly lower.
      const parts = tall ? Math.min(.95, ratio * 1.58) : 1;
      const partsDrop = Math.min((tall ? .53 : .5) - .42 * parts, .24 * parts);
      // Close-up: the pearl is .79 of the frame wide and centred in it. Leave the side margins free.
      const pearl = tall ? Math.min(.62, (innerWidth - 2 * edge()) / (.79 * S)) : Math.min(1, ratio * .58);
      const pearlDrop = (tall ? .35 : .5) - .5 * pearl;
      document.documentElement.style.setProperty('--pearl-scale', pearl);
      gsap.set(stage, { xPercent: -50, scale: heroScale, x: 0, yPercent: 0 });
      // How far the stage drops, as a share of screen height, to centre what is showing.
      const drop = share => share / 1.25 * 100;
      gsap.set(['#pearl', '#beads', '#yearline', '#year', '#silkText'], { autoAlpha: 0 });
      labels.forEach(l => { l.t = 0; });
      mask.r = 0; paintMask();

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: '#film', start: 'top top', end: 'bottom bottom', scrub: smooth || calm ? true : .6 }
      });
      const frames = (from, to, at, dur) => tl.fromTo(view, { frame: from }, { frame: to, duration: dur, immediateRender: false }, at);

      // The pendant comes apart
      frames(HERO, 100, 0, 18);
      tl.fromTo('.flank--hero span:first-child', { xPercent: 0, autoAlpha: 1 }, { xPercent: -28, autoAlpha: 0, duration: 7, ease: 'power1.in', immediateRender: false }, 1)
        .fromTo('.flank--hero span:last-child', { xPercent: 0, autoAlpha: 1 }, { xPercent: 28, autoAlpha: 0, duration: 7, ease: 'power1.in', immediateRender: false }, 1)
        .fromTo('.hero__line,.hero__hint', { autoAlpha: 1 }, { autoAlpha: 0, duration: 4, immediateRender: false }, 0)
        .to(stage, { scale: parts, yPercent: drop(partsDrop), duration: 14, ease: 'sine.inOut' }, 2);

      // On phones the narrowed chain would run through the header, so it steps aside.
      if (tall) tl.fromTo('.bar', { autoAlpha: 1 }, { autoAlpha: 0, duration: 3, immediateRender: false }, 4).to('.bar', { autoAlpha: 1, duration: 3 }, 78).to('.bar', { autoAlpha: 0, duration: 2 }, 92);

      // Every part is named, top to bottom
      frames(100, 130, 18, 16);
      labels.forEach((l, i) => {
        tl.fromTo(l, { t: 0 }, { t: 1, duration: 3, ease: 'power2.out' }, 17 + i * .8)
          .to(l, { t: 0, duration: 2, ease: 'power2.in' }, 32 + i * .15);
      });

      // Into the mother-of-pearl, on malachite green
      frames(130, 164, 34, 11);
      tl.to(pin, { backgroundColor: '#0c3a30', duration: 8 }, 36)
        .to('.bar', { color: '#fbf6f3', duration: 3 }, 38);
      tl.to(stage, { scale: pearl, yPercent: drop(pearlDrop), duration: 10, ease: 'sine.inOut' }, 35);
      frames(164, 190, 45, 13);
      tl.fromTo('#pearl', { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 45)
        .to('#pearl', { autoAlpha: 0, duration: 2.5 }, 56);

      // Beads return one by one
      frames(190, 250, 58, 18);
      tl.to(stage, { x: () => tall ? 0 : innerWidth * .19, scale: tall ? .74 : 1, yPercent: drop(tall ? .04 : .08), duration: 6, ease: 'sine.inOut' }, 58)
        .fromTo('#beads', { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 62)
        .to('#beads', { autoAlpha: 0, duration: 2.5 }, 73);

      // A full turn between the two halves of 1968
      frames(250, 305, 76, 14);
      tl.to(stage, { x: 0, scale: heroScale, yPercent: 0, duration: 6, ease: 'sine.inOut' }, 74)
        .to(pin, { backgroundColor: '#f1e4de', duration: 6 }, 74)
        .to('.bar', { color: '#17332c', duration: 3 }, 76)
        .fromTo('#year', { autoAlpha: 0 }, { autoAlpha: 1, duration: 4 }, 78)
        .fromTo('#year span:first-child', { xPercent: -16 }, { xPercent: 0, duration: 9, ease: 'power2.out' }, 78)
        .fromTo('#year span:last-child', { xPercent: 16 }, { xPercent: 0, duration: 9, ease: 'power2.out' }, 78)
        .fromTo('#yearline', { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 81);

      // The clover opens onto silk
      tl.fromTo(mask, { r: 0 }, { r: 1, duration: 9, ease: 'power2.in', onUpdate: paintMask }, 91)
        .fromTo('#silk video', { scale: 1.14 }, { scale: 1, duration: 13, ease: 'power1.out' }, 91)
        .fromTo('#silkText', { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 100)
        .to({}, { duration: 4 }, 103);

      return () => { gsap.set([stage, pin, '.bar'], { clearProps: 'transform,backgroundColor,color' }); };
    });
    return mm;
  }

  // The name stays in view and turns light over the green details section.
  function headerColour() {
    // Measured from the page itself: this first runs while the page is still locked to one screen.
    const paint = () => { $('.bar').classList.toggle('bar--on-green', !document.documentElement.classList.contains('is-loading') && $('#details').getBoundingClientRect().top < 50); };
    ScrollTrigger.create({ trigger: '#details', start: 'top 50px', end: 'max', onUpdate: paint, onRefresh: paint });
  }

  /* ---------- preload everything, then begin ---------- */
  // Four heart-shaped leaves grow from the centre, one per quarter of the real download.
  const leaves = [0, 90, 180, 270].map(deg => {
    const g = $('#loaderLeaves').appendChild(document.createElementNS(NS, 'g'));
    g.setAttribute('transform', `rotate(${deg})`);
    g.innerHTML = '<use href="#leaf" class="loader__bed"/><g><use href="#leaf" fill="url(#nacre)"/><use href="#leaf" fill="url(#gleam)"/></g>';
    return g;
  });
  const bloom = { p: 0, apart: 0 };
  function paintLeaves() {
    leaves.forEach((g, i) => {
      const t = Math.max(0, Math.min(1, bloom.p * 4 - i)), s = 1 - (1 - t) ** 3;
      g.lastChild.setAttribute('transform', `translate(0 ${-bloom.apart * 420}) scale(${s})`);
      g.firstChild.style.opacity = 1 - Math.min(1, bloom.apart * 4);
    });
  }
  if (calm) $('#nacre animateTransform').remove();
  paintLeaves();
  // Follows the download but never faster than a leaf can be seen to grow.
  let loaded = 0;
  const grown = new Promise(ok => {
    const step = (t, dt) => {
      bloom.p = Math.min(loaded, bloom.p + Math.min(dt, 50) / (calm ? 1 : 2600));
      paintLeaves();
      if (bloom.p >= 1) { gsap.ticker.remove(step); ok(); }
    };
    gsap.ticker.add(step);
  });

  const load = (url, tries = 2) => new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => tries > 1 ? load(url, tries - 1).then(ok, no) : no(url);
    im.src = url;
  });

  async function preload() {
    const page = [...document.querySelectorAll('img')].map(im => () => im.decode().catch(() => {}));
    const fonts = ['300 20px "Gilda Display"', '300 20px "Noto Serif Thai"', '300 20px Anuphan', '500 20px Anuphan']
      .map(f => () => document.fonts.load(f, 'กA1').catch(() => {}));
    const seq = Array.from({ length: FRAMES }, (_, i) => () => load(src(i)).then(im => { images[i] = im; }, () => { images[i] = null; }));
    const jobs = [...fonts, ...films.map(f => () => loadFilm(f)), ...page, ...seq], total = jobs.length;
    let done = 0;
    const tick = () => {
      loaded = ++done / total;
      $('#loader').setAttribute('aria-valuenow', Math.round(loaded * 100));
    };
    const worker = async () => { while (jobs.length) { await jobs.shift()(); tick(); } };
    await Promise.all(Array.from({ length: 12 }, worker));
    if (images.filter(Boolean).length < FRAMES * .5) throw new Error('sequence missing');
    // Have the opening frames decoded before the curtain lifts.
    const first = Math.round(view.frame);
    for (let i = first; i <= first + REACH; i++) if (images[i] && !bitmaps.has(i)) bitmaps.set(i, await createImageBitmap(images[i]));
    await grown;
  }

  let film;
  function begin() {
    ready = true; films.forEach(f => seen.observe(f.el));
    resize(); measure(); film = buildFilm(); headerColour(); draw();
    gsap.ticker.add(() => { draw(); placeLabels(); });

    const unlock = () => { document.documentElement.classList.remove('is-loading'); if (lenis) { lenis.resize(); lenis.start(); } ScrollTrigger.refresh(); };
    const loader = $('#loader');
    if (new URLSearchParams(location.search).has('hold')) return;
    if (calm) { loader.remove(); unlock(); return; }
    gsap.set('.flank--hero span,.hero__line,.hero__hint,.bar', { autoAlpha: 0 });
    gsap.timeline({ onComplete: unlock })
      .to('.loader__text', { opacity: 0, duration: .3 })
      // The leaves part, as the pendant is about to, and the green gives way to blush.
      .to(bloom, { apart: 1, duration: 1.1, ease: 'power2.in', onUpdate: paintLeaves }, .2)
      .to(loader, { backgroundColor: '#f1e4de', duration: .8, ease: 'none' }, .45)
      .to('.loader__clover', { opacity: 0, duration: .45, ease: 'none' }, .85)
      .to(loader, { autoAlpha: 0, duration: .5, onComplete: () => loader.remove() }, 1.15)
      .to(view, { frame: HERO, duration: 2.6, ease: 'none' }, .8)
      .fromTo('.flank--hero span:first-child', { xPercent: 14 }, { xPercent: 0, autoAlpha: 1, duration: 1.5, ease: 'power3.out' }, 1.9)
      .fromTo('.flank--hero span:last-child', { xPercent: -14 }, { xPercent: 0, autoAlpha: 1, duration: 1.5, ease: 'power3.out' }, 1.9)
      .to('.hero__line,.hero__hint,.bar', { autoAlpha: 1, duration: 1 }, 2.6);
  }

  history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  resize();
  silk.style.visibility = 'hidden';
  let width = innerWidth, height = innerHeight;
  addEventListener('resize', () => {
    // Mobile address bars change the height constantly; svh keeps the layout still, so ignore those.
    if (innerWidth === width && Math.abs(innerHeight - height) < 120) return;
    width = innerWidth; height = innerHeight;
    resize(); measure();
    if (film) { film.revert(); film = buildFilm(); films.forEach(loadFilm); }
    ScrollTrigger.refresh();
  });
  $('#replay').addEventListener('click', () => {
    jump(0, { immediate: true });
    if (!calm) gsap.fromTo(view, { frame: 0 }, { frame: HERO, duration: 2.6, ease: 'none', delay: 1 });
  });
  preload().then(begin, () => {
    $('#loaderText').textContent = 'โหลดภาพไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วเปิดหน้านี้ใหม่อีกครั้ง';
  });
})();
