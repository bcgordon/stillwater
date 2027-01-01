// Ground, water, trees and flowers, lanterns, flags, smoke, and a few animals.
import * as THREE from './lib/three.module.min.js';
import { rng } from './textures.js';
import { ground, paving, waterDist, WATER, LANES, KEEP } from './land.js';
import { col, shade } from './kit.js';

export const time = { value: 0 };
const cells = (from, to, inFrom, inTo, step) => { // fine in the village, coarse far away
  const a = []; for (let v = inFrom; v <= inTo + 1e-6; v += step) a.push(v);
  let s = step, v = a[a.length - 1]; while (v < to) { s *= 1.17; v += s; a.push(Math.min(v, to)); }
  s = step; v = a[0]; while (v > from) { s *= 1.17; v -= s; a.unshift(Math.max(v, from)); }
  return a;
};

export function buildGround(tex) {
  const xs = cells(-360, 360, -66, 62, 0.72), zs = cells(-360, 360, -66, 60, 0.72), nx = xs.length, nz = zs.length, h = new Float32Array(nx * nz), pv = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { h[j * nx + i] = ground(xs[i], zs[j]); pv[j * nx + i] = Math.abs(xs[i]) < 75 && Math.abs(zs[j]) < 75 ? paving(xs[i], zs[j]) : 0; }
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = s => {
    s.uniforms.tG = { value: tex.grass }; s.uniforms.tC = { value: tex.cobble };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPave; varying float vPave; varying vec3 vW; varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave = aPave; vW = position; vNw = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPave; varying vec3 vW; varying vec3 vNw; uniform sampler2D tG, tC;')
      .replace('#include <color_fragment>', `
      vec3 g = texture2D(tG, vW.xz / 5.0).rgb, c = texture2D(tC, vW.xz / 4.2).rgb; float ck = c.g; c = mix(c, vec3(.60, .47, .33), .5);
      float big = sin(vW.x * .07 + 1.) * sin(vW.z * .09) + .6 * sin(vW.x * .021 - vW.z * .03);
      g *= mix(vec3(.92, 1.02, .88), vec3(1.28, 1.16, .8), .5 + .36 * big);
      float steep = 1. - smoothstep(.56, .72, vNw.y + (g.g - .3) * .12);
      vec3 r = (texture2D(tC, vec2(vW.x + vW.z, vW.y * 1.6) / 11.).rgb * .55 + .22) * vec3(.94, .84, .84);
      float band = .9 + .1 * sin(vW.y * 2.3 + sin(vW.x * .8 + vW.z * .6)); r *= band;
      float far = smoothstep(70., 120., length(vW.xz)); r = mix(r, g, far * .7);
      float p = smoothstep(.32, .62, vPave + (ck - .45) * .35);
      diffuseColor.rgb = mix(mix(g, r, steep), c * vec3(1.1, 1.02, .93), p);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .22, .17), smoothstep(-.35, -1.0, vW.y));`);
  };
  const group = new THREE.Group(), B = 5;
  const nrm = (i, j) => { const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1); return new THREE.Vector3(-(h[j * nx + b] - h[j * nx + a]) / (xs[b] - xs[a]), 1, -(h[d * nx + i] - h[c * nx + i]) / (zs[d] - zs[c])).normalize(); };
  for (let bj = 0; bj < B; bj++) for (let bi = 0; bi < B; bi++) {
    const i0 = Math.floor(bi * (nx - 1) / B), i1 = Math.floor((bi + 1) * (nx - 1) / B), j0 = Math.floor(bj * (nz - 1) / B), j1 = Math.floor((bj + 1) * (nz - 1) / B), w = i1 - i0 + 1, n = w * (j1 - j0 + 1);
    const p = new Float32Array(n * 3), q = new Float32Array(n * 3), a = new Float32Array(n), ix = []; let k = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++, k++) { const t = nrm(i, j); p.set([xs[i], h[j * nx + i], zs[j]], k * 3); q.set([t.x, t.y, t.z], k * 3); a[k] = pv[j * nx + i]; if (i < i1 && j < j1) ix.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('aPave', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = bi > 0 && bi < 4 && bj > 0 && bj < 4; group.add(m);
  }
  return group;
}

