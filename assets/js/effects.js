/* ============================================================
   effects.js — звёзды, снег, искры, салют и музыкальная шкатулка
   ============================================================ */
(function () {
  'use strict';

  const NY = (window.NY = window.NY || {});
  const TAU = Math.PI * 2;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function debounce(fn, wait) {
    let timer = 0;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, wait);
    };
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Звёздное небо в заданных контейнерах ---------- */
  function seedStarfields() {
    const fields = document.querySelectorAll('.starfield');
    fields.forEach(function (field, index) {
      const count = parseInt(field.dataset.stars, 10) || 30;
      const rng = mulberry32(2027 + index * 977 + count * 13);
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const star = document.createElement('span');
        star.className = 'star';
        star.style.setProperty('--x', (rng() * 100).toFixed(2) + '%');
        star.style.setProperty('--y', (rng() * 100).toFixed(2) + '%');
        star.style.setProperty('--s', (1 + rng() * 1.9).toFixed(2) + 'px');
        star.style.setProperty('--dur', (2.4 + rng() * 4.2).toFixed(2) + 's');
        star.style.setProperty('--dl', (-rng() * 6).toFixed(2) + 's');
        if (i % 6 === 0) {
          star.style.background = '#ffe6b0';
          star.style.boxShadow = '0 0 8px rgba(255, 223, 155, 0.8)';
        }
        fragment.appendChild(star);
      }
      field.appendChild(fragment);
    });
  }

  /* ---------- Снег внутри снежного шара ---------- */
  function seedGlobeSnow() {
    const holder = document.getElementById('globeSnow');
    if (!holder) return;
    const rng = mulberry32(2701);
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 28; i++) {
      const dot = document.createElement('span');
      dot.className = 'snow-dot';
      dot.style.setProperty('--x', (5 + rng() * 90).toFixed(1) + '%');
      dot.style.setProperty('--y', (rng() * 100).toFixed(1) + '%');
      dot.style.setProperty('--s', (1.5 + rng() * 3.6).toFixed(1) + 'px');
      dot.style.setProperty('--dur', (4.2 + rng() * 5.8).toFixed(2) + 's');
      dot.style.setProperty('--del', (-rng() * 9).toFixed(2) + 's');
      dot.style.setProperty('--drift', ((rng() * 2 - 1) * 22).toFixed(1) + 'px');
      dot.style.setProperty('--o', (0.55 + rng() * 0.4).toFixed(2));
      fragment.appendChild(dot);
    }
    holder.appendChild(fragment);
  }

  /* ---------- Снег на экране открытки ---------- */
  function seedIntroSnow() {
    const holder = document.getElementById('introSnow');
    if (!holder) return;
    const rng = mulberry32(101);
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 36; i++) {
      const flake = document.createElement('span');
      flake.className = 'intro-snowflake';
      flake.style.left = (rng() * 100).toFixed(2) + '%';
      flake.style.width = (1.6 + rng() * 3.6).toFixed(1) + 'px';
      flake.style.height = flake.style.width;
      flake.style.setProperty('--y', (rng() * 100).toFixed(1) + '%');
      flake.style.setProperty('--dur', (8 + rng() * 9).toFixed(2) + 's');
      flake.style.setProperty('--dl', (-rng() * 16).toFixed(2) + 's');
      flake.style.setProperty('--drift', ((rng() * 2 - 1) * 70).toFixed(0) + 'px');
      flake.style.setProperty('--o', (0.35 + rng() * 0.5).toFixed(2));
      fragment.appendChild(flake);
    }
    holder.appendChild(fragment);
  }

  /* ---------- Падающий снег на canvas ---------- */
  class Snowfall {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.flakes = [];
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.raf = 0;
      this.last = 0;
      this.time = 0;
      this.started = false;
      this.running = false;
      this.frame = this.frame.bind(this);
      this.handleResize = debounce(this.resize.bind(this), 160);
      window.addEventListener('resize', this.handleResize);

      const self = this;
      const onMotionChange = function () {
        if (!self.started) return;
        if (motionQuery.matches) {
          self.stopLoop();
          self.drawStatic();
        } else if (!self.running) {
          self.last = performance.now();
          self.raf = requestAnimationFrame(self.frame);
          self.running = true;
        }
      };
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
    }

    start() {
      if (this.started) return;
      this.started = true;
      this.resize();
      if (motionQuery.matches) {
        this.drawStatic();
      } else {
        this.running = true;
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
      }
    }

    stopLoop() {
      cancelAnimationFrame(this.raf);
      this.running = false;
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.makeFlakes();
      if (this.started && motionQuery.matches) this.drawStatic();
    }

    makeFlakes() {
      const count = Math.round(Math.min(92, Math.max(34, this.w / 17)));
      const rng = mulberry32(777);
      this.flakes = [];
      for (let i = 0; i < count; i++) {
        this.flakes.push(this.newFlake(rng, true));
      }
    }

    newFlake(rng, anywhere) {
      const rand = rng || Math.random;
      const depth = 0.35 + rand() * 0.65;
      return {
        x: rand() * this.w,
        y: anywhere ? rand() * this.h : -12 - rand() * 24,
        r: (0.7 + depth * 2.5) * (0.75 + rand() * 0.45),
        vy: 20 + depth * 58,
        drift: 8 + rand() * 28,
        phase: rand() * TAU,
        sway: 0.35 + rand() * 0.75,
        alpha: 0.22 + depth * 0.55,
        gold: rand() < 0.26,
        depth: depth
      };
    }

    drawStatic() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      this.flakes.forEach(function (f) {
        ctx.globalAlpha = f.alpha * 0.85;
        ctx.fillStyle = f.gold ? '#ffe4a8' : '#fff8ec';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, TAU);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    frame(now) {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, 0.05);
      this.last = now;
      this.time += dt;

      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const t = this.time;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < this.flakes.length; i++) {
        const f = this.flakes[i];
        f.y += f.vy * dt;
        f.x += (Math.sin(f.phase + t * f.sway) * 16 + 10 * f.depth) * dt;
        if (f.y > h + 12) {
          const fresh = this.newFlake();
          fresh.x = Math.random() * w;
          fresh.y = -12;
          this.flakes[i] = fresh;
          continue;
        }
        if (f.x < -24) f.x = w + 24;
        if (f.x > w + 24) f.x = -24;

        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.gold ? '#ffe4a8' : '#fff8ec';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, TAU);
        ctx.fill();
        if (f.r > 2.1) {
          ctx.globalAlpha = f.alpha * 0.22;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 2.1, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  /* ---------- Искры, сердечки и салют ---------- */
  const FX = (function () {
    let canvas = null;
    let ctx = null;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let particles = [];
    let running = false;
    let raf = 0;
    let last = 0;
    const isMobile = function () { return window.innerWidth < 700; };

    function init(el) {
      canvas = el;
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', debounce(resize, 160));
    }

    function resize() {
      if (!canvas || !ctx) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function add(p) {
      if (!ctx) return;
      particles.push(p);
      start();
    }

    function pick(arr) {
      return arr[(Math.random() * arr.length) | 0];
    }

    function drawHeart(c, s) {
      c.beginPath();
      c.moveTo(0, s * 0.35);
      c.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.5, -s * 1.05, 0, -s * 0.42);
      c.bezierCurveTo(s * 0.5, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35);
      c.closePath();
      c.fill();
    }

    function drawStar4(c, s) {
      c.beginPath();
      c.moveTo(0, -s * 1.15);
      c.quadraticCurveTo(s * 0.18, -s * 0.18, s * 1.15, 0);
      c.quadraticCurveTo(s * 0.18, s * 0.18, 0, s * 1.15);
      c.quadraticCurveTo(-s * 0.18, s * 0.18, -s * 1.15, 0);
      c.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s * 1.15);
      c.closePath();
      c.fill();
    }

    function frame(now) {
      const steps = Math.min((now - last) / 16.667, 2.4);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const prevX = p.x;
        const prevY = p.y;
        const drag = Math.pow(p.drag, steps);
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * steps;
        p.x += p.vx * steps;
        p.y += p.vy * steps;
        p.life -= steps;
        if (p.life <= 0 || p.y > h + 60 || p.x < -80 || p.x > w + 80) {
          particles.splice(i, 1);
          continue;
        }
        const k = p.life / p.maxLife;
        const fade = k < 0.25 ? k / 0.25 : Math.min(1, (1 - k) * 14 + 0.25);
        ctx.globalAlpha = Math.max(0, Math.min(1, fade)) * p.alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';

        if (p.kind === 'heart') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + (1 - k) * 0.8);
          const s = p.size * (0.55 + k * 0.65);
          ctx.globalAlpha *= 0.9;
          drawHeart(ctx, s);
          ctx.restore();
        } else if (p.kind === 'star') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + (1 - k) * 3);
          const s = p.size * (0.5 + k * 0.9);
          drawStar4(ctx, s);
          ctx.restore();
        } else if (p.kind === 'dot') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.35 + k * 0.75)), 0, TAU);
          ctx.fill();
        } else {
          const dx = p.x - prevX;
          const dy = p.y - prevY;
          ctx.lineWidth = Math.max(0.7, p.size * (0.4 + k * 0.8));
          ctx.beginPath();
          ctx.moveTo(p.x - dx * (p.trail || 3.2), p.y - dy * (p.trail || 3.2));
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          if (k > 0.55) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.6, p.size * 0.55), 0, TAU);
            ctx.fill();
          }
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (particles.length) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, w, h);
      }
    }

    /**
     * Небольшой праздничный всплеск в точке (x, y).
     */
    function burst(x, y, options) {
      if (!ctx) return;
      if (w === 0) resize();
      const o = Object.assign({
        count: 18,
        colors: ['#ffe4a8', '#f6d38c', '#e35b70', '#fff6e4'],
        kinds: ['spark', 'spark', 'star', 'dot'],
        speedMin: 1.4,
        speedMax: 6.4,
        sizeMin: 1.4,
        sizeMax: 3.2,
        lifeMin: 38,
        lifeMax: 78,
        gravity: 0.065,
        drag: 0.962,
        lift: 0.8,
        spread: TAU,
        direction: -Math.PI / 2
      }, options || {});

      const count = motionQuery.matches ? Math.round(o.count * 0.45) : o.count;
      for (let i = 0; i < count; i++) {
        const angle = o.spread === TAU
          ? Math.random() * TAU
          : o.direction + (Math.random() - 0.5) * o.spread;
        const speed = o.speedMin + Math.random() * (o.speedMax - o.speedMin);
        const life = o.lifeMin + Math.random() * (o.lifeMax - o.lifeMin);
        const kind = pick(o.kinds);
        add({
          kind: kind,
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - o.lift,
          gravity: o.gravity,
          drag: o.drag,
          life: life,
          maxLife: life,
          size: o.sizeMin + Math.random() * (o.sizeMax - o.sizeMin) * (kind === 'heart' ? 2.2 : 1),
          color: pick(o.colors),
          rot: Math.random() * TAU,
          alpha: 0.85 + Math.random() * 0.15,
          trail: kind === 'spark' ? 2.6 + Math.random() * 1.6 : 3
        });
      }
    }

    const PALETTES = [
      ['#ffd98f', '#ffe9bd', '#ffb86b', '#fff6e4'],
      ['#ff7c86', '#ffb3a7', '#ffe4a8', '#ffffff'],
      ['#9be8c7', '#bff5e0', '#ffe4a8', '#d6f7ff'],
      ['#d7b4ff', '#ff9ec4', '#ffe4a8', '#ffffff'],
      ['#ffe4a8', '#f7c66f', '#ff9f6e', '#fff6e4']
    ];

    /**
     * Один залп салюта.
     */
    function firework(x, y, options) {
      if (!ctx) return;
      if (w === 0) resize();
      const o = Object.assign({ palette: (Math.random() * PALETTES.length) | 0, scale: 1 }, options || {});
      const colors = PALETTES[o.palette % PALETTES.length];
      const reduce = motionQuery.matches;
      const mobile = isMobile();
      const scale = o.scale * (mobile ? 0.68 : 1) * (reduce ? 0.7 : 1);
      const count = Math.round((reduce ? 40 : 66) * (mobile ? 0.75 : 1));

      // Внешнее кольцо
      const ring = 22;
      for (let i = 0; i < ring; i++) {
        const angle = (i / ring) * TAU + Math.random() * 0.06;
        const speed = (5.0 + Math.random() * 1.6) * scale;
        const life = 78 + Math.random() * 40;
        add({
          kind: 'spark',
          x: x, y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.034,
          drag: 0.972,
          life: life, maxLife: life,
          size: 2 + Math.random() * 1.2,
          color: colors[i % colors.length],
          rot: 0, alpha: 1, trail: 4.2
        });
      }
      // Внутренняя россыпь
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * TAU;
        const speed = (1.6 + Math.pow(Math.random(), 0.7) * 5.2) * scale;
        const life = 52 + Math.random() * 62;
        const kindRoll = Math.random();
        const kind = kindRoll < 0.78 ? 'spark' : kindRoll < 0.92 ? 'dot' : 'star';
        add({
          kind: kind,
          x: x, y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.042,
          drag: 0.968,
          life: life, maxLife: life,
          size: (1.2 + Math.random() * 1.8) * (kind === 'star' ? 1.25 : 1),
          color: pick(colors),
          rot: Math.random() * TAU,
          alpha: 0.8 + Math.random() * 0.2,
          trail: 2.8 + Math.random() * 2.4
        });
      }
      // Короткая яркая вспышка в центре
      for (let i = 0; i < 5; i++) {
        const angle = Math.random() * TAU;
        add({
          kind: 'dot', x: x, y: y,
          vx: Math.cos(angle) * 0.7, vy: Math.sin(angle) * 0.7,
          gravity: 0.006, drag: 0.94,
          life: 16 + Math.random() * 8, maxLife: 22,
          size: 5 + Math.random() * 3, color: '#fff6e4',
          rot: 0, alpha: 0.9, trail: 1
        });
      }
    }

    /**
     * Праздничный салют: старт от кнопки + несколько залпов в небе.
     */
    function show(anchor) {
      if (!ctx) return;
      const rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
      const bx = rect ? rect.left + rect.width / 2 : w / 2;
      const by = rect ? rect.top + rect.height / 2 : h / 2;

      // Золотые «хлопушки» от кнопки
      [-1, 1].forEach(function (dir) {
        burst(bx, by, {
          count: 20,
          colors: ['#ffe4a8', '#f6d38c', '#fff6e4', '#e35b70'],
          kinds: ['spark', 'spark', 'star', 'dot'],
          speedMin: 3.2,
          speedMax: 9,
          lifeMin: 46,
          lifeMax: 96,
          gravity: 0.055,
          drag: 0.972,
          lift: 0.4,
          spread: 0.55,
          direction: dir > 0 ? -Math.PI / 2 + 0.5 : -Math.PI / 2 - 0.5
        });
      });

      const reduce = motionQuery.matches;
      const mobile = isMobile();
      const spots = reduce
        ? [
            { x: 0.5, y: 0.3, t: 180, p: 0 },
            { x: 0.3, y: 0.24, t: 900, p: 2 },
            { x: 0.7, y: 0.26, t: 1500, p: 1 }
          ]
        : [
            { x: 0.5, y: mobile ? 0.24 : 0.26, t: 140, p: 0, s: 1.08 },
            { x: mobile ? 0.24 : 0.2, y: mobile ? 0.34 : 0.24, t: 470, p: 1, s: 0.92 },
            { x: mobile ? 0.78 : 0.8, y: mobile ? 0.22 : 0.22, t: 780, p: 2, s: 0.98 },
            { x: mobile ? 0.34 : 0.36, y: mobile ? 0.16 : 0.15, t: 1130, p: 3, s: 0.9 },
            { x: mobile ? 0.68 : 0.66, y: mobile ? 0.38 : 0.18, t: 1460, p: 4, s: 0.95 },
            { x: 0.5, y: mobile ? 0.28 : 0.32, t: 1880, p: 1, s: 1.05 }
          ];

      spots.forEach(function (spot) {
        setTimeout(function () {
          if (document.hidden) return;
          firework(w * spot.x, h * spot.y, { palette: spot.p, scale: spot.s || 1 });
        }, spot.t);
      });
    }

    return {
      init: init,
      resize: resize,
      burst: burst,
      firework: firework,
      show: show
    };
  })();

  /* ---------- Нежная музыкальная шкатулка (Web Audio API) ---------- */
  class MusicBox {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.dry = null;
      this.reverb = null;
      this.padFilter = null;
      this.padGain = null;
      this.playing = false;
      this.timer = 0;
      this.nextBarTime = 0;
      this.barIndex = 0;
      this.loop = 0;
      this.tempo = 82;
      this.bars = [
        { bass: 48, pad: [48, 52, 55, 59], arp: [72, 76, 79, 83, 79, 76] },
        { bass: 45, pad: [45, 52, 55, 60], arp: [69, 72, 76, 79, 76, 72] },
        { bass: 53, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69] },
        { bass: 55, pad: [55, 59, 62, 65], arp: [67, 71, 74, 77, 74, 71] },
        { bass: 52, pad: [52, 55, 59, 62], arp: [64, 67, 71, 74, 71, 67] },
        { bass: 45, pad: [45, 52, 55, 60], arp: [69, 72, 76, 79, 76, 72] },
        { bass: 50, pad: [50, 57, 60, 65], arp: [62, 65, 69, 72, 69, 65] },
        { bass: 55, pad: [55, 59, 62, 65], arp: [67, 71, 74, 77, 74, 71] }
      ];
    }

    get supported() {
      return !!(window.AudioContext || window.webkitAudioContext);
    }

    setup() {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      const ctx = (this.ctx = new AudioCtor());

      const master = (this.master = ctx.createGain());
      master.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 22;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.3;

      master.connect(compressor);
      compressor.connect(ctx.destination);

      const dry = (this.dry = ctx.createGain());
      dry.gain.value = 0.82;
      dry.connect(master);

      const reverb = (this.reverb = ctx.createConvolver());
      reverb.buffer = this.makeImpulse(3.2, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.42;
      reverb.connect(wet);
      wet.connect(master);

      const padFilter = (this.padFilter = ctx.createBiquadFilter());
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 640;
      padFilter.Q.value = 0.4;

      const padGain = (this.padGain = ctx.createGain());
      padGain.gain.value = 0.42;
      padFilter.connect(padGain);
      padGain.connect(dry);
      padGain.connect(reverb);
    }

    makeImpulse(duration, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = ctx.createBuffer(2, length, rate);
      const preDelay = Math.floor(rate * 0.012);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const ramp = i < preDelay ? i / preDelay : 1;
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * ramp;
        }
      }
      return impulse;
    }

    midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    bell(time, midi, vel, duration, pan) {
      const ctx = this.ctx;
      const freq = this.midiToFreq(midi);
      const partials = [
        [1, 'sine', 1, duration],
        [2.004, 'sine', 0.2, duration * 0.58],
        [3.99, 'sine', 0.06, duration * 0.3]
      ];
      partials.forEach(function (part) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = part[1];
        osc.frequency.value = freq * part[0];
        const peak = Math.max(0.0002, vel * 0.3 * part[2]);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(peak, time + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + part[3]);
        osc.connect(gain);
        let tail = gain;
        if (ctx.createStereoPanner && pan) {
          const panner = ctx.createStereoPanner();
          panner.pan.value = pan;
          gain.connect(panner);
          tail = panner;
        }
        tail.connect(this.dry);
        tail.connect(this.reverb);
        osc.start(time);
        osc.stop(time + part[3] + 0.05);
      }, this);
    }

    pad(time, midis, duration) {
      const ctx = this.ctx;
      const self = this;
      midis.forEach(function (midi) {
        [-4, 4].forEach(function (detune) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = self.midiToFreq(midi);
          osc.detune.value = detune;
          const peak = 0.026;
          gain.gain.setValueAtTime(0.0001, time);
          gain.gain.linearRampToValueAtTime(peak, time + 0.9);
          gain.gain.setValueAtTime(peak, time + duration * 0.55);
          gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + 1.4);
          osc.connect(gain);
          gain.connect(self.padFilter);
          osc.start(time);
          osc.stop(time + duration + 1.5);
        });
      });
    }

    scheduleBar(index, time, beat, barDuration) {
      const bar = this.bars[index];
      const human = function (amount) {
        return (Math.random() * 2 - 1) * amount;
      };

      // Мягкая «подушка» аккорда
      this.pad(time + 0.01, bar.pad, barDuration * 0.9);

      // Тёплый бас
      this.bell(time + human(0.006), bar.bass, 0.26, 3.4, -0.1);

      // Арпеджио музыкальной шкатулки (шесть восьмых)
      const velocities = [0.47, 0.27, 0.35, 0.32, 0.3, 0.27];
      for (let i = 0; i < 6; i++) {
        if (i === 1 && index % 2 === 1) continue;
        const t = time + i * beat * 0.5 + human(0.009);
        const vel = velocities[i] * (0.9 + Math.random() * 0.2);
        const pan = (i % 2 === 0 ? -1 : 1) * (0.12 + (i / 6) * 0.24);
        this.bell(t, bar.arp[i], vel, i === 0 ? 3.0 : 2.4, pan);
      }

      // Лёгкое эхо наверху — «звёздочки»
      this.bell(time + beat * 1.5 + human(0.01), bar.arp[3] + 12, 0.085, 1.7, 0.35);
      if (this.loop % 2 === 1) {
        this.bell(time + beat * 0.5 + human(0.01), bar.arp[2] + 12, 0.07, 1.6, -0.35);
      }
    }

    tick() {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const beat = 60 / this.tempo;
      const barDuration = beat * 3;
      if (this.nextBarTime < now - 0.6) this.nextBarTime = now + 0.1;
      let guard = 0;
      while (this.nextBarTime < now + 0.65 && guard < 4) {
        this.scheduleBar(this.barIndex, this.nextBarTime, beat, barDuration);
        this.nextBarTime += barDuration;
        this.barIndex += 1;
        if (this.barIndex >= this.bars.length) {
          this.barIndex = 0;
          this.loop += 1;
        }
        guard += 1;
      }
    }

    async start() {
      if (!this.supported || this.playing) return false;
      if (!this.ctx) this.setup();
      try {
        await this.ctx.resume();
      } catch (error) {
        /* контекст может не запуститься без жеста — попробуем при следующем клике */
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.playing = true;
      this.barIndex = 0;
      this.loop = 0;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(0.9, now + 0.8);
      this.nextBarTime = now + 0.12;
      this.tick();
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 160);
      return true;
    }

    stop() {
      if (!this.playing) return;
      this.playing = false;
      clearInterval(this.timer);
      this.timer = 0;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(0.0001, now + 0.55);
    }

    async toggle() {
      if (this.playing) {
        this.stop();
        return false;
      }
      return this.start();
    }
  }

  NY.seedStarfields = seedStarfields;
  NY.seedGlobeSnow = seedGlobeSnow;
  NY.seedIntroSnow = seedIntroSnow;
  NY.Snowfall = Snowfall;
  NY.FX = FX;
  NY.MusicBox = MusicBox;
  NY.motionQuery = motionQuery;
})();
