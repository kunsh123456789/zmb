// Procedural canvas textures in an acid-graphic sci-fi style.
import * as THREE from 'three';

export const F_DISPLAY = '"Big Shoulders Display", "Arial Narrow", Impact, sans-serif';
export const F_MONO = '"Space Mono", ui-monospace, monospace';
export const F_PIXEL = '"Silkscreen", "Space Mono", monospace';

const C = {
  lime: '#c8ff00', cobalt: '#2a2cff', black: '#0b0b0c', white: '#ecece6',
  red: '#ff3b1f', magenta: '#ff2fd0', cyan: '#38f0ff', orange: '#ff8a1f',
};

let seed = 1337;
export function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function reseed(s) { seed = s; }
const rr = (a, b) => a + rnd() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

let maxAniso = 8;
export function setMaxAniso(n) { maxAniso = n; }

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, wrap = true } = {}) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = maxAniso;
  return t;
}

// ---------- drawing helpers ----------

function grime(g, w, h, amount = 0.25, color = '0,0,0', count = 220) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = rr(4, 40) * (w / 512);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${color},${rr(0.02, amount)})`);
    grd.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function streaks(g, w, h, amount = 0.18) {
  // vertical rain-run grime from the top
  for (let i = 0; i < w / 6; i++) {
    const x = rnd() * w;
    const len = rr(0.1, 0.7) * h;
    const grd = g.createLinearGradient(0, 0, 0, len);
    grd.addColorStop(0, `rgba(0,0,0,${rr(0.02, amount)})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x, 0, rr(1, 4), len);
  }
}

function pixelNoise(g, w, h, cell, colors, density) {
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      if (rnd() < density) {
        g.fillStyle = pick(colors);
        g.fillRect(x, y, cell, cell);
      }
    }
  }
}

export function barcode(g, x, y, w, h, color = C.black) {
  g.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const bw = pick([1, 1, 2, 3, 4]) * (w / 120);
    if (rnd() > 0.4) g.fillRect(cx, y, bw, h);
    cx += bw + (w / 120) * pick([1, 2]);
  }
}

function plus(g, x, y, s, lw, color) {
  g.fillStyle = color;
  g.fillRect(x - s / 2, y - lw / 2, s, lw);
  g.fillRect(x - lw / 2, y - s / 2, lw, s);
}

function chevrons(g, x, y, s, n, color) {
  g.strokeStyle = color;
  g.lineWidth = s * 0.28;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.moveTo(x + i * s * 0.7, y - s / 2);
    g.lineTo(x + i * s * 0.7 + s * 0.45, y);
    g.lineTo(x + i * s * 0.7, y + s / 2);
    g.stroke();
  }
}

function checker(g, x, y, w, h, cell, a, b) {
  for (let j = 0; j < h / cell; j++) {
    for (let i = 0; i < w / cell; i++) {
      g.fillStyle = (i + j) % 2 ? a : b;
      g.fillRect(x + i * cell, y + j * cell, cell, cell);
    }
  }
}

function hazard(g, x, y, w, h, a, b, stripe) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = a; g.fillRect(x, y, w, h);
  g.fillStyle = b;
  for (let i = -h; i < w + h; i += stripe * 2) {
    g.beginPath();
    g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.lineTo(x + i + h + stripe, y); g.lineTo(x + i + stripe, y + h);
    g.fill();
  }
  g.restore();
}