export function buildWater(sun) {
  const p = [], s = [], ix = [], map = new Map(), id = (i, j) => { const k = i * 1000 + j; if (!map.has(k)) { map.set(k, p.length / 3); p.push(i - 75, WATER, j - 70); s.push(waterDist(i - 75, j - 70)); } return map.get(k); };
  for (let j = 0; j < 150; j++) for (let i = 0; i < 130; i++) if (waterDist(i - 74.5, j - 69.5) < 1.6) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aShore', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  mat.onBeforeCompile = q => {
    q.uniforms.uT = time; q.uniforms.uS = { value: sun };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShore; varying float vS; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aShore; vW = position;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying vec3 vW; uniform float uT; uniform vec3 uS;')
      .replace('#include <color_fragment>', `
      vec2 w = vW.xz; float t = uT * .6;
      float a = sin(w.x * 2.1 + t + sin(w.y * 1.3 - t * .7)) + sin(w.y * 2.7 - t * 1.2 + sin(w.x * 1.7 + t * .5)) + .6 * sin((w.x + w.y) * 4.3 + t * 1.6);
      float shore = smoothstep(-2.4, .1, vS);
      diffuseColor.rgb = mix(vec3(.055, .10, .17), vec3(.15, .24, .24), shore);
      float foam = smoothstep(.1, .0, abs(vS + .42 + a * .05)) * .07;`)
      .replace('#include <opaque_fragment>', `
      vec3 n = normalize(vec3(a * .022, 1., cos(w.x * 1.9 - t) * .024)), v = normalize(cameraPosition - vW);
      float f = pow(1. - max(dot(n, v), 0.), 3.); vec3 r = reflect(-v, n);
      vec3 sky = mix(vec3(.80, .80, .74), vec3(.30, .48, .72), clamp(r.y * 1.6, 0., 1.));
      outgoingLight = mix(outgoingLight, sky * .8, clamp(f * .75 + .05, 0., 1.)) + foam * vec3(.9, .95, .9);
      #include <opaque_fragment>`);
  };
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

// ---- small hand-made shapes, coloured per corner
class Shape {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, k, n) { const q = n ?? new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.n.push(q.x, q.y, q.z); this.c.push(...k); } }
  blob(x, y, z, rx, ry, rz, k, det = 1, R, wob = 0, low = 0.72) {
    const g = new THREE.IcosahedronGeometry(1, det), q = g.attributes.position, seen = new Map();
    for (let i = 0; i < q.count; i++) {
      const key = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(3)).join(), f = seen.get(key) ?? 1 + (R ? (R() - 0.5) * wob : 0); seen.set(key, f);
      const a = q.getX(i), b = q.getY(i), c = q.getZ(i); this.p.push(x + a * rx * f, y + b * ry * f, z + c * rz * f); this.n.push(a, b, c); this.c.push(...shade(k, low + (1 - low) * (b * 0.5 + 0.5)));
    }
  }
  box(x, y, z, sx, sy, sz, k, ry = 0) { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); g.rotateY(ry); g.translate(x, y + sy / 2, z); this.add(g, k); }
  add(g, k) { const q = g.index ? g.toNonIndexed() : g; this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) this.c.push(...k); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A round tree about 1 tall and 1 wide, built from leafy puffs. detail 2 near, 1 middle, 0 far
