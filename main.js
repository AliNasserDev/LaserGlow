/* =====================================================================
 * LaserGlow — a free, libre, open-source mouse-driven laser canvas.
 * License: MIT (see LICENSE). No tracking, no dependencies.
 * ===================================================================== */
'use strict';

// ---- Deployment URL (used by the "Share on X" button) -----------------
// Set after publishing. Update this constant once the site is live.
const SITE_URL = 'https://AliNasserDev.github.io/LaserGlow/';

// ---- Config (driven by the UI) ----------------------------------------
const cfg = {
  style: 'spiral',
  count: 5,
  formation: 'circle',
  spread: 150,
  arms: 4,
  length: 230,
  speed: 1,
  intensity: 1,
  fade: 0.10,
  colorMode: 'rainbow',
  color: '#00e5ff',
  rotate: true,
  pressed: false,
  paused: false,
};

// ---- Canvas setup -----------------------------------------------------
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d', { alpha: false });
let W = 0, H = 0, dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
}
window.addEventListener('resize', resize);

// ---- Pointer tracking -------------------------------------------------
const mouse = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, active: false };
let startHidden = false;

function setTarget(x, y) {
  mouse.tx = x; mouse.ty = y;
  if (!mouse.active) { mouse.active = true; dismissStart(); }
}
canvas.addEventListener('mousemove', e => setTarget(e.clientX, e.clientY));
canvas.addEventListener('mousedown', () => { cfg.pressed = true; });
window.addEventListener('mouseup', () => { cfg.pressed = false; });
canvas.addEventListener('touchstart', e => {
  cfg.pressed = true;
  const t = e.touches[0]; setTarget(t.clientX, t.clientY); e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  const t = e.touches[0]; setTarget(t.clientX, t.clientY); e.preventDefault();
}, { passive: false });
window.addEventListener('touchend', () => { cfg.pressed = false; });

function dismissStart() {
  const s = document.getElementById('start');
  if (s && !startHidden) { startHidden = true; s.classList.add('gone'); }
}

// ---- Formations: arrange duplicate cursors around the main one --------
function formationOffsets(n, formation, spread, t) {
  const out = [];
  if (n <= 0) return out;
  const rot = cfg.rotate ? t * 0.2 : 0;
  if (formation === 'circle') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rot;
      out.push({ x: Math.cos(a) * spread, y: Math.sin(a) * spread });
    }
  } else if (formation === 'line') {
    const step = spread / Math.max(1, n);
    for (let i = 0; i < n; i++) out.push({ x: (i - (n - 1) / 2) * step, y: 0 });
  } else if (formation === 'grid') {
    const side = Math.ceil(Math.sqrt(n));
    const step = spread / side;
    const start = -((side - 1) / 2) * step;
    for (let i = 0; i < n; i++) {
      const gx = i % side, gy = Math.floor(i / side);
      out.push({ x: start + gx * step, y: start + gy * step });
    }
  } else if (formation === 'beehive') {
    const cand = [];
    const R = 3, dx = spread, dy = spread * 0.866;
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++)
        cand.push({ x: i * dx, y: j * dy + (i & 1 ? dy / 2 : 0), d: i * i + j * j });
    cand.sort((a, b) => a.d - b.d);
    for (let i = 0; i < n; i++) out.push({ x: cand[i].x, y: cand[i].y });
  } else if (formation === 'spiral') {
    const ga = 2.399963; // golden angle — phyllotaxis
    for (let i = 0; i < n; i++) {
      const r = spread * Math.sqrt((i + 0.5) / n);
      const a = i * ga + rot;
      out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  } else if (formation === 'flower') {
    const petals = Math.max(3, Math.round(cfg.arms));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 * petals + rot;
      const r = spread * (0.4 + 0.6 * Math.abs(Math.sin(a * 2.5)));
      out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }
  return out;
}