function text(g, str, x, y, size, font, color, align = 'left', base = 'alphabetic') {
  const m = /^(\d{3}) (.*)$/.exec(font);
  g.font = m ? `${m[1]} ${size}px ${m[2]}` : `${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = base;
  g.fillText(str, x, y);
}

// ---------- surface textures ----------

export function containerTex(num, scheme = 'white') {
  return canvasTex(1024, 512, (g, w, h) => {
    const base = scheme === 'white' ? '#e6e6df' : scheme === 'black' ? '#151517' : scheme === 'lime' ? C.lime : C.cobalt;
    const ink = scheme === 'white' || scheme === 'lime' ? C.black : C.white;
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // corrugation
    for (let x = 0; x < w; x += 22) {
      g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(x, 0, 6, h);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 8, 0, 3, h);
    }
    // frame
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    // big number
    g.font = `800 300px ${F_DISPLAY}`; g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillText(num, w * 0.1, h * 0.7);
    // stencil glyph and marks
    g.strokeStyle = ink; g.lineWidth = 7;
    g.beginPath(); g.moveTo(w * 0.62, h * 0.78); g.lineTo(w * 0.66, h * 0.7); g.lineTo(w * 0.7, h * 0.78); g.lineTo(w * 0.74, h * 0.7); g.stroke();
    text(g, `CARGO ${num}-${ri(10, 99)} // TAU`, w * 0.1, h * 0.84, 22, F_MONO, ink);
    barcode(g, w * 0.78, h * 0.12, w * 0.16, h * 0.1, ink);
    // tiny colored data blocks
    const cs = [C.red, C.cobalt, C.lime, C.magenta];
    for (let i = 0; i < 6; i++) { g.fillStyle = pick(cs); g.fillRect(w * 0.06 + i * 12, h * 0.12, 10, 10); }
    plus(g, w * 0.9, h * 0.8, 40, 6, ink);
    streaks(g, w, h, 0.22);
    grime(g, w, h, 0.18);
  });
}

export function limePanelTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = C.lime; g.fillRect(0, 0, w, h);
    // panel seams
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 3, h);
    g.fillRect(0, h * 0.22, w, 3); g.fillRect(0, h * 0.78, w, 3);
    // dark window band
    g.fillStyle = '#121414'; g.fillRect(w * 0.08, h * 0.36, w * 0.84, h * 0.24);
    g.fillStyle = 'rgba(120,200,255,0.25)'; g.fillRect(w * 0.08, h * 0.36, w * 0.84, h * 0.05);
    text(g, 'MODULE 07 / TAU CETI IV', w * 0.08, h * 0.17, 28, F_MONO, C.black);
    text(g, 'N7', w * 0.86, h * 0.95, 64, `900 ${F_DISPLAY}`, C.black);
    hazard(g, w * 0.08, h * 0.84, w * 0.3, h * 0.07, C.black, C.lime, 14);
    for (let i = 0; i < 5; i++) plus(g, w * 0.55 + i * 40, h * 0.88, 20, 4, C.black);
    streaks(g, w, h, 0.25);
    grime(g, w, h, 0.15);
  });
}

export function blackPanelTex(label = 'N-7') {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#121315'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) plus(g, rr(0.05, 0.95) * w, rr(0.05, 0.95) * h, 18, 3, 'rgba(255,255,255,0.65)');
    // label block
    g.fillStyle = C.white; g.fillRect(w * 0.12, h * 0.42, w * 0.42, h * 0.3);
    g.fillStyle = C.black; g.fillRect(w * 0.14, h * 0.44, w * 0.38, h * 0.26);
    text(g, label, w * 0.17, h * 0.66, 200, `900 ${F_DISPLAY}`, C.white);
    g.fillStyle = C.lime; g.fillRect(w * 0.56, h * 0.42, w * 0.06, h * 0.3);
    text(g, 'RESEARCH / UNIT', w * 0.12, h * 0.78, 26, F_MONO, C.white);
    g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 4;
    for (let y = 0; y < h; y += 256) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    streaks(g, w, h, 0.3);
  });
}

