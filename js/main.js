/* ===========================
   Shared canvas resize helper
   =========================== */
function fitCanvas(canvas) {
  canvas.width = canvas.offsetWidth || window.innerWidth;
  canvas.height = canvas.offsetHeight || window.innerHeight;
}

/* ===========================
   Slide 0 — Particle Sphere  (Identity / First Impact)
   ~800 particles on a Fibonacci sphere, slow Y-rotation,
   depth-faded + color-mapped by latitude, front-half mesh lines
   =========================== */
function initC0(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  const N = 820;
  const GOLDEN = (1 + Math.sqrt(5)) / 2;

  // Stable base positions on unit sphere (Fibonacci lattice)
  const base = Array.from({ length: N }, (_, i) => {
    const theta = Math.acos(1 - 2 * (i + 0.5) / N); // 0 = north, PI = south
    const phi   = 2 * Math.PI * i / GOLDEN;
    return {
      theta, phi,
      bx: Math.sin(theta) * Math.cos(phi),
      by: Math.cos(theta),
      bz: Math.sin(theta) * Math.sin(phi),
      size:  0.8 + Math.random() * 2.1,
      baseA: 0.58 + Math.random() * 0.42,
      tw:    Math.random() * Math.PI * 2,
      tws:   0.014 + Math.random() * 0.022,
      gold:  Math.random() < 0.09
    };
  });

  function resize() { fitCanvas(canvas); W = canvas.width; H = canvas.height; }
  resize();
  window.addEventListener('resize', resize);

  // Latitude → color  (titanium white → silver → ice blue → steel blue)
  function latColor(theta, alpha) {
    const f = theta / Math.PI; // 0..1
    let r, g, b;
    if      (f < 0.15) { r=255; g=255; b=255; }          // pole: pure white
    else if (f < 0.35) { r=210; g=230; b=255; }          // silver-white
    else if (f < 0.55) { r=160; g=200; b=255; }          // silver-blue
    else if (f < 0.75) { r=110; g=165; b=245; }          // ice blue
    else               { r=75;  g=135; b=220; }           // steel blue
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.008;

    const cx = W / 2, cy = H / 2;
    const R  = Math.min(W, H) * 0.37;
    const ry = t * 0.22;                          // spin
    const rx = Math.sin(t * 0.09) * 0.28;         // gentle nod

    const cosY = Math.cos(ry), sinY = Math.sin(ry);
    const cosX = Math.cos(rx), sinX = Math.sin(rx);

    // Project every particle to screen space
    const proj = base.map(p => {
      // rotate Y
      const x1 =  p.bx * cosY + p.bz * sinY;
      const y1 =  p.by;
      const z1 = -p.bx * sinY + p.bz * cosY;
      // rotate X
      const x2 = x1;
      const y2 = y1 * cosX - z1 * sinX;
      const z2 = y1 * sinX + z1 * cosX;
      // perspective
      const fov = 3.4;
      const zd  = z2 + fov;
      return {
        sx: cx + (x2 / zd) * R * fov,
        sy: cy + (y2 / zd) * R * fov,
        z: z2,
        depth: (z2 + 1) / 2,   // 0 = back, 1 = front
        p
      };
    });

    // Back → front sort (painter's algorithm)
    proj.sort((a, b) => a.z - b.z);

    // Mesh lines between nearby front-hemisphere particles
    const front = proj.filter(q => q.z > 0.05);
    const sample = front.slice(-Math.min(front.length, 220));
    const thresh = R * 0.24;
    for (let i = 0; i < sample.length; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        const dx = sample[i].sx - sample[j].sx;
        const dy = sample[i].sy - sample[j].sy;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < thresh) {
          const a = 0.32 * (1 - d / thresh) * ((sample[i].depth + sample[j].depth) / 2);
          ctx.beginPath();
          ctx.moveTo(sample[i].sx, sample[i].sy);
          ctx.lineTo(sample[j].sx, sample[j].sy);
          ctx.strokeStyle = `rgba(180,215,255,${a})`;
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
      }
    }

    // Draw particles
    proj.forEach(({ sx, sy, depth, p }) => {
      if (depth < 0.015) return;
      p.tw += p.tws;
      const twink = 0.72 + 0.28 * Math.sin(p.tw);
      const alpha = Math.min(1, p.baseA * twink * (0.22 + depth * 0.78));
      const sz    = Math.max(0.35, p.size * (0.42 + depth * 0.58));
      const col   = p.gold
        ? `rgba(255,198,58,${Math.min(1, alpha * 1.15)})`
        : latColor(p.theta, alpha);

      // Glow halo for visible larger particles
      if (sz > 1.0 && depth > 0.38) {
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sz * 5.5);
        g.addColorStop(0, col);
        g.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(sx, sy, sz * 5.5, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(sx, sy, sz, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    // Atmospheric halo ring
    const atm = ctx.createRadialGradient(cx, cy, R * 0.88, cx, cy, R * 1.28);
    atm.addColorStop(0,    'rgba(160,205,255,0.20)');
    atm.addColorStop(0.55, 'rgba(100,160,240,0.08)');
    atm.addColorStop(1,    'transparent');
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.28, 0, Math.PI * 2);
    ctx.fillStyle = atm;
    ctx.fill();

    // Polar cap glow (north)
    const pole = ctx.createRadialGradient(cx, cy - R * 0.92, 0, cx, cy - R * 0.92, R * 0.28);
    pole.addColorStop(0, 'rgba(255,255,255,0.55)');
    pole.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.arc(cx, cy - R * 0.92, R * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = pole;
    ctx.fill();

    requestAnimationFrame(draw);
  }
  draw();
}

/* ===========================
   Slide 1 — Undulating Terrain Mesh  (BIM · GIS · CIM)
   Perspective isometric grid displaced by sine waves,
   color-mapped by height — evokes DEM / terrain modelling
   =========================== */
function initC1(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;
  const COLS = 26, ROWS = 26;

  function resize() { fitCanvas(canvas); W = canvas.width; H = canvas.height; }
  resize();
  window.addEventListener('resize', resize);

  function heightAt(c, r, time) {
    const x = (c - COLS / 2) * 0.4, z = (r - ROWS / 2) * 0.4;
    return Math.sin(x * 1.1 + time) * Math.cos(z * 0.9 + time * 0.7) * 0.9
         + Math.sin(x * 0.5 - time * 0.6) * 0.35
         + Math.cos(z * 1.3 + time * 0.4) * 0.25;
  }

  // isometric-style projection
  function proj(c, h, r) {
    const scale = Math.min(W, H) * 0.048;
    const hScale = Math.min(W, H) * 0.075;
    const xi = c - COLS / 2, zi = r - ROWS / 2;
    return [
      W / 2 + (xi - zi) * scale * 0.866,
      H * 0.54 + (xi + zi) * scale * 0.38 - h * hScale
    ];
  }

  // height → color: purple(-) → cyan(+), range ≈ -1.5 to 1.5
  function hColor(h, alpha) {
    const nt = Math.max(0, Math.min(1, (h + 1.5) / 3));
    const r = Math.round(123 * (1 - nt));
    const g = Math.round(47 * (1 - nt) + 212 * nt);
    return `rgba(${r},${g},255,${alpha})`;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.013;

    // precompute grid heights & projections
    const grid = [];
    for (let r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (let c = 0; c < COLS; c++) {
        const h = heightAt(c, r, t);
        grid[r][c] = { h, p: proj(c, h, r) };
      }
    }

    // draw back → front (rows 0 → ROWS-1 in isometric = far → near)
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const p00 = grid[r][c].p,   p10 = grid[r][c+1].p;
        const p01 = grid[r+1][c].p, p11 = grid[r+1][c+1].p;
        const avgH = (grid[r][c].h + grid[r][c+1].h + grid[r+1][c].h + grid[r+1][c+1].h) / 4;

        // subtle quad fill
        ctx.beginPath();
        ctx.moveTo(p00[0], p00[1]);
        ctx.lineTo(p10[0], p10[1]);
        ctx.lineTo(p11[0], p11[1]);
        ctx.lineTo(p01[0], p01[1]);
        ctx.closePath();
        ctx.fillStyle = hColor(avgH, 0.055);
        ctx.fill();

        // X-direction edge
        ctx.beginPath();
        ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p10[0], p10[1]);
        ctx.strokeStyle = hColor((grid[r][c].h + grid[r][c+1].h) / 2, 0.6);
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Z-direction edge
        ctx.beginPath();
        ctx.moveTo(p00[0], p00[1]); ctx.lineTo(p01[0], p01[1]);
        ctx.strokeStyle = hColor((grid[r][c].h + grid[r+1][c].h) / 2, 0.6);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    // closing right column & bottom row
    for (let r = 0; r < ROWS - 1; r++) {
      const a = grid[r][COLS-1], b = grid[r+1][COLS-1];
      ctx.beginPath(); ctx.moveTo(a.p[0], a.p[1]); ctx.lineTo(b.p[0], b.p[1]);
      ctx.strokeStyle = hColor((a.h + b.h) / 2, 0.6); ctx.lineWidth = 0.9; ctx.stroke();
    }
    for (let c = 0; c < COLS - 1; c++) {
      const a = grid[ROWS-1][c], b = grid[ROWS-1][c+1];
      ctx.beginPath(); ctx.moveTo(a.p[0], a.p[1]); ctx.lineTo(b.p[0], b.p[1]);
      ctx.strokeStyle = hColor((a.h + b.h) / 2, 0.6); ctx.lineWidth = 0.9; ctx.stroke();
    }

    // bright dot on peaks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c].h > 0.85) {
          const [px, py] = grid[r][c].p;
          const g = ctx.createRadialGradient(px, py, 0, px, py, 5);
          g.addColorStop(0, 'rgba(180,255,255,0.9)');
          g.addColorStop(1, 'transparent');
          ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI*2);
          ctx.fillStyle = g; ctx.fill();
        }
      }
    }

    requestAnimationFrame(draw);
  }
  draw();
}