function tree(seed, detail) {
  const R = rng(seed), s = new Shape(), bark = col('#8f7054'), puffs = [];
  const trunk = new THREE.CylinderGeometry(0.035, 0.065, 0.5, detail ? 7 : 3, 1, true); trunk.translate(0, 0.24, 0); s.add(trunk, bark);
  if (detail) for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, g = new THREE.CylinderGeometry(0.014, 0.028, 0.3, 4, 1, true); g.translate(0, 0.15, 0); g.rotateX(0.7); g.rotateY(a); g.translate(0, 0.34, 0); s.add(g, bark); }
  const n = detail ? 7 : 4, big = detail ? 1 : 1.22; puffs.push([0, 0.68, 0, 0.31]); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R() * 0.8, r = 0.2 + R() * 0.09, y = 0.53 + R() * 0.22; puffs.push([Math.sin(a) * r, y, Math.cos(a) * r, (0.17 + R() * 0.06) * big]); } if (detail) puffs.push([0.06, 0.87, 0.03, 0.17]);
  const leaves = [9, 44, 300][detail], size = [0.11, 0.05, 0.021][detail];
  for (const [x, y, z, r] of puffs) {
    const t = 0.6 + 0.45 * Math.min(1, (y - 0.38) / 0.5); s.blob(x, y, z, r * 0.9, r * 0.84, r * 0.9, shade([1, 1, 1], t * 0.94), detail === 2 ? 1 : 0, R, 0.16, 0.55);
    const c0 = V(0, 0.55, 0);
    for (let i = 0; i < leaves * (r > 0.3 ? 1.5 : 1); i++) { // tufts standing off the puff
      const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u), N = V(Math.sin(a) * q, u, Math.cos(a) * q), C = V(x, y, z).addScaledVector(N, r * (0.84 + R() * 0.16)), M = N.clone().multiplyScalar(0.6).add(C.clone().sub(c0).normalize().multiplyScalar(0.6)).normalize();
      const e = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(N).normalize(), f = N.clone().cross(e).addScaledVector(N, 0.5).normalize(), L = size * (0.75 + R() * 0.5), k = shade([1, 1, 1], t * (0.66 + 0.42 * (u * 0.5 + 0.5)) * (0.94 + R() * 0.13));
      const A = C.clone().addScaledVector(e, -L), B = C.clone().addScaledVector(e, L), D = C.clone().addScaledVector(f, L * 1.7); s.tri(A, B, D, k, M); if (detail) { const E = C.clone().addScaledVector(f, -L * 0.9); s.tri(B, A, E, k, M); }
    }
  }
  return s.geometry();
}
const plantShapes = {
  bush() { const R = rng(5), s = new Shape(), g = col('#7fa35a'); for (let i = 0; i < 5; i++) s.blob((R() - 0.5) * 0.7, 0.28 + R() * 0.2, (R() - 0.5) * 0.7, 0.34, 0.3, 0.34, g, i < 2 ? 1 : 0, R, 0.2, 0.55); for (let i = 0; i < 70; i++) { const a = R() * 6.28, r = 0.3 + R() * 0.4, y = 0.16 + R() * 0.56, f = i % 4 === 0, c = V(Math.sin(a) * r, y, Math.cos(a) * r), N = V(Math.sin(a), 0.5, Math.cos(a)).normalize(), e = V(Math.cos(a), R() - 0.5, -Math.sin(a)).normalize(), u = N.clone().cross(e), q = f ? 0.05 : 0.085, k = f ? col(i % 3 ? '#f8f2e4' : '#f2ce7a') : shade(g, 0.75 + R() * 0.6), P = (x, y) => c.clone().addScaledVector(e, x * q).addScaledVector(u, y * q).addScaledVector(N, 0.01); s.tri(P(-1, -0.7), P(1, -0.7), P(0, 1.2), k, N); if (f) s.tri(P(-1, 0.6), P(0, -1.2), P(1, 0.6), k, N); } return s; },
  spike() { const R = rng(6), s = new Shape(); for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = R() * 0.32, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.6 + R() * 0.55; s.tri(V(x - 0.02, 0, z), V(x + 0.02, 0, z), V(x, h, z), col('#6f8f4e'), V(0, 1, 0)); for (let k = 0; k < 26; k++) { const t = k / 26, b = R() * 6.28, q = 0.085 * (1.1 - t) + 0.015, y = h * (0.38 + 0.66 * t), p = V(x + Math.sin(b) * q, y, z + Math.cos(b) * q), w = 0.045 * (1.25 - t); s.tri(p.clone().add(V(-Math.cos(b) * w, 0, Math.sin(b) * w)), p.clone().add(V(Math.cos(b) * w, 0, -Math.sin(b) * w)), p.clone().add(V(Math.sin(b) * w, w * 1.7, Math.cos(b) * w)), shade(col(k % 5 ? '#8a63c4' : '#b48ae0'), 0.85 + R() * 0.45), V(Math.sin(b), 0.6, Math.cos(b)).normalize()); } } for (let k = 0; k < 7; k++) { const a = k * 0.9, e = V(Math.sin(a) * 0.5, 0.3, Math.cos(a) * 0.5); s.tri(V(Math.cos(a) * 0.05, 0, -Math.sin(a) * 0.05), V(-Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05), e, col('#7f9f52'), V(0, 1, 0)); } return s; },
  petals() { const R = rng(7), s = new Shape(); for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * 0.45, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.1 + R() * 0.25; s.tri(V(x - 0.015, 0, z), V(x + 0.015, 0, z), V(x, h, z), col('#6f8f4e'), V(0, 1, 0)); const g = new THREE.CircleGeometry(0.065, 6); g.rotateX(-1.3 + R() * 0.5); g.rotateY(R() * 6); g.translate(x, h, z); s.add(g, col(['#f3a0a0', '#fff2dc', '#f2c65a', '#d98ad0'][i & 3])); } return s; },
  reed() { const R = rng(8), s = new Shape(); for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * 0.3, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.9 + R() * 0.8; s.box(x, 0, z, 0.03, h, 0.03, col('#8ba05a')); if (i % 3) s.box(x, h, z, 0.09, 0.26, 0.09, col('#8a5f42')); } return s; },
  lily() { const R = rng(9), s = new Shape(); for (let i = 0; i < 6; i++) { const a = R() * 6.28, r = R() * 0.9, g = new THREE.CircleGeometry(0.17 + R() * 0.14, 8, 0.4, 5.6); g.rotateX(-Math.PI / 2); g.translate(Math.sin(a) * r, 0.02 + i * 0.004, Math.cos(a) * r); s.add(g, shade(col('#7f9f68'), 0.8 + R() * 0.4)); if (i === 2) s.box(Math.sin(a) * r, 0.03, Math.cos(a) * r, 0.13, 0.1, 0.13, col('#f6d9e4'), 0.7); } return s; },
  tuft() { const R = rng(10), s = new Shape(); for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = R() * 0.16, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.16 + R() * 0.2, b = R() * 3.14, w = 0.022; s.tri(V(x - Math.cos(b) * w, 0, z - Math.sin(b) * w), V(x + Math.cos(b) * w, 0, z + Math.sin(b) * w), V(x + (R() - 0.5) * 0.14, h, z + (R() - 0.5) * 0.14), shade(col('#9db257'), 0.8 + R() * 0.45), V(0, 1, 0)); } return s; },
  rock() { const R = rng(11), s = new Shape(); s.blob(0, 0.12, 0, 0.75, 0.42, 0.55, col('#a8978f'), 1, R, 0.5, 0.6); return s; },
};
const swayMat = (amt, o = {}) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor = color.r > color.g * 1.15 && color.b < color.g ? color : color * instanceColor;').replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float ph = instanceMatrix[3].x * .5 + instanceMatrix[3].z * .7; transformed.x += sin(uT * 1.1 + ph + position.y * 3.) * ${amt} * position.y; transformed.z += cos(uT * .8 + ph) * ${amt} * .6 * position.y; }`); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(.13, .15, .06);\n#include <opaque_fragment>'); }; return m; };

