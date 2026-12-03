/* 03 · Store: scripted builds for s-nvg, s-affinetok and s-neuropictor.
   The markup (or init) always holds the final state of every build; update() first draws that final state, then adds
   motion only when info.animate is true (a single forward step). Backwards, jumps, overview, print and ?static show the
   final state at once. */
(() => {
  'use strict';

  const all = (root, sel) => Array.from(root.querySelectorAll(sel));
  // Cancel this script's Web Animations only; CSS animations and transitions stay.
  const isCss = (a) => (window.CSSAnimation && a instanceof window.CSSAnimation)
    || (window.CSSTransition && a instanceof window.CSSTransition);
  const clearAnims = (els) => els.forEach((el) => el.getAnimations().forEach((a) => { if (!isCss(a)) a.cancel(); }));
  const fadeIn = (el, delay, run, dur = 220) => FF.animate(el, [{ opacity: 0 }, { opacity: 1 }],
    { duration: dur, delay, fill: 'both', easing: 'ease-out' }, run);
  const popIn = (el, delay, run, dur = 280) => FF.animate(el, [
    { opacity: 0, transform: 'scale(.4)' },
    { opacity: 1, transform: 'none' },
  ], { duration: dur, delay, fill: 'both', easing: 'cubic-bezier(.3,1.4,.5,1)' }, run);


  /* ---------------------------------------------------------------------------------------------
     s-nvg. One 16x16 latent grid per tile (NVG arXiv 2508.12811, Fig. 1a dog).
     L6: NVG's stage-6 structure map (64 labels, one character each, base-64), read from the paper's figure; the
     structure maps are nested halves, so the stage-s label of a cell is L6 >> (6 - s) (checked for s = 0..6).
     COL: the average colour of each latent cell in the final image (hex, row by row). Every region is painted with
     its mean colour; VAR-style blocks are painted the same way. Stage 8 = 256 distinct tokens = every cell.
     ------------------------------------------------------------------------------------------- */
  const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const L6 = [
    'A7GKJLD381829286',
    '59FLXPJ73902C002',
    '6KdOfLQJF10FEE1r',
    'KOkygzVJDGHI1CI9',
    'NlkivyMjGBEGA8E3',
    'Njl_yUklHAq6C36C',
    'iZRl-_xjHDDBH7F5',
    'x-QTkVUK7PvodMII',
    'Qz__xNTR5BBuSSSu',
    'gOVNVRO-zu5PTZSc',
    'fcMQ-eefTZUvbcar',
    'fhPMihWeYYbiuptU',
    'WXzwLdhYWaaw4qom',
    'cegRxXgawr4qoptr',
    'YhdybXwsmmmsnsnp',
    'WbjZvttpn4nqso4A'
  ].join('');
  const COL = [
    '45314947334c5e46635f46646048655d4461553e5a4e38504a344a463146422f43412e413f2c403c2a3c362737302331',
    '4a364e4b3751624a6671606887797877676b614963573e5a5038514c354d4a334a483148473048432d443c2a3e372637',
    '4f3951503d538070718a7e71ada29a8a7f757e7271654d6959405c533a555037524f36504c344e4a324a442e453d2a3d',
    '513c567a6d718e837a92887ca79c9194887e7b6f69806d7f6145665b405f583d5c553a595137534f34514b324e462e46',
    '56464b998f8e8c8277978e81afa298988a82776c648c7d89664a6a5e42605c3f5e593c5c5539575135524e334f482f49',
    '6d5f5ab0aba98b8077887d6e8f78706c5753887e79907f8b694b6b6143635d405e5b3e5d593c5a5537544f344f4b314c',
    '867a77b6b3b47c70677c7063b3a0979778737c706ea3949e6b4c6e6645666242615f3f5f5f3f60583a575337524d3446',
    '9d9694b6b2b173675a5b4e3e6f60546c5b515e4752705b6b6a4d66694c666f536a80686d8a7570867267867262836f5c',
    '978f83847c6f7265566b5e4e766b5e64594c6457496b5d5465574d594a3f6d5d4dad9b81b39d84b19b80ad987ba99376',
    'cfbea8b6a8966e61527265579287799e907fb6a491c1b09ac4b19ca897866b5b4ea18b74cbb293c6ac8ebda587ae997e',
    'f1dec4ead9c1918375807264d8c7b2e6d1bbe7d0b9e6ceb6e4ccb3dec6aea5907da9927ad0b699c5ae90a3806e68332d',
    'fae5ccf6e2caac9c8b7c6d5cb7a58df0dcc5ecd6beebd5bce2cbb3dbc4abd3bba1ceb497be9a8588433d660b0e63080d',
    'fae8d0faebd2c1b2a38b7866aa9780eddbc5ead6bee2cdb3dcc6aed1b5a0bd8e7fa14c47851318810c137e0a1171090f',
    'faebd5f8ebd3d9c7afa0846cbba78ee9d7c0e1cdb6d6ae9cb9635d9d1e23950f16930e15920d158a0d14800b1273090f',
    'f3e5cef7ead2ebdac3d5c1abe3d1bbddbdacb95a569c161a9f11199c0f179a0f17950d158f0c14890c13820b1178090f',
    'f3e4ccefe2cce8dac7ddc6b3c67871a72427a01319a21219a210189f0e189c0e17980e16960e15940d15860b1274090e'
  ].join('');
  const lab6 = Array.from(L6, (ch) => B64.indexOf(ch));
  const rgb = Array.from({ length: 256 }, (_, i) => [0, 2, 4].map((k) => parseInt(COL.substr(i * 6 + k, 2), 16)));
  const hex = (c) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
  const meanFill = (key) => {
    const acc = new Map();
    for (let i = 0; i < 256; i += 1) {
      const k = key(i);
      const a = acc.get(k) || [0, 0, 0, 0];
      a[0] += rgb[i][0]; a[1] += rgb[i][1]; a[2] += rgb[i][2]; a[3] += 1;
      acc.set(k, a);
    }
    return Array.from({ length: 256 }, (_, i) => {
      const a = acc.get(key(i));
      return hex([a[0] / a[3], a[1] / a[3], a[2] / a[3]]);
    });
  };
  const fills = new Map();
  const nvgFill = (s) => {
    const id = `n${s}`;
    if (!fills.has(id)) fills.set(id, s >= 8 ? rgb.map(hex) : meanFill((i) => lab6[i] >> (6 - s)));
    return fills.get(id);
  };
  const varFill = (g) => {
    const id = `v${g}`;
    const b = 16 / g;
    if (!fills.has(id)) fills.set(id, meanFill((i) => Math.floor((i >> 4) / b) * g + Math.floor((i & 15) / b)));
    return fills.get(id);
  };
  // Grid lines: NVG keeps every cell line (same grid); VAR draws only its block borders.
  const linesD = (g) => {
    let d = '';
    for (let k = 1; k < g; k += 1) {
      const p = (16 / g) * k;
      d += `M0 ${p}H16M${p} 0V16`;
    }
    return d;
  };
  const NVG_STAGE = [0, 2, 4, 6, 8];   // columns: 1, 4, 16, 64, 256 distinct tokens
  const VAR_GRID = [1, 2, 4, 8, 16];

  const paint = (svg, colours) => { svg.nvgRects.forEach((r, i) => { r.style.fill = colours[i]; }); };
  const paintVar = (svg, g) => { paint(svg, varFill(g)); svg.nvgLines.setAttribute('d', linesD(g)); };

  const nvgFinal = (slide) => {
    slide.classList.remove('nvg-anim');
    clearAnims(all(slide, '.nvg-cmp [data-col]'));
    all(slide, '.nvg-t').forEach((svg) => {
      const c = Number(svg.dataset.col);
      if (svg.dataset.kind === 'var') paintVar(svg, VAR_GRID[c]);
      else paint(svg, nvgFill(NVG_STAGE[c]));
    });
  };

  // Columns appear left to right; each new tile starts as the previous column and splits: VAR's blocks into four,
  // NVG's regions in two and in two again (stage 2c-1, then 2c; stage 7 is not in the figure, so 6 goes to 8).
  const nvgPlay = (slide, run) => {
    const col = (c, sel) => slide.querySelector(`${sel}[data-col="${c}"]`);
    for (let c = 1; c < 5; c += 1) {
      paintVar(col(c, '.nvg-t[data-kind="var"]'), VAR_GRID[c - 1]);
      paint(col(c, '.nvg-t[data-kind="nvg"]'), nvgFill(NVG_STAGE[c - 1]));
    }
    void slide.offsetWidth;
    slide.classList.add('nvg-anim');
    const events = [];
    for (let c = 1; c < 5; c += 1) {
      const t = 120 + (c - 1) * 330;
      const v = col(c, '.nvg-t[data-kind="var"]');
      const n = col(c, '.nvg-t[data-kind="nvg"]');
      [col(c, '.nvg-n'), v, n].forEach((el) => fadeIn(el, t, run, 140));
      fadeIn(col(c, '.nvg-c'), t + 200, run, 220);
      events.push([t + 90, () => paintVar(v, VAR_GRID[c])]);
      if (c < 4) {
        events.push([t + 90, () => paint(n, nvgFill(NVG_STAGE[c] - 1))]);
        events.push([t + 250, () => paint(n, nvgFill(NVG_STAGE[c]))]);
      } else {
        events.push([t + 170, () => paint(n, nvgFill(8))]);
      }
    }
    events.sort((a, b) => a[0] - b[0]);
    let last = 0;
    FF.sequence(run, events.map(([t, fn]) => { const d = t - last; last = t; return [d, fn]; }))
      .then((done) => { if (done) FF.wait(260, run).then((ok) => { if (ok) slide.classList.remove('nvg-anim'); }); });
  };

  Deck.register('s-nvg', {
    init(slide) {
      all(slide, '.nvg-t').forEach((svg) => {
        svg.nvgRects = Array.from({ length: 256 }, (_, i) => FF.svg('rect', {
          x: i & 15, y: i >> 4, width: 1.04, height: 1.04,
        }));
        svg.nvgRects.forEach((r) => svg.appendChild(r));
        svg.nvgLines = FF.svg('path', { class: 'nvg-lines', d: linesD(16) });
        svg.appendChild(svg.nvgLines);
      });
    },
    update(slide, step, info) {
      const run = FF.run(slide);
      nvgFinal(slide);
      if (info.animate && info.entering && step === 0) nvgPlay(slide, run);
    },
    leave(slide) {
      FF.cancel(slide);
      nvgFinal(slide);
    },
  });

  /* ---------------------------------------------------------------------------------------------
     s-affinetok (the paper's Fig. 1(a) in plain words).
     Step 0 (forward entry): the code band builds left to right (clean -> noise -> noisy -> the generator denoises ->
     best guess); then the three meanings: true meaning, the projector read-out (earlier methods, grey dashed), the
     generator's decoded best guess (ink); then the grey "earlier methods shrink this" leg, the teal SAC gap, and the
     exact-split line.
     Step 1 (forward from 0): AffineTok trains the gap: the generator's meaning slides from the right next to the
     average of meanings, its path bending with it; then the check and the PMSA / GSCT chips.
     Step 2 (forward from 1): the 14 tokenizers pop in along x, then the fit line, the names and r = 0.96.
     ------------------------------------------------------------------------------------------- */
  const AT_GROUPS = ['.at-g1', '.at-g2', '.at-g3', '.at-g4', '.at-g5', '.at-g6', '.at-g7', '.at-g8', '.at-g9', '.at-g10', '.at-eq'];
  const AT_ANIM = `${AT_GROUPS.join(', ')}, .at-down-new, .at-out-new, .at-won, .at-how, `
    + '.ac-dot, .ac-fit, .ac-names text, .ac-r, .ac-rsub';
  // The step-1 path from the best guess down to the moved dot; ex = the dot's x (1390 before, 838 after).
  const AT_X0 = 1390;
  const AT_X1 = 838;
  const atPath = (ex) => `M1390 176 C1390 330, ${(ex + 22 * (AT_X0 - ex) / (AT_X0 - AT_X1)).toFixed(1)} 300, ${(ex + 2).toFixed(1)} 460`;

  const atFinal = (slide) => {
    clearAnims(all(slide, AT_ANIM));
    const dot = slide.querySelector('.at-out-new');
    const path = slide.querySelector('.at-down-new');
    if (dot) dot.setAttribute('cx', String(AT_X1));
    if (path) path.setAttribute('d', atPath(AT_X1));
  };

  const atPlayKey = (slide, run) => {
    const q = (sel) => slide.querySelector(sel);
    const at = [80, 220, 360, 500, 640, 900, 1160, 1380, 1600, 1860, 2060];
    AT_GROUPS.forEach((sel, i) => fadeIn(q(sel), at[i], run, 260));
  };

  const atPlayClose = (slide, run) => {
    const dot = slide.querySelector('.at-out-new');
    const path = slide.querySelector('.at-down-new');
    dot.setAttribute('cx', String(AT_X0));
    path.setAttribute('d', atPath(AT_X0));
    FF.tween({
      from: AT_X0, to: AT_X1, dur: 800, delay: 150, run,
      onUpdate: (x) => { dot.setAttribute('cx', x.toFixed(1)); path.setAttribute('d', atPath(x)); },
    });
    popIn(slide.querySelector('.at-won'), 1000, run, 320);
    fadeIn(slide.querySelector('.at-how'), 1150, run, 300);
  };

  const atPlayChart = (slide, run) => {
    all(slide, '.ac-dot').forEach((d, i) => popIn(d, 250 + i * 45, run, 260));
    fadeIn(slide.querySelector('.ac-fit'), 700, run, 400);
    all(slide, '.ac-names text').forEach((t) => fadeIn(t, 900, run, 300));
    fadeIn(slide.querySelector('.ac-r'), 950, run, 320);
    fadeIn(slide.querySelector('.ac-rsub'), 1050, run, 320);
  };

  Deck.register('s-affinetok', {
    update(slide, step, info) {
      const run = FF.run(slide);
      atFinal(slide);
      if (!info.animate) return;
      if (step === 0 && info.entering) atPlayKey(slide, run);
      if (step === 1 && info.prev === 0) atPlayClose(slide, run);
      if (step === 2 && info.prev === 1) atPlayChart(slide, run);
    },
    leave(slide) {
      FF.cancel(slide);
      atFinal(slide);
    },
  });

  /* ---------------------------------------------------------------------------------------------
     s-neuropictor (one page): the four key-idea chips light up left to right on a forward entry (CSS, .np-play).
     ------------------------------------------------------------------------------------------- */
  Deck.register('s-neuropictor', {
    update(slide, step, info) {
      FF.run(slide);
      slide.classList.remove('np-play');
      if (info.animate && info.entering) {
        void slide.offsetWidth;   // restart the CSS animation
        slide.classList.add('np-play');
      }
    },
    leave(slide) {
      FF.cancel(slide);
      slide.classList.remove('np-play');
    },
  });
})();