export function groundJungleTex() {
  const albedo = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2a2a1c'; g.fillRect(0, 0, w, h);
    grime(g, w, h, 0.35, '60,70,30', 500);
    grime(g, w, h, 0.4, '15,14,10', 400);
    // grass flecks
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${ri(40, 80)},${ri(70, 110)},${ri(25, 45)},${rr(0.2, 0.7)})`;
      g.fillRect(rnd() * w, rnd() * h, rr(1, 3), rr(3, 9));
    }
    // puddles darker
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w, y = rnd() * h, r = rr(30, 120);
      g.fillStyle = 'rgba(10,12,12,0.45)';
      g.beginPath(); g.ellipse(x, y, r, r * rr(0.4, 0.8), rnd() * 3, 0, 7); g.fill();
    }
  }, { repeat: [14, 14] });
  reseed(4242);
  const rough = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, w, h);
    grime(g, w, h, 0.3, '255,255,255', 200);
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w * 2 % w, y = rnd() * h * 2 % h, r = rr(15, 60);
      g.fillStyle = 'rgb(30,30,30)';
      g.beginPath(); g.ellipse(x, y, r, r * rr(0.4, 0.8), rnd() * 3, 0, 7); g.fill();
    }
  }, { repeat: [14, 14], srgb: false });
  return { albedo, rough };
}

export function asphaltTex() {
  const albedo = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#26272b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40000; i++) {
      const v = ri(20, 70);
      g.fillStyle = `rgba(${v},${v},${v + 4},${rr(0.2, 0.6)})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    grime(g, w, h, 0.3, '0,0,0', 200);
    // cracks
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      let x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 10; k++) { x += rr(-30, 30); y += rr(-30, 30); g.lineTo(x, y); }
      g.stroke();
    }
  }, { repeat: [10, 10] });
  const rough = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(170,170,170)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      const x = rnd() * w, y = rnd() * h, r = rr(20, 90);
      const grd = g.createRadialGradient(x, y, r * 0.3, x, y, r);
      grd.addColorStop(0, 'rgb(12,12,12)'); grd.addColorStop(1, 'rgba(12,12,12,0)');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, r, r * rr(0.4, 0.9), rnd() * 3, 0, 7); g.fill();
    }
  }, { repeat: [10, 10], srgb: false });
  return { albedo, rough };
}

export function concreteTex(tint = '#8a8a86') {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      const v = ri(-30, 30);
      g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 300})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    // form-work lines
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 3);
    for (let x = 0; x < w; x += 256) g.fillRect(x, 0, 3, h);
    for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 4, 0, 7); g.fill(); }
    streaks(g, w, h, 0.28);
    grime(g, w, h, 0.2);
  });
}

export function facadeTex(litColors = ['#ffd9a0', '#9fd6ff', '#ffffff'], density = 0.35) {
  // returns { albedo, emissive } for brutalist window grids
  const cols = 8, rows = 16;
  const lit = [];
  for (let i = 0; i < cols * rows; i++) lit.push(rnd() < density ? pick(litColors) : null);
  const albedo = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#3a3b3f'; g.fillRect(0, 0, w, h);
    const cw = w / cols, ch = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      g.fillStyle = '#121418'; g.fillRect(i * cw + cw * 0.18, j * ch + ch * 0.2, cw * 0.64, ch * 0.55);
    }
    streaks(g, w, h, 0.35); grime(g, w, h, 0.2);
  });
  const emissive = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cw = w / cols, ch = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = lit[j * cols + i];
      if (!c) continue;
      g.fillStyle = c; g.globalAlpha = rr(0.3, 1);
      g.fillRect(i * cw + cw * 0.18, j * ch + ch * 0.2, cw * 0.64, ch * 0.55);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(i * cw + cw * 0.18, j * ch + ch * 0.2 + ch * rr(0, 0.4), cw * 0.64, ch * 0.08);
    }
  });
  return { albedo, emissive };
}

export function signTex(lines, { fg = C.black, bg = C.lime, w = 1024, h = 512, font = F_DISPLAY, weight = 900, deco = true } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const n = lines.length;
    const size = Math.min(h / n * 0.92, w / Math.max(...lines.map((l) => l.length)) * 1.6);
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => g.fillText(l, w * 0.04, (i + 1) * (h / n) - h * 0.06));
    if (deco) {
      plus(g, w * 0.93, h * 0.12, h * 0.1, h * 0.02, fg);
      barcode(g, w * 0.7, h * 0.86, w * 0.25, h * 0.08, fg);
    }
  }, { wrap: false });
}