// Scattered things: shapes[0] is used up close, the next ones further away, then nothing
class Scatter {
  constructor(shapes, ranges, items, mat, cap = 1e9) {
    this.items = items; this.ranges = ranges; this.near2 = shapes.length > 1; this.group = new THREE.Group(); this.fill = shapes.map(() => 0);
    this.caps = shapes.map((_, i) => Math.max(1, i === shapes.length - 1 && shapes.length > 1 ? items.length : Math.min(cap, items.length)));
    this.levels = shapes.map((g, i) => { const m = new THREE.InstancedMesh(g, mat, this.caps[i]); m.frustumCulled = false; m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.caps[i] * 3), 3); this.group.add(m); return m; });
  }
  place(x, z, yaw, range) { // yaw null: everything, in every direction
    const n = this.fill.fill(0), r2 = (range !== undefined ? [range, range] : this.ranges).map(r => r * r), fx = -Math.sin(yaw ?? 0), fz = -Math.cos(yaw ?? 0), last = this.levels.length - 1;
    for (const t of this.items) {
      const dx = t.x - x, dz = t.z - z, d = dx * dx + dz * dz; if (yaw !== null && d > 200 && dx * fx + dz * fz < 0.22 * Math.sqrt(d) - 5) continue;
      let l = 0; while (l <= last && ((l < last || !this.near2) && d > r2[l] || n[l] >= this.caps[l])) l++; if (l > last) continue;
      this.levels[l].instanceMatrix.array.set(t.m, n[l] * 16); this.levels[l].instanceColor.array.set(t.c, n[l] * 3); n[l]++;
    }
    this.levels.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * a.itemSize); a.needsUpdate = true; } });
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const item = (x, y, z, sx, sy, ry, c) => ({ x, z, m: _m.compose(V(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), V(sx, sy, sx)).toArray(), c });

