/* 06 · Check: scripted builds for s-reliable (the γ solution path) and s-lexvla (the shared word space).
   The markup holds the final state of every build. update() renders any step directly and adds motion only when
   info.animate is true (a single forward step); back, jumps, overview, print and ?static draw the final state at once. */
(() => {
  'use strict';

  // Cancel this script's Web Animations only; CSS transitions stay.
  const isCss = (a) => (window.CSSAnimation && a instanceof window.CSSAnimation)
    || (window.CSSTransition && a instanceof window.CSSTransition);
  const clearAnims = (els) => els.forEach((el) => el.getAnimations().forEach((a) => { if (!isCss(a)) a.cancel(); }));
  const all = (root, sel) => Array.from(root.querySelectorAll(sel));

  // Apply a state without CSS transitions (for jumps), then re-enable them.
  const instant = (slide, cls, fn) => {
    slide.classList.add(cls);
    fn();
    void slide.offsetWidth;
    slide.classList.remove(cls);
  };

  /* ---------------------------------------------------------------------------------------------
     s-reliable. Step 0: the penalty is strict, every γ sits at zero (cursor at the left). Step 1: the penalty
     relaxes (the cursor sweeps right and the γ paths are revealed behind it); each wrong label is dropped in the
     scatter as soon as its γ leaves zero; the two end labels appear when the sweep is done. Step 3: the
     Knockoffs-SPR race (label vs decoy) is swept in the same way.
     ------------------------------------------------------------------------------------------- */
  const RL = { x0: 590, w: 440, clip0: 8, clipW: 460, sweep: 1500 };

  const rlSweep = (slide, t) => {
    slide.querySelector('.rl-cliprect').setAttribute('width', String(RL.clip0 + t * (RL.clipW - RL.clip0)));
    slide.querySelector('.rl-cursor').setAttribute('transform', `translate(${RL.x0 + t * RL.w} 0)`);
    all(slide, '.rl-pt.rl-w').forEach((p) => {
      const out = t > Number(p.dataset.b) + 0.03;
      p.classList.toggle('is-out', out);
      const st = slide.querySelector(`.rl-stick[data-k="${p.dataset.k}"]`);
      if (st) st.classList.toggle('is-out', out);
    });
  };

  const rlRace = (slide, t) => {
    slide.querySelector('.rl-rcliprect').setAttribute('width', String(t * 250));
  };

  const rlRender = (slide, step) => {
    const cursor = slide.querySelector('.rl-cursor');
    slide.classList.remove('rl-running');
    slide.classList.toggle('rl-strict', step === 0);
    cursor.classList.toggle('is-gone', step > 0);
    rlSweep(slide, step === 0 ? 0 : 1);
    rlRace(slide, 1);
  };

  const rlPlayPath = (slide, run) => {
    const cursor = slide.querySelector('.rl-cursor');
    slide.classList.add('rl-running');
    slide.classList.remove('rl-strict');
    cursor.classList.remove('is-gone');
    rlSweep(slide, 0);
    FF.tween({
      dur: RL.sweep, delay: 250, run, easing: FF.ease.inOut,
      onUpdate: (t) => rlSweep(slide, t),
      onDone: () => {
        cursor.classList.add('is-gone');
        slide.classList.remove('rl-running');
      },
    });
    run.onCancel(() => { slide.classList.remove('rl-running'); });
  };

  const rlPlayRace = (slide, run) => {
    rlRace(slide, 0);
    FF.tween({ dur: 1000, delay: 350, run, easing: FF.ease.linear, onUpdate: (t) => rlRace(slide, t) });
  };

  Deck.register('s-reliable', {
    steps: 3,
    update(slide, step, info) {
      const run = FF.run(slide);
      // Entering has nothing to animate here (step 0 is a still); draw it at once like a jump.
      if (!info.animate || info.entering) { instant(slide, 'rl-instant', () => rlRender(slide, step)); return; }
      rlRender(slide, step);
      if (step === 1 && info.prev === 0) rlPlayPath(slide, run);
      if (step === 3 && info.prev === 2) rlPlayRace(slide, run);
    },
    leave(slide) {
      FF.cancel(slide);
      slide.classList.remove('rl-running');
    },
  });

  /* ---------------------------------------------------------------------------------------------
     s-lexvla. Step 0 (entering): the patch grid comes up on the image, then the image's word scores grow out of
     the shared vocabulary, then the caption's. Step 1: the word goes back to the patches (the arrow draws) and the
     PatchDis bars grow.
     ------------------------------------------------------------------------------------------- */
  const LX_SEL = '.lx-bi, .lx-bt, .lx-patches, .lx-back, .lx-bar i';
  const grow = (el, delay, run, dur = 520) => FF.animate(el, [
    { transform: 'scaleX(0)' },
    { transform: 'scaleX(1)' },
  ], { duration: dur, delay, fill: 'both' }, run);

  const lxIntro = (slide, run) => {
    FF.animate(slide.querySelector('.lx-patches'), [{ opacity: 0 }, { opacity: 1 }],
      { duration: 420, delay: 150, fill: 'both' }, run);
    all(slide, '.lx-bi').forEach((b, i) => grow(b, 500 + i * 110, run));
    all(slide, '.lx-bt').forEach((b, i) => grow(b, 1050 + i * 110, run));
  };

  const lxBack = (slide, run) => {
    const arrow = slide.querySelector('.lx-back');
    const len = arrow.getTotalLength();
    FF.animate(arrow, [
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: len },
      { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 },
    ], { duration: 650, delay: 250, fill: 'both', easing: 'cubic-bezier(.45,0,.25,1)' }, run);
    all(slide, '.lx-bar i').forEach((b, i) => grow(b, 650 + i * 160, run, 700));
  };

  Deck.register('s-lexvla', {
    steps: 1,
    update(slide, step, info) {
      const run = FF.run(slide);
      clearAnims(all(slide, LX_SEL));
      if (!info.animate) return;
      if (step === 0 && info.entering) lxIntro(slide, run);
      if (step === 1 && info.prev === 0) lxBack(slide, run);
    },
    leave(slide) {
      FF.cancel(slide);
      clearAnims(all(slide, LX_SEL));
    },
  });
})();
