/* 05 · Render (s-asuka, s-p2g, s-seele, s-direct): the key-idea diagrams.
   The markup always holds the final state of every build. update() only adds motion on a single forward step
   (info.animate); any other entry (back, jump, overview, print, ?static) cancels the script's animations and adds
   .r5-snap for a frame, so the custom CSS transitions in css/sec-05.css land at once too.
   - s-asuka step 1: Stable Diffusion's fill appears under the text prompt. Step 2: the text prompt leaves; the MAE
     guess (from the visible pixels) slides into the condition slot of the same frozen generator; the decoder gets the
     visible pixels; the output turns into ASUKA's fill.
   - s-p2g step 1: copies of the five candidates fly into shuffled small groups, through the ranker into sorted
     partial orders, then into the merge box, where the duplicates collapse into one global ranking.
   - s-seele step 1: each learned task prompt plugs into the one frozen model, and its repair appears in the scene.
     The "before / after" pill follows the SEELE loop, which cycles four 3.2 s examples (crossfade around 1.45 s).
   - s-direct step 1: photo -> rough 3D proxy (posed) -> geometry / appearance / context, three separate paths into
     one generator -> output. */
(() => {
  'use strict';

  const all = (root, sel) => Array.from(root.querySelectorAll(sel));
  const one = (root, sel) => root.querySelector(sel);

  const snap = (slide, info) => {
    if (info.animate) return;
    slide.classList.add('r5-snap');
    void slide.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => slide.classList.remove('r5-snap')));
  };

  // Cancel this script's Web Animations only (CSS transitions of the builds stay).
  const isCss = (a) => (window.CSSAnimation && a instanceof window.CSSAnimation)
    || (window.CSSTransition && a instanceof window.CSSTransition);
  const clearAnims = (slide) => {
    const anims = slide.getAnimations ? slide.getAnimations({ subtree: true })
      : all(slide, '*').flatMap((el) => el.getAnimations());
    anims.forEach((a) => { if (!isCss(a)) a.cancel(); });
  };

  const fadeIn = (el, delay, run, dur = 300) => el && FF.animate(el, [{ opacity: 0 }, { opacity: 1 }],
    { duration: dur, delay, fill: 'both' }, run);
  const fadeOut = (el, delay, run, dur = 260) => el && FF.animate(el, [{ opacity: 1 }, { opacity: 0 }],
    { duration: dur, delay, fill: 'both' }, run);
  // HTML elements pop with a small scale; SVG elements only fade (transform-box support differs across browsers).
  const pop = (el, delay, run, dur = 320) => {
    if (!el) return null;
    if (el instanceof HTMLElement) {
      return FF.animate(el, [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }],
        { duration: dur, delay, fill: 'both', easing: 'cubic-bezier(.3,1.4,.5,1)' }, run);
    }
    return fadeIn(el, delay, run, dur);
  };
  // Keep an element visible until `at`, then fade it out (for a caption that a CSS build already hid).
  const holdOut = (el, at, run, dur = 280) => el && FF.animate(el, [
    { opacity: 1 }, { opacity: 1, offset: at / (at + dur) }, { opacity: 0 },
  ], { duration: at + dur, fill: 'both', easing: 'linear' }, run);
  const flash = (el, delay, run, dur = 420) => el && FF.animate(el, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }],
    { duration: dur, delay, fill: 'both', easing: 'linear' }, run);
  // Draw a wire (.w path) from its start, then land its arrowhead (.hd).
  const draw = (wire, delay, run, dur = 260) => {
    if (!wire) return;
    const path = one(wire, '.w');
    const head = one(wire, '.hd');
    const len = path.getTotalLength();
    FF.animate(path, [
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
    ], { duration: dur, delay, fill: 'both', easing: 'cubic-bezier(.45,0,.25,1)' }, run);
    if (head) fadeIn(head, delay + dur - 70, run, 120);
  };

  /* ---------------------------------------------------------------------------------------------
     s-asuka
     ------------------------------------------------------------------------------------------- */
  const asukaPrompt = (slide, run) => {
    fadeIn(one(slide, '.ak-out .pic.bad'), 380, run, 420);
    fadeIn(one(slide, '.caps .c1'), 380, run, 420);
  };

  const asukaGuess = (slide, run) => {
    draw(one(slide, '.ak-new .k1'), 120, run, 220);
    pop(one(slide, '.ak-mae'), 280, run, 300);
    draw(one(slide, '.ak-new .k2'), 460, run, 180);
    pop(one(slide, '.ak-guess'), 600, run, 340);
    fadeIn(one(slide, '.ak-guess-lbl'), 720, run);
    flash(one(slide, '.ak-flash'), 920, run, 460);
    draw(one(slide, '.ak-new .k3'), 1020, run, 460);
    fadeIn(one(slide, '.ak-new .k3t'), 1180, run);
    fadeIn(one(slide, '.ak-dec-on'), 1380, run, 300);
    fadeIn(one(slide, '.ak-out .pic.good'), 1500, run, 380);
    holdOut(one(slide, '.caps .c1'), 1460, run, 200);
    fadeIn(one(slide, '.caps .c2'), 1640, run, 300);
  };

  Deck.register('s-asuka', {
    update(slide, step, info) {
      snap(slide, info);
      const run = FF.run(slide);
      clearAnims(slide);
      if (!info.animate || info.entering) return;
      if (step === 1 && info.prev === 0) asukaPrompt(slide, run);
      if (step === 2 && info.prev === 1) asukaGuess(slide, run);
    },
    leave(slide) { FF.cancel(slide); clearAnims(slide); },
  });

  /* ---------------------------------------------------------------------------------------------
     s-p2g: thumbnails are <g class="th" data-c data-x data-y>; .cand (5), .grp / .po (3 rows x 3), .gl (5).
     ------------------------------------------------------------------------------------------- */
  const xy = (g) => ({ x: Number(g.dataset.x), y: Number(g.dataset.y) });

  // Move every item from (dx, dy) to its own place (or, with `away`, from its place to (dx, dy)), staggered.
  const fly = (items, { delay = 0, dur = 420, stagger = 30, run, away = false, fade = 'in' }) => {
    const set = (it, e, a) => {
      const k = away ? e : 1 - e;
      it.el.setAttribute('transform', `translate(${(it.dx * k).toFixed(1)} ${(it.dy * k).toFixed(1)})`);
      it.el.style.opacity = String(a);
    };
    items.forEach((it) => set(it, 0, fade === 'in' ? 0 : 1));
    const total = dur + stagger * Math.max(0, items.length - 1);
    return FF.tween({
      dur: total, delay, run, easing: FF.ease.linear,
      onUpdate: (_, t) => items.forEach((it, i) => {
        const local = FF.clamp((t * total - i * stagger) / dur);
        const e = FF.ease.inOut(local);
        const a = fade === 'in' ? FF.clamp(local * 4) : 1 - FF.clamp((local - 0.75) * 4);
        set(it, e, a);
      }),
    });
  };

  const p2gReset = (slide) => {
    all(slide, '.pg-flow .th').forEach((g) => { g.removeAttribute('transform'); g.style.opacity = ''; });
    all(slide, '.pg-flow .fly-clone').forEach((g) => g.remove());
    const big = one(slide, '.pg-big');
    if (big) big.textContent = '38.40';
  };

  const p2gPlay = async (slide, run) => {
    const svg = one(slide, '.pg-flow');
    const cand = {};
    all(svg, '.th.cand').forEach((g) => { cand[g.dataset.c] = g; });
    const grp = all(svg, '.th.grp');
    const po = all(svg, '.th.po');
    const gl = {};
    all(svg, '.th.gl').forEach((g) => { gl[g.dataset.c] = g; });
    const parts = (cls) => all(svg, `.${cls} > :not(.th):not(.fl-flash)`);

    fadeIn(one(svg, '.fl-1'), 0, run, 220);
    // 1. copies of the candidates are shuffled into small groups
    parts('fl-2').forEach((el) => fadeIn(el, 150, run, 240));
    fly(grp.map((g) => {
      const a = xy(cand[g.dataset.c]); const b = xy(g);
      return { el: g, dx: a.x - b.x, dy: a.y - b.y };
    }), { delay: 200, dur: 360, stagger: 22, run });
    // 2. the ranker orders each group with the query in view: copies pass through it into the partial orders
    parts('fl-3').forEach((el) => fadeIn(el, 620, run, 220));
    flash(one(svg, '.fl-flash.rk'), 700, run, 480);
    parts('fl-4').forEach((el) => fadeIn(el, 700, run, 220));
    fly(po.map((g) => {
      const src = grp.find((s) => s.dataset.r === g.dataset.r && s.dataset.c === g.dataset.c);
      const a = xy(src); const b = xy(g);
      return { el: g, dx: a.x - b.x, dy: a.y - b.y };
    }), { delay: 740, dur: 380, stagger: 20, run });
    // 3. merge: every copy of a candidate lands on its single place in the global ranking
    parts('fl-5').forEach((el) => fadeIn(el, 1180, run, 200));
    flash(one(svg, '.fl-flash.mg'), 1250, run, 480);
    parts('fl-6').forEach((el) => { if (!el.classList.contains('fl-top')) fadeIn(el, 1350, run, 240); });
    const order = ['b', 'c', 'e', 'd', 'a'];
    order.forEach((c, i) => fadeIn(gl[c], 1560 + i * 45, run, 200));
    pop(one(svg, '.fl-top'), 1760, run, 240);
    fadeIn(one(slide, '.pg-stat'), 1760, run, 300);
    fadeIn(one(slide, '.concl'), 2200, run, 400);
    const big = one(slide, '.pg-big');
    big.textContent = '35.56';
    if (!(await FF.wait(1240, run))) return;
    const clones = po.map((g) => {
      const c = g.cloneNode(true);
      c.classList.add('fly-clone');
      c.classList.remove('po');
      svg.appendChild(c);
      const a = xy(g); const b = xy(gl[g.dataset.c]);
      return { el: c, dx: b.x - a.x, dy: b.y - a.y };
    });
    run.onCancel(() => clones.forEach((c) => c.el.remove()));
    fly(clones, { dur: 400, stagger: 16, run, away: true, fade: 'out' })
      .then((ok) => { if (ok) clones.forEach((c) => c.el.remove()); });
    if (!(await FF.wait(580, run))) return;
    FF.countUp(big, 38.40, { from: 35.56, dur: 520, decimals: 2, run });
  };

  Deck.register('s-p2g', {
    update(slide, step, info) {
      snap(slide, info);
      const run = FF.run(slide);
      clearAnims(slide);
      p2gReset(slide);
      if (info.animate && !info.entering && step === 1 && info.prev === 0) p2gPlay(slide, run);
    },
    leave(slide) { FF.cancel(slide); clearAnims(slide); p2gReset(slide); },
  });

  /* ---------------------------------------------------------------------------------------------
     s-seele
     ------------------------------------------------------------------------------------------- */
  const PERIOD = 3.2;
  const SWITCH = 1.45; // middle of the crossfade

  const seelePill = (slide, run) => {
    const video = one(slide, '.se-vid video');
    const pill = one(slide, '.ctl-ba');
    if (!video || !pill) return;
    const paint = () => {
      const t = video.currentTime % PERIOD;
      pill.classList.toggle('is-after', !video.paused && t >= SWITCH);
    };
    paint();
    if (Deck.isStatic) return;
    let raf = requestAnimationFrame(function tick() {
      paint();
      raf = requestAnimationFrame(tick);
    });
    run.onCancel(() => cancelAnimationFrame(raf));
  };

  const seelePlay = (slide, run) => {
    const svg = one(slide, '.se-svg');
    const box = one(svg, '.se-flash');
    [1, 2, 3].forEach((k, i) => {
      const t = 300 + i * 400;
      fadeIn(one(svg, `.se-card.k${k}`), t, run, 280);
      draw(one(svg, `.wire.k${k}`), t + 160, run, 220);
      flash(box, t + 340, run, 380);
      fadeOut(one(svg, `.se-pre.p${k}`), t + 400, run, 260);
      fadeIn(one(svg, `.se-fix.f${k}`), t + 400, run, 260);
      pop(one(svg, `.se-fix.b${k}`), t + 440, run, 260);
    });
    fadeIn(one(slide, '.concl'), 1700, run, 400);
  };

  Deck.register('s-seele', {
    update(slide, step, info) {
      snap(slide, info);
      const run = FF.run(slide);
      clearAnims(slide);
      seelePill(slide, run);
      if (info.animate && !info.entering && step === 1 && info.prev === 0) seelePlay(slide, run);
    },
    leave(slide) { FF.cancel(slide); clearAnims(slide); },
  });

  /* ---------------------------------------------------------------------------------------------
     s-direct
     ------------------------------------------------------------------------------------------- */
  const directPlay = (slide, run) => {
    const how = one(slide, '.dr-how');
    fadeIn(one(how, '.dr-photo'), 0, run, 300);
    draw(one(how, '.wire.k0'), 220, run, 300);
    fadeIn(one(how, '.k0t'), 320, run);
    pop(one(how, '.dr-proxy'), 500, run, 340);
    fadeIn(one(how, '.dr-scene'), 640, run, 320);
    [1, 2, 3].forEach((k, i) => {
      draw(one(how, `.wire.k${k}`), 860 + i * 150, run, 260);
      fadeIn(one(how, `.k${k}t`), 940 + i * 150, run, 240);
    });
    flash(one(how, '.dr-flash'), 1340, run, 440);
    draw(one(how, '.wire.k4'), 1400, run, 180);
    pop(one(how, '.dr-out'), 1540, run, 340);
    fadeIn(one(slide, '.concl'), 1950, run, 400);
  };

  Deck.register('s-direct', {
    update(slide, step, info) {
      snap(slide, info);
      const run = FF.run(slide);
      clearAnims(slide);
      if (info.animate && !info.entering && step === 1 && info.prev === 0) directPlay(slide, run);
    },
    leave(slide) { FF.cancel(slide); clearAnims(slide); },
  });
})();
