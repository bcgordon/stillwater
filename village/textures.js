// Every texture in the village is painted here, at load time. No image files.
import * as THREE from './lib/three.module.min.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: w === 512 })];
}
function toTexture(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// draw something so that it wraps around the tile edges
function wrap(size, x, y, r, fn) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
    if (x + ox + r > 0 && x + ox - r < size && y + oy + r > 0 && y + oy - r < size) fn(x + ox, y + oy);
  }
}

function plaster() {
  const R = rng(11), n = 512, [c, g] = canvas(n);
  g.fillStyle = '#f1efea'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 130; i++) {
    const x = R() * n, y = R() * n, r = 20 + R() * 70, d = R() < 0.5;
    wrap(n, x, y, r, (px, py) => {
      const q = g.createRadialGradient(px, py, 0, px, py, r);
      q.addColorStop(0, d ? 'rgba(255,252,244,.35)' : 'rgba(205,198,190,.28)');
      q.addColorStop(1, 'rgba(230,225,215,0)');
      g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  // flaked patches with hard painterly edges
  for (let i = 0; i < 9; i++) {
    const x = R() * n, y = R() * n, r = 14 + R() * 34, pts = [];
    for (let k = 0; k < 9; k++) pts.push([Math.cos(k / 9 * 6.283) * r * (0.6 + R() * 0.7), Math.sin(k / 9 * 6.283) * r * (0.5 + R() * 0.6)]);
    wrap(n, x, y, r * 1.4, (px, py) => {
      g.fillStyle = R() < 0.6 ? 'rgba(255,240,205,.55)' : 'rgba(214,202,184,.5)';
      g.beginPath(); pts.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](px + p[0], py + p[1])); g.fill();
    });
  }
  return toTexture(c);
}

function stone() {
  const R = rng(7), n = 512, [c, g] = canvas(n);
  g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, n, n);
  const rows = 9, rh = n / rows;
  for (let j = 0; j < rows; j++) {
    const cuts = []; let x = R() * 40;
    const x0 = x;
    while (x < n + x0 - 30) { cuts.push(x); x += 44 + R() * 62; }
    cuts.forEach((a, i) => {
      const b = i + 1 < cuts.length ? cuts[i + 1] : n + x0;
      const s = R(), l = 175 + R() * 62;
      const col = s < 0.2 ? [l, l * 0.99, l * 0.84] : s < 0.36 ? [l * 0.97, l * 0.9, l * 0.92] : [l, l * 0.95, l * 0.88];
      for (const o of [-n, 0]) {
        const X = a + o + 2.5, Y = j * rh + 2.5, W = b - a - 5, H = rh - 5, r = 7;
        g.fillStyle = `rgb(${col.map(v => v | 0)})`;
        g.beginPath(); g.roundRect(X, Y, W, H, r); g.fill();
        g.fillStyle = 'rgba(255,248,225,.33)'; g.beginPath(); g.roundRect(X, Y, W, 6, 3); g.fill();
        g.fillStyle = 'rgba(70,50,50,.2)'; g.beginPath(); g.roundRect(X, Y + H - 8, W, 8, 4); g.fill();
      }
    });
  }
  return toTexture(c);
}

function wood() {
  const R = rng(5), n = 256, [c, g] = canvas(n);
  g.fillStyle = '#eee9e0'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 170; i++) {
    const x = R() * n, y = R() * n, w = 1 + R() * 4, h = 40 + R() * 170;
    g.fillStyle = R() < 0.55 ? `rgba(120,98,82,${0.05 + R() * 0.11})` : `rgba(255,250,235,${0.1 + R() * 0.2})`;
    for (const oy of [-n, 0]) { g.beginPath(); g.roundRect(x, y + oy, w, h, 2); g.fill(); }
  }
  return toTexture(c);
}

function planks() {
  const R = rng(9), n = 512, [c, g] = canvas(n), k = 8, w = n / k;
  for (let i = 0; i < k; i++) {
    const cut = R() * n, a = 205 + R() * 42, b = 205 + R() * 42;
    for (const [y, h, l] of [[0, cut, a], [cut, n - cut, b]]) {
      g.fillStyle = `rgb(${l | 0},${(l * 0.985) | 0},${(l * 0.96) | 0})`; g.fillRect(i * w, y, w, h);
    }
    for (let s = 0; s < 16; s++) {
      g.fillStyle = R() < 0.5 ? 'rgba(110,90,80,.1)' : 'rgba(255,250,235,.2)';
      g.fillRect(i * w + R() * w, R() * n, 1.5 + R() * 3, 30 + R() * 130);
    }
    g.fillStyle = 'rgba(62,44,50,.6)'; g.fillRect(i * w, 0, 3.5, n); g.fillRect(i * w, cut, w, 3.5);
    g.fillStyle = 'rgba(255,246,220,.35)'; g.fillRect(i * w + 3.5, 0, 2.5, n);
  }
  return toTexture(c);
}

