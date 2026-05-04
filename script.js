(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarse = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  // ─── Lenis smooth scroll (Shopify-style buttery wheel) ──
  // Replaces native stepped wheel scroll with interpolated motion.
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({
      duration: 1.15,
      // ease-out-expo — same family Shopify uses for slow-down feel
      easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
      syncTouch: false,
      lerp: 0.1,
    });
    function lenisRaf(time) {
      lenis.raf(time);
      requestAnimationFrame(lenisRaf);
    }
    requestAnimationFrame(lenisRaf);

    // Anchor links: route through lenis for smooth scroll
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (id && id.length > 1) {
          const target = document.querySelector(id);
          if (target) {
            e.preventDefault();
            lenis.scrollTo(target, { duration: 1.4 });
          }
        }
      });
    });
  }

  // ─── Year ─────────────────────────────────────────
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  // ─── Particle canvas (Shopify-style bezier flow) ──────
  // Gold particles continuously stream along construction-line curves.
  // Pattern reverse-engineered from Shopify Editions Winter 2026's
  // PARTICLES_PER_LINE / PARTICLE_RADIUS / PARTICLE_COLOR / PARTICLE_SPEED_*
  function buildParticleCanvas() {
    const canvas = document.getElementById('heroCanvas');
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = canvas.offsetWidth;
      H = canvas.offsetHeight;
      canvas.width  = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    // bezier eval (cubic) with normalized 0..1 coords
    function cubic(t, p0, p1, p2, p3) {
      const it = 1 - t;
      const it2 = it * it, it3 = it2 * it;
      const t2 = t * t, t3 = t2 * t;
      return [
        it3*p0[0] + 3*it2*t*p1[0] + 3*it*t2*p2[0] + t3*p3[0],
        it3*p0[1] + 3*it2*t*p1[1] + 3*it*t2*p2[1] + t3*p3[1],
      ];
    }

    // Curves trace the SVG construction shapes (fibonacci-like spiral arcs +
    // diagonals + golden ratio horizontals). Coords are 0..1 viewport-relative.
    const curves = [
      // Fibonacci arc 1 (large outer)
      { p0:[0.34, 0.69], p1:[0.36, 0.45], p2:[0.46, 0.30], p3:[0.55, 0.31] },
      // Fibonacci arc 2 (mid)
      { p0:[0.55, 0.31], p1:[0.62, 0.32], p2:[0.68, 0.40], p3:[0.68, 0.55] },
      // Fibonacci arc 3 (inner tight)
      { p0:[0.68, 0.55], p1:[0.66, 0.65], p2:[0.58, 0.69], p3:[0.55, 0.65] },
      // NW→SE diagonal
      { p0:[0.05, 0.06], p1:[0.30, 0.30], p2:[0.70, 0.70], p3:[0.95, 0.94] },
      // NE→SW diagonal
      { p0:[0.95, 0.06], p1:[0.70, 0.30], p2:[0.30, 0.70], p3:[0.05, 0.94] },
      // Golden ratio horizontal upper
      { p0:[0.05, 0.35], p1:[0.30, 0.345], p2:[0.70, 0.355], p3:[0.95, 0.35] },
      // Golden ratio horizontal lower
      { p0:[0.05, 0.65], p1:[0.30, 0.655], p2:[0.70, 0.645], p3:[0.95, 0.65] },
    ];

    const PARTICLE_COLOR = '#c9a86b';
    const PARTICLE_RADIUS = 1.3;
    const PARTICLES_PER_LINE = 14;
    const SPEED_MIN = 0.00040;
    const SPEED_MAX = 0.00115;
    const FADE_ZONE = 0.12;

    const particles = [];
    curves.forEach((_, ci) => {
      for (let i = 0; i < PARTICLES_PER_LINE; i++) {
        particles.push({
          t: i / PARTICLES_PER_LINE + Math.random() * 0.04,
          speed: SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN),
          curveIdx: ci,
        });
      }
    });

    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    function frame() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = PARTICLE_COLOR;
      ctx.shadowColor = 'rgba(201, 168, 107, 0.55)';
      ctx.shadowBlur = 8;

      for (const p of particles) {
        p.t += p.speed;
        if (p.t > 1) p.t -= 1;
        const c = curves[p.curveIdx];
        const [u, v] = cubic(p.t, c.p0, c.p1, c.p2, c.p3);
        const x = u * W;
        const y = v * H;
        const fadeIn  = Math.min(p.t / FADE_ZONE, 1);
        const fadeOut = Math.min((1 - p.t) / FADE_ZONE, 1);
        ctx.globalAlpha = Math.min(fadeIn, fadeOut) * 0.9;
        ctx.beginPath();
        ctx.arc(x, y, PARTICLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  buildParticleCanvas();

  // ─── Ambient star field (global, full viewport) ──────
  // Scattered twinkling stars at 3 z-depths + slow drift + mouse repel.
  // This is the "global particle interaction" Shopify uses on Sidekick etc.
  function buildAmbientCanvas() {
    const canvas = document.getElementById('ambientCanvas');
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width  = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // 3 layers of stars at different "z-depths" (size + speed scales with z)
    // Total ~280 stars — light enough for 60fps
    const layers = [
      { count: 140, sizeMin: 0.4, sizeMax: 0.9,  speedFactor: 0.4, twinkleSpeed: 0.6, baseAlpha: 0.35 }, // far
      { count: 100, sizeMin: 0.7, sizeMax: 1.5,  speedFactor: 0.7, twinkleSpeed: 1.0, baseAlpha: 0.55 }, // mid
      { count: 40,  sizeMin: 1.2, sizeMax: 2.4,  speedFactor: 1.2, twinkleSpeed: 1.6, baseAlpha: 0.85 }, // near
    ];
    const stars = [];
    layers.forEach((L, li) => {
      for (let i = 0; i < L.count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          size: L.sizeMin + Math.random() * (L.sizeMax - L.sizeMin),
          baseAlpha: L.baseAlpha,
          speedX: (Math.random() - 0.5) * 0.06 * L.speedFactor,
          speedY: (Math.random() - 0.5) * 0.04 * L.speedFactor,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: L.twinkleSpeed * (0.7 + Math.random() * 0.6),
          layer: li,
        });
      }
    });

    // mouse repel
    let mx = -9999, my = -9999;
    window.addEventListener('mousemove', e => {
      mx = e.clientX; my = e.clientY;
    }, { passive: true });
    window.addEventListener('mouseleave', () => { mx = -9999; my = -9999; });

    const REPEL_RADIUS = 120;
    const REPEL_STRENGTH = 0.3;

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(50, now - last);
      last = now;
      const t = now / 1000;

      ctx.clearRect(0, 0, W, H);

      for (const s of stars) {
        // drift
        s.x += s.speedX * dt;
        s.y += s.speedY * dt;
        // wrap
        if (s.x < -5) s.x = W + 5;
        if (s.x > W + 5) s.x = -5;
        if (s.y < -5) s.y = H + 5;
        if (s.y > H + 5) s.y = -5;

        // mouse repel (push particles away from cursor)
        const dx = s.x - mx;
        const dy = s.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < REPEL_RADIUS && dist > 0) {
          const force = (1 - dist / REPEL_RADIUS) * REPEL_STRENGTH;
          s.x += (dx / dist) * force * (3 - s.layer);
          s.y += (dy / dist) * force * (3 - s.layer);
        }

        // twinkle: sine wave on opacity
        const tw = 0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
        const alpha = s.baseAlpha * tw;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#e9e3d6';
        // draw star: small dot + cross sparkle for near layer
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();

        if (s.layer === 2 && tw > 0.85) {
          // 4-point sparkle cross when fully twinkled
          ctx.globalAlpha = alpha * 0.8;
          ctx.strokeStyle = '#c9a86b';
          ctx.lineWidth = 0.5;
          const len = s.size * 3;
          ctx.beginPath();
          ctx.moveTo(s.x - len, s.y); ctx.lineTo(s.x + len, s.y);
          ctx.moveTo(s.x, s.y - len); ctx.lineTo(s.x, s.y + len);
          ctx.stroke();
        }
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  buildAmbientCanvas();

  // ─── Pin-scene transition: white pixel ring ──────────
  // Tracks scroll progress through the .scene-pin runway. Draws a ring of
  // white pixel particles along the same circle radius as the stage's
  // clip-path expansion. Result: the "torn page" looks like white digital
  // dust spraying outward from the punch-through hole — same vibe as
  // Shopify's transitions (pure white pixels, no SVG colour displacement).
  function buildPinFx() {
    const canvas = document.getElementById('pinFx');
    if (!canvas || reduceMotion) return;
    const ctx = canvas.getContext('2d', { alpha: true });

    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = canvas.offsetWidth || window.innerWidth;
      H = canvas.offsetHeight || window.innerHeight;
      canvas.width  = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // Burst-in scroll range (matches CSS animation-range on .stage)
    const BURST_START_VH = 0.5;
    const BURST_END_VH   = 1.8;

    // Particle ring config
    const N = 360;          // particles drawn per frame
    const RADIAL_SPREAD = 70; // pixels of jitter inward + outward from radius
    const ANGULAR_NOISE = 0.6; // angle perturbation
    const PARTICLE_MIN_SIZE = 0.6;
    const PARTICLE_MAX_SIZE = 2.4;

    function frame() {
      const vh = window.innerHeight;
      const progress = Math.max(0, Math.min(1,
        (window.scrollY - vh * BURST_START_VH) / (vh * (BURST_END_VH - BURST_START_VH))
      ));

      ctx.clearRect(0, 0, W, H);

      // only draw during the active transition zone, with a tail-off near the end
      if (progress <= 0 || progress >= 1) {
        requestAnimationFrame(frame);
        return;
      }

      // CSS clip-path circle(X% at 50% 55%) — X% is radius as percent of
      // distance from center to farthest corner.
      const cx = W * 0.5;
      const cy = H * 0.55;
      const farthest = Math.hypot(
        Math.max(cx, W - cx),
        Math.max(cy, H - cy)
      );
      // matches keyframes: 0% -> 150%
      const radiusPct = progress * 1.5;
      const radius = farthest * radiusPct;

      // ring opacity envelope: peak at progress 0.3, fade by 0.95
      let envelope;
      if (progress < 0.3) {
        envelope = progress / 0.3;
      } else if (progress < 0.85) {
        envelope = 1;
      } else {
        envelope = (1 - progress) / 0.15;
      }

      // draw N white pixel particles around the circumference
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < N; i++) {
        const angle = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * ANGULAR_NOISE;
        const radial = radius + (Math.random() - 0.5) * RADIAL_SPREAD * 2;
        if (radial <= 0) continue;
        const x = cx + Math.cos(angle) * radial;
        const y = cy + Math.sin(angle) * radial;
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;

        const size = PARTICLE_MIN_SIZE + Math.random() * (PARTICLE_MAX_SIZE - PARTICLE_MIN_SIZE);
        // particles closer to the exact radius are brighter
        const distFromEdge = Math.abs(radial - radius) / RADIAL_SPREAD;
        const alpha = envelope * (1 - distFromEdge) * (0.4 + Math.random() * 0.6);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        // square pixels (not circles) for the digital glitch look
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }

      // a thin bright halo on the exact ring for definition
      ctx.globalAlpha = envelope * 0.35;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  buildPinFx();

  // ─── Multi-layer mouse parallax ──────────────────────
  // Different elements offset by different magnitudes & directions =>
  // depth perception. Lerped via rAF to stay smooth (no transitions).
  function setupParallax() {
    if (reduceMotion || isCoarse) return;

    const layers = [
      // hero layers
      { sel: '.construct',     vars: ['--mx-2', '--my-2'], dx:  22, dy:  14 },
      { sel: '#heroCanvas',    vars: ['--mx-1', '--my-1'], dx:  16, dy:  10 },
      { sel: '.hero__inner',   vars: ['--mx-3', '--my-3'], dx:  -6, dy:  -4 },
      // stage data wall — bg drifts most, panels counter-drift slightly
      { sel: '.stage__bg',     vars: ['--mx-bg', '--my-bg'], dx: 22, dy: 14 },
      { sel: '.dash',          vars: ['--mx-d',  '--my-d'],  dx: -5, dy: -3 },
    ];

    const targets = layers
      .map(l => ({ ...l, el: document.querySelector(l.sel) }))
      .filter(l => l.el);

    let tx = 0, ty = 0, cx = 0, cy = 0;
    let raf = null;

    function loop() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      for (const t of targets) {
        t.el.style.setProperty(t.vars[0], `${cx * t.dx}px`);
        t.el.style.setProperty(t.vars[1], `${cy * t.dy}px`);
      }
      // settle: stop rAF when very close to target to save CPU
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = null;
      }
    }

    window.addEventListener('mousemove', e => {
      tx = (e.clientX / window.innerWidth)  - 0.5;
      ty = (e.clientY / window.innerHeight) - 0.5;
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });

    // device tilt fallback (subtle): on laptops, gyro often unavailable, but
    // touch devices already gated out via isCoarse.
  }
  setupParallax();

  // ─── Dashboard: count-up metrics + rolling crawler log ──────
  function buildDashboard() {
    const stage = document.querySelector('.stage[data-stage]');
    if (!stage) return;

    // count-up: animate any element with [data-count] from 0 to target
    function countUp(el) {
      const target = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const isInt = decimals === 0;
      const dur = 1800 + Math.random() * 600;
      let start = null;
      function step(ts) {
        if (start === null) start = ts;
        const p = Math.min((ts - start) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        const v = target * eased;
        el.textContent = isInt
          ? Math.floor(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
          : v.toFixed(decimals);
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    // Typewriter: types lines into element char-by-char then blinks caret
    function typewriter(el, lines, opts = {}) {
      const charDelay = opts.charDelay || 8;
      const lineDelay = opts.lineDelay || 80;
      el.textContent = '';
      let i = 0, j = 0;
      const finished = [];
      function step() {
        if (i >= lines.length) {
          el.innerHTML = finished.join('\n') + '<span class="dash__caret">▌</span>';
          return;
        }
        const line = lines[i];
        if (j <= line.length) {
          el.innerHTML = (finished.length ? finished.join('\n') + '\n' : '') +
                         line.slice(0, j) + '<span class="dash__caret">▌</span>';
          j++;
          setTimeout(step, charDelay);
        } else {
          finished.push(line);
          i++;
          j = 0;
          setTimeout(step, lineDelay);
        }
      }
      step();
    }

    // Rolling crawler log — only starts streaming when stage in view
    function startLogStream() {
      const log = document.getElementById('logStream');
      if (!log || reduceMotion) return;
      const verbs = ['GET', 'POST', 'PROXY', 'PARSE', 'DECODE', 'SIGN', 'FETCH'];
      const paths = [
        '/api/v1/products?cursor=eyJ',
        '/v3/items/142?lang=zh',
        '/__/sign?ts=1712',
        '/feed/discover?cursor=ABC',
        '/api/auth/refresh',
        '/graphql/profile?id=8cf2',
        '/__/sec-ch?fp=...',
      ];
      const codes = [
        { c: '200', cls: 'ok' },
        { c: '200', cls: 'ok' },
        { c: '200', cls: 'ok' },
        { c: '302', cls: 'met' },
        { c: '429', cls: 'err' },
      ];
      const lines = [];
      const MAX = 14;
      function pad(n, w) { return String(n).padStart(w, '0'); }
      function timestamp() {
        const d = new Date();
        return `${pad(d.getHours(),2)}:${pad(d.getMinutes(),2)}:${pad(d.getSeconds(),2)}.${pad(d.getMilliseconds(),3)}`;
      }
      function makeLine() {
        const v = verbs[Math.floor(Math.random() * verbs.length)];
        const p = paths[Math.floor(Math.random() * paths.length)];
        const c = codes[Math.floor(Math.random() * codes.length)];
        const ms = Math.floor(40 + Math.random() * 380);
        const sz = (Math.random() * 14 + 0.4).toFixed(1);
        return `<span class="met">${timestamp()}</span> <span class="${c.cls}">[${c.c}]</span> ${v.padEnd(5,' ')} <span class="url">${p}</span> <span class="met">→ ${ms}ms · ${sz}KB</span>`;
      }
      function appendLine() {
        const newLine = makeLine();
        // Animate the new line being typed
        const lineEl = document.createElement('div');
        lineEl.className = 'dash__log-line';
        lineEl.innerHTML = newLine;
        // (we use innerHTML directly per line — typewriter on rich HTML is awkward)
        lines.push(lineEl);
        if (lines.length > MAX) {
          const old = lines.shift();
          old.remove();
        }
        log.appendChild(lineEl);
        setTimeout(appendLine, 600 + Math.random() * 900);
      }
      // start with a short cascade of 4 quick lines so it doesn't feel empty
      let i = 0;
      function seed() {
        if (i++ < 4) {
          appendLineImmediate();
          setTimeout(seed, 180);
        } else {
          appendLine();
        }
      }
      function appendLineImmediate() {
        const newLine = makeLine();
        const lineEl = document.createElement('div');
        lineEl.className = 'dash__log-line';
        lineEl.innerHTML = newLine;
        lines.push(lineEl);
        if (lines.length > MAX) {
          const old = lines.shift();
          old.remove();
        }
        log.appendChild(lineEl);
      }
      seed();
    }

    // HEX typewriter — 16 lines of fake disasm typed slowly
    function startHexStream() {
      const hex = document.getElementById('hexStream');
      if (!hex || reduceMotion) return;
      const lines = [
        '00 7F F6 80 00 00 00  push  rbp',
        '00 7F F6 80 00 00 01  mov   rbp, rsp',
        '00 7F F6 80 00 00 04  sub   rsp, 20h',
        '00 7F F6 80 00 00 08  mov   [rbp-8], rcx',
        '00 7F F6 80 00 00 0C  call  __decode',
        '00 7F F6 80 00 00 11  test  eax, eax',
        '00 7F F6 80 00 00 13  jz    short loc_2A',
        '00 7F F6 80 00 00 15  mov   rdx, rax',
        '00 7F F6 80 00 00 18  call  verify_sig',
        '00 7F F6 80 00 00 1D  add   rsp, 20h',
        '00 7F F6 80 00 00 21  pop   rbp',
        '00 7F F6 80 00 00 22  ret',
      ];
      typewriter(hex, lines, { charDelay: 10, lineDelay: 110 });
    }

    // Trigger everything when scroll passes the stage burst-in threshold.
    // Stage is sticky inside .scene-pin and starts with clip-path: circle(0%),
    // so IO would fire too early (the bbox is in viewport from page load).
    // Use absolute scroll position instead — fire when burst-in is mostly done.
    let triggered = false;
    function maybeTrigger() {
      if (triggered) return;
      const triggerPx = window.innerHeight * 1.5; // ~150vh — past mid-burst
      if (window.scrollY >= triggerPx) {
        triggered = true;
        // reveal stage internals (title chars, hex tag, zh, sub)
        stage.querySelectorAll('[data-split], [data-reveal]').forEach(el => {
          el.classList.add('is-visible');
          el.classList.add('is-revealed');
        });
        // staggered panel rise
        const dash = stage.querySelector('.dash');
        if (dash) dash.classList.add('is-dashed');
        // start dashboard data
        stage.querySelectorAll('[data-count]').forEach(countUp);
        startHexStream();
        setTimeout(startLogStream, 400);
        window.removeEventListener('scroll', maybeTrigger);
      }
    }
    window.addEventListener('scroll', maybeTrigger, { passive: true });
    maybeTrigger(); // in case page loaded already-scrolled
  }
  buildDashboard();

  // ─── SVG mesh network ─────────────────────────────
  function buildMesh() {
    const mount = document.getElementById('heroBg');
    if (!mount) return;

    const W = 1600, H = 900;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.classList.add('mesh');

    const cols = 9, rows = 6;
    const nodes = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cellW = W / cols, cellH = H / rows;
        const jx = (Math.random() - 0.5) * cellW * 0.7;
        const jy = (Math.random() - 0.5) * cellH * 0.7;
        nodes.push({ x: (c + 0.5) * cellW + jx, y: (r + 0.5) * cellH + jy });
      }
    }

    const edges = [];
    const seen = new Set();
    for (let i = 0; i < nodes.length; i++) {
      const dists = nodes
        .map((n, j) => ({ j, d: Math.hypot(n.x - nodes[i].x, n.y - nodes[i].y) }))
        .filter(o => o.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);
      for (const { j } of dists) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) { seen.add(key); edges.push({ a: i, b: j }); }
      }
    }

    const edgeGroup = document.createElementNS(SVG_NS, 'g');
    edges.forEach((e, idx) => {
      const a = nodes[e.a], b = nodes[e.b];
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
      line.classList.add('mesh__edge');
      line.style.animationDelay = `${(idx % 30) * 0.025}s`;
      edgeGroup.appendChild(line);
    });
    svg.appendChild(edgeGroup);

    const nodeGroup = document.createElementNS(SVG_NS, 'g');
    nodes.forEach((n, i) => {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', n.x); c.setAttribute('cy', n.y);
      c.setAttribute('r', 1.6);
      c.classList.add('mesh__node');
      c.style.animationDelay = `${(i % 20) * 0.04 + 0.4}s`;
      nodeGroup.appendChild(c);
    });
    svg.appendChild(nodeGroup);

    mount.appendChild(svg);

    if (reduceMotion) return;

    const pulseLayer = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(pulseLayer);

    function spawnPulse() {
      if (edges.length === 0) return;
      const e = edges[Math.floor(Math.random() * edges.length)];
      const a = nodes[e.a], b = nodes[e.b];
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('r', 2.4);
      dot.setAttribute('cx', 0); dot.setAttribute('cy', 0);
      dot.classList.add('mesh__pulse');
      pulseLayer.appendChild(dot);

      const dur = 900 + Math.random() * 1600;
      const anim = dot.animate(
        [
          { transform: `translate(${a.x}px, ${a.y}px)`, opacity: 0 },
          { transform: `translate(${a.x}px, ${a.y}px)`, opacity: 1, offset: 0.12 },
          { transform: `translate(${b.x}px, ${b.y}px)`, opacity: 1, offset: 0.88 },
          { transform: `translate(${b.x}px, ${b.y}px)`, opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => dot.remove();
    }

    function loop() {
      spawnPulse();
      setTimeout(loop, 380 + Math.random() * 700);
    }
    for (let i = 0; i < 4; i++) setTimeout(loop, i * 250);
  }
  buildMesh();

  // ─── Disassembly stream content ───────────────────
  function buildDisasm() {
    const stream = document.getElementById('disasmStream');
    if (!stream) return;

    const ops = [
      { op: 'push',  arg: 'rbp' },
      { op: 'mov',   arg: 'rbp, rsp' },
      { op: 'sub',   arg: 'rsp, 20h' },
      { op: 'mov',   arg: '[rbp-8], rcx' },
      { op: 'mov',   arg: 'rax, [rbp-8]' },
      { op: 'test',  arg: 'eax, eax' },
      { op: 'jz',    arg: 'short loc_3F', cmt: '; null check' },
      { op: 'lea',   arg: 'rcx, [rbp_var_38]' },
      { op: 'call',  arg: '__decode_payload' },
      { op: 'mov',   arg: '[rbp-10h], rax' },
      { op: 'cmp',   arg: 'rax, 0' },
      { op: 'je',    arg: 'short loc_5C', cmt: '; bail on err' },
      { op: 'mov',   arg: 'rdx, rax' },
      { op: 'lea',   arg: 'rcx, [rip+aSig]' },
      { op: 'call',  arg: 'verify_signature' },
      { op: 'test',  arg: 'al, al' },
      { op: 'jz',    arg: 'short loc_5C' },
      { op: 'lbl',   arg: 'loc_3F:' },
      { op: 'mov',   arg: 'rax, [rbp-10h]' },
      { op: 'mov',   arg: 'rcx, [rax+8]' },
      { op: 'call',  arg: 'dispatch_handler' },
      { op: 'jmp',   arg: 'short loc_60' },
      { op: 'lbl',   arg: 'loc_5C:' },
      { op: 'xor',   arg: 'eax, eax' },
      { op: 'lbl',   arg: 'loc_60:' },
      { op: 'add',   arg: 'rsp, 20h' },
      { op: 'pop',   arg: 'rbp' },
      { op: 'ret',   arg: '' },
      { sep: true },
      { op: 'push',  arg: 'rbx' },
      { op: 'push',  arg: 'rsi' },
      { op: 'sub',   arg: 'rsp, 28h' },
      { op: 'mov',   arg: 'rbx, rcx' },
      { op: 'lea',   arg: 'rdx, [rip+aHarness]', cmt: '; "harness"' },
      { op: 'call',  arg: 'register_module' },
      { op: 'mov',   arg: 'rsi, rax' },
      { op: 'cmp',   arg: 'rsi, 0' },
      { op: 'jne',   arg: 'short ok' },
      { op: 'mov',   arg: 'eax, 0FFFFFFFFh' },
      { op: 'jmp',   arg: 'short done' },
      { op: 'lbl',   arg: 'ok:' },
      { op: 'mov',   arg: 'rcx, rsi' },
      { op: 'call',  arg: 'fuzz_init' },
      { op: 'lbl',   arg: 'done:' },
      { op: 'add',   arg: 'rsp, 28h' },
      { op: 'pop',   arg: 'rsi' },
      { op: 'pop',   arg: 'rbx' },
      { op: 'ret',   arg: '' },
    ];

    let base = 0x80000000;
    function makeBlock() {
      const out = document.createDocumentFragment();
      for (const o of ops) {
        const div = document.createElement('div');
        if (o.sep) {
          div.innerHTML = `<span class="cmt">; ─── sub_${(base).toString(16).toUpperCase()} ───</span>`;
        } else if (o.op === 'lbl') {
          div.innerHTML = `<span class="lbl">${o.arg}</span>`;
        } else {
          const addr = `7FF6'${(base & 0xFFFFFFFF).toString(16).toUpperCase().padStart(8, '0')}`;
          base += 1 + Math.floor(Math.random() * 6);
          const cmt = o.cmt ? ` <span class="cmt">${o.cmt}</span>` : '';
          div.innerHTML =
            `<span class="addr">.text:${addr}</span>  ` +
            `<span class="op">${o.op.padEnd(5, ' ')}</span> ` +
            `<span class="arg">${o.arg}</span>${cmt}`;
        }
        out.appendChild(div);
      }
      return out;
    }

    stream.appendChild(makeBlock());
    stream.appendChild(makeBlock());
  }
  buildDisasm();

  // ─── Editor (manifesto code mock) ─────────────────
  function buildEditor() {
    const el = document.getElementById('editorBody');
    if (!el) return;

    const lines = [
      `<span class="ln">01</span><span class="cmt"># vibe-driven build · AI + harness loop</span>`,
      `<span class="ln">02</span><span class="kw">from</span> harness <span class="kw">import</span> Test, Monitor`,
      `<span class="ln">03</span><span class="kw">from</span> ai      <span class="kw">import</span> plan, generate, improve`,
      `<span class="ln">04</span>`,
      `<span class="ln">05</span>idea  = <span class="fn">capture_signal</span>()`,
      `<span class="ln">06</span>spec  = <span class="fn">plan</span>(idea, depth=<span class="num">3</span>)`,
      `<span class="ln">07</span>code  = <span class="fn">generate</span>(spec)`,
      `<span class="ln">08</span>`,
      `<span class="ln">09</span><span class="kw">while not</span> <span class="fn">Test</span>(code).<span class="fn">passed</span>():`,
      `<span class="ln">10</span>    code = <span class="fn">improve</span>(code, fail=Test.last())`,
      `<span class="ln">11</span>    Monitor.<span class="fn">tick</span>()`,
      `<span class="ln">12</span>`,
      `<span class="ln">13</span><span class="fn">ship</span>(code)<span class="cur">&nbsp;</span>`,
    ];
    // wrap each line in a <span class="ed-line"> for typewriter clip-path reveal
    el.innerHTML = lines.map(l => `<span class="ed-line">${l}</span>`).join('\n');

    // Trigger typewriter on manifesto entering viewport (not on load)
    const manifesto = document.querySelector('.manifesto');
    if (!manifesto || reduceMotion) {
      el.classList.add('is-typing');
      return;
    }
    const ioEd = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        el.classList.add('is-typing');
        ioEd.disconnect();
      }
    }, { threshold: 0.25 });
    ioEd.observe(manifesto);
  }
  buildEditor();

  // ─── Char split for headlines ─────────────────────
  function splitChars(el) {
    const targets = el.querySelectorAll('.line').length ? el.querySelectorAll('.line') : [el];
    let total = 0;
    targets.forEach((lineEl, lineIdx) => {
      const walk = (node) => {
        const replacements = [];
        Array.from(node.childNodes).forEach(child => {
          if (child.nodeType === Node.TEXT_NODE) {
            const text = child.textContent;
            const frag = document.createDocumentFragment();
            for (const ch of text) {
              const span = document.createElement('span');
              span.className = 'char';
              span.textContent = ch === ' ' ? ' ' : ch;
              span.style.transitionDelay = `${total * 0.025 + lineIdx * 0.18}s`;
              total++;
              frag.appendChild(span);
            }
            replacements.push({ replace: child, frag });
          } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
            walk(child);
          }
        });
        replacements.forEach(({ replace, frag }) => {
          replace.parentNode.replaceChild(frag, replace);
        });
      };
      walk(lineEl);
    });
  }
  document.querySelectorAll('[data-split]').forEach(splitChars);

  // Auto-mark elements for assembly reveal
  document.querySelectorAll('.block__head').forEach(el => el.setAttribute('data-reveal', ''));

  // Vibe cards: 2x2 stagger (row, then column) + inject big-bang rays
  document.querySelectorAll('.vibe__card').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 2) * 0.1 + Math.floor(i / 2) * 0.18}s`;
    const media = el.querySelector('.vibe__media');
    if (media) {
      const rays = document.createElement('div');
      rays.className = 'vibe__rays';
      rays.setAttribute('aria-hidden', 'true');
      for (let r = 0; r < 8; r++) rays.appendChild(document.createElement('i'));
      media.appendChild(rays);
    }
  });

  // ─── Reveal observer ──────────────────────────────
  function revealAll() {
    document.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('is-visible'));
    document.querySelectorAll('[data-split]').forEach(el => el.classList.add('is-revealed'));
  }

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          e.target.classList.add('is-revealed');
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -3% 0px' });

    // Observe everything EXCEPT stage internals — those are gated on scroll
    // position (the stage is sticky+clipped so its bbox is in viewport from
    // load; the regular IO would fire its descendants too early).
    document.querySelectorAll('[data-reveal], [data-split]').forEach(el => {
      if (el.closest('.stage[data-stage]')) return;
      io.observe(el);
    });

    // Strict staging: lines must FULLY finish drawing before text reveals.
    // Last line: delay 3.0s + duration 3.2s = 6.2s. Text starts after that.
    setTimeout(() => {
      document.querySelectorAll('.hero [data-split], .hero [data-reveal]').forEach(el => {
        el.classList.add('is-visible');
        el.classList.add('is-revealed');
        io.unobserve(el);
      });
    }, 6500);
  }

  document.querySelectorAll('.arsenal__item').forEach((el, i) => {
    el.style.transitionDelay = `${i * 0.07}s`;
  });
  document.querySelectorAll('.work__item').forEach((el, i) => {
    el.style.transitionDelay = `${i * 0.06}s`;
  });

  // ─── Scroll handler: progress bar ONLY (no hero transforms) ──
  const progressBar = document.getElementById('progressBar');
  const progressPos = document.getElementById('progressPos');
  const marqueeTrack = document.getElementById('marqueeTrack');

  let scheduled = false;
  let velocity = 0;
  let direction = 1;
  let lastY = window.scrollY;
  let lastT = performance.now();

  function update() {
    scheduled = false;

    const sy = window.scrollY;
    const now = performance.now();
    const dt = now - lastT;
    const dy = sy - lastY;

    if (dt > 0) {
      const v = Math.abs(dy) / dt * 1000;
      velocity = velocity * 0.6 + v * 0.4;
    }
    if (dy !== 0) direction = dy > 0 ? 1 : -1;
    lastY = sy;
    lastT = now;

    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(1, Math.max(0, sy / max)) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${pct})`;
    if (progressPos) {
      const hex = Math.floor(pct * 0xFFFF).toString(16).padStart(4, '0').toUpperCase();
      progressPos.textContent = `0x${hex}`;
    }
  }

  function onScroll() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  update();

  // marquee — JS-driven translateX (avoids Chrome restarting CSS animation
  // when animation-duration / animation-direction is mutated mid-flight)
  if (marqueeTrack && !reduceMotion) {
    let trackHalf = 0;
    const measure = () => { trackHalf = marqueeTrack.scrollWidth / 2; };
    measure();
    window.addEventListener('resize', measure);
    // re-measure once fonts have settled (avoids 0 width on first frame)
    setTimeout(measure, 200);
    setTimeout(measure, 1500);

    let offset = 0;
    let lastFrame = performance.now();
    const baseSpeed = 50; // px/s

    function marqueeTick(now) {
      const dt = Math.min(50, now - lastFrame);
      lastFrame = now;
      const boost = 1 + Math.min(velocity / 600, 5);
      const speed = baseSpeed * boost;
      offset -= speed * (dt / 1000) * direction;
      if (trackHalf > 0) {
        while (offset <= -trackHalf) offset += trackHalf;
        while (offset > 0) offset -= trackHalf;
      }
      marqueeTrack.style.transform = `translate3d(${offset}px, 0, 0)`;
      requestAnimationFrame(marqueeTick);
    }
    requestAnimationFrame(marqueeTick);
  }

  // ─── Cursor crosshair + coords ────────────────────
  const cursor = document.getElementById('cursor');
  const cursorLabel = document.getElementById('cursorLabel');
  if (cursor && !isCoarse) {
    let tx = -300, ty = -300, cx = -300, cy = -300;
    let raf = null;

    function moveLoop() {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cursor.style.transform = `translate(${cx}px, ${cy}px)`;
      if (Math.abs(tx - cx) > 0.5 || Math.abs(ty - cy) > 0.5) {
        raf = requestAnimationFrame(moveLoop);
      } else {
        raf = null;
      }
    }

    window.addEventListener('mousemove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (cursorLabel) {
        const hx = Math.floor(tx).toString(16).padStart(3, '0').toUpperCase();
        const hy = Math.floor(ty).toString(16).padStart(3, '0').toUpperCase();
        cursorLabel.textContent = `0x${hx}  0x${hy}`;
      }
      if (!raf) raf = requestAnimationFrame(moveLoop);
    }, { passive: true });

    document.querySelectorAll('a, button').forEach(el => {
      el.addEventListener('mouseenter', () => cursor.classList.add('is-link'));
      el.addEventListener('mouseleave', () => cursor.classList.remove('is-link'));
    });

    document.addEventListener('mouseleave', () => { cursor.style.opacity = '0'; });
    document.addEventListener('mouseenter', () => { cursor.style.opacity = '1'; });
  }
})();
