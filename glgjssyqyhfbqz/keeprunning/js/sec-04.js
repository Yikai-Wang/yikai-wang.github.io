/* Section 04 · Evolve: scripted builds for s-anchors (FlashForward's key idea) and s-ff-race (port of worldmodel s-ff-race).
   The markup always holds the final state of every build; update() only adds motion when info.animate is true,
   and any other entry (jump, back, overview, print, ?static) shows the final state at once. */
(() => {
  'use strict';

  // Cancel this script's Web Animations only; CSS transitions stay.
  const isCss = (a) => (window.CSSAnimation && a instanceof window.CSSAnimation)
    || (window.CSSTransition && a instanceof window.CSSTransition);
  const clearAnims = (els) => els.forEach((el) => el.getAnimations().forEach((a) => { if (!isCss(a)) a.cancel(); }));
  const all = (root, sel) => Array.from(root.querySelectorAll(sel));

  const pop = (el, delay, run, dy = -26) => FF.animate(el, [
    { opacity: 0, transform: `translateY(${dy}px)` },
    { opacity: 1, transform: 'none' },
  ], { duration: 320, delay, fill: 'both' }, run);
  const show = (el, delay, run, dur = 140) => FF.animate(el, [{ opacity: 0 }, { opacity: 1 }],
    { duration: dur, delay, fill: 'both', easing: 'linear' }, run);

  /* ---------------------------------------------------------------------------------------------
     s-anchors: FlashForward's key idea (arXiv 2609.32540, Fig. 1b / Fig. 2, Sec. 3.1).
     Step 0 (forward entry): the renderer wavefront. Pipeline round n has GPU r (denoising step r + 1) working
     on chunk n - 1 - r, so one round is one anti-diagonal: the rounds sweep 1 -> 5, each live chunk publishes
     its in-flight KV to the next chunk at the same step (red) and hands itself down one step (slate); a chunk
     leaving GPU 4 is finished (green). The markup holds round 5, the final state.
     Step 1: the clean anchors drop in one by one, then their guidance bracket.
     Step 2: the clock-test timeline; frames up to the look-away, the jump arc across the gap, the anchor lands at
     t0 + delta, then frames resume.
     ------------------------------------------------------------------------------------------- */
  const WF = { px: 214, last: 5, ms: 380 };

  // Draw pipeline round n (0 = nothing yet, 5 = the markup's final state).
  const wfRound = (slide, n) => {
    const d = n - 1;
    all(slide, '.wf-cell').forEach((el) => {
      const r = Number(el.dataset.r);
      const k = Number(el.dataset.d);
      el.style.opacity = k <= d ? '' : '0';
      el.classList.toggle('live', k === d);
      el.classList.toggle('fin', r === 3 && k < d);
    });
    all(slide, '.wf-arrows > g').forEach((el) => el.classList.toggle('on', Number(el.dataset.d) === d));
    all(slide, '.wf-ghost').forEach((el) => el.classList.toggle('on', n > 0 && Number(el.dataset.d) === d + 1));
  };

  const wfSweep = (slide, run) => {
    const rib = slide.querySelector('.wf-rib-clip .wf-rib');
    const ribX = (n) => `translateX(${(n - WF.last) * WF.px}px)`;
    run.onCancel(() => wfRound(slide, WF.last));
    wfRound(slide, 0);
    FF.animate(rib, [{ opacity: 0, transform: ribX(1) }, { opacity: 0, transform: ribX(1) }],
      { duration: 1, fill: 'forwards' }, run);
    const steps = [];
    for (let n = 1; n <= WF.last; n += 1) {
      steps.push([n === 1 ? 250 : WF.ms, () => {
        wfRound(slide, n);
        all(slide, `.wf-cell[data-d="${n - 1}"]`).forEach((el) => FF.animate(el, [
          { opacity: 0, transform: 'scale(.6)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1.2)' }, run));
        FF.animate(rib, [
          { opacity: n === 1 ? 0 : 1, transform: ribX(Math.max(1, n - 1)) },
          { opacity: 1, transform: ribX(n) },
        ], { duration: n === 1 ? 250 : WF.ms * 0.85, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }, run);
      }]);
    }
    FF.sequence(run, steps);
  };

  const anchorsIn = (slide, run) => {
    const fade = (el, delay, dur = 360) => FF.animate(el, [{ opacity: 0 }, { opacity: 1 }],
      { duration: dur, delay, fill: 'both', easing: 'linear' }, run);
    all(slide, '.wf-anchors > text:not(.wf-gap)').forEach((el) => fade(el, 150));
    all(slide, '.wf-anc').forEach((el, i) => pop(el, 260 + i * 170, run, -34));
    all(slide, '.wf-pl, .wf-gap').forEach((el) => fade(el, 560));
    fade(slide.querySelector('.wf-guide'), 820, 420);
  };

  const anchorsJump = (slide, run, t0 = 120) => {
    const pre = all(slide, '.an-pre');
    const post = all(slide, '.an-post');
    const arc = slide.querySelector('.an-arc');
    pre.forEach((c, i) => show(c, t0 + i * 18, run));
    const t1 = t0 + pre.length * 18;
    [slide.querySelector('.an-gap'), slide.querySelector('.an-gapt')].forEach((e) => show(e, t1, run, 300));
    const len = arc.getTotalLength();
    FF.animate(arc, [
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
    ], { duration: 650, delay: t1 + 200, fill: 'both', easing: 'cubic-bezier(.45,0,.25,1)' }, run);
    show(slide.querySelector('.an-jt'), t1 + 450, run, 300);
    pop(slide.querySelector('.an-land'), t1 + 820, run, -40);
    post.forEach((c, i) => show(c, t1 + 1050 + i * 18, run));
  };

  const AN_ANIMATED = '.an rect, .an path, .an text, .wf-cell, .wf-rib, .wf-anchors > text, .wf-anc, .wf-pl, .wf-gap, .wf-guide';

  Deck.register('s-anchors', {
    steps: 2,
    update(slide, step, info) {
      const run = FF.run(slide);
      clearAnims(all(slide, AN_ANIMATED));
      wfRound(slide, WF.last);
      if (!info.animate) return;
      if (step === 0 && info.entering) wfSweep(slide, run);
      if (step === 1 && info.prev === 0) anchorsIn(slide, run);
      if (step === 2 && info.prev === 1) anchorsJump(slide, run, 420);
    },
    leave(slide) {
      FF.cancel(slide);
      clearAnims(all(slide, AN_ANIMATED));
      wfRound(slide, WF.last);
    },
  });

  /* ---------------------------------------------------------------------------------------------
     s-ff-race: the race, played at 5x (the legend says so). Denoising time for a 65 s video, mean of 20 videos
     (Wan2.1-1.3B, 480p, 4 GPUs; arXiv 2609.32540, generation-time table). Self-Forcing here is its 4-GPU run;
     65.14 / 21.29 = 3.06x. All three bars share one time axis (full track = T_MAX), so they grow at the same
     speed and each stops at its own time: the final frame shows the gap. At 5x, Self-Forcing lands at 13.0 s, together with the
     end of its 65 s video, before the build. The race starts when the slide is entered and keeps running through the build.
     ------------------------------------------------------------------------------------------- */
  const RACE = [
    { m: 'sf', t: 65.14 },
    { m: 'hiar', t: 24.67 },
    { m: 'ours', t: 21.29 },
  ];
  const T_MAX = 65.14;   // the slowest lane fills the whole track
  const SPEED = 5;       // race playback speed (the user: 5x); the videos play at the same rate (data-rate="5")
  let racing = null;

  const lanesOf = (slide) => RACE.map((r) => {
    const col = slide.querySelector(`.rc-col[data-m="${r.m}"]`);
    return { t: r.t, bar: col.querySelector('.rc-track i'), time: col.querySelector('.rc-time') };
  });

  const setLane = (lane, frac, elapsed) => {
    lane.bar.style.transform = `scaleX(${FF.clamp(frac) * lane.t / T_MAX})`;
    lane.time.textContent = frac >= 1 ? `✓ ${lane.t.toFixed(2)} s` : `${elapsed.toFixed(1)} s`;
  };

  const restartVideos = (slide) => {
    all(slide, '.rc-grid video').forEach((v) => {
      try { v.currentTime = 0; } catch (e) { /* not seekable yet */ }
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    });
  };

  const startRace = (slide, lanes) => {
    const run = FF.run(slide);
    racing = run;
    restartVideos(slide);
    lanes.forEach((l) => setLane(l, 0, 0));
    let t0 = 0;
    let raf = 0;
    const frame = (now) => {
      if (!run.alive) return;
      if (!t0) t0 = now;
      const elapsed = ((now - t0) / 1000) * SPEED;
      let finished = true;
      lanes.forEach((l) => {
        const f = Math.min(1, elapsed / l.t);
        setLane(l, f, elapsed);
        if (f < 1) finished = false;
      });
      if (finished) { if (racing === run) racing = null; return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    run.onCancel(() => { cancelAnimationFrame(raf); if (racing === run) racing = null; });
  };

  Deck.register('s-ff-race', {
    steps: 1,
    update(slide, step, info) {
      const lanes = lanesOf(slide);
      if (racing && racing.alive && !info.entering) return;
      if (info.animate && info.entering && step === 0) { startRace(slide, lanes); return; }
      FF.cancel(slide);
      racing = null;
      lanes.forEach((l) => setLane(l, 1, l.t));
    },
    leave(slide) {
      FF.cancel(slide);
      racing = null;
    },
  });
})();