export function buildNature(kit) {
  const R = rng(77), trees = [[], [], []], plants = { bush: [], spike: [], petals: [], reed: [], lily: [], tuft: [], rock: [] }, solids = [];
  const hit = new Map(), key = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4); // what is built where
  const mark = s => { const r = s.r ?? Math.hypot(s.hx, s.hz); for (let x = s.x - r - 4; x <= s.x + r + 4; x += 4) for (let z = s.z - r - 4; z <= s.z + r + 4; z += 4) { const k = key(x, z); if (!hit.has(k)) hit.set(k, new Set()); hit.get(k).add(s); } };
  kit.solids.forEach(mark); kit.floors.forEach(mark);
  const built = (x, z, pad) => { for (const s of hit.get(key(x, z)) ?? []) { if (s.r !== undefined) { if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return true; } else { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.ry), q = Math.sin(s.ry); if (Math.abs(dx * c - dz * q) < s.hx + pad && Math.abs(dx * q + dz * c) < s.hz + pad) return true; } } return false; };
  const green = ['#b4cf6c', '#a0cb7c', '#8fbf88', '#c3d06a', '#82b896', '#aad074'];
  const put = (x, z, w, h, solid = true) => { const y = ground(x, z); if (y < -0.5) return; trees[(R() * 3) | 0].push(item(x, y - 0.1, z, w, h, R() * 6.28, shade(col(green[(R() * green.length) | 0]), 0.9 + R() * 0.25))); if (solid) solids.push({ x, z, r: 0.06 * w + 0.12, y0: y - 1, y1: y + 2.6 }); };
  // the trees that stand out in the screenshots
  for (const [x, z, w, h] of [[-41.3, -22.6, 5.4, 6], [-5.4, -28, 5.6, 7.6], [-1.2, -28.4, 5.6, 7.2], [3.8, -27.4, 4.4, 6], [17.6, -22.3, 5.2, 7], [21.2, -23.4, 5.2, 6.6], [23.4, -41.4, 6.4, 7.6], [28.6, -41, 6, 7], [-17.2, -4.5, 5.6, 8], [-24.6, -1.5, 5.4, 6.8], [-21, -3, 4.8, 6.4], [22.6, 26.3, 4.8, 5.6], [31.6, 30.4, 5.4, 7], [29, 48, 6, 7], [6.2, 7.2, 5, 7.6], [3.6, 9.8, 5.4, 7.6], [1.8, 19.4, 5.6, 7.4], [-1.4, 24.6, 6.4, 8], [-7.4, 27.2, 6, 7.4], [-3.6, 29.8, 5.4, 6.6], [45, -31.5, 5, 6.6], [43.5, -19, 5.6, 7], [44.4, -13.6, 5, 6], [50.6, -1.4, 5, 6.6], [-31.4, 2.6, 3.6, 5.2], [0.6, 4.6, 5.4, 7], [-0.6, 9.6, 5, 6.6], [2.6, 14.6, 4.8, 6.6], [-2.6, 16, 5.2, 7], [-1, 20.4, 5.2, 7], [-7.6, 23.4, 5, 6.4], [1.6, 24.4, 5, 6.6], [-0.4, 29.6, 5, 6.6]]) put(x, z, w, h);
  let guard = 0; const placed = [];
  while (placed.length < 1000 && guard++ < 30000) {
    const near = R() < 0.66, a = R() * 6.28, r = near ? 44 + R() * 44 : 80 + Math.pow(R(), 1.4) * 190, x = Math.sin(a) * r * 1.08 - 2, z = Math.cos(a) * r + 2, w = 4.6 + R() * 3.4;
    if (!near && Math.sin(x * 0.025) * Math.cos(z * 0.03 + 1) < -0.12) continue; // clearings on the hills
    if (waterDist(x, z) < 1.4 || paving(x, z) > 0.02 || built(x, z, 2) || placed.some(t => Math.hypot(t[0] - x, t[1] - z) < (t[2] + w) * 0.29)) continue;
    if (LANES.some(l => l.p.some(p => Math.hypot(p[0] - x, p[1] - z) < 3))) continue; const d = Math.hypot(x + 22, z - 15); if (d < 27 && z < 40) continue;
    placed.push([x, z, w]); put(x, z, w, w * (1 + R() * 0.35), r < 95);
  }
  // flowers and bushes at the foot of walls and along the water
  for (const p of kit.plants) { const y = p[2]; plants[p[0]].push(item(p[1], y, p[3], p[4], p[4], p[5], [1, 1, 1])); }
  for (let i = 0; i < 26000; i++) {
    const x = -62 + R() * 118, z = -62 + R() * 118, w = waterDist(x, z), g = ground(x, z); if (built(x, z, 0.28)) continue;
    const pv = paving(x, z);
    if (w < 0) { if (w > -2.4 && w < -0.5 && R() < 0.17 && Math.sin(x * 0.4) + Math.cos(z * 0.35) > 0) plants.lily.push(item(x, WATER + 0.02, z, 1 + R() * 0.5, 1, R() * 6, shade([1, 1, 1], 0.85 + R() * 0.3))); else if (w > -0.55 && R() < 0.22) plants.reed.push(item(x, WATER - 0.2, z, 0.8 + R() * 0.5, 0.8 + R() * 0.5, R() * 6, [1, 1, 1])); continue; }
    if (pv > 0.3) continue; const nearWall = built(x, z, 1);
    const s = 0.7 + R() * 0.5; if (nearWall && R() < 0.3) plants[R() < 0.5 ? 'bush' : R() < 0.6 ? 'spike' : 'petals'].push(item(x, g - 0.03, z, s, s, R() * 6, shade([1, 1, 1], 0.9 + R() * 0.2)));
    else if (R() < 0.018) plants.rock.push(item(x, g - 0.05, z, 0.5 + R() * 1.1, 0.5 + R() * 0.9, R() * 6, shade([1, 1, 1], 0.85 + R() * 0.3)));
    else if (R() < 0.02) plants[R() < 0.5 ? 'petals' : 'spike'].push(item(x, g, z, s, s, R() * 6, [1, 1, 1]));
    else if (w > 0.2) plants.tuft.push(item(x, g, z, 1 + R() * 0.9, 0.8 + R() * 0.8, R() * 6, shade([1, 1, 1], 0.85 + R() * 0.3)));
  }
  const tm = swayMat('.014'), pm = swayMat('.05', { side: THREE.DoubleSide }), still = new THREE.MeshLambertMaterial({ vertexColors: true }), out = [];
  trees.forEach((t, i) => { const s = new Scatter([tree(20 + i, 2), tree(20 + i, 1), tree(20 + i, 0)], [13, 46], t, tm, 400); s.levels.forEach(m => m.castShadow = true); out.push(s); });
  const range = { bush: 42, spike: 34, petals: 26, reed: 40, lily: 46, tuft: 17, rock: 60 };
  for (const k in plants) { const s = new Scatter([plantShapes[k]().geometry()], [range[k]], plants[k], k === 'rock' || k === 'lily' ? still : pm, 2400); if (k === 'bush' || k === 'rock') s.levels[0].castShadow = true; out.push(s); }
  return { scatters: out, solids, count: trees.reduce((a, t) => a + t.length, 0) };
}