/* ===========================
   Slide 2 — Dual Mirror Waves  (Digital Twin)
   Two mirrored particle-streams forming sine waves
   =========================== */
function initC2(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() { fitCanvas(canvas); W = canvas.width; H = canvas.height; }
  resize();
  window.addEventListener('resize', resize);

  function drawWave(yBase, dir, color, alpha) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 3) {
      const y = yBase + dir * (Math.sin(x/W*Math.PI*3 + t) * 60 + Math.sin(x/W*Math.PI*5 - t*1.3) * 25);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawParticles(yBase, dir, color, offset) {
    for (let i = 0; i < 24; i++) {
      const progress = ((i / 24) + t * 0.04 + offset) % 1;
      const x = progress * W;
      const y = yBase + dir * (Math.sin(x/W*Math.PI*3 + t) * 60 + Math.sin(x/W*Math.PI*5 - t*1.3) * 25);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 8);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI*2);
      ctx.fillStyle = glow;
      ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.022;

    const mid = H / 2;
    // dividing line
    ctx.beginPath();
    ctx.moveTo(0, mid); ctx.lineTo(W, mid);
    ctx.strokeStyle = 'rgba(0,212,255,0.08)';
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 12]);
    ctx.stroke();
    ctx.setLineDash([]);

    // waves & trailing glow waves
    for (let i = 3; i > 0; i--) {
      drawWave(mid - 30, -1, `rgba(0,212,255,${0.06*i})`, 1);
      drawWave(mid + 30,  1, `rgba(123,47,255,${0.06*i})`, 1);
    }
    drawWave(mid - 30, -1, 'rgba(0,212,255,0.9)', 1);
    drawWave(mid + 30,  1, 'rgba(123,47,255,0.9)', 1);

    drawParticles(mid - 30, -1, 'rgba(0,212,255,0.85)', 0);
    drawParticles(mid + 30,  1, 'rgba(180,130,255,0.85)', 0.5);

    // label
    ctx.font = '11px monospace';
    ctx.fillStyle = 'rgba(0,212,255,0.35)';
    ctx.fillText('REAL', 18, mid - 18);
    ctx.fillStyle = 'rgba(180,130,255,0.35)';
    ctx.fillText('DIGITAL', 18, mid + 28);

    requestAnimationFrame(draw);
  }
  draw();
}