export function posterTex(kind) {
  reseed(kind.length * 977 + 13);
  return canvasTex(512, 1024, (g, w, h) => {
    if (kind === 'escape') {
      g.fillStyle = C.lime; g.fillRect(0, 0, w, h);
      checker(g, 0, 0, w * 0.5, 64, 32, C.black, C.lime);
      g.fillStyle = C.black; g.fillRect(w * 0.5, 0, w * 0.5, h);
      text(g, 'RUN', w * 0.06, h * 0.42, 230, `900 ${F_DISPLAY}`, C.black);
      text(g, 'OR', w * 0.56, h * 0.62, 230, `900 ${F_DISPLAY}`, C.white);
      text(g, 'ROT', w * 0.06, h * 0.86, 230, `900 ${F_DISPLAY}`, C.cobalt);
      text(g, 'SIGNAL / 0x7F', w * 0.06, h * 0.96, 26, F_MONO, C.black);
    } else if (kind === 'cobalt') {
      g.fillStyle = C.cobalt; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) text(g, 'NULL', w * 0.04, 110 + i * 105, 120, `900 ${F_DISPLAY}`, i % 3 === 1 ? C.lime : C.white);
      pixelNoise(g, w, h, 16, [C.lime, C.magenta, C.white], 0.04);
    } else if (kind === 'white') {
      g.fillStyle = C.white; g.fillRect(0, 0, w, h);
      g.fillStyle = C.black; g.fillRect(0, h * 0.6, w, h * 0.4);
      text(g, '0x', w * 0.06, h * 0.3, 260, `900 ${F_DISPLAY}`, C.black);
      text(g, '772', w * 0.06, h * 0.56, 230, `900 ${F_DISPLAY}`, C.cobalt);
      text(g, 'THE DEAD', w * 0.06, h * 0.72, 90, `900 ${F_DISPLAY}`, C.white);
      text(g, 'STILL', w * 0.06, h * 0.82, 90, `900 ${F_DISPLAY}`, C.lime);
      text(g, 'TRANSMIT', w * 0.06, h * 0.92, 90, `900 ${F_DISPLAY}`, C.white);
      barcode(g, w * 0.6, h * 0.06, w * 0.34, 40, C.black);
    } else {
      g.fillStyle = C.black; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) plus(g, w * 0.5, 120 + i * 160, 120, 22, i % 2 ? C.lime : C.white);
      chevrons(g, w * 0.1, h * 0.92, 60, 5, C.lime);
    }
  }, { wrap: false });
}

export function stationFloorTex() {
  const albedo = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c9cbc8'; g.fillRect(0, 0, w, h);
    const t = 256;
    for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) {
      const v = ri(-10, 10);
      g.fillStyle = `rgb(${200 + v},${202 + v},${199 + v})`;
      g.fillRect(x + 4, y + 4, t - 8, t - 8);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 20 + (k % 2) * (t - 40), y + 20 + Math.floor(k / 2) * (t - 40), 5, 0, 7); g.fill(); }
    }
    g.fillStyle = '#5a5c60';
    for (let i = 0; i <= w; i += t) { g.fillRect(i - 2, 0, 4, h); g.fillRect(0, i - 2, w, 4); }
    text(g, 'D3', 30, 120, 90, `900 ${F_DISPLAY}`, 'rgba(0,0,0,0.25)');
    grime(g, w, h, 0.12, '0,0,0', 160);
  }, { repeat: [10, 10] });
  const rough = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(80,80,80)'; g.fillRect(0, 0, w, h);
    grime(g, w, h, 0.4, '255,255,255', 60);
  }, { repeat: [10, 10], srgb: false });
  return { albedo, rough };
}

export function stationWallTex(n = 1) {
  reseed(9000 + n * 31);
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#e2e3df'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    for (let x = 0; x < w; x += 256) g.fillRect(x, 0, 4, h);
    for (let y = 0; y < h; y += 341) g.fillRect(0, y, w, 4);
    g.fillStyle = C.cobalt; g.fillRect(0, h * 0.72, w, h * 0.06);
    g.fillStyle = C.black; g.fillRect(0, h * 0.78, w, h * 0.22);
    text(g, String(ri(10, 99)).padStart(3, '0'), w * 0.05, h * 0.5, 330, `900 ${F_DISPLAY}`, C.black);
    chevrons(g, w * 0.6, h * 0.3, 80, 4, C.cobalt);
    text(g, 'DECK 03 / RING SECTION ' + ri(1, 9), w * 0.05, h * 0.69, 30, F_MONO, C.black);
    hazard(g, w * 0.55, h * 0.82, w * 0.4, h * 0.08, C.lime, C.black, 18);
    barcode(g, w * 0.05, h * 0.84, w * 0.3, h * 0.08, C.white);
    grime(g, w, h, 0.08);
  });
}