// ---- Color helpers ----------------------------------------------------
let cachedHue = 190;
function hexToHue(hex) {
  hex = hex.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const r = parseInt(hex.substr(0, 2), 16) / 255;
  const g = parseInt(hex.substr(2, 2), 16) / 255;
  const b = parseInt(hex.substr(4, 2), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  if (max !== min) {
    const d = max - min;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return h;
}
function hueFor(i, t) {
  if (cfg.colorMode === 'single') return cachedHue;
  if (cfg.colorMode === 'rainbow') return (t * 50 + i * 40) % 360;
  if (cfg.colorMode === 'neon') return (190 + 70 * Math.sin(t * 2 + i)) % 360;
  if (cfg.colorMode === 'fire') return (12 + 30 * Math.abs(Math.sin(t * 1.5 + i))) % 360;
  return 190;
}

// ---- Glow stroke (multi-pass additive) --------------------------------
function strokePath(pts, hue, alpha, width) {
  if (pts.length < 2) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const passes = [
    [width * 4.5, alpha * 0.18],
    [width * 2.2, alpha * 0.42],
    [width, alpha],
  ];
  for (const [w, a] of passes) {
    ctx.lineWidth = w;
    ctx.globalAlpha = a;
    ctx.strokeStyle = `hsl(${hue} 100% 62%)`;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
}
const lerp = (a, b, f) => a + (b - a) * f;
const TAU = Math.PI * 2;

// ---- Laser styles -----------------------------------------------------
const styles = {
  spiral(p, t, hue) {
    const arms = cfg.arms;
    const base = t * cfg.speed * 1.2;
    const len = cfg.length * (cfg.pressed ? 1.6 : 1);
    for (let a = 0; a < arms; a++) {
      const pts = [];
      const a0 = base + a * (TAU / arms);
      const steps = 42;
      for (let k = 0; k <= steps; k++) {
        const ang = a0 + k * 0.18;
        const r = (k / steps) * len;
        pts.push({ x: p.x + Math.cos(ang) * r, y: p.y + Math.sin(ang) * r });
      }
      strokePath(pts, hue, 0.9 * cfg.intensity, 2);
    }
  },

  lightning(p, t, hue) {
    const bolts = Math.max(1, Math.round(cfg.arms));
    const len = cfg.length * (cfg.pressed ? 1.7 : 1);
    for (let b = 0; b < bolts; b++) {
      const dir0 = t * cfg.speed * 0.7 + b * (TAU / bolts);
      const ex = p.x + Math.cos(dir0) * len, ey = p.y + Math.sin(dir0) * len;
      const segs = 18, pts = [{ x: p.x, y: p.y }];
      for (let k = 1; k <= segs; k++) {
        const f = k / segs;
        const perp = (k < segs) ? (Math.random() - 0.5) * cfg.length * 0.20 : 0;
        const x = lerp(p.x, ex, f) + Math.cos(dir0 + Math.PI / 2) * perp;
        const y = lerp(p.y, ey, f) + Math.sin(dir0 + Math.PI / 2) * perp;
        pts.push({ x, y });
      }
      strokePath(pts, hue, 0.85 * cfg.intensity, 2);
    }
  },

  coil(p, t, hue) {
    const axisAng = t * cfg.speed * 0.6;
    const ax = { x: Math.cos(axisAng), y: Math.sin(axisAng) };
    const perp = { x: -ax.y, y: ax.x };
    const turns = cfg.arms;
    const segs = 64;
    const amp = cfg.length * 0.38 * (cfg.pressed ? 1.4 : 1);
    const long = cfg.length * 1.5;
    const pts = [];
    for (let k = 0; k <= segs; k++) {
      const f = k / segs;
      const along = (f - 0.5) * long;
      const wob = Math.sin(f * TAU * turns + t * cfg.speed * 3) * amp;
      pts.push({ x: p.x + ax.x * along + perp.x * wob, y: p.y + ax.y * along + perp.y * wob });
    }
    strokePath(pts, hue, 0.9 * cfg.intensity, 2.2);
  },

  spiky(p, t, hue) {
    const dir0 = t * cfg.speed * 0.8;
    const len = cfg.length * 1.5 * (cfg.pressed ? 1.4 : 1);
    const ex = p.x + Math.cos(dir0) * len, ey = p.y + Math.sin(dir0) * len;
    strokePath([{ x: p.x, y: p.y }, { x: ex, y: ey }], hue, 0.9 * cfg.intensity, 2);
    const n = 9;
    for (let k = 1; k < n; k++) {
      const f = k / n;
      const bx = lerp(p.x, ex, f), by = lerp(p.y, ey, f);
      const sl = cfg.length * 0.20 * (cfg.pressed ? 1.5 : 1) * (k % 2 ? 1 : -1);
      strokePath(
        [{ x: bx, y: by }, { x: bx + Math.cos(dir0 + Math.PI / 2) * sl, y: by + Math.sin(dir0 + Math.PI / 2) * sl }],
        hue, 0.8 * cfg.intensity, 1.5
      );
    }
  },

  wave(p, t, hue) {
    const dir0 = t * cfg.speed * 0.5;
    const ax = { x: Math.cos(dir0), y: Math.sin(dir0) };
    const perp = { x: -ax.y, y: ax.x };
    const len = cfg.length * 1.9;
    const segs = 56;
    const amp = cfg.length * 0.26 * (cfg.pressed ? 1.4 : 1);
    const pts = [];
    for (let k = 0; k <= segs; k++) {
      const f = k / segs;
      const along = (f - 0.5) * len;
      const w = Math.sin(f * Math.PI * 4 + t * cfg.speed * 4) * amp;
      pts.push({ x: p.x + ax.x * along + perp.x * w, y: p.y + ax.y * along + perp.y * w });
    }
    strokePath(pts, hue, 0.9 * cfg.intensity, 2);
  },

  burst(p, t, hue) {
    const n = cfg.arms * 4;
    const len = cfg.length * (cfg.pressed ? 1.5 : 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * cfg.speed * 0.5;
      strokePath(
        [{ x: p.x, y: p.y }, { x: p.x + Math.cos(a) * len, y: p.y + Math.sin(a) * len }],
        hue, 0.7 * cfg.intensity, 1.6
      );
    }
  },

  orbit(p, t, hue) {
    const rings = Math.max(1, cfg.arms);
    for (let r = 1; r <= rings; r++) {
      const rad = cfg.length * 0.16 * r * (cfg.pressed ? 1.3 : 1);
      const segs = 44;
      const off = t * cfg.speed * (1 / r) * 2;
      const pts = [];
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * TAU + off;
        pts.push({ x: p.x + Math.cos(a) * rad, y: p.y + Math.sin(a) * rad });
      }
      strokePath(pts, hue, 0.6 * cfg.intensity, 1.6);
    }
  },

  flower(p, t, hue) {
    const petals = Math.max(3, cfg.arms);
    const segs = 80;
    const pts = [];
    const amp = cfg.length * (cfg.pressed ? 1.4 : 1);
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * TAU;
      const r = Math.abs(Math.sin(a * petals / 2 + t * cfg.speed)) * amp;
      pts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
    }
    strokePath(pts, hue, 0.9 * cfg.intensity, 2);
  },
};

// ---- Main loop --------------------------------------------------------
function frame(now) {
  const t = now / 1000;

  // smooth the main cursor toward the pointer for trailing beauty
  mouse.x += (mouse.tx - mouse.x) * 0.18;
  mouse.y += (mouse.ty - mouse.y) * 0.18;

  if (!cfg.paused) {
    // fade previous frame to create glowing trails
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(0,0,0,${cfg.fade})`;
    ctx.fillRect(0, 0, W, H);

    // build emitter positions: main cursor + formation duplicates
    cachedHue = hexToHue(cfg.color);
    const n = cfg.count - 1;
    const offs = formationOffsets(n, cfg.formation, cfg.spread, t);
    const pos = [{ x: mouse.x, y: mouse.y }];
    for (let i = 0; i < n; i++) pos.push({ x: mouse.x + offs[i].x, y: mouse.y + offs[i].y });
    const draw = styles[cfg.style] || styles.spiral;
    for (let i = 0; i < pos.length; i++) draw(pos[i], t, hueFor(i, t));
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}

// ---- UI wiring --------------------------------------------------------
function bindRange(id, key, label, parse) {
  const el = document.getElementById(id);
  const out = label ? document.getElementById(label) : null;
  const apply = () => {
    cfg[key] = parse ? parse(el.value) : parseFloat(el.value);
    if (out) out.textContent = el.value;
  };
  el.addEventListener('input', apply);
  apply();
}
function bindSelect(id, key) {
  const el = document.getElementById(id);
  el.addEventListener('change', () => { cfg[key] = el.value; });
  cfg[key] = el.value;
}
bindSelect('style', 'style');
bindRange('count', 'count', 'countv', v => parseInt(v, 10));
bindSelect('formation', 'formation');
bindRange('spread', 'spread');
bindRange('arms', 'arms', null, v => parseInt(v, 10));
bindRange('length', 'length');
bindRange('speed', 'speed');
bindRange('intensity', 'intensity');
bindRange('fade', 'fade');
bindSelect('colorMode', 'colorMode');
const colorEl = document.getElementById('color');
colorEl.addEventListener('input', () => { cfg.color = colorEl.value; });
cfg.color = colorEl.value;
const rotateEl = document.getElementById('rotate');
rotateEl.addEventListener('change', () => { cfg.rotate = rotateEl.checked; });
cfg.rotate = rotateEl.checked;

// buttons
const ui = document.getElementById('ui');
document.getElementById('pause').addEventListener('click', () => {
  cfg.paused = !cfg.paused;
  document.getElementById('pause').textContent = cfg.paused ? '▶ Resume' : '⏸ Pause';
});
document.getElementById('clear').addEventListener('click', () => {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
});
document.getElementById('hide').addEventListener('click', () => ui.classList.toggle('hidden'));
document.getElementById('share').addEventListener('click', () => {
  const text = encodeURIComponent(
    '⚡ LaserGlow — draw stunning FOSS lasers with your mouse: spiral, lightning, coil & more. ' + SITE_URL
  );
  window.open('https://twitter.com/intent/tweet?text=' + text, '_blank', 'noopener');
});

// keyboard shortcuts
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); document.getElementById('pause').click(); }
  else if (k === 'c') document.getElementById('clear').click();
  else if (k === 'h') ui.classList.toggle('hidden');
});

// ---- Ignition ---------------------------------------------------------
resize();
requestAnimationFrame(frame);