export function buildLanterns(kit) {
  const k = col('#a5746a'), pane = [1.3, 1.16, 0.92];
  const shape = (i, near) => {
    const s = new Shape(), y = i === 1 ? 0.05 : -0.52, z = i === 0 ? 0.34 : 0, n = near ? 8 : 4, tube = (r0, r1, y0, y1, c, open) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, open); g.translate(0, y + (y0 + y1) / 2, z); s.add(g, c); };
    tube(0.14, 0.15, 0.06, 0.4, near ? pane : shade(pane, 0.8), true); tube(0.17, 0.17, 0, 0.07, k); tube(0.18, 0.18, 0.37, 0.43, k); tube(0.2, 0.05, 0.43, 0.56, k, true);
    if (near) { tube(0.168, 0.168, 0.2, 0.25, k, true); for (let a = 0; a < 8; a += 2) s.box(Math.sin(a * 0.785) * 0.15, y + 0.05, z + Math.cos(a * 0.785) * 0.15, 0.045, 0.34, 0.045, k, a * 0.785); }
    if (i === 0) { s.box(0, 0.05, 0.19, 0.05, 0.05, 0.38, k); if (near) s.box(0, -0.34, 0.02, 0.11, 0.48, 0.04, k); } if (i === 2) s.box(0, 0, 0, 0.03, 0.12, 0.03, k);
    return s.geometry();
  };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  return [1, 0, 2].map((kind, i) => new Scatter([shape(i, true), shape(i, false)], [20], kit.lanterns.filter(l => l[4] === kind).map(l => item(l[0], l[1], l[2], 1.1, 1.1, l[3], [1, 1, 1])), mat, 300));
}
export function buildFlags(kit) {
  const g = new THREE.PlaneGeometry(1, 0.62, 7, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.5; p.setXYZ(i, x, p.getY(i) * (1 - 0.35 * x), 0); }
  const m = new THREE.MeshLambertMaterial({ color: '#4c5f86', side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float f = uT * 4. + instanceMatrix[3].x; transformed.z += sin(position.x * 6. - f) * .14 * position.x; transformed.y += sin(position.x * 4. - f * .7) * .06 * position.x; }'); };
  const o = new THREE.InstancedMesh(g, m, kit.flags.length); kit.flags.forEach((f, i) => o.setMatrixAt(i, _m.compose(V(f[0], f[1], f[2]), _q.setFromEuler(_e.set(0, 0.5, 0)), V(f[3], f[3], f[3])))); o.frustumCulled = false; return o;
}
export function buildSmoke(kit) { // thin curling ribbons, like the game draws them
  const g = new THREE.PlaneGeometry(1, 1, 1, 14); g.translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: time }, vertexShader: `uniform float uT; varying float vY; varying float vX;
    void main() { float y = position.y; vY = y; vX = position.x; vec4 b = instanceMatrix * vec4(0., 0., 0., 1.); float s = instanceMatrix[1].y, ph = b.x * 1.7 + b.z; vec3 w = b.xyz + vec3(0., y * s, 0.);
    w.x += sin(y * 7. - uT * .9 + ph) * .26 * y + y * y * .5; w.z += cos(y * 5. - uT * .7 + ph) * .2 * y; vec3 side = normalize(cross(vec3(0., 1., 0.), cameraPosition - w)); w += side * position.x * (.17 + y * .10); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying float vY; varying float vX; void main() { float a = smoothstep(.5, .4, abs(vX)) * smoothstep(1., .45, vY) * smoothstep(0., .04, vY) * .95; gl_FragColor = vec4(vec3(.84, .76, .72) * (1. + vX * .25), a); }` });
  const R = rng(3), o = new THREE.InstancedMesh(g, m, kit.smokes.length); kit.smokes.forEach((s, i) => o.setMatrixAt(i, _m.compose(V(s[0], s[1], s[2]), _q.identity(), V(1, 2.6 + R() * 1.6, 1)))); o.frustumCulled = false; o.renderOrder = 3; return o;
}
// ducks on the canal, sheep on the meadow
export function buildAnimals() {
  const d = new Shape(), w = col('#f4efe4'), y = col('#e8a33c'); d.blob(0, 0.1, 0, 0.16, 0.14, 0.26, w, 1); d.blob(0, 0.33, 0.2, 0.09, 0.1, 0.1, w, 1); d.box(0, 0.16, 0.17, 0.08, 0.14, 0.08, w); d.box(0, 0.3, 0.31, 0.07, 0.03, 0.1, y); d.box(0, 0.15, -0.27, 0.1, 0.07, 0.1, w);
  const s = new Shape(), R = rng(4), wool = col('#f3ead8'), face = col('#6f5a50'); for (let i = 0; i < 7; i++) s.blob((R() - 0.5) * 0.3, 0.62 + (R() - 0.5) * 0.16, (R() - 0.5) * 0.75, 0.3, 0.27, 0.3, wool, 1, R, 0.15); s.blob(0, 0.82, 0.62, 0.12, 0.15, 0.2, face, 1); s.blob(0, 0.96, 0.55, 0.15, 0.1, 0.14, wool, 1); for (const a of [-1, 1]) { s.box(a * 0.15, 0.84, 0.54, 0.14, 0.05, 0.07, face); for (const b of [-1, 1]) s.box(a * 0.16, 0, b * 0.28, 0.09, 0.45, 0.09, face); }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), ducks = new THREE.InstancedMesh(d.geometry(), mat, 9), sheep = new THREE.InstancedMesh(s.geometry(), mat, 8); sheep.castShadow = true;
  const path = [[[34, -14], [33, 6], [30, 20]], [[-4, -32.6], [8, -31], [20, -29.6]], [[-52, 44.6], [-40, 43.6], [-30, 44]]], spots = [[60, 2], [62.5, 5], [58.5, 8], [64, 9.4], [61, 12], [-62, -6], [-64.6, -3], [-60.6, -1]];
  spots.forEach((p, i) => sheep.setMatrixAt(i, _m.compose(V(p[0], ground(...p), p[1]), _q.setFromEuler(_e.set(0, i * 1.9, 0)), V(1, 1, 1))));
  ducks.frustumCulled = sheep.frustumCulled = false; const g = new THREE.Group(); g.add(ducks, sheep); const curves = path.map(p => new THREE.CatmullRomCurve3(p.map(q => V(q[0], 0, q[1]))));
  const tick = t => { for (let i = 0; i < 9; i++) { const c = curves[(i / 3) | 0], u = (Math.sin(t * 0.035 + i * 0.13 + ((i / 3) | 0) * 2) + 1) / 2, back = Math.cos(t * 0.035 + i * 0.13 + ((i / 3) | 0) * 2) < 0, p = c.getPoint(u), n = c.getTangent(u); ducks.setMatrixAt(i, _m.compose(V(p.x + Math.sin(i * 2.1) * 0.9, WATER + 0.01 + Math.sin(t * 2 + i) * 0.012, p.z + Math.cos(i * 3.3) * 0.7), _q.setFromEuler(_e.set(0, Math.atan2(n.x, n.z) + (back ? Math.PI : 0) + Math.sin(t * 0.6 + i) * 0.2, 0)), V(1, 1, 1))); } ducks.instanceMatrix.needsUpdate = true; };
  tick(0); return { group: g, tick };
}