export function crateTex(scheme) {
  reseed(scheme.length * 101);
  return canvasTex(512, 512, (g, w, h) => {
    const base = scheme === 'cobalt' ? C.cobalt : scheme === 'lime' ? C.lime : scheme === 'black' ? '#18181a' : '#dedfd9';
    const ink = scheme === 'lime' || scheme === 'white' ? C.black : C.white;
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = ink; g.lineWidth = 14; g.strokeRect(20, 20, w - 40, h - 40);
    g.lineWidth = 6; g.beginPath(); g.moveTo(20, 20); g.lineTo(w - 20, h - 20); g.stroke();
    g.fillStyle = base; g.fillRect(w * 0.2, h * 0.36, w * 0.6, h * 0.28);
    text(g, String(ri(100, 999)), w * 0.5, h * 0.6, 120, `900 ${F_DISPLAY}`, ink, 'center');
    grime(g, w, h, 0.2);
  });
}

export function fernTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // several fronds from the bottom center
    for (let f = 0; f < 7; f++) {
      const ang = -Math.PI / 2 + rr(-0.9, 0.9);
      const len = rr(0.6, 0.95) * h;
      const bx = w / 2, by = h;
      const col = `rgb(${ri(30, 70)},${ri(80, 130)},${ri(30, 60)})`;
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3;
      g.beginPath(); g.moveTo(bx, by);
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      g.quadraticCurveTo(bx + Math.cos(ang) * len * 0.5 + rr(-20, 20), by + Math.sin(ang) * len * 0.5, ex, ey);
      g.stroke();
      for (let k = 0.15; k < 1; k += 0.07) {
        const px = bx + (ex - bx) * k, py = by + (ey - by) * k;
        const lw = (1 - k) * 26 + 4;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(px + Math.cos(ang + s * 1.3) * lw * 0.5, py + Math.sin(ang + s * 1.3) * lw * 0.5, lw * 0.55, 3.5, ang + s * 1.1, 0, 7);
          g.fill();
        }
      }
    }
  }, { wrap: false });
}

export function leafTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const x = rr(20, w - 20), y = rr(20, h - 20);
      g.fillStyle = `rgb(${ri(18, 45)},${ri(50, 90)},${ri(20, 40)})`;
      g.beginPath(); g.ellipse(x, y, rr(10, 26), rr(5, 10), rnd() * 6.28, 0, 7); g.fill();
    }
  }, { wrap: false });
}

export function barkTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#2b261f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(${ri(10, 70)},${ri(10, 60)},${ri(5, 40)},0.5)`;
      g.fillRect(rnd() * w, rnd() * h, rr(2, 6), rr(20, 90));
    }
    grime(g, w, h, 0.3, '40,70,30', 60);
  });
}

export function weaponTex(variant = 'rifle') {
  reseed(variant.length * 7919);
  return canvasTex(512, 512, (g, w, h) => {
    const base = variant === 'shotgun' ? '#1a1a1c' : variant === 'smg' ? '#e8e8e2' : variant === 'rail' ? '#121214' : C.cobalt;
    const ink = variant === 'smg' ? C.black : C.white;
    const acc = variant === 'rail' ? C.cobalt : variant === 'smg' ? C.cobalt : C.lime;
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    pixelNoise(g, w, h, 16, [acc, ink, 'rgba(0,0,0,0.4)'], 0.05);
    g.fillStyle = acc; g.fillRect(0, h * 0.62, w, h * 0.06);
    text(g, variant === 'rifle' ? 'vx9' : variant === 'shotgun' ? 'brk' : variant === 'smg' ? 'hx' : 'lnc', w * 0.06, h * 0.4, 130, `800 ${F_DISPLAY}`, ink);
    for (let i = 0; i < 4; i++) plus(g, w * 0.7 + i * 28, h * 0.2, 18, 4, ink);
    text(g, 'X', w * 0.8, h * 0.9, 90, `900 ${F_DISPLAY}`, acc);
    grime(g, w, h, 0.12);
  }, { wrap: true });
}