function cobble() {
  const R = rng(3), n = 1024, m = 11, [c, g] = canvas(n), cell = n / m;
  const P = [], C = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    P.push([(i + 0.12 + R() * 0.76) * cell, (j + 0.12 + R() * 0.76) * cell]);
    const s = R(), l = 168 + R() * 44;
    C.push(s < 0.2 ? [l * 1.03, l * 0.93, l * 0.66] : s < 0.55 ? [l, l * 0.91, l * 0.85] : [l * 1.02, l * 0.93, l * 0.79]);
  }
  const im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ci = (x / cell) | 0, cj = (y / cell) | 0;
    let d1 = 1e9, d2 = 1e9, id = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0;
    for (let b = cj - 2; b <= cj + 2; b++) for (let a = ci - 2; a <= ci + 2; a++) {
      const k = ((b + m) % m) * m + ((a + m) % m), ox = a < 0 ? -n : a >= m ? n : 0, oy = b < 0 ? -n : b >= m ? n : 0;
      const dx = P[k][0] + ox - x, dy = P[k][1] + oy - y, q = dx * dx + dy * dy;
      if (q < d1) { d2 = d1; x2 = x1; y2 = y1; d1 = q; id = k; x1 = dx; y1 = dy; } else if (q < d2) { d2 = q; x2 = dx; y2 = dy; }
    }
    // distance to the edge between the two nearest stones
    const ex = x2 - x1, ey = y2 - y1, e = (d2 - d1) / (2 * Math.hypot(ex, ey) + 1e-6);
    const t = Math.min(1, Math.max(0, (e - 2.5) / 4));
    const lit = e < 15 ? (ex * 0.5 + ey * 0.8) / Math.hypot(ex, ey) * (1 - e / 15) * 30 : 0;
    const gr = ((Math.sin(x * 0.021 + id) + Math.sin(y * 0.027 + id * 2)) * 4);
    const o = (y * n + x) * 4, col = C[id];
    d[o] = 104 + (col[0] + lit + gr - 104) * t;
    d[o + 1] = 84 + (col[1] + lit * 0.9 + gr - 84) * t;
    d[o + 2] = 86 + (col[2] + lit * 0.6 + gr - 86) * t;
    d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return toTexture(c);
}

function grass() {
  const R = rng(21), n = 512, [c, g] = canvas(n);
  g.fillStyle = '#8fa552'; g.fillRect(0, 0, n, n);
  const cols = ['#a3b35a', '#7d984c', '#b3ba62', '#86a04f', '#98ab58', '#6f8d49'];
  for (let i = 0; i < 2600; i++) {
    const x = R() * n, y = R() * n, l = 7 + R() * 15, a = -1.57 + (R() - 0.5) * 1.3;
    g.strokeStyle = cols[(R() * cols.length) | 0]; g.globalAlpha = 0.4; g.lineWidth = 1.5 + R() * 2.5;
    wrap(n, x, y, l, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); });
  }
  g.globalAlpha = 1;
  return toTexture(c);
}

// four courses of roof tiles; the roof builder lines its rows up with them
function shingle() {
  const R = rng(41), n = 512, [c, g] = canvas(n), rows = 4, rh = n / rows;
  g.fillStyle = '#6d5a5c'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < rows; j++) {
    const k = 6, off = (j & 1) * 0.5 * n / k;
    for (let i = 0; i < k; i++) {
      const w = n / k, x = i * w + off + (R() - 0.5) * 8, l = 198 + R() * 52, W = w - 4;
      const drop = R() * 9;
      for (const o of [-n, 0]) {
        g.fillStyle = `rgb(${l | 0},${(l * (0.95 + R() * 0.05)) | 0},${(l * 0.95) | 0})`;
        g.beginPath(); g.roundRect(x + o, j * rh + 2, W, rh - 4 - drop, 6); g.fill();
        g.fillStyle = 'rgba(255,240,205,.3)'; g.fillRect(x + o + 3, j * rh + rh - 15 - drop, W - 6, 7);
      }
    }
    const s = g.createLinearGradient(0, j * rh, 0, j * rh + 40);
    s.addColorStop(0, 'rgba(60,40,60,.42)'); s.addColorStop(1, 'rgba(60,40,60,0)');
    g.fillStyle = s; g.fillRect(0, j * rh, n, 40);
  }
  return toTexture(c);
}

// leaded glass: diamonds behind dark lead
function glass() {
  const R = rng(31), n = 256, [c, g] = canvas(n), k = 4, s = n / k;
  g.fillStyle = '#54424c'; g.fillRect(0, 0, n, n);
  for (let j = -1; j <= k * 2; j++) for (let i = -1; i <= k; i++) {
    const x = (i + (j & 1 ? 0.5 : 0)) * s, y = j * s / 2, l = 128 + ((i * 7 + j * 13 + 40) % 5) * 11;
    g.fillStyle = `rgb(${l + 10},${l - 6},${l})`;
    g.beginPath(); g.moveTo(x, y - s / 2 + 6); g.lineTo(x + s / 2 - 6, y); g.lineTo(x, y + s / 2 - 6); g.lineTo(x - s / 2 + 6, y); g.fill();
  }
  return toTexture(c);
}

