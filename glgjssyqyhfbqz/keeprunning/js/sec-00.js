/* 00 · Shared: (1) fill the roadmap trackers <div class="track" data-at="store|jump|render|learn|act">;
   (2) draw the small wall clocks of this deck. Clock markup: <g class="oc-clock" data-clock="10:10"
   data-r="60" transform="translate(cx cy)"></g>. Drawn once at load; static markup otherwise. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const STAGES = [['store', 'Store'], ['jump', 'Evolve'], ['render', 'Render'], ['learn', 'Check']];
  const TIME = { store: '10:10', jump: '10:15', render: '10:15', learn: '10:15', act: '10:15' };
  document.querySelectorAll('#deck .track[data-at]').forEach((t) => {
    const at = t.dataset.at;
    const order = [...STAGES.map((s) => s[0]), 'act'];
    const idx = order.indexOf(at);
    t.setAttribute('aria-label', `Roadmap: ${at}`);
    const chip = (key, label, i) => {
      const c = document.createElement('span');
      c.className = 'tk ' + (i === idx ? 'now' : i < idx ? 'past' : 'next');
      if (i === idx) {
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '-14 -14 28 28');
        svg.setAttribute('aria-hidden', 'true');
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'oc-clock');
        g.setAttribute('data-clock', TIME[key]);
        g.setAttribute('data-r', '13');
        svg.appendChild(g);
        c.appendChild(svg);
      }
      c.appendChild(document.createTextNode(label));
      return c;
    };
    STAGES.forEach(([key, label], i) => {
      if (i) { const s = document.createElement('i'); s.className = 'tk-sep'; t.appendChild(s); }
      t.appendChild(chip(key, label, i));
    });
    const tail = document.createElement('span');
    tail.className = 'tk-tail';
    tail.textContent = '→';
    t.appendChild(tail);
    t.appendChild(chip('act', 'Act', 4));
  });
})();
/* 00 · Shared: draw the small wall clocks of this deck. Markup: <g class="oc-clock" data-clock="10:10"
   data-r="60" transform="translate(cx cy)"></g>. Drawn once at load; static markup otherwise. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    return e;
  };
  const pt = (deg, len) => {
    const a = (deg * Math.PI) / 180;
    return [(Math.sin(a) * len).toFixed(2), (-Math.cos(a) * len).toFixed(2)];
  };
  document.querySelectorAll('#deck g.oc-clock[data-clock]').forEach((g) => {
    const [h, m] = g.dataset.clock.split(':').map(Number);
    const r = Number(g.dataset.r || 60);
    g.appendChild(mk('circle', { class: 'oc-face', r, 'stroke-width': (r * 0.08).toFixed(1) }));
    for (let i = 0; i < 12; i += 1) {
      const [x1, y1] = pt(i * 30, r * 0.66);
      const [x2, y2] = pt(i * 30, r * 0.8);
      g.appendChild(mk('line', { class: 'oc-tick', x1, y1, x2, y2, 'stroke-width': (r * (i % 3 ? 0.03 : 0.06)).toFixed(1) }));
    }
    const hour = (h % 12) * 30 + m * 0.5;
    const minute = m * 6;
    const [hx, hy] = pt(hour, r * 0.45);
    const [mx, my] = pt(minute, r * 0.7);
    g.appendChild(mk('line', { class: 'oc-hand', x1: 0, y1: 0, x2: hx, y2: hy, 'stroke-width': (r * 0.09).toFixed(1) }));
    g.appendChild(mk('line', { class: 'oc-hand oc-min', x1: 0, y1: 0, x2: mx, y2: my, 'stroke-width': (r * 0.06).toFixed(1) }));
    g.appendChild(mk('circle', { class: 'oc-cap', r: (r * 0.08).toFixed(1) }));
  });
})();