export function shellTex(type) {
  reseed(type.length * 3571 + 5);
  return canvasTex(512, 512, (g, w, h) => {
    const schemes = {
      walker: ['#d6d6cf', C.black, C.lime],
      runner: ['#2c2f55', C.white, C.cobalt],
      glitch: ['#1a1a1d', C.magenta, C.lime],
      brute: ['#191a1b', C.lime, C.white],
    };
    const [base, ink, acc] = schemes[type];
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // digital camo blocks
    pixelNoise(g, w, h, 24, [ink, acc, 'rgba(0,0,0,0.35)', 'rgba(255,255,255,0.15)'], type === 'glitch' ? 0.18 : 0.08);
    // panel lines
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 4;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, rnd() * h); g.lineTo(w, rnd() * h); g.stroke(); }
    if (type === 'brute') hazard(g, 0, h * 0.7, w, h * 0.12, C.lime, C.black, 22);
    text(g, String(ri(10, 99)), w * 0.1, h * 0.4, 150, `900 ${F_DISPLAY}`, ink);
    // cracks / decay
    g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      let x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rr(-25, 25); y += rr(-25, 25); g.lineTo(x, y); }
      g.stroke();
    }
    grime(g, w, h, 0.35, '20,10,10', 120);
  });
}

export function suitTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1b1c20'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(0, y, w, 3); }
    pixelNoise(g, w, h, 16, ['rgba(42,44,255,0.35)', 'rgba(0,0,0,0.4)'], 0.12);
    grime(g, w, h, 0.3, '0,0,0', 60);
  });
}

export function flashTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,240,1)');
    grd.addColorStop(0.2, 'rgba(255,240,180,0.8)');
    grd.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,230,0.9)';
    for (let i = 0; i < 6; i++) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 3 + rr(-0.2, 0.2));
      g.beginPath(); g.moveTo(0, -6); g.lineTo(w * rr(0.35, 0.5), 0); g.lineTo(0, 6); g.fill();
      g.restore();
    }
  }, { wrap: false });
}

export function planetTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#1d2a6b'); grd.addColorStop(0.5, '#3a4fd0'); grd.addColorStop(1, '#141a40');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(${pick(['200,255,0', '255,255,255', '60,240,255'])},${rr(0.05, 0.3)})`;
      const y = rnd() * h;
      g.fillRect(0, y, w, rr(2, 18));
    }
    grime(g, w, h, 0.25, '255,255,255', 80);
  });
}

export function decalTex(kind) {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (kind === 'zebra') {
      g.fillStyle = 'rgba(230,230,220,0.85)';
      for (let i = 0; i < 6; i++) g.fillRect(i * 88, 0, 50, h);
    } else if (kind === 'arrow') {
      g.fillStyle = 'rgba(200,255,0,0.9)';
      g.beginPath(); g.moveTo(w * 0.5, 0); g.lineTo(w, h * 0.45); g.lineTo(w * 0.68, h * 0.45); g.lineTo(w * 0.68, h); g.lineTo(w * 0.32, h); g.lineTo(w * 0.32, h * 0.45); g.lineTo(0, h * 0.45); g.fill();
    } else if (kind === 'ring') {
      g.strokeStyle = 'rgba(200,255,0,0.9)'; g.lineWidth = 34;
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 7); g.stroke();
      text(g, 'LZ', w / 2, h * 0.62, 180, `900 ${F_DISPLAY}`, 'rgba(200,255,0,0.9)', 'center');
    } else if (kind === 'number') {
      text(g, '465', w / 2, h * 0.72, 300, `900 ${F_DISPLAY}`, 'rgba(240,240,230,0.85)', 'center');
    }
  }, { wrap: false });
}