// sky: blue gradient, sun glow, rounded storybook clouds
export function sky(sun) {
  const R = rng(77), w = 2048, h = 1024, [c, g] = canvas(w, h);
  const q = g.createLinearGradient(0, 0, 0, h / 2);
  q.addColorStop(0, '#6d9ade'); q.addColorStop(0.55, '#86aee6'); q.addColorStop(0.86, '#a9c8ec'); q.addColorStop(1, '#d6e0e4');
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d6dfd6'; g.fillRect(0, h / 2, w, h / 2);
  const su = (Math.atan2(sun.z, sun.x) / (2 * Math.PI) + 0.5) * w, sv = Math.acos(sun.y) / Math.PI * h;
  for (const ox of [-w, 0, w]) {
    const s = g.createRadialGradient(su + ox, sv, 0, su + ox, sv, 330);
    s.addColorStop(0, 'rgba(255,255,246,1)'); s.addColorStop(0.045, 'rgba(255,253,232,1)'); s.addColorStop(0.1, 'rgba(255,240,200,.75)');
    s.addColorStop(0.35, 'rgba(255,236,205,.34)'); s.addColorStop(1, 'rgba(255,240,215,0)');
    g.fillStyle = s; g.fillRect(su + ox - 330, sv - 330, 660, 660);
  }
  for (let i = 0; i < 17; i++) {
    const cx = (i / 17 + R() * 0.03) * w, el = R(), cy = h / 2 - 26 - el * el * 120, W = 50 + R() * 95;
    const [k, b] = canvas(Math.ceil(W * 2 + 120), 190), kx = k.width / 2, base = 150;
    b.fillStyle = '#fff';
    const N = 6 + (R() * 6 | 0);
    for (let p = 0; p < N; p++) {
      const t = (p + 0.5) / N * 2 - 1, r = (1 - t * t * 0.75) * (22 + R() * 34) + 7;
      b.beginPath(); b.arc(kx + t * W * 0.85, base - r * (0.45 + R() * 0.55), r, 0, 7); b.fill();
    }
    b.globalCompositeOperation = 'source-atop';
    const f = b.createLinearGradient(0, 40, 0, base + 18);
    f.addColorStop(0, '#fffefb'); f.addColorStop(0.5, '#eef4fc'); f.addColorStop(1, '#b9d2f0');
    b.fillStyle = f; b.fillRect(0, 0, k.width, k.height);
    b.globalCompositeOperation = 'destination-out';
    const e = b.createLinearGradient(0, base - 30, 0, base + 14);
    e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)');
    b.fillStyle = e; b.fillRect(0, 0, k.width, k.height);
    for (const ox of [-w, 0, w]) g.drawImage(k, cx - kx + ox, cy - base);
  }
  return toTexture(c, false);
}

// Everything built shares one material, so the textures sit together in one array.
export const LAYER = { plain: 0, plaster: 1, stone: 2, wood: 3, plank: 4, shingle: 5, glass: 6, cobble: 7 };
export function makeTextures() {
  const white = canvas(8); white[1].fillStyle = '#fff'; white[1].fillRect(0, 0, 8, 8);
  const cob = cobble(), list = [white[0], plaster().image, stone().image, wood().image, planks().image, shingle().image, glass().image, cob.image];
  const gain = []; const n = 512, data = new Uint8Array(n * n * 4 * list.length), [c, g] = canvas(n);
  list.forEach((im, k) => {
    g.save(); g.translate(0, n); g.scale(1, -1); g.drawImage(im, 0, 0, n, n); g.restore();
    const px = g.getImageData(0, 0, n, n).data, sum = [0, 0, 0]; data.set(px, k * n * n * 4);
    for (let i = 0; i < px.length; i += 16) for (let j = 0; j < 3; j++) sum[j] += Math.pow(px[i + j] / 255, 2.2);
    const m = (sum[0] + sum[1] + sum[2]) / 3 / (px.length / 16); gain.push(k && k !== 6 ? new THREE.Vector3(...sum.map(v => 0.97 / Math.pow(v / (px.length / 16) * m, 0.5))) : new THREE.Vector3(1, 1, 1)); // keep paint colours true
  });
  const arr = new THREE.DataArrayTexture(data, n, n, list.length);
  arr.format = THREE.RGBAFormat; arr.colorSpace = THREE.SRGBColorSpace;
  arr.wrapS = arr.wrapT = THREE.RepeatWrapping;
  arr.minFilter = THREE.LinearMipmapLinearFilter; arr.magFilter = THREE.LinearFilter;
  arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true;
  return { array: arr, gain, cobble: cob, grass: grass() };
}