/* ===========================
   Slide 3 — Animated Node Network (Smart Engineering)
   BIM/GIS/IoT nodes with animated pulse & flowing edges
   =========================== */
function initC3(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() { fitCanvas(canvas); W = canvas.width; H = canvas.height; build(); }

  let nodes = [], links = [];
  const LABELS = ['BIM','GIS','IoT','CIM','AI','数字孪生','无人机','大屏','港口','航道'];
  const COLORS = ['#00d4ff','#7b2fff','#0066ff','#00c896','#ffa032'];

  function build() {
    nodes = LABELS.map((label, i) => {
      const angle = (i / LABELS.length) * Math.PI * 2;
      const r = Math.min(W, H) * 0.3;
      return {
        x: W/2 + Math.cos(angle) * r,
        y: H/2 + Math.sin(angle) * r,
        label, r: 20,
        color: COLORS[i % COLORS.length],
        pulse: Math.random() * Math.PI * 2
      };
    });
    links = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i+1; j < nodes.length; j++) {
        if (Math.random() > 0.5) links.push([i, j, Math.random()]);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.clearRect(0, 0, W, H);
    t += 0.016;

    // animated particles along links
    links.forEach(([a, b, offset]) => {
      const na = nodes[a], nb = nodes[b];
      // base line
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.strokeStyle = 'rgba(0,212,255,0.07)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // moving particle
      const p = ((t * 0.3 + offset) % 1);
      const px = na.x + (nb.x - na.x) * p;
      const py = na.y + (nb.y - na.y) * p;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 6);
      g.addColorStop(0, 'rgba(0,212,255,0.9)');
      g.addColorStop(1, 'transparent');
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI*2);
      ctx.fillStyle = g; ctx.fill();
    });

    // nodes
    nodes.forEach(n => {
      n.pulse += 0.04;
      const pulseFactor = 1 + Math.sin(n.pulse) * 0.12;
      const rr = n.r * pulseFactor;

      // outer ring
      ctx.beginPath();
      ctx.arc(n.x, n.y, rr + 8, 0, Math.PI*2);
      ctx.strokeStyle = n.color.replace(')', ',0.2)').replace('rgb', 'rgba');
      ctx.lineWidth = 1;
      ctx.stroke();

      // fill
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, rr);
      g.addColorStop(0, n.color + '55');
      g.addColorStop(1, n.color + '11');
      ctx.beginPath();
      ctx.arc(n.x, n.y, rr, 0, Math.PI*2);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = n.color + 'aa';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // label
      ctx.font = `bold 11px 'Segoe UI', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(n.label, n.x, n.y);
    });

    requestAnimationFrame(draw);
  }
  draw();
}

/* ===========================
   Slide 4 — Code / Term Rain  (Software Dev)
   Falling columns of tech terms in matrix style
   =========================== */
function initC4(canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, cols = [], t = 0;
  const TERMS = ['BIM','GIS','IoT','Vue','JS','Python','Docker','Cesium','CIM','AI','WebGL','API',
                  'C++','JSON','REST','SQL','Git','VR','BIM','GIS','数字','孪生','智慧','三维','建模'];

  function resize() {
    fitCanvas(canvas); W = canvas.width; H = canvas.height;
    const colCount = Math.floor(W / 56);
    cols = Array.from({ length: colCount }, (_, i) => ({
      x: i * 56 + 28,
      y: Math.random() * -H,
      speed: 0.8 + Math.random() * 1.2,
      terms: Array.from({ length: 8 }, () => TERMS[Math.floor(Math.random() * TERMS.length)])
    }));
  }
  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.fillStyle = 'rgba(7,12,24,0.18)';
    ctx.fillRect(0, 0, W, H);
    t += 1;

    cols.forEach(col => {
      col.y += col.speed;
      col.terms.forEach((term, i) => {
        const ty = col.y + i * 36;
        if (ty < -40 || ty > H + 40) return;
        const alpha = i === 0 ? 1 : Math.max(0, 1 - i / col.terms.length) * 0.55;
        ctx.font = i === 0 ? 'bold 13px monospace' : '11px monospace';
        ctx.fillStyle = i === 0
          ? `rgba(200,255,255,${alpha})`
          : `rgba(0,212,255,${alpha})`;
        ctx.textAlign = 'center';
        ctx.fillText(term, col.x, ty);
      });
      if (col.y > H + col.terms.length * 36) {
        col.y = -col.terms.length * 36;
        col.terms = Array.from({ length: 8 }, () => TERMS[Math.floor(Math.random() * TERMS.length)]);
        col.speed = 0.8 + Math.random() * 1.2;
      }
    });
    requestAnimationFrame(draw);
  }
  draw();
}

/* ===========================
   Slideshow Controller
   =========================== */
(function initSlideshow() {
  const track = document.getElementById('slidesTrack');
  const dots = document.querySelectorAll('.dot-btn');
  const prev = document.querySelector('.slide-prev');
  const next = document.querySelector('.slide-next');
  const progress = document.getElementById('slideProgress');
  const slides = document.querySelectorAll('.slide');
  const TOTAL = slides.length;
  const AUTO_DELAY = 5000;

  let current = 0, timer = null, progTimer = null;

  function goTo(n) {
    slides[current].classList.remove('is-active');
    dots[current].classList.remove('active');
    current = (n + TOTAL) % TOTAL;
    slides[current].classList.add('is-active');
    dots[current].classList.add('active');
    track.style.transform = `translateX(-${current * 100}vw)`;
    restartAuto();
  }

  function restartAuto() {
    clearTimeout(timer);
    clearInterval(progTimer);
    if (progress) {
      progress.style.transition = 'none';
      progress.style.width = '0%';
    }
    setTimeout(() => {
      if (progress) {
        progress.style.transition = `width ${AUTO_DELAY}ms linear`;
        progress.style.width = '100%';
      }
    }, 30);
    timer = setTimeout(() => goTo(current + 1), AUTO_DELAY);
  }

  prev.addEventListener('click', () => goTo(current - 1));
  next.addEventListener('click', () => goTo(current + 1));
  dots.forEach(d => d.addEventListener('click', () => goTo(+d.dataset.to)));

  // keyboard
  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') goTo(current + 1);
    if (e.key === 'ArrowLeft') goTo(current - 1);
  });

  // touch swipe
  let touchX = null;
  document.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) goTo(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  restartAuto();

  // Init all canvas animations
  const canvases = document.querySelectorAll('.slide-canvas');
  canvases.forEach(c => fitCanvas(c));
  window.addEventListener('resize', () => canvases.forEach(c => fitCanvas(c)));

  initC0(document.getElementById('c0'));
  initC1(document.getElementById('c1'));
  initC2(document.getElementById('c2'));
  initC3(document.getElementById('c3'));
  initC4(document.getElementById('c4'));
})();

/* ===========================
   Navbar scroll & active link
   =========================== */
(function initNavbar() {
  const nav = document.getElementById('navbar');
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  const navLinks = document.querySelectorAll('.nav-links a');

  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 60), { passive: true });

  if (toggle) toggle.addEventListener('click', () => links.classList.toggle('open'));
  navLinks.forEach(a => a.addEventListener('click', () => links.classList.remove('open')));

  const sections = document.querySelectorAll('section[id]');
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    sections.forEach(s => {
      const link = document.querySelector(`.nav-links a[href="#${s.id}"]`);
      if (link) link.classList.toggle('active', y >= s.offsetTop - 80 && y < s.offsetTop + s.offsetHeight);
    });
  }, { passive: true });
})();

/* ===========================
   Scroll Reveal
   =========================== */
(function initReveal() {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const delay = e.target.dataset.index ? (parseInt(e.target.dataset.index) - 1) * 80 : 0;
      setTimeout(() => e.target.classList.add('visible'), delay);
      observer.unobserve(e.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
})();

/* ===========================
   Stat Counter
   =========================== */
(function initCounters() {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, target = parseInt(el.dataset.target);
      let v = 0; const step = target / 40;
      const t = setInterval(() => {
        v += step;
        if (v >= target) { el.textContent = target; clearInterval(t); return; }
        el.textContent = Math.floor(v);
      }, 30);
      observer.unobserve(el);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('.stat-num[data-target]').forEach(el => observer.observe(el));
})();
