// The building kit: beams, walls, roofs, windows, towers, decks, railings.
// Everything is written into a few big meshes so a headset can draw it quickly.
import * as THREE from './lib/three.module.min.js';
import { LAYER as L, rng } from './textures.js';

const TILE = [1, 4, 3.3, 1.3, 2, 1.72, 0.95, 3.4]; // metres per texture repeat, by layer
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cache = new Map();
export function col(hex) {
  let c = cache.get(hex);
  if (!c) { const k = new THREE.Color(hex); cache.set(hex, c = [k.r, k.g, k.b]); }
  return c;
}
export const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

export const C = {
  // roofs
  rOrange: '#e0854f', rBrown: '#8d6f5b', rOchre: '#b68f55', rGreen: '#73935a', rBlue: '#6486a6', rPurple: '#927fa3', rGrey: '#86949a', rTeal: '#659a98', rRust: '#c26a48',
  // walls
  pink: '#efa594', peach: '#f5bd8e', orange: '#f2a955', blue: '#9dbdd2', deep: '#8ba6da', pale: '#bcd2d2', green: '#bccf92', cream: '#f5e6bf', teal: '#98c3b8', rose: '#dd8480', stone: '#cfb791', stoneD: '#b5a08a',
  // timber
  tBrown: '#8f7050', tTan: '#c09a63', tBlue: '#76a3b0', tRed: '#c0654f', tGreen: '#668a5c', tNavy: '#5878a0', tPink: '#d9817c',
  door: '#b0824e', frame: '#a8865a', window: '#a89aa2', glass: '#c2b4a8', lantern: '#9c6a62',
};

class Mesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry(), N = this.count, c = new Uint16Array(N * 4), n = new Int8Array(N * 4);
    for (let k = 0; k < N; k++) {
      for (let j = 0; j < 3; j++) { c[k * 4 + j] = Math.min(1, Math.max(0, this.c[k * 4 + j] / 1.25)) * 65535; n[k * 4 + j] = Math.round(this.n[k * 3 + j] * 127); }
      c[k * 4 + 3] = this.c[k * 4 + 3];
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true));
    g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const _a = V(0, 0, 0), _b = V(0, 0, 0), _n = V(0, 0, 0);