export function skyTex(kind) {
  // equirectangular-ish night sky strip for space
  return canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#020208'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const b = rnd();
      g.fillStyle = `rgba(255,255,255,${b * b})`;
      g.fillRect(rnd() * w, rnd() * h, b > 0.95 ? 3 : 1.5, b > 0.95 ? 3 : 1.5);
    }
    // nebula band
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = h * 0.5 + rr(-120, 120) + Math.sin(x / w * 6.28) * 100, r = rr(40, 180);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const col = pick(['42,44,255', '255,47,208', '56,240,255']);
      grd.addColorStop(0, `rgba(${col},0.08)`); grd.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, { wrap: false });
}

export { C as COLORS };

// ---------- ration-plant (hot pink corporate) ----------
const PINK = '#ff1f7a';

function brandGlyph(g, x, y, s, color) {
  // original block mark: three offset bars
  g.fillStyle = color;
  g.fillRect(x, y, s * 0.28, s);
  g.fillRect(x + s * 0.36, y + s * 0.3, s * 0.28, s * 0.7);
  g.fillRect(x + s * 0.72, y, s * 0.28, s * 0.55);
}

export function rationTex() {
  reseed(2400);
  return canvasTex(512, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#ff3d8f'); grd.addColorStop(1, '#f0146a');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = grd; g.fillRect(18, 18, w - 36, h - 36);
    brandGlyph(g, 44, 50, 60, '#1a0d12');
    text(g, 'KALO', 120, 82, 34, `700 ${F_MONO}`, '#1a0d12');
    text(g, 'Provisions', 120, 112, 26, F_MONO, '#1a0d12');
    // icon column
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(w - 120, 40, 80, 230);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(w - 80, 85, 24, 0, 7); g.fill();
    g.beginPath(); g.moveTo(w - 102, 175); g.lineTo(w - 58, 175); g.lineTo(w - 80, 130); g.fill();
    g.fillRect(w - 102, 200, 44, 44);
    // big rotated product name
    g.save(); g.translate(w * 0.42, h - 50); g.rotate(-Math.PI / 2);
    text(g, 'RATION', 0, 0, 150, F_PIXEL, '#fff');
    text(g, '2400 // DAILY', 0, 56, 44, F_PIXEL, '#fff');
    g.restore();
  }, { wrap: false });
}

export function pinkWallTex(n = 1) {
  reseed(2600 + n * 17);
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#f1f0ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < w; x += 256) g.fillRect(x, 0, 4, h);
    g.fillStyle = PINK; g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#fff'; g.fillRect(0, h * 0.6, w, h * 0.02);
    brandGlyph(g, w * 0.06, h * 0.08, 120, PINK);
    text(g, 'PLANT 26 / LINE ' + ri(1, 9), w * 0.06, h * 0.3, 34, `700 ${F_MONO}`, '#1a0d12');
    text(g, String(ri(10, 99)), w * 0.62, h * 0.48, 300, F_PIXEL, PINK);
    g.strokeStyle = '#fff'; g.lineWidth = 10;
    g.beginPath(); g.arc(w * 0.75, h * 0.81, 90, 0, 7); g.stroke();
    plus(g, w * 0.75, h * 0.81, 230, 8, '#fff');
    text(g, 'EAT  WORK  ENDURE', w * 0.06, h * 0.75, 44, `700 ${F_MONO}`, '#fff');
    chevrons(g, w * 0.06, h * 0.88, 60, 4, '#fff');
    grime(g, w, h, 0.06);
  });
}

export function pinkSignTex(lines, invert = false) {
  return signTex(lines, { bg: invert ? '#f4f4f0' : PINK, fg: invert ? PINK : '#ffffff', font: F_PIXEL, weight: 400 });
}

export function targetDecalTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,31,122,0.9)'; g.lineWidth = 14;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.2, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,31,122,0.9)';
    g.fillRect(w / 2 - 3, 10, 6, h - 20); g.fillRect(10, h / 2 - 3, w - 20, 6);
  }, { wrap: false });
}