export class Kit {
  constructor(cell = 26) {
    this.cell = cell; this.chunks = new Map(); this.stack = []; this.m = new THREE.Matrix4();
    this.out = new Mesh(); this.R = rng(1);
    // placed things that are drawn as instances
    this.lanterns = []; this.smokes = []; this.flags = []; this.plants = [];
    // what you can stand on and bump into
    this.solids = []; this.floors = [];
  }
  // ---- where the next pieces go
  at(x, y, z, ry = 0, seed) {
    this.stack.length = 0; this.m.makeRotationY(ry).setPosition(x, y, z); this.ry = ry;
    const k = Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell);
    if (!this.chunks.has(k)) this.chunks.set(k, new Mesh());
    this.out = this.chunks.get(k);
    this.R = rng(seed ?? ((x * 731 + z * 1931 + y * 17) | 0) + 99991);
    return this;
  }
  push(x, y, z, ry = 0, rx = 0, rz = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
  }
  pop() { this.m.copy(this.stack.pop()); }
  world(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
  yaw() { const e = this.m.elements; return Math.atan2(e[8], e[10]); }

  // ---- raw faces. p = corners anticlockwise from outside, uv in metres
  face(ps, layer, c, uvs, normals) {
    const o = this.out, base = o.count, t = TILE[layer], e = this.m;
    const P = ps.map(p => V(p[0], p[1], p[2]).applyMatrix4(e));
    if (!normals) { _a.subVectors(P[1], P[0]); _b.subVectors(P[P.length - 1], P[0]); _n.crossVectors(_a, _b).normalize(); }
    P.forEach((p, k) => {
      o.p.push(p.x, p.y, p.z);
      if (normals) { const q = V(...normals[k]).transformDirection(e); o.n.push(q.x, q.y, q.z); } else o.n.push(_n.x, _n.y, _n.z);
      const u = uvs ? uvs[k] : [ps[k][0], ps[k][1]];
      o.u.push(u[0] / t, u[1] / t);
      const q = Array.isArray(c[0]) ? c[k] : c;
      o.c.push(q[0], q[1], q[2], layer);
    });
    for (let k = 1; k < P.length - 1; k++) o.i.push(base, base + k, base + k + 1);
  }
  // a box centred on x,z with its bottom at y. skip: string of faces to leave out (t b n s e w)
  box(x, y, z, sx, sy, sz, layer, c, skip = '') {
    const X0 = x - sx / 2, X1 = x + sx / 2, Y0 = y, Y1 = y + sy, Z0 = z - sz / 2, Z1 = z + sz / 2, j = this.R() * 7;
    const grain = layer === L.wood || layer === L.plank;
    const long = sx >= sy && sx >= sz ? 'x' : sy >= sz ? 'y' : 'z';
    const f = (ps, ua, va) => {
      const idx = { x: 0, y: 1, z: 2 }; let a = ua, b = va;
      if (grain && a === long) [a, b] = [b, a];
      this.face(ps, layer, c, ps.map(p => [p[idx[a]] + j, p[idx[b]] + j]));
    };
    if (!skip.includes('s')) f([[X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1]], 'x', 'y');
    if (!skip.includes('n')) f([[X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0]], 'x', 'y');
    if (!skip.includes('e')) f([[X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1]], 'z', 'y');
    if (!skip.includes('w')) f([[X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0]], 'z', 'y');
    if (!skip.includes('t')) f([[X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0]], 'x', 'z');
    if (!skip.includes('b')) f([[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1]], 'x', 'z');
  }
  // a square beam between two points
  beam(a, b, w, h, c, layer = L.wood) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length();
    this.stack.push(this.m.clone());
    const z = d.normalize(), up = Math.abs(z.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    this.m.multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A));
    this.box(0, -h / 2, len / 2, w, h, len, layer, shade(c, 0.93 + this.R() * 0.12));
    this.pop();
  }
  // a turned shape: profile is [radius, y] from bottom to top
  lathe(x, y, z, prof, seg, layer, c) {
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], nl = Math.hypot(y1 - y0, r0 - r1) || 1, ny = (r0 - r1) / nl, nr = (y1 - y0) / nl;
      for (let i = 0; i < seg; i++) {
        const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), R = Math.max(r0, r1);
        const ps = [[x + sa * r0, y + y0, z + ca * r0], [x + sb * r0, y + y0, z + cb * r0], [x + sb * r1, y + y1, z + cb * r1], [x + sa * r1, y + y1, z + ca * r1]];
        const ns = [[sa * nr, ny, ca * nr], [sb * nr, ny, cb * nr], [sb * nr, ny, cb * nr], [sa * nr, ny, ca * nr]];
        const us = [[a * R, y0], [b * R, y0], [b * R, y1], [a * R, y1]];
        if (r1 < 1e-3) this.face([ps[0], ps[1], ps[2]], layer, c, us.slice(0, 3), ns.slice(0, 3));
        else if (r0 < 1e-3) this.face([ps[0], ps[2], ps[3]], layer, c, [us[0], us[2], us[3]], [ns[0], ns[2], ns[3]]);
        else this.face(ps, layer, c, us, ns);
      }
    }
  }

  // ---- bumping and standing, in the current local frame
  solid(x, z, sx, sz, y0, y1) {
    const p = this.world(x, y0, z); this.solids.push({ x: p.x, z: p.z, hx: sx / 2, hz: sz / 2, ry: this.yaw(), y0: p.y, y1: p.y + y1 - y0 });
  }
  solidRound(x, z, r, y0, y1) { const p = this.world(x, y0, z); this.solids.push({ x: p.x, z: p.z, r, y0: p.y, y1: p.y + y1 - y0 }); }
  // y at the local -x/-z side and the far side, so it can slope along x
  floor(x, z, sx, sz, y, yFar = y) {
    const p = this.world(x, 0, z); this.floors.push({ x: p.x, z: p.z, hx: sx / 2, hz: sz / 2, ry: this.yaw(), y0: p.y + y, y1: p.y + yFar });
  }
  floorRound(x, z, r, y) { const p = this.world(x, y, z); this.floors.push({ x: p.x, z: p.z, r, y0: p.y, y1: p.y }); }

  // ---- small parts
  lantern(x, y, z, ry = 0) { const p = this.world(x, y, z); this.lanterns.push([p.x, p.y, p.z, this.yaw() + ry, 1]); }
  lanternStanding(x, y, z) { const p = this.world(x, y, z); this.lanterns.push([p.x, p.y, p.z, this.R() * 6, 0]); }
  plant(kind, x, y, z, s = 1) { const p = this.world(x, y, z); this.plants.push([kind, p.x, p.y, p.z, s, this.R() * 6.28]); }

  window(x, y, z, w, h, style = 'sq', trim = C.tBrown) {
    this.push(x, y, z);
    const g = col(C.glass), R = this.R;
    if (style === 'arch') {
      const s = h * 0.62, pts = [[-w / 2, 0], [w / 2, 0], [w / 2, s], [w * 0.36, s + (h - s) * 0.5], [0, h], [-w * 0.36, s + (h - s) * 0.5], [-w / 2, s]];
      this.face(pts.map(p => [p[0], p[1], 0.03]), L.glass, g);
      const t = col(trim), cr = col('#dcb877');
      for (let k = 1; k < 7; k++) {
        const a = pts[k], b = pts[(k + 1) % 7], f = 1.13;
        this.beam([a[0] * 0.98, a[1], 0.05], [b[0] * 0.98, b[1], 0.05], 0.07, 0.07, cr);
        this.beam([a[0] * f + Math.sign(a[0]) * 0.05, a[1] + (k > 2 && k < 6 ? 0.1 : 0), 0.06], [b[0] * f + Math.sign(b[0]) * 0.05, b[1] + (k + 1 > 2 && k + 1 < 6 ? 0.1 : 0), 0.06], 0.11, 0.16, t);
      }
      this.box(0, -0.1, 0.07, w + 0.24, 0.1, 0.2, L.stone, cr, 'n');
    } else {
      const f = shade(col(C.frame), 0.9 + R() * 0.2);
      this.face([[-w / 2, 0, 0.03], [w / 2, 0, 0.03], [w / 2, h, 0.03], [-w / 2, h, 0.03]], L.glass, g);
      this.box(-w / 2, 0, 0.06, 0.1, h, 0.14, L.wood, f, 'nbt'); this.box(w / 2, 0, 0.06, 0.1, h, 0.14, L.wood, f, 'nbt');
      if (w > 0.72) this.box(0, 0, 0.05, 0.08, h, 0.1, L.wood, f, 'nbt');
      this.box(0, h, 0.1, w + 0.4, 0.13, 0.28, L.wood, shade(f, 0.95), 'n');
      this.box(0, -0.1, 0.09, w + 0.28, 0.1, 0.24, L.wood, f, 'n');
      const q = R();
      if (q < 0.34) { // flower box
        this.box(0, -0.32, 0.24, w * 0.95, 0.24, 0.26, L.wood, col('#8d5c42'), 'n');
        for (let k = 0; k < 9; k++) this.box((R() - 0.5) * w * 0.95, -0.14 + R() * 0.1, 0.2 + R() * 0.2, 0.13, 0.11, 0.12, L.plain, col(['#8fb050', '#a9c45c', '#7f5cb0', '#e0687c', '#f0d070', '#8fb050'][(R() * 6) | 0]), 'b');
      } else if (q < 0.52) for (const s of [-1, 1]) { // shutters
        this.push(s * (w / 2 + 0.05), 0, 0.1, -s * 0.35);
        this.box(s * 0.22, 0, 0, 0.44, h, 0.06, L.plank, shade(col('#c48f52'), 0.95 + R() * 0.1)); this.pop();
      }
    }
    this.pop();
  }
  door(x, y, z, w, h, style = 'sq', trim = C.tBrown) {
    this.push(x, y, z);
    const d = shade(col(C.door), 0.85 + this.R() * 0.25), iron = col('#5d4a50');
    if (style === 'sq') {
      this.box(0, 0, 0.02, w, h, 0.1, L.plank, d, 'nb');
      for (const s of [-1, 1]) this.box(s * (w / 2 + 0.07), 0, 0.06, 0.15, h, 0.2, L.wood, col(C.frame), 'nb');
      this.box(0, h, 0.08, w + 0.5, 0.18, 0.28, L.wood, col(C.frame), 'n');
    } else {
      const n = 8, s = h - w / 2, pts = [[-w / 2, 0], [w / 2, 0]];
      const pointy = style === 'arch' ? 1.25 : 1;
      for (let k = 0; k <= n; k++) { const a = k / n * Math.PI; pts.push([Math.cos(a) * w / 2, s + Math.pow(Math.sin(a), pointy === 1 ? 1 : 0.9) * w / 2 * pointy]); }
      this.face(pts.map(p => [p[0], p[1], 0.07]), L.plank, d);
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        if (k === pts.length - 1) break;
        const o = p => [p[0] + (p[1] >= s ? p[0] * 0.22 : Math.sign(p[0]) * 0.12), p[1] + (p[1] > s + 0.02 ? 0.12 : 0), 0.08];
        if (style === 'arch') this.beam(o(a), o(b), 0.2, 0.2, col(trim));
        else this.beam(o(a), o(b), 0.24, 0.28, shade(col(C.cream), 0.8 + this.R() * 0.2), L.stone);
      }
      for (const sx of [-1, 1]) this.box(sx * (w / 2 + 0.12), 0, 0.08, 0.26, s, 0.24, style === 'arch' ? L.wood : L.stone, style === 'arch' ? col(trim) : shade(col(C.cream), 0.86), 'n');
    }
    if (w > 1.4) this.box(0, 0, 0.1, 0.04, h * 0.86, 0.04, L.plain, iron, 'n');
    for (const k of [0.22, 0.68]) this.box(0, h * k, 0.1, w * 0.84, 0.07, 0.05, L.plain, iron, 'n');
    this.lathe(w > 1.4 ? 0.16 : w * 0.3, h * 0.42, 0.14, [[0, -0.08], [0.08, 0], [0, 0.08]], 6, L.plain, iron);
    if (this.R() < 0.4) { // a wreath
      const g = col('#6f9a4c');
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; this.box(Math.cos(a) * 0.19, h * 0.68 + Math.sin(a) * 0.19 - 0.06, 0.16, 0.14, 0.14, 0.09, L.plain, k % 4 ? shade(g, 0.8 + this.R() * 0.5) : col('#d9584c'), 'n'); }
    }
    this.pop();
  }

  // ---- roofs
  // one sloping roof face: eave corners a (left) b (right), ridge corners c (right) d (left), seen from outside
  slope(a, b, c, d, hex) {
    const A = V(...a), B = V(...b), Cc = V(...c), D = V(...d), base = col(hex), R = this.R;
    const mid0 = A.clone().add(B).multiplyScalar(0.5), mid1 = Cc.clone().add(D).multiplyScalar(0.5);
    const ab = B.clone().sub(A), n = ab.clone().cross(D.clone().add(Cc).multiplyScalar(0.5).sub(A)).normalize();
    const along = ab.clone().normalize(), up = mid1.clone().sub(mid0), H = up.clone().sub(along.clone().multiplyScalar(up.dot(along))).length();
    const rows = Math.max(3, Math.round(H / 0.42));
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = Math.min(1, (i + 1.12) / rows);
      const l0 = A.clone().lerp(D, t0), r0 = B.clone().lerp(Cc, t0), l1 = A.clone().lerp(D, t1), r1 = B.clone().lerp(Cc, t1);
      const W = l0.distanceTo(r0), seg = Math.max(1, Math.round(W / 1.5)), lift = 0.08;
      for (let s = 0; s < seg; s++) {
        const u0 = s / seg, u1 = (s + 1) / seg, h = lift * (0.75 + R() * 0.7), drop = -R() * 0.05;
        const off = n.clone().multiplyScalar(h), dn = up.clone().normalize().multiplyScalar(drop);
        const p0 = l0.clone().lerp(r0, u0).add(off).add(dn), p1 = l0.clone().lerp(r0, u1).add(off).add(dn);
        const p2 = l1.clone().lerp(r1, u1).addScaledVector(n, 0.012), p3 = l1.clone().lerp(r1, u0).addScaledVector(n, 0.012);
        const k = shade(base, (0.84 + R() * 0.26) * (0.92 + 0.1 * t0)), uo = (i * 0.43) % 1.7;
        const U = q => q.clone().sub(A).dot(along) + uo, v0 = i * 0.43, v1 = v0 + 0.43;
        const arr = q => [q.x, q.y, q.z];
        // texture v runs up the roof with the tile butts at the bottom
        this.face([p0, p1, p2, p3].map(arr), L.shingle, k, [[U(p0), v0], [U(p1), v0], [U(p2), v1], [U(p3), v1]]);
        const q0 = p0.clone().addScaledVector(n, -h - 0.02), q1 = p1.clone().addScaledVector(n, -h - 0.02);
        this.face([q0, q1, p1, p0].map(arr), L.plain, shade(k, 0.55));
      }
    }
    // underside, seen from below the eaves
    const z = n.clone().multiplyScalar(-0.1), q = [A, D, Cc, B].map(p => { const w = p.clone().add(z); return [w.x, w.y, w.z]; });
    if (D.distanceTo(Cc) < 0.01) q.splice(2, 1);
    this.face(q, L.wood, col('#a5793f'), q.map(p => [p[0], p[2]]));
  }
  // ridge runs along local x; w = length, d = depth
  gable(x, y, z, w, d, h, hex, o = {}) {
    const ov = o.over ?? 0.4, e = o.end ?? 0.35, trim = col(o.trim ?? C.tBrown), X = w / 2 + e, Z = d / 2 + ov, drop = ov * h / (d / 2);
    this.push(x, y, z, o.ry ?? 0);
    this.slope([-X, -drop, Z], [X, -drop, Z], [X, h, 0], [-X, h, 0], hex);
    this.slope([X, -drop, -Z], [-X, -drop, -Z], [-X, h, 0], [X, h, 0], hex);
    this.box(0, h - 0.02, 0, X * 2, 0.15, 0.26, L.wood, shade(col(hex), 0.8), 'b');
    for (const s of [-1, 1]) {
      const P = [[s * w / 2, 0, s * d / 2], [s * w / 2, 0, -s * d / 2], [s * w / 2, h, 0]];
      this.face(P, L.plaster, col(o.wall ?? C.cream), P.map(p => [p[2], p[1]]));
      for (const t of [-1, 1]) this.beam([s * (X - 0.06), -drop - 0.12, t * Z], [s * (X - 0.06), h - 0.12, 0], 0.14, 0.24, trim);
      // a king post and, if there is room, a window
      this.push(s * w / 2, 0, 0, s * Math.PI / 2);
      if (d > 2.6 && h > 1.8 && !o.noWindow) this.window(0, h * 0.2, 0, 0.62, Math.min(1.15, h * 0.42), o.win ?? 'sq', o.trim);
      for (const t of [-0.28, 0.28]) this.box(t * d, 0, 0.04, 0.13, h * 0.42, 0.12, L.wood, trim, 'nb');
      this.box(0, -0.08, 0.05, d, 0.18, 0.15, L.wood, trim, 'n');
      this.pop();
    }
    this.pop();
  }
  hip(x, y, z, w, d, h, hex, o = {}) {
    const ov = o.over ?? 0.42; this.push(x, y, z, o.ry ?? 0);
    const X = w / 2 + ov, Z = d / 2 + ov, r = Math.max(0.05, o.ridge ?? Math.max(0, (w - d) / 2 + 0.25)), q = -0.18;
    this.slope([-X, q, Z], [X, q, Z], [r, h, 0], [-r, h, 0], hex);
    this.slope([X, q, -Z], [-X, q, -Z], [-r, h, 0], [r, h, 0], hex);
    this.slope([X, q, Z], [X, q, -Z], [r, h, 0], [r, h, 0], hex);
    this.slope([-X, q, -Z], [-X, q, Z], [-r, h, 0], [-r, h, 0], hex);
    const k = shade(col(hex), 0.82);
    this.box(0, h - 0.04, 0, r * 2 + 0.3, 0.16, 0.28, L.wood, k, 'b');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.beam([sx * X, q + 0.06, sz * Z], [sx * r, h + 0.03, 0], 0.2, 0.12, k);
    this.pop();
  }
  cone(x, y, z, r, h, hex, o = {}) {
    const over = o.over ?? 0.34, seg = o.seg ?? Math.max(10, Math.round(r * 5)), base = col(hex), rows = Math.max(5, Math.round(h / 0.45)), R = this.R, f = o.flare ?? 0.3;
    const rad = t => (r + over) * ((1 - f) * (1 - t) + f * Math.pow(1 - t, 3));
    this.push(x, y - 0.18, z);
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = Math.min(0.992, (i + 1.1) / rows), r0 = rad(t0) + 0.07, r1 = rad(t1), y0 = t0 * h, y1 = t1 * h;
      const nl = Math.hypot(h / rows, r0 - r1), ny = (r0 - r1) / nl, nr = (h / rows) / nl;
      for (let s = 0; s < seg; s++) {
        const a = (s + (i & 1) * 0.5) / seg * 6.28319, b = a + 6.28319 / seg, k = shade(base, (0.84 + R() * 0.26) * (0.92 + t0 * 0.1)), dy = -R() * 0.04;
        const P = (q, rr, yy) => [Math.sin(q) * rr, yy, Math.cos(q) * rr], N = q => [Math.sin(q) * nr, ny, Math.cos(q) * nr];
        this.face([P(a, r0, y0 + dy), P(b, r0, y0 + dy), P(b, r1, y1), P(a, r1, y1)], L.shingle, k, [[a * r0, i * 0.43], [b * r0, i * 0.43], [b * r0, i * 0.43 + 0.43], [a * r0, i * 0.43 + 0.43]], [N(a), N(b), N(b), N(a)]);
        this.face([P(a, r0 - 0.1, y0 - 0.02), P(b, r0 - 0.1, y0 - 0.02), P(b, r0, y0 + dy), P(a, r0, y0 + dy)], L.plain, shade(k, 0.55));
      }
    }
    this.lathe(0, -0.03, 0, [[r + over, 0], [r - 0.05, 0.1]].reverse().map(p => [p[0], -p[1]]), seg, L.wood, col('#a5793f'));
    const wd = col('#9a7654');
    this.lathe(0, h - 0.35, 0, [[0.2, 0], [0.24, 0.22], [0.1, 0.4], [0.15, 0.55], [0.1, 0.72], [0, 1]], 7, L.wood, wd);
    if (o.flag) { const p = this.world(0, h + 0.55, 0); this.box(0, h + 0.4, 0, 0.06, 1.3, 0.06, L.plain, wd, 'b'); this.flags.push([p.x, p.y + 0.55, p.z, o.flag === true ? 1 : o.flag]); }
    this.pop();
    // little pointed windows in the roof
    for (let k = 0; k < (o.dormers ?? 0); k++) {
      const a = (o.da ?? 0) + k / o.dormers * 6.28319;
      this.push(x + Math.sin(a) * rad(0.16), y + h * 0.13, z + Math.cos(a) * rad(0.16), a); this.dormer(0, 0, 0, 0.6, 0.8, hex, o.trim); this.pop();
    }
  }
  dormer(x, y, z, w, h, hex, trim = C.tBrown, deep = 1.1) {
    this.push(x, y, z);
    this.box(0, -0.25, -deep / 2, w, h + 0.25, deep, L.plaster, col(C.cream), 'nb');
    this.window(0, 0.02, 0, w * 0.72, h * 0.82, 'sq', trim);
    const k = col(hex), X = w / 2 + 0.18, t = h + w * 0.42;
    for (const s of [-1, 1]) {
      const P = [[s * X, h - 0.08, 0.26], [s * X, h - 0.08, -deep], [0, t, -deep], [0, t, 0.26]]; if (s < 0) P.reverse();
      this.face(P, L.shingle, shade(k, 0.95 + s * 0.06), P.map(p => [p[2], Math.abs(p[0])]));
      this.beam([s * X, h - 0.1, 0.24], [0, t - 0.03, 0.24], 0.08, 0.12, col(trim));
    }
    this.face([[-w / 2, h, 0], [w / 2, h, 0], [0, t, 0]], L.plaster, col(C.cream));
    this.pop();
  }
  chimney(x, y, z, h, hex = '#dcb183', w = 0.62) {
    const k = col(hex);
    this.box(x, y, z, w, h, w, L.stone, k, 'b'); this.box(x, y + h - 0.1, z, w + 0.24, 0.24, w + 0.24, L.stone, shade(k, 1.06)); this.box(x, y + h * 0.35, z, w + 0.1, 0.12, w + 0.1, L.stone, k);
    const p = this.world(x, y + h + 0.1, z); this.smokes.push([p.x, p.y, p.z]);
  }

  // ---- railings and decks
  rail(a, b, hex, o = {}) {
    const k = col(hex), A = V(...a), B = V(...b), len = A.distanceTo(B), h = o.h ?? 0.92; if (len < 0.15) return;
    this.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.13, 0.1, k);
    if (o.fence) this.beam([a[0], a[1] + h * 0.5, a[2]], [b[0], b[1] + h * 0.5, b[2]], 0.08, 0.13, k);
    else this.beam([a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]], 0.12, 0.13, k);
    const n = Math.max(1, Math.round(len / (o.fence ? 1.5 : 0.34))), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    for (let i = 0; i <= n; i++) {
      const p = A.clone().lerp(B, i / n), post = i === 0 || i === n || o.fence; if (o.noEnd && i === n) continue;
      this.push(p.x, p.y, p.z, yaw); const s = post ? 0.15 : 0.075; this.box(0, 0, 0, s, post ? h + 0.1 : h, s, L.wood, shade(k, 0.94 + this.R() * 0.1), post ? 'b' : 'tb'); this.pop();
    }
    this.push((a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2, yaw); this.solid(0, 0, 0.12, len, 0, Math.abs(a[1] - b[1]) + h); this.pop();
  }
  // gaps: list of [side, from, to] along the edge, side 0 s, 1 e, 2 n, 3 w, positions measured from the middle
  deck(x, y, z, w, d, hex, o = {}) {
    const k = col(hex), rc = o.rail ?? hex, t = o.thick ?? 0.3;
    this.push(x, y, z, o.ry ?? 0);
    this.box(0, -0.1, 0, w, 0.1, d, L.plank, shade(k, o.top ?? 1.12), 'bnsew'); this.box(0, -t, 0, w + 0.16, t - 0.005, d + 0.16, L.wood, k, 't');
    this.floor(0, 0, w, d, 0);
    const S = [[[-w / 2, 0, d / 2], [1, 0]], [[w / 2, 0, d / 2], [0, -1]], [[w / 2, 0, -d / 2], [-1, 0]], [[-w / 2, 0, -d / 2], [0, 1]]], len = [w, d, w, d];
    if (!o.noRail) S.forEach(([p, v], i) => {
      if (o.open?.includes(i)) return;
      let cuts = [[0, len[i]]];
      for (const g of o.gaps ?? []) if (g[0] === i) cuts = cuts.flatMap(([a, b]) => { const l = g[1] + len[i] / 2, r = g[2] + len[i] / 2; return [[a, Math.min(b, l)], [Math.max(a, r), b]].filter(c => c[1] - c[0] > 0.1); });
      for (const [a, b] of cuts) { this.rail([p[0] + v[0] * a, 0, p[2] + v[1] * a], [p[0] + v[0] * b, 0, p[2] + v[1] * b], rc); if (this.R() < 0.75) this.lanternStanding(p[0] + v[0] * (a + 0.35) - v[1] * -0.28 * -1, 0, p[2] + v[1] * (a + 0.35) - v[0] * 0.28); }
    });
    if (o.posts) for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.post(sx * (w / 2 - 0.2), -t, sz * (d / 2 - 0.2), o.posts, rc, o.ry ?? 0);
    this.pop();
  }
  // round deck; gaps in radians [from, to], 0 = local south, going anticlockwise to the east
  deckRound(x, y, z, r, hex, o = {}) {
    const k = col(hex), seg = Math.max(14, Math.round(r * 5)), t = o.thick ?? 0.34, rc = o.rail ?? hex;
    this.push(x, y, z);
    const top = [], uv = []; for (let i = 0; i < seg; i++) { const a = i / seg * 6.28319; top.push([Math.sin(a) * r, 0, Math.cos(a) * r]); uv.push([Math.sin(a) * r, Math.cos(a) * r]); }
    this.face(top, L.plank, shade(k, o.top ?? 1.12), uv);
    this.lathe(0, -t, 0, [[0.01, 0], [r + 0.1, 0], [r + 0.1, t - 0.01], [r, t]], seg, L.wood, k);
    this.floorRound(0, 0, r, 0);
    if (!o.noRail) for (let i = 0; i < seg; i++) {
      const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319, m = (a + b) / 2, rr = r - 0.1;
      if (o.gaps?.some(g => { const q = (m - g[0] + 12.56637) % 6.28319; return q < g[1] - g[0]; })) continue;
      this.rail([Math.sin(a) * rr, 0, Math.cos(a) * rr], [Math.sin(b) * rr, 0, Math.cos(b) * rr], rc, { noEnd: true });
      if (i % 5 === 2) this.lanternStanding(Math.sin(m) * (rr - 0.32), 0, Math.cos(m) * (rr - 0.32));
    }
    if (o.skirt) this.drum(0, -t - o.skirt, 0, r - 0.05, o.skirt, o.wall ?? C.stone, o.skirtTrim ?? rc, o.wallLayer ?? L.stone);
    this.pop();
  }
  post(x, y, z, h, hex, ry = 0) { // a post hanging down from y, with braces
    const k = col(hex);
    this.box(x, y - h, z, 0.32, h, 0.32, L.wood, k, 'tb'); this.box(x, y - h, z, 0.5, 0.35, 0.5, L.stone, col(C.cream), 'b');
    const sx = -Math.sign(x) || 1, sz = -Math.sign(z) || 1;
    this.beam([x, y - 0.9, z], [x + sx * 0.8, y - 0.06, z], 0.15, 0.15, k); this.beam([x, y - 0.9, z], [x, y - 0.06, z + sz * 0.8], 0.15, 0.15, k);
    this.solidRound(x, z, 0.22, y - h, y);
  }
  drum(x, y, z, r, h, wall, trim, layer = L.plaster, seg) {
    seg ??= Math.max(12, Math.round(r * 6)); const c = col(wall), t = col(trim);
    this.lathe(x, y, z, [[r, 0], [r, h]], seg, layer, c);
    if (trim) { const n = Math.max(6, Math.round(r * 3.4)); for (let i = 0; i < n; i++) { const a = i / n * 6.28319; this.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r, a); this.box(0, 0, 0.02, 0.15, h, 0.12, L.wood, shade(t, 0.94 + this.R() * 0.1), 'tbn'); this.pop(); } }
  }
  ring(x, y, z, r, h, hex, out = 0.1, layer = L.wood) { this.lathe(x, y, z, [[r - 0.02, 0], [r + out, 0.01], [r + out, h], [r - 0.02, h + 0.02]], Math.max(12, Math.round(r * 6)), layer, col(hex)); }

  // stairs climbing along local +x... from a (low) to b (high), width across
  stairs(a, b, w, o = {}) {
    const A = V(...a), B = V(...b), run = Math.hypot(B.x - A.x, B.z - A.z), rise = B.y - A.y, n = Math.max(2, Math.round(rise / 0.19)), yaw = Math.atan2(-(B.z - A.z), B.x - A.x);
    this.push(A.x, A.y, A.z, yaw);
    for (let i = 0; i < n; i++) {
      const s = run / n; this.box((i + 0.5) * s, rise * i / n - (o.deep ?? 0.25), 0, s + 0.04, rise / n + (o.deep ?? 0.25), w, L.stone, shade(col(o.col ?? '#e2cda0'), 0.9 + this.R() * 0.16), 'be');
    }
    if (!o.noFloor) this.floor(run / 2, 0, run, w, 0, rise);
    if (o.rail) for (const s of o.sides ?? [-1, 1]) this.rail([0, 0.05, s * (w / 2 - 0.02)], [run, rise + 0.05, s * (w / 2 - 0.02)], o.rail, { fence: !o.bal });
    this.pop();
  }

  // ---- whole buildings
  timber(w, h, hex, bays, R, diag = 0.3) { // studs and braces on a flat wall, in a wall frame
    const k = col(hex), b = w / bays;
    for (let i = 0; i <= bays; i++) { const e = i === 0 || i === bays; this.box(-w / 2 + i * b, 0, 0.03, e ? 0.24 : 0.14, h, e ? 0.16 : 0.12, L.wood, shade(k, 0.93 + R() * 0.12), 'tbn'); }
    this.box(0, h - 0.11, 0.05, w + 0.12, 0.2, 0.15, L.wood, k, 'n');
  }
  /* house: w (local x) by d (local z), floors from the ground up.
     sides: 0 south(+z) 1 east(+x) 2 north(-z) 3 west(-x), in the house's own frame */
  house(o) {
    const { x, z, w, d } = o, y = o.y ?? 0, fl = o.fl ?? [2.8, 2.6], H = fl.reduce((a, b) => a + b, 0), down = o.down ?? 0.6;
    this.at(x, y, z, o.ry ?? 0, o.seed); const R = this.R, wall = o.wall ?? C.cream, trim = o.trim ?? C.tBrown, win = o.win ?? 'sq';
    const layer = f => (o.stone === true || o.stone === f || (Array.isArray(o.stone) && o.stone.includes(f))) ? L.stone : L.plaster;
    const wcol = f => Array.isArray(wall) ? wall[Math.min(f, wall.length - 1)] : wall;
    const ao = (c, k) => shade(c, k);
    for (let s = 0; s < 4; s++) {
      const LW = s % 2 ? d : w, D = s % 2 ? w / 2 : d / 2; this.push(...[[0, 0, d / 2, 0], [w / 2, 0, 0, Math.PI / 2], [0, 0, -d / 2, Math.PI], [-w / 2, 0, 0, -Math.PI / 2]][s]);
      let yy = 0; const u0 = R() * 9;
      if (down > 0.05) { const c = col(o.base ?? C.stone); this.face([[-LW / 2, -down, 0], [LW / 2, -down, 0], [LW / 2, 0, 0], [-LW / 2, 0, 0]], L.stone, [shade(c, 0.7), shade(c, 0.7), c, c]); }
      if (!o.noTrim) this.box(0, -0.06, 0.05, LW + 0.16, 0.2, 0.16, L.wood, col(trim), 'nb');
      const bays = Math.max(1, Math.round(LW / (o.bay ?? 1.55))), b = LW / bays;
      fl.forEach((h, f) => {
        const c = col(wcol(f)), lo = f ? 0.96 : 0.8;
        this.face([[-LW / 2, yy, 0], [LW / 2, yy, 0], [LW / 2, yy + h, 0], [-LW / 2, yy + h, 0]], layer(f), [ao(c, lo), ao(c, lo), ao(c, 0.95), ao(c, 0.95)], [[u0 - LW / 2, yy], [u0 + LW / 2, yy], [u0 + LW / 2, yy + h], [u0 - LW / 2, yy + h]]);
        this.push(0, yy, 0); if (!o.noTrim) this.timber(LW, h, trim, bays, R);
        const doors = (o.doors ?? []).filter(q => q[0] === s && (q[3] ?? 0) === f);
        for (const q of doors) this.door(q[1], 0.02, 0.02, q[4] ?? 1.0, q[5] ?? 2.05, q[2] ?? 'sq', trim);
        for (let i = 0; i < bays; i++) {
          const u = -LW / 2 + (i + 0.5) * b; if (doors.some(q => Math.abs(q[1] - u) < (q[4] ?? 1) / 2 + b * 0.42)) continue;
          const q = R(), blank = o.blank?.includes(s);
          if (!blank && q < (o.winP ?? 0.66)) { if (win === 'arch') this.window(u, h * 0.26, 0.02, Math.min(0.62, b - 0.5), Math.min(1.5, h * 0.55), 'arch', trim); else this.window(u, h * 0.32, 0.02, Math.min(1.0, b - 0.52), Math.min(1.15, h * 0.42), 'sq', trim); }
          else if (!o.noTrim && q < 0.93) { const s2 = R() < 0.5 ? 1 : -1; this.beam([u - s2 * b * 0.42, 0.1, 0.05], [u + s2 * b * 0.42, h - 0.2, 0.05], 0.1, 0.13, col(trim)); }
          if (R() < (f ? 0.2 : 0.42) && !blank) this.lantern(u + b / 2 * (i === bays - 1 ? -0.9 : 1), Math.min(2.35, h * 0.84), 0.1);
        }
        this.pop(); yy += h;
      });
      this.pop();
    }
    for (const g of o.ledges ?? []) g(this);
    const rt = o.roof ?? 'gable', rc = o.rcol ?? C.rOrange, rh = o.rh ?? 2.6, ro = { trim, wall: wcol(9), win, over: o.over, end: o.end, ridge: o.ridge, noWindow: o.noGableWindow };
    if (rt === 'gable') this.gable(0, H, 0, w, d, rh, rc, ro);
    else if (rt === 'gablez') this.gable(0, H, 0, d, w, rh, rc, { ...ro, ry: Math.PI / 2 });
    else if (rt === 'hip') this.hip(0, H, 0, w, d, rh, rc, ro);
    else if (rt === 'hipz') this.hip(0, H, 0, d, w, rh, rc, { ...ro, ry: Math.PI / 2 });
    else this.deck(0, H + 0.02, 0, w + 0.2, d + 0.2, o.dcol ?? trim, { gaps: o.gaps, open: o.open, rail: o.rail ?? trim });
    // dormers as [side 0|2, along, how far up 0..1]
    for (const [s, u, t] of o.dorm ?? []) {
      const zz = rt.endsWith('z'), half = (zz ? w : d) / 2, r = (half * (1 - t)) + 0.1, a = (s ? Math.PI : 0) + (zz ? Math.PI / 2 : 0);
      this.push(Math.sin(a) * r + Math.cos(a) * u, H + rh * t - 0.05, Math.cos(a) * r - Math.sin(a) * u, a); this.dormer(0, 0, 0, 0.72, 0.85, rc, trim, 1.2); this.pop();
    }
    for (const c of o.chim ?? []) this.chimney(c[0], H - 0.2, c[1], c[2] ?? rh + 1.1, c[3]);
    this.solid(0, 0, w + 0.1, d + 0.1, -down, rt === 'deck' ? H - 0.05 : H + rh * 0.6);
    return H;
  }
  /* round tower */
  tower(o) {
    const { x, z, r } = o, y = o.y ?? 0, fl = o.fl ?? [2.8, 2.6], H = fl.reduce((a, b) => a + b, 0), down = o.down ?? 0.6;
    this.at(x, y, z, o.ry ?? 0, o.seed); const R = this.R, trim = o.trim, win = o.win ?? 'sq', seg = Math.max(12, Math.round(r * 6)), ly = o.stone ? L.stone : L.plaster, wall = o.wall ?? C.cream;
    const wc = f => col(Array.isArray(wall) ? wall[Math.min(f, wall.length - 1)] : wall);
    if (down > 0.05) this.lathe(0, 0, 0, [[r + 0.04, -down], [r, 0]], seg, L.stone, shade(col(o.base ?? (o.stone ? wall : C.stone)), 0.85));
    let yy = 0; const n = Math.max(5, Math.round(r * 3.6)), off = R();
    fl.forEach((h, f) => {
      this.lathe(0, yy, 0, [[r, 0], [r, h]], seg, ly, shade(wc(f), f ? 0.97 : 0.9));
      if (trim) { this.ring(0, yy + h - 0.1, 0, r, 0.18, trim); if (!f) this.ring(0, -0.06, 0, r, 0.18, trim); }
      else if (o.band !== false) this.ring(0, yy + h - 0.1, 0, r, 0.2, wall, 0.1, L.stone);
      for (let i = 0; i < n; i++) {
        const a = (i + off) / n * 6.28319, door = (o.doors ?? []).some(q => (q[2] ?? 0) === f && Math.abs(((a - q[0] + 15.708) % 6.28319) - 3.14159) < 0.62 / r + 0.16);
        if (trim) { const b = a + 3.14159 / n; this.push(Math.sin(b) * r, yy, Math.cos(b) * r, b); this.box(0, 0, 0.02, 0.14, h, 0.12, L.wood, shade(col(trim), 0.94 + R() * 0.1), 'tbn'); this.pop(); }
        if (door || (o.clear && o.clear(a, f))) continue;
        this.push(Math.sin(a) * (r - 0.03), yy, Math.cos(a) * (r - 0.03), a);
        if (R() < (o.winP ?? 0.5)) { if (win === 'arch') this.window(0, h * 0.27, 0.02, 0.5, Math.min(1.4, h * 0.5), 'arch', trim ?? C.cream); else this.window(0, h * 0.34, 0.02, 0.7, Math.min(1.05, h * 0.4), 'sq', trim); }
        else if (R() < (f ? 0.28 : 0.5)) this.lantern(0, Math.min(2.3, h * 0.8), 0.06);
        this.pop();
      }
      yy += h;
    });
    for (const q of o.doors ?? []) { const a = q[0], f = q[2] ?? 0, yb = fl.slice(0, f).reduce((p, c) => p + c, 0); this.push(Math.sin(a) * (r - 0.06), yb + 0.02, Math.cos(a) * (r - 0.06), a); this.door(0, 0, 0.05, q[3] ?? 0.95, 2, q[1] ?? 'round', trim ?? C.cream); this.pop(); }
    if (o.ringDeck) { const q = o.ringDeck; this.deckRound(0, q.y, 0, r + q.out, q.col, { gaps: q.gaps, skirt: 0 }); if (q.posts) for (let i = 0; i < q.posts; i++) { const a = i / q.posts * 6.28319; this.post(Math.sin(a) * (r + q.out - 0.3), q.y - 0.34, Math.cos(a) * (r + q.out - 0.3), q.y + down, q.col); } }
    if (o.deck) this.deckRound(0, H + 0.02, 0, r + 0.12, o.deck, { gaps: o.gaps, rail: o.rail });
    else if (o.crown) { this.merlonsRound(H, r + 0.18, wall); }
    else this.cone(0, H, 0, r, o.rh ?? r * 2.2, o.rcol ?? C.rOrange, { flag: o.flag, dormers: o.dormers, trim: trim ?? C.cream, flare: o.flare, over: o.over, da: o.da });
    for (const c of o.chim ?? []) this.chimney(c[0], H - 0.3, c[1], c[2], c[3]);
    this.solidRound(0, 0, r + 0.08, -down, o.deck ? H - 0.05 : H + 2);
    return H;
  }
  merlonsRound(y, r, hex) {
    const k = col(hex), n = Math.round(r * 5); this.lathe(0, y - 0.35, 0, [[r - 0.25, 0], [r, 0.25], [r, 0.8], [r - 0.3, 0.8], [r - 0.3, 0.35], [0.01, 0.35]], Math.max(12, n * 2), L.stone, k);
    for (let i = 0; i < n; i++) { const a = i / n * 6.28319; this.push(Math.sin(a) * (r - 0.15), y + 0.45, Math.cos(a) * (r - 0.15), a); this.box(0, 0, 0, r * 3.3 / n, 0.5, 0.3, L.stone, shade(k, 0.94 + this.R() * 0.12), 'b'); this.pop(); }
  }
  // a thick stone wall with battlements. Height measured from y; walkable on top
  castleWall(a, b, y, h, t, hex, o = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), down = o.down ?? 1;
    this.at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, yaw); const k = col(hex), R = this.R, g = o.gate;
    if (g) { // leave an arch: [centre along, width, height]
      const [u, gw, gh] = g, l = u - gw / 2 + len / 2, r = len / 2 - u - gw / 2;
      this.box(-len / 2 + l / 2, -down, 0, l, h + down, t, L.stone, k, 'b'); this.box(len / 2 - r / 2, -down, 0, r, h + down, t, L.stone, k, 'b');
      this.solid(-len / 2 + l / 2, 0, l, t, -down, h - 0.1); this.solid(len / 2 - r / 2, 0, r, t, -down, h - 0.1);
      const s = gh - gw / 2, n = 10;
      for (const q of [1, -1]) for (let i = 0; i < n; i++) {
        const A = i / n * Math.PI, B = (i + 1) / n * Math.PI, P = [u - Math.cos(A) * gw / 2, s + Math.sin(A) * gw / 2], Q = [u - Math.cos(B) * gw / 2, s + Math.sin(B) * gw / 2], f = [[P[0], P[1], q * t / 2], [Q[0], Q[1], q * t / 2], [Q[0], h, q * t / 2], [P[0], h, q * t / 2]];
        this.face(q > 0 ? f : f.reverse(), L.stone, k);
        this.beam([P[0], P[1], q * (t / 2 + 0.04)], [Q[0], Q[1], q * (t / 2 + 0.04)], 0.2, 0.55, shade(k, 1 + R() * 0.2), L.stone);
        if (q > 0) { const i0 = [[Q[0], Q[1], t / 2], [P[0], P[1], t / 2], [P[0], P[1], -t / 2], [Q[0], Q[1], -t / 2]]; this.face(i0, L.stone, shade(k, 0.75), i0.map(p => [p[0], p[2]])); }
      }
      this.face([[u - gw / 2, h, t / 2], [u + gw / 2, h, t / 2], [u + gw / 2, h, -t / 2], [u - gw / 2, h, -t / 2]], L.stone, k, [[0, 0], [gw, 0], [gw, t], [0, t]]);
    } else { this.box(0, -down, 0, len, h + down, t, L.stone, k, 'bew'); this.solid(0, 0, len, t, -down, h - 0.1); }
    this.floor(0, 0, len, t, h);
    for (const q of o.oneSide ? [1] : [1, -1]) {
      this.box(0, h - 0.45, q * (t / 2 + 0.1), len, 0.3, 0.28, L.stone, shade(k, 1.05), 'ew'); this.box(0, h - 0.15, q * (t / 2 + 0.06), len, 0.6, 0.28, L.stone, k, 'bew');
      const n = Math.round(len / 1.15); for (let i = 0; i < n; i++) this.box(-len / 2 + (i + 0.5) * len / n, h + 0.45, q * (t / 2 + 0.06), 0.68, 0.5, 0.28, L.stone, shade(k, 0.94 + R() * 0.14), 'b');
      for (let i = 0; i < len / 4; i++) if (R() < 0.5) { const u = (R() - 0.5) * len * 0.9; if (!g || Math.abs(u - g[0]) > g[1] * 0.7) { this.push(0, 0, q * t / 2, q > 0 ? 0 : Math.PI); this.lantern(u * q, Math.min(2.6, h * 0.7), 0.05); this.pop(); } }
    }
    this.solid(0, t / 2 + 0.06, len, 0.28, h, h + 0.9); if (!o.oneSide) this.solid(0, -t / 2 - 0.06, len, 0.28, h, h + 0.9);
  }
  lampPost(x, y, z, ry = 0, h = 2.9) {
    this.at(x, y, z, ry); const k = col('#c99d60');
    this.beam([0, -0.3, 0], [0.06, h, 0.02], 0.2, 0.2, k); this.beam([-0.15, h, 0], [0.95, h - 0.04, 0], 0.17, 0.17, k); this.beam([0.05, h - 0.75, 0], [0.62, h - 0.1, 0], 0.12, 0.12, k);
    const p = this.world(0.82, h - 0.1, 0); this.lanterns.push([p.x, p.y, p.z, ry, 2]); this.solidRound(0, 0, 0.14, -0.3, h);
  }
  barrel(x, y, z, s = 1) { const k = col('#a97c4f'), b = col('#6e5a55'); this.lathe(x, y, z, [[0.27 * s, 0], [0.37 * s, 0.42 * s], [0.28 * s, 0.86 * s], [0.01, 0.86 * s]], 10, L.wood, k); this.ring(x, y + 0.18 * s, z, 0.335 * s, 0.07, '#6e5a55', 0.02, L.plain); this.ring(x, y + 0.6 * s, z, 0.335 * s, 0.07, '#6e5a55', 0.02, L.plain); this.solidRound(x, z, 0.35 * s, y, y + 0.9 * s); }
  crate(x, y, z, fill) {
    const R = this.R, k = shade(col('#b98955'), 0.9 + R() * 0.2), ry = (R() - 0.5) * 0.4; this.push(x, y, z, ry); this.box(0, 0, 0, 0.95, 0.5, 0.62, L.plank, k, 'b');
    if (fill) for (let i = 0; i < 11; i++) this.lathe((R() - 0.5) * 0.7, 0.44 + R() * 0.08, (R() - 0.5) * 0.4, [[0, 0], [0.11, 0.07], [0.08, 0.16], [0, 0.18]], 6, L.plain, shade(col(fill), 0.85 + R() * 0.3)); this.solid(0, 0, 0.95, 0.62, 0, 0.6); this.pop();
  }
  pumpkin(x, y, z, s = 1, hex = '#e0872f') { const k = col(hex); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; this.lathe(x + Math.sin(a) * 0.14 * s, y, z + Math.cos(a) * 0.14 * s, [[0.02, 0.02 * s], [0.19 * s, 0.16 * s], [0.17 * s, 0.32 * s], [0, 0.42 * s]], 6, L.plain, shade(k, 0.9 + this.R() * 0.2)); } this.box(x, y + 0.36 * s, z, 0.07 * s, 0.16 * s, 0.07 * s, L.plain, col('#7c8f48'), 'b'); }
  pot(x, y, z, s = 1, kind = 'bush') { this.lathe(x, y, z, [[0.2 * s, 0], [0.3 * s, 0.4 * s], [0.34 * s, 0.4 * s], [0.34 * s, 0.5 * s], [0.01, 0.48 * s]], 10, L.plain, col('#cf7a50')); this.plant(kind, x, y + 0.42 * s, z, 0.42 * s); }
  // laundry or bunting between two points
  line(a, b, o = {}) {
    const A = V(...a), B = V(...b), n = o.n ?? Math.round(A.distanceTo(B) / (o.flags ? 0.55 : 0.62)), sag = o.sag ?? 0.35, R = this.R, pt = t => A.clone().lerp(B, t).add(V(0, -Math.sin(t * 3.14159) * sag, 0));
    const cl = o.flags ? ['#7ea9b4'] : ['#f6efe6', '#f6efe6', '#efe6da', '#e3a94e', '#a9b25c', '#5f9c80', '#f6efe6', '#e9c26a'];
    for (let i = 0; i < n; i++) {
      const p = pt(i / n), q = pt((i + 1) / n); this.beam([p.x, p.y, p.z], [q.x, q.y, q.z], 0.025, 0.025, col('#d9c49a'), L.plain);
      const m = p.clone().lerp(q, 0.08), e = p.clone().lerp(q, 0.92), h = o.flags ? 0.5 : 0.48 + R() * 0.16, k = col(cl[(R() * cl.length) | 0]), c = m.clone().add(e).multiplyScalar(0.5);
      const f = o.flags ? [[m.x, m.y, m.z], [c.x, c.y - h, c.z], [e.x, e.y, e.z]] : [[m.x, m.y, m.z], [m.x, m.y - h, m.z], [c.x, c.y - h * 0.94, c.z], [e.x, e.y - h, e.z], [e.x, e.y, e.z], [c.x, c.y - 0.09, c.z]];
      const uv = f.map(v => [v[0], v[1]]); this.face(f, L.plain, k, uv); this.face([...f].reverse(), L.plain, shade(k, 0.92), uv);
    }
  }
  banner(x, y, z, h = 1.9, w = 0.72) {
    const k = col('#6f9aa6'), e = col('#e2b56c'); this.box(x, y, z + 0.1, w + 0.3, 0.07, 0.07, L.wood, col('#8d6146'));
    const P = s => [[x - w / 2 * s, y, 0], [x - w / 2 * s, y - h * 0.8 * s, 0], [x, y - h * s, 0], [x + w / 2 * s, y - h * 0.8 * s, 0], [x + w / 2 * s, y, 0]];
    this.face(P(1).map(p => [p[0], p[1], z + 0.09]), L.plain, e); this.face(P(0.9).map(p => [p[0], p[1], z + 0.11]), L.plain, k);
    const wh = col('#e9eadb'); this.box(x, y - h * 0.62, z + 0.115, 0.05, h * 0.34, 0.01, L.plain, wh, 'nb'); for (const s of [-1, 1]) for (const t of [0.3, 0.46]) this.face([[x, y - h * t - 0.16, z + 0.12], [x + s * 0.2, y - h * t, z + 0.12], [x + s * 0.03, y - h * t, z + 0.12]].sort(() => 0)[s > 0 ? 'slice' : 'reverse'](), L.plain, wh);
  }
}
export { L, V };