// ---------- shooting effects ----------
// Crisp, pixel-art muzzle flashes (nearest filtered so they read as hard-edged pixels).
function pixelTex(size, draw) {
  const t = canvasTex(size, size, draw, { wrap: false });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

export function muzzleFrontTex(points = 5) {
  return pixelTex(48, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const star = (R, r, col, rot) => {
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const a = rot + (i / (points * 2)) * Math.PI * 2;
        const rad = i % 2 ? r : R * rr(0.75, 1);
        g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      g.closePath(); g.fill();
    };
    const rot = rnd() * 6;
    star(w * 0.48, w * 0.12, 'rgba(255,170,60,0.55)', rot + 0.3);
    star(w * 0.36, w * 0.1, 'rgba(255,225,150,0.9)', rot);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, w * 0.11, 0, Math.PI * 2); g.fill();
  });
}

export function muzzleSideTex() {
  // flame along +x: base at the left edge (muzzle), spikes forward
  return pixelTex(64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h / 2;
    const spike = (len, half, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, cy - half); g.lineTo(len, cy); g.lineTo(0, cy + half); g.closePath(); g.fill(); };
    spike(w * 0.98, h * 0.2, 'rgba(255,170,60,0.5)');
    spike(w * 0.7, h * 0.13, 'rgba(255,225,150,0.9)');
    spike(w * 0.35, h * 0.07, '#ffffff');
    g.fillStyle = 'rgba(255,200,110,0.8)';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.18, cy); g.lineTo(w * 0.42, cy + s * h * 0.42); g.lineTo(w * 0.26, cy); g.fill(); }
  });
}

export function smokeTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = w / 2 + rr(-18, 18), y = h / 2 + rr(-18, 18), r = rr(18, 40);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    }
  }, { wrap: false });
}

export function bulletHoleTex() {
  return canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const grd = g.createRadialGradient(cx, cy, 2, cx, cy, w * 0.48);
    grd.addColorStop(0, 'rgba(0,0,0,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(10,10,10,0.8)'; g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2, l = rr(8, 22);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke();
    }
    g.fillStyle = '#050505'; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 3, 0, Math.PI * 2); g.fill();
  }, { wrap: false });
}

// Ichor splat for the floor (white, tinted by material colour)
export function splatTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    const blob = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    blob(w / 2, h / 2, w * 0.2);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, d = rr(0.08, 0.42) * w, r = rr(3, 18) * (1 - d / (w * 0.5));
      blob(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, Math.max(2, r));
    }
    // pixel specks to match the art style
    for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, d = rr(0.2, 0.48) * w; g.fillRect(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 4, 4); }
  }, { wrap: false });
}

// Proving ground floor: dark concrete with a lime 1 m grid, heavier 10 m lines and coordinates.
export function provingFloorTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#1c1e22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${rr(0, 0.035)})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    const cell = w / 10;
    g.strokeStyle = 'rgba(200,255,0,0.16)'; g.lineWidth = 2;
    for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, h); g.stroke(); g.beginPath(); g.moveTo(0, i * cell); g.lineTo(w, i * cell); g.stroke(); }
    g.strokeStyle = 'rgba(200,255,0,0.55)'; g.lineWidth = 5;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = 'rgba(200,255,0,0.5)'; g.font = `700 22px ${F_MONO}`;
    g.fillText('PG-0x7F', 14, 34);
    g.fillRect(w / 2 - 14, h / 2 - 2, 28, 4); g.fillRect(w / 2 - 2, h / 2 - 14, 4, 28);
  }, { repeat: [1, 1] });
}

// Wall panel for the test field: white with black hazard bands and a big number.
export function provingWallTex(label = 'WR-01', scheme = 'white') {
  return canvasTex(512, 512, (g, w, h) => {
    const bg = scheme === 'black' ? '#141416' : scheme === 'cobalt' ? '#2a2cff' : '#e8e8e2';
    const fg = scheme === 'white' ? '#141416' : '#e8e8e2';
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = scheme === 'white' ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * h / 4, w, 2);
    g.fillStyle = '#c8ff00'; g.fillRect(0, h - 40, w, 22);
    g.fillStyle = fg; g.font = `900 120px ${F_DISPLAY}`; g.fillText(label, 24, h - 70);
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? fg : '#c8ff00'; g.fillRect(i * w / 10, 0, w / 10, 18); }
  });
}
