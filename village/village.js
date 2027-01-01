// The village itself, building by building, measured off the overhead screenshot.
import { C, col, shade, L } from './kit.js';
import { KEEP, LANES, ground } from './land.js';
const PI = Math.PI, N = PI, E = PI / 2, W = -PI / 2, S = 0;

export function buildVillage(k) {
  const H = o => k.house(o), T = o => k.tower(o), at = (x, y, z, r, s) => k.at(x, y, z, r, s);
  // a raised walk or bridge through points [x, z, height]
  const walk = (p, w, o = {}) => p.slice(1).forEach((b, i) => {
    const a = p[i], run = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); at(a[0], a[2], a[1], yaw);
    const rise = b[2] - a[2], t = o.thick ?? 0.35, c = col(o.col ?? C.tBlue), q = w / 2;
    k.face([[0, 0, q], [run, rise, q], [run, rise, -q], [0, 0, -q]], o.layer ?? L.plank, shade(c, 1.12), [[q, 0], [q, run], [-q, run], [-q, 0]]);
    k.face([[0, -t, -q], [run, rise - t, -q], [run, rise - t, q], [0, -t, q]], o.layer ?? L.plank, shade(c, 0.6), [[q, 0], [q, run], [-q, run], [-q, 0]]);
    for (const s of [-1, 1]) k.beam([-0.05, -t / 2 + 0.03, s * q], [run + 0.05, rise - t / 2 + 0.03, s * q], 0.2, t + 0.1, c, o.layer === L.stone ? L.stone : L.wood);
    k.floor(run / 2, 0, run + 0.3, w, 0, rise);
    if (o.rail) for (const s of [-1, 1]) k.rail([0, 0.05, s * (q - 0.05)], [run, rise + 0.05, s * (q - 0.05)], o.rail, { fence: o.fence });
    if (o.legs) for (let u = o.legs / 2; u < run; u += o.legs) for (const s of [-1, 1]) k.box(u, rise * u / run - t - 3, s * (q - 0.2), 0.3, 3, 0.3, o.layer === L.stone ? L.stone : L.wood, c, 'tb');
  });
  const covered = (a, b, w, y, o) => {
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), h = o.h ?? 3; at((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, yaw);
    k.deck(0, 0, 0, run, w, o.deck, { open: [1, 3], noRail: o.noRail, thick: 0.45, top: 1.05 });
    const n = o.posts ?? 3, pc = col(o.post);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = -run / 2 + 0.4 + i * (run - 0.8) / (n - 1), pw = o.stone ? 0.75 : 0.34; k.box(u, -2.6, s * (w / 2 - 0.1), pw, h + 2.6, pw, o.stone ? L.stone : L.wood, pc, 'tb'); k.solid(u, s * (w / 2 - 0.1), pw, pw, 0, h); if (!o.stone) for (const d of [-1, 1]) if (i + d >= 0 && i + d < n) k.beam([u, h - 0.9, s * (w / 2 - 0.1)], [u + d * 0.8, h - 0.05, s * (w / 2 - 0.1)], 0.14, 0.14, pc); k.lantern(u, h - 0.5, s * (w / 2 + (o.stone ? 0.3 : 0.1)), s > 0 ? 0 : PI); }
    k.box(0, h, 0, run + 0.3, 0.3, w + 0.3, o.stone ? L.stone : L.wood, pc); 
    if (o.stone) { k.gable(0, h + 0.3, 0, run - 0.9, w, o.rh, o.roof, { wall: C.cream, trim: C.cream, noWindow: true, over: 0.15, end: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.box(s * (run / 2 - 0.1), h + 0.3 + i * o.rh / 8, 0, 0.6, o.rh / 8 + 0.14, (w + 0.5) * (1 - i / 8), L.stone, shade(pc, 0.95 + k.R() * 0.12), 'b'); }
    else k.hip(0, h + 0.3, 0, run, w, o.rh, o.roof, { ridge: run / 2 - w * 0.3 });
  };

  // ================= castle =================
  const cs = C.stone, top = 12;
  const wall = (a, b, o) => k.castleWall(KEEP[a], KEEP[b], top, 5.2, 1.5, cs, o);
  wall('N', 'E', { gate: [0, 3.5, 4.1] }); wall('E', 'SE'); wall('SE', 'S', { down: 3 }); wall('S', 'SW', { down: 4 }); wall('SW', 'W', { down: 4 }); wall('W', 'NW', { down: 5 }); wall('NW', 'N', { down: 2 });
  const ct = (n, r, fl, rcol, rh, o = {}) => T({ x: KEEP[n][0], z: KEEP[n][1], y: top, r, fl, rcol, rh, stone: true, wall: cs, win: 'arch', winP: 0.45, flag: 1.2, seg: 18, ...o });
  ct('N', 1.8, [3, 3, 2.6], C.rOchre, 5.6, { down: 4 }); ct('E', 1.8, [3, 3, 2.6], C.rOchre, 5.6, { down: 4 });
  ct('SE', 2.8, [3.2, 3, 2.8], C.rOrange, 8.5, { dormers: 4, down: 6 }); ct('S', 3.2, [3.4, 3.2, 3], C.rOrange, 9.6, { dormers: 5, down: 8 });
  ct('SW', 2.9, [3.4, 3.2, 3], C.rGreen, 9.4, { dormers: 5, down: 8 }); ct('W', 3.2, [3.4, 3.4, 3], C.rOchre, 9.6, { dormers: 5, down: 12.5, trim: C.tBlue }); ct('NW', 2.5, [3, 3, 2.4], C.rOrange, 7.6, { dormers: 3, down: 5 });
  const K = 2.299, f = (u, v) => [-28.5 + Math.cos(K) * u + Math.sin(K) * v, 19 - Math.sin(K) * u + Math.cos(K) * v];
  { // keep: u across its front, v towards the gate
    const sq = (u, v, o) => { const [x, z] = f(u, v); return H({ x, z, ry: K, y: top, wall: cs, stone: true, noTrim: true, trim: C.cream, win: 'arch', winP: 0.75, rcol: C.rOrange, ...o }); };
    const tu = (u, v, y, r, fl, rh, o = {}) => { const [x, z] = f(u, v); return T({ x, z, y, r, fl, rh, stone: true, wall: cs, win: 'arch', winP: 0.35, rcol: C.rOrange, flag: 1, down: 0.1, over: 0.25, ...o }); };
    sq(0, 9.2, { w: 11, d: 7.6, fl: [3.4, 3.4], roof: 'hip', rh: 6.4, ridge: 1.6, doors: [[0, 0, 'arch', 0, 1.7, 2.7]], dorm: [[0, -2, 0.2], [0, 0, 0.2], [0, 2, 0.2], [0, -1, 0.5], [0, 1, 0.5]] });
    tu(-5.6, 12.6, top, 1.15, [3.2, 3.2, 2.6], 4.6); tu(5.6, 12.6, top, 1.15, [3.2, 3.2, 2.6], 4.6);
    sq(0, 0, { w: 9, d: 9, fl: [4.2, 4, 3.8], bay: 1.8, roof: 'deck', dcol: '#cdb48c', rail: '#cdb48c', open: [0, 1, 2, 3] });
    const [kx, kz] = f(0, 0); at(kx, top + 12, kz, K);
    k.box(0, -0.7, 0, 11.4, 0.9, 11.4, L.stone, col(cs)); for (let s = 0; s < 4; s++) { k.push(0, 0, 0, s * E); k.box(0, 0.2, 5.55, 11.4, 0.6, 0.35, L.stone, col(cs), 'b'); for (let i = 0; i < 9; i++) k.box(-5.1 + i * 1.28, 0.8, 5.55, 0.75, 0.55, 0.35, L.stone, shade(col(cs), 0.94 + k.R() * 0.14), 'b'); for (const q of [-1, 1]) k.box(q * 5.2, -12, 5.2, 0.8, 11.4, 0.8, L.stone, shade(col(cs), 0.94), 'tb'); k.pop(); }
    sq(0, 0, { y: top + 12, w: 6.4, d: 6.4, fl: [4], roof: 'hip', rh: 7, down: 0 });
    for (const [u, v] of [[-3.4, 3.4], [3.4, 3.4], [3.4, -3.4]]) tu(u, v, top + 12, 1, [3.4, 3.2], 5);
    tu(-3.4, -3.4, top + 12, 1.25, [3.4, 3.4, 3.4, 2.8], 6.4);
  }
  // long roofs inside the south walls
  const inner = (a, b, off, o) => { const A = KEEP[a], B = KEEP[b], l = Math.hypot(B[0] - A[0], B[1] - A[1]), yaw = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l; H({ x: (A[0] + B[0]) / 2 + nx * off, z: (A[1] + B[1]) / 2 + nz * off, y: top, ry: yaw, w: l - 6.5, d: 3.6, fl: [3.4], stone: true, wall: cs, trim: C.tBrown, noTrim: true, win: 'arch', rcol: C.rOrange, rh: 2.6, ...o }); };
  inner('SE', 'S', 3, { doors: [[0, 2, 'arch']] }); inner('E', 'SE', 3.2, { doors: [[0, 0, 'arch']] });
  at(-13.4, top, 8.6, 0.85); k.box(0, 0, 0, 7.4, 0.22, 7.4, L.stone, col('#dcc6a0'), 'b'); k.floor(0, 0, 7.4, 7.4, 0.22);
  k.lathe(0, 0.22, 0, [[1.1, 0], [1.1, 0.8], [0.85, 0.8], [0.85, 0.1], [0.01, 0.1]], 14, L.stone, col(C.cream)); k.solidRound(0, 0, 1.1, 0.2, 1); for (const s of [-1, 1]) k.box(s, 0.9, 0, 0.16, 1.7, 0.16, L.wood, col(C.tTan), 'b'); k.gable(0, 2.55, 0, 2.1, 1.5, 0.8, C.rOrange, { noWindow: true, end: 0.15, over: 0.2, trim: C.tTan });
  at(0, top, 0); for (const p of [[-17.5, 4.6], [-18.6, 5.6], [-8, 12.5]]) k.plant('bush', p[0], 0, p[1]);
  k.lampPost(-4.9, 11.6, -5.4, -0.9); k.lampPost(0.2, 8, -9.2, 3); k.lampPost(-4.4, 6.4, -12.6, 0.2); k.lampPost(-10.5, 11.7, -9.3, 1.2); k.lampPost(-19.4, 10.9, -5.6, -1.6); k.lampPost(-27.6, 9.4, -2.4, 1.4);

  // ================= green deck shelf =================
  at(-41.5, 7.6, 4); k.deckRound(0, 0, 0, 6.6, C.tGreen, { gaps: [[1.9, 2.62], [5.05, 5.7], [3.38, 3.86], [0.2, 1.75]], skirt: 1.6, wall: C.orange, wallLayer: L.plaster, thick: 0.3 });
  const gh = { y: 7.45, wall: C.orange, trim: C.tGreen, rcol: C.rGreen, down: 2 };
  H({ ...gh, x: -32.4, z: 4.4, ry: -2.35, w: 5.6, d: 4.4, fl: [2.7, 2.5], rh: 2.7, doors: [[0, 0.3]], chim: [[1.8, -0.6]], dorm: [[0, -1.2, 0.3], [0, 1.2, 0.3]] });
  H({ ...gh, x: -36.9, z: 9.2, ry: -2.35, w: 5, d: 4.2, fl: [2.7, 2.6], roof: 'hip', rh: 2.5, doors: [[0, -1]], ledges: [q => { q.at(-36.9, 7.45, 9.2, -2.35); q.deck(0.6, 2.75, 2.75, 3, 1.3, C.tGreen, { open: [2] }); q.at(-36.9, 7.45, 9.2, -2.35, 5); }] });
  H({ ...gh, x: -41.6, z: 13.4, ry: -2.5, w: 3.7, d: 3.7, fl: [2.7, 2.6, 2.4], down: 4, roof: 'gable', rh: 2.6, doors: [[0, 0]], chim: [[-1.1, -1.2, 3.6], [0.9, -1.2, 3.8]] });
  H({ x: -52.3, z: 7.6, ry: E, w: 5.2, d: 5, fl: [2.6, 2.5, 2.4, 2.7, 2.5], wall: C.orange, trim: C.tBlue, rcol: C.rOchre, roof: 'hip', rh: 3.2, doors: [[0, 0, 'sq', 3, 1.3]], chim: [[-1.2, 1]], down: 1 });
  walk([[-48, 7.3, 7.52], [-50, 7.5, 7.5]], 2.2, { col: C.tGreen, rail: C.tGreen });
  T({ x: -52.6, z: -2, r: 3, fl: [2.8, 2.7, 2.6, 2.6], wall: C.peach, trim: C.tBlue, rcol: C.rOchre, rh: 5.4, dormers: 3, chim: [[2, 1, 4]], doors: [[1.9, 'round']] });
  H({ x: -50.2, z: -4.2, y: 7.8, ry: 2.5, w: 2.5, d: 2.6, fl: [2.6], wall: C.peach, trim: C.tBlue, rcol: C.rOchre, roof: 'gablez', rh: 2.6, down: 0 });
  // orange terraces and stairs down to the market
  T({ x: -46.8, z: -8, r: 3.6, fl: [3.4], wall: C.pale, trim: C.tRed, deck: C.tRed, gaps: [[0.05, 0.75], [2.7, 3.35]], doors: [[2, 'round', 0, 1.7]] });
  at(-46, 3.45, -5.1); k.stairs([0, 0, 0], [1.9, 4.15, 3.3], 1.5, { rail: C.tBlue }); at(-45.4, 0, -16.9); k.stairs([0, 0, 0], [-0.6, 3.45, 5.3], 1.5, { rail: C.tBlue });
  H({ x: -41.1, z: -6.2, ry: N, w: 4, d: 4.6, fl: [2.7, 2.6, 2.5], wall: C.pale, trim: C.tRed, rcol: C.rOrange, roof: 'hip', rh: 2.6, doors: [[0, 0.5, 'arch']], dorm: [[0, 0, 0.3]], chim: [[1, 1]] });
  at(-41.1, 0, -6.2, N); k.line([-1.9, 5, 2.5], [1.9, 5, 2.5], { sag: 0.2 });

  // ================= market square =================
  H({ x: -52, z: -13.6, ry: E, w: 6.4, d: 5, fl: [3.2], wall: C.pale, trim: C.tRed, rcol: C.rOrange, roof: 'hip', rh: 3.2, win: 'arch', doors: [[0, 1, 'arch']], dorm: [[0, -1.3, 0.25], [0, 0.2, 0.25], [0, 1.7, 0.25]], chim: [[2, -0.6]] });
  H({ x: -54, z: -22, ry: E, w: 8, d: 5, fl: [2.9], wall: C.pale, trim: C.tRed, roof: 'deck', doors: [[0, -1, 'round'], [0, 2.4]] });
  at(-54.5, 5.9, -20.4, E); k.deck(0, 0, 0, 4.2, 3.6, C.tRed, { posts: 2.9 });
  H({ x: -54.4, z: -28.4, ry: E, w: 4.6, d: 4.6, fl: [2.8, 2], wall: C.pale, trim: C.tRed, rcol: C.rOrange, roof: 'hip', rh: 2.8 });
  T({ x: -56.6, z: -25, r: 1.7, fl: [3, 3, 2.7], wall: C.pale, trim: C.tRed, rcol: C.rOrange, rh: 4, flag: 1, chim: [[1.1, 1.2, 2.6]] });
  const pp = { trim: C.tPink, wall: C.green };
  H({ ...pp, x: -49.6, z: -33, w: 8.2, d: 6, fl: [3], roof: 'deck', gaps: [[2, 2.2, 3.9]], doors: [[0, 1]] });
  T({ ...pp, x: -43.4, z: -32.8, r: 2.8, fl: [3, 2.5], rcol: C.rPurple, rh: 5.2, dormers: 4, chim: [[1.6, -1.4, 4]], doors: [[0, 'sq']] });
  H({ x: -38.2, z: -32.2, w: 5, d: 5, fl: [2.9], stone: true, wall: C.stone, trim: C.tBrown, noTrim: true, rcol: C.rBrown, roof: 'hip', rh: 4, doors: [[0, 0, 'round', 0, 1.7, 2.3], [2, 0, 'round']], dorm: [[0, -1.3, 0.14], [0, 0, 0.14], [0, 1.3, 0.14], [0, -0.7, 0.45], [0, 0.7, 0.45]], chim: [[-1.2, 0.8, 4.4]] });
  H({ x: -33.4, z: -32.2, w: 4.6, d: 4.6, fl: [2.7, 1.8], wall: C.rose, trim: C.tBrown, rcol: C.rBrown, rh: 2.8, doors: [[0, 0]], dorm: [[0, 1, 0.2]] });
  T({ x: -29.9, z: -31.8, r: 1.95, fl: [2.9, 2.5], wall: C.rose, trim: C.tBrown, rcol: C.rBrown, rh: 5.6, dormers: 3, doors: [[1.1, 'round', 0, 1.35]], chim: [[-1.2, 1, 4.4]] });
  at(-38, 0, -28.9, 0); k.crate(-2.6, 0, 0.2, '#e39a3c'); k.crate(1.9, 0, 0.3, '#a9c25a'); k.crate(3.1, 0, 0.3, '#d9654c'); k.barrel(7.2, 0, 0.4); k.pumpkin(4.4, 0, 0.5, 1.3); k.pumpkin(5.1, 0, 0.8, 0.9); k.crate(-6, 0, 0.4, '#e8c65a'); k.barrel(-9.4, 0, 0.5); k.line([-9.2, 2.2, 0.4], [-5.2, 2.2, 1.1], { n: 7 });
  // pond with the heart-shaped tree
  at(-41.3, 0, -22.6); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = 2.4 + k.R() * 0.2; k.lathe(Math.sin(a) * r * 1.15, -0.1, Math.cos(a) * r, [[0.26, 0], [0.24, 0.24], [0.02, 0.34]], 5, L.plain, shade(col('#a99b94'), 0.8 + k.R() * 0.4)); k.plant('petals', Math.sin(a + 0.1) * r * 0.86, 0.05, Math.cos(a + 0.1) * r * 0.8); if (i % 5 === 0) k.plant('spike', Math.sin(a) * r * 0.9, 0, Math.cos(a) * r * 0.9, 0.9); } k.solidRound(0, 0, 2.1, 0, 0.9);

  // ================= chapel by the water, and the many-chimney manor =================
  const ch = { wall: '#a9c3cf', trim: C.tRed, win: 'arch' };
  H({ ...ch, x: -30.2, z: -42.8, w: 8.4, d: 4.6, y: 0.5, fl: [3.1], roof: 'deck', doors: [[0, -2, 'arch']], down: 2.2, winP: 0.9 });
  at(-29, 0, -40.1); for (let i = 0; i < 3; i++) { k.box(0, 0, 0.9 - i * 0.35, 9.4 - i * 0.4, 0.17 * (i + 1), 0.9, L.stone, col('#dfae86'), 'b'); k.floor(0, 0.9 - i * 0.35, 9.4, 0.9, 0.17 * (i + 1)); }
  T({ ...ch, x: -36.6, z: -42.6, r: 3.1, fl: [3, 2.9], rcol: C.rOrange, rh: 6.6, dormers: 4, flag: 1, down: 2.2, winP: 0.75 });
  T({ ...ch, x: -31.8, z: -43.6, y: 3.6, r: 1.25, fl: [2.7, 2.6], rcol: C.rOrange, rh: 4.4, down: 0 }); at(-28.2, 6.3, -42.8); k.deck(0, 0, 0, 4.8, 4.2, C.tRed, { posts: 2.7 });
  const mn = { wall: C.cream, trim: C.tNavy, rcol: C.rBlue };
  H({ ...mn, x: -48, z: -51.4, w: 7, d: 6, y: 0.5, fl: [2.8, 2.7, 2.7], rh: 6, doors: [[0, 1.6]], chim: [[-2.2, 1.4, 6.5], [-0.8, 1.5, 7], [1.6, 1.5, 6.6], [2.5, -1, 6.2]], dorm: [[0, -1.6, 0.2], [0, 1.2, 0.2], [0, 0, 0.5]] });
  T({ ...mn, x: -51.6, z: -54, r: 1.5, fl: [3, 3, 3, 3, 3, 2.8], rh: 5.2, rcol: C.rBlue, winP: 0.4 }); T({ ...mn, x: -49.5, z: -55.2, r: 1.2, fl: [3, 3, 3, 3, 2.6], rh: 4.4, winP: 0.4 });
  T({ ...mn, x: -44.2, z: -47.4, y: 0.5, r: 1.35, fl: [3, 3, 2.6], rcol: C.rGrey, rh: 3.6, doors: [], down: 2 });
  at(-45.6, 0.5, -45.6); k.deck(0, 0, 0, 9.4, 4.6, C.tNavy, { gaps: [[0, 1.5, 3.4], [3, -1, 1]], thick: 0.4 }); k.deck(-1.9, 3.2, -0.3, 4.8, 3.4, C.tBlue, { posts: 3.1, gaps: [[3, -0.8, 0.9], [1, -1.7, -0.5]] }); k.stairs([4.4, 0, 0.9], [0.5, 3.2, 0.9], 1, { rail: C.tBlue }); k.stairs([2.4, -0.5, 3.9], [2.4, 0, 2.3], 1.9, { col: '#dfc38c' });
  walk([[-52.6, -36, 3.02], [-54.8, -39.5, 3.2], [-54.4, -43.4, 3.4], [-49.7, -46, 3.7]], 2, { col: '#d9c195', layer: L.stone, rail: C.tNavy, fence: true, legs: 2.2 });

  // ================= front row facing the square =================
  H({ x: -17, z: -23.8, ry: N, w: 15, d: 5.4, fl: [3.1], wall: C.pink, trim: C.tBlue, win: 'arch', winP: 0.8, roof: 'deck', gaps: [[1, -2.5, -0.9]], doors: [[0, 5.5, 'arch', 0, 1.3, 2.2], [0, -4, 'arch', 0, 1.3, 2.2]] });
  at(-29.9, 0, -25.5); k.stairs([0, 0, 0], [5.3, 3.12, 0], 1.5, { rail: C.tBlue });
  H({ x: -13.2, z: -22.6, y: 3.1, ry: N, w: 5.4, d: 3.8, fl: [2.7, 2.2], wall: C.pink, trim: C.tBlue, win: 'arch', rcol: C.rPurple, roof: 'hip', rh: 2.6, down: 0, doors: [[0, 1, 'arch']], chim: [[-1.6, 1, 4]] });
  H({ x: -20.9, z: -20.9, ry: N, w: 5, d: 4.4, y: 2.9, fl: [2.6, 2.5], wall: C.green, trim: C.tBrown, rcol: C.rOchre, rh: 2.8, doors: [[0, 1]], dorm: [[0, -1, 0.25], [0, 1, 0.25]], chim: [[-1.8, 0.8], [-0.6, 0.9], [0.6, 0.9]] });
  H({ x: -7, z: -22.9, ry: N, w: 5, d: 6.2, fl: [2.7, 2.7], wall: C.peach, trim: C.tBlue, rcol: C.rOrange, roof: 'gablez', rh: 3.3, doors: [[0, 1.2]], chim: [[1.2, 2]], dorm: [[0, -1.2, 0.35], [2, 1, 0.35]] });
  T({ x: -1.8, z: -20.4, r: 2.8, fl: [2.8, 2.9], wall: C.pale, trim: C.tBrown, rcol: C.rGreen, rh: 4, doors: [[3.3, 'round', 0, 1.2], [1.6, 'round', 1]], win: 'arch', flag: 1, chim: [[-0.8, 2, 3.8]], dormers: 2 });
  H({ x: 2.6, z: -19.8, ry: N, w: 4.2, d: 4.2, fl: [2.85], wall: C.pale, trim: C.tBrown, roof: 'deck', dcol: '#a48a6c', win: 'arch', doors: [[0, -0.9]] }); at(2.6, 2.9, -19.8); k.barrel(-1.2, 0, 1.3);
  at(0.6, 0, -24); k.crate(0.3, 0, 0.9, '#d9654c'); k.barrel(4.6, 0, 1.3); k.barrel(-4.2, 0, 0.3);
  T({ x: -37.6, z: -15.4, r: 2.2, fl: [2.8, 2.9, 2.6], wall: C.pale, trim: C.tRed, rcol: C.rOrange, rh: 3.6, over: 0.5, flare: -0.15, dormers: 2, chim: [[1.3, -1, 3]], doors: [[2.9]], ringDeck: { y: 5.7, out: 1.7, col: C.tRed, posts: 7 } });
  H({ x: -32.2, z: -18.7, ry: N, w: 5.4, d: 4.6, fl: [3.2], stone: true, wall: C.stoneD, trim: C.tBlue, win: 'arch', rcol: C.rGrey, rh: 3.6, doors: [[0, 1.2, 'arch', 0, 1.5, 2.4]], dorm: [[0, -1.6, 0.2], [0, 0, 0.2], [0, 1.6, 0.2], [0, -0.8, 0.5], [0, 0.8, 0.5]], chim: [[-1.8, 1, 4.8, C.stoneD]] });
  H({ x: -27, z: -19.2, ry: N, w: 4.6, d: 4.8, fl: [2.7, 2.5], wall: C.peach, trim: C.tBlue, rcol: C.rOrange, rh: 3, roof: 'hip', doors: [[0, -0.9]], dorm: [[0, 0, 0.3]], chim: [[1.2, 1]] });

  // ================= upper lane =================
  H({ x: -36, z: -6.3, ry: N, w: 5.6, d: 5.4, y: 1.4, down: 2, fl: [3, 2.8], wall: C.pale, trim: C.tBlue, win: 'arch', rcol: C.rBrown, roof: 'hip', rh: 5.4, doors: [[0, 1.3, 'arch']], dorm: [[0, 0, 0.25]], chim: [[1.6, 1, 5]] });
  T({ x: -29.3, z: -9.9, y: 4.3, r: 3.5, down: 2, fl: [3, 3, 2.7], wall: C.green, trim: C.tGreen, win: 'arch', deck: C.tGreen, doors: [[2.8, 'arch']], chim: [] });
  H({ x: -23.2, z: -10.4, ry: N, y: 4.5, down: 2, w: 5.2, d: 4.6, fl: [2.9, 2.8, 2.6], wall: C.green, trim: C.tGreen, win: 'arch', rcol: C.rBrown, rh: 2.8, doors: [[0, 1, 'arch']], chim: [[1.6, 1]] });
  H({ x: -18.2, z: -12.4, ry: N, y: 4.6, down: 2, w: 4.4, d: 4.8, fl: [3, 2.9], wall: C.pink, trim: C.tTan, win: 'arch', winP: 0.95, rcol: C.rBrown, roof: 'gablez', rh: 3.6, chim: [[1.3, 1.2]] });
  T({ x: -12.4, z: -12.9, y: 4.7, down: 2, r: 3, fl: [3, 2.8, 2.5], wall: C.pale, trim: C.tBlue, rcol: C.rBrown, rh: 5, dormers: 3, chim: [[1.6, 1.4, 4.4], [-1.6, 1.4, 4.4]], doors: [[3.3, 'sq']] });
  H({ x: -7.3, z: -11, ry: 2.9, y: 6, down: 2.6, w: 4.8, d: 4.2, fl: [2.7, 2.5], wall: C.blue, trim: C.tBlue, rcol: C.rBrown, rh: 2.9, doors: [[0, -1]], chim: [[1.4, 0.6]], dorm: [[2, 0, 0.25]] });
  T({ x: 1.6, z: -10.8, y: 4.4, down: 4.4, r: 1.5, fl: [2.8, 2.4], wall: C.pink, trim: C.tBrown, rcol: C.rBrown, rh: 4.8, chim: [[-1.1, -1, 3.2]], flag: 1 });
  k.lampPost(-34.9, 4.4, -12.6, 0.4); k.lampPost(-24.4, 4.7, -14.6, 1.4); k.lampPost(-5.5, 4.8, -15.4, 0.6);

  // ================= plaza =================
  const pk = 2.28; H({ x: 6.8, z: -9.6, ry: pk, w: 7, d: 6, fl: [2.9], wall: C.pink, trim: C.tBrown, roof: 'deck', dcol: '#a48a6c', doors: [[0, -1.6], [0, 1.9]] });
  H({ x: 6.1, z: -9, ry: pk, y: 2.92, w: 4.8, d: 3.9, fl: [2.5], wall: C.pink, trim: C.tBrown, rcol: C.rBrown, rh: 2.8, down: 0, doors: [[0, 0]], dorm: [[0, 0, 0.3]], chim: [[1.6, -0.7]] });
  H({ x: 4.3, z: -2, ry: 1.9, y: 0.3, w: 6, d: 5.4, fl: [3, 2.9], wall: C.blue, stone: 0, trim: C.tBlue, rcol: C.rBlue, roof: 'hip', rh: 3.8, doors: [[0, 1]], chim: [[1, -1.2, 4.2]] });
  T({ x: 9.3, z: -2, r: 2.6, fl: [3.1], stone: true, wall: C.stone, trim: C.tBlue, deck: C.tBlue, doors: [[1.5, 'round']] });
  H({ x: 7.4, z: 2.7, ry: 1.05, w: 5, d: 5, fl: [3.2, 2.7], stone: 0, wall: C.blue, trim: C.tBlue, roof: 'deck', dcol: C.tBlue, doors: [[0, 1]], chim: [[-2, -2, 1.9]] });
  at(15, 0, -11.6, 0.5); for (let i = 0; i < 4; i++) { const s = 5 - i * 0.8; k.box(0, 0.19 * i, 0, s, 0.19, s, L.stone, shade(col('#ead2a4'), 0.94 + i * 0.03), 'b'); k.floor(0, 0, s, s, 0.19 * (i + 1)); } k.box(0, 0.76, 0, 2.3, 0.03, 2.3, L.stone, col('#8fa3bb'), 'b');
  T({ x: 15, z: -11.6, y: 0.78, r: 0.95, fl: [2.5, 2.4, 2.1], wall: '#a9c3e0', trim: C.tBlue, crown: true, win: 'arch', winP: 0.6, down: 0, doors: [[0.5, 'arch', 0, 0.75]] });

  // gate-tower bridge
  const gt = (x, z, ry) => { H({ x, z, ry, w: 2.3, d: 2.3, fl: [2.6, 2.9], bay: 2.3, winP: 0, wall: C.peach, trim: C.tBlue, rcol: C.rOrange, roof: 'hip', rh: 3.4, ridge: 0.5, over: 0.28 }); for (const s of [0, 1]) { at(x, 0, z, ry + s * PI); k.banner(0, 4.6, 1.2); } at(x, 8.6, z, ry); k.box(0, 0, 0, 0.07, 1.9, 0.07, L.plain, col('#8d6b55'), 'b'); k.flags.push([x, 10.1, z, 1.2]); };
  gt(9.1, -26.1, 2.75); gt(13.7, -24.2, 2.75); gt(14.5, -38.9, -0.39); gt(19.1, -37, -0.39);
  walk([[11, -24.4, 0.2], [11.7, -26, 0.35], [16.2, -37, 0.35], [16.9, -38.7, 0.2]], 2.9, { rail: C.tBlue, legs: 3.6, thick: 0.45 });
  at(0, 0, 0); k.line([10.2, 4.4, -25.3], [12.6, 4.4, -24.3], { flags: 1, sag: 0.3 }); k.line([15.6, 4.4, -38.8], [18, 4.4, -37.8], { flags: 1, sag: 0.3 });

  // blue terrace and green-deck house on the water
  const bl = { trim: C.tBlue, win: 'arch', down: 2.4 };
  at(29, 0.5, -20); k.deckRound(0, 0, 0, 5.4, C.tBlue, { skirt: 2.2, thick: 0.4, gaps: [[3.9, 5.4]] });
  T({ ...bl, x: 25.4, z: -21.6, r: 2.7, fl: [3, 2.9, 2.6], stone: true, wall: C.stoneD, rcol: C.rBlue, rh: 5, dormers: 4, flag: 1.2, doors: [[1.1, 'arch'], [-1.2, 'arch']] });
  H({ ...bl, x: 27.8, z: -17.2, ry: 0.35, w: 5.6, d: 4, fl: [3], stone: true, wall: C.stoneD, roof: 'deck', doors: [[2, 1, 'arch'], [3, 0, 'arch']] });
  H({ ...bl, x: 31, z: -13.6, ry: 0.2, w: 4.4, d: 4.4, fl: [3, 2.9], wall: C.pale, rcol: C.rBrown, roof: 'hip', rh: 3.4, winP: 0.9 });
  at(23.6, 0.45, -15.6, 0.35); k.deck(0, 0, 0, 4.6, 5.4, C.tNavy, { gaps: [[3, -1.3, 1.3]], thick: 0.4 }); k.pot(1.6, 0, -2.1, 1.1);
  const og = { wall: C.orange, trim: C.tGreen, down: 2.4 };
  H({ ...og, x: 31, z: -7.2, ry: E, w: 6.8, d: 4.6, fl: [2.9, 2.8], roof: 'deck', dcol: C.tGreen, doors: [[2, -2]] });
  T({ ...og, x: 27.4, z: -6.8, r: 2.5, fl: [3], deck: C.tGreen, doors: [[-1.3, 'round']], down: 1.4 }); T({ ...og, x: 33.2, z: -3.6, y: 2.4, r: 1.15, fl: [2.8, 2.6], rcol: C.rGreen, rh: 4.8, down: 0 });
  at(0, 0, 0); k.line([34, 2, -3.6], [38.6, 2, -5.2], { sag: 0.5 });

  // ================= main street, castle side =================
  const tt = { trim: C.tTan };
  T({ ...tt, x: 11.6, z: 6.7, r: 2.9, fl: [3, 2.9, 2.6], stone: true, wall: C.stone, trim: undefined, rcol: C.rOrange, rh: 4.8, flag: 1, doors: [[1.5, 'round']] });
  H({ ...tt, x: 11, z: 12.6, ry: E, w: 7, d: 4.8, fl: [2.9, 2.7], wall: C.rose, rcol: C.rBrown, rh: 3.2, doors: [[0, -2], [0, 1.2, 'sq', 1]], chim: [[2.4, -0.8]], dorm: [[0, -1.2, 0.3], [0, 1.4, 0.3]] });
  at(14.2, 2.95, 12.4, E); k.deck(0, 0, 0, 7.4, 1.6, C.tTan, { open: [2] }); for (let i = 0; i < 5; i++) k.beam([-3.2 + i * 1.6, -1.1, -0.7], [-3.2 + i * 1.6, -0.3, 0.6], 0.16, 0.2, col(C.tTan));
  H({ ...tt, x: 5.2, z: 13.6, ry: E, y: 4.6, down: 4, w: 5, d: 4.4, fl: [2.7, 2.3], wall: '#b28f78', rcol: C.rRust, roof: 'hip', rh: 2.5, chim: [[1.6, -1]] });
  H({ ...tt, x: 10, z: 19, ry: E, w: 4.6, d: 4.4, y: 0.9, down: 1.4, fl: [3, 2.7], wall: C.teal, rcol: C.rGrey, roof: 'hip', rh: 3.4, doors: [[0, 0, 'round', 0, 1.7, 2.3], [0, 0.4, 'sq', 1]], dorm: [[0, 0, 0.3]], chim: [[-1.4, -1]] });
  at(12.9, 3.95, 19); k.deckRound(0, 0, 0, 1.75, C.tTan, { gaps: [[4.2, 5.2]], thick: 0.5 }); for (const s of [-1, 1]) k.post(0.7, -0.5, s * 1.1, 3.5, C.tTan); at(15, 0, 19, 0); k.stairs([0, 0, 0], [-2.6, 0.95, 0], 1.9, { rail: C.tTan, sides: [-1, 1] }); k.floor(-2.9, 0, 1, 2, 0.95);
  T({ ...tt, x: 6, z: 22.6, y: 2.6, down: 3, r: 2.2, fl: [2.8, 2.7, 2.4], wall: C.deep, rcol: C.rOrange, rh: 3.4, chim: [[1.3, 1, 3]] });
  H({ ...tt, x: 8.4, z: 25.8, ry: 1.35, w: 5.2, d: 5, fl: [2.6, 2.6, 2.2], wall: C.deep, rcol: C.rOrange, roof: 'hip', rh: 3, doors: [[0, -1.9, 'round']], chim: [[-1.4, 1]], dorm: [[0, 0, 0.3]] });
  T({ ...tt, x: 11.4, z: 26, y: 2.5, down: 0, r: 2.6, fl: [2.5], wall: C.deep, deck: C.tTan, gaps: [[4.1, 5.6]] }); at(11.4, 2.5, 26); k.lathe(0, -0.3, 0, [[0.01, 0], [2.7, 0], [2.7, 0.28]], 18, L.stone, col('#d9b56a')); k.post(1.7, -0.3, 0.9, 2.2, C.tTan); k.post(0.9, -0.3, -1.9, 2.2, C.tTan); at(9.6, 0, 29.3); k.crate(0, 0, 0); k.pumpkin(0, 0.5, 0, 1.2);
  H({ ...tt, x: 5.2, z: 31, ry: 0.85, w: 5, d: 4.8, fl: [2.9, 2.7], wall: C.rose, rcol: C.rPurple, rh: 3.2, doors: [[0, -0.9, 'round', 0, 1.5, 2.3]], dorm: [[0, 1, 0.3]], chim: [[1.6, -1]] });
  H({ ...tt, x: 0.2, z: 37.2, ry: 0.95, w: 9, d: 5.4, fl: [2.9], wall: C.stoneD, rcol: C.rBlue, roof: 'deck', dcol: C.tTan, doors: [[0, 2.6, 'round', 0, 1.2, 2.1]], winP: 0.7 });
  H({ ...tt, x: 1.3, z: 34, ry: 0.95, y: 2.92, down: 0, w: 4.2, d: 3, fl: [2.5], wall: C.teal, rcol: C.rBlue, rh: 2.6, doors: [[0, 0]] }); T({ x: -2, z: 38.5, y: 2.92, down: 0, r: 2, fl: [2.6, 1.6], wall: C.orange, trim: C.tGreen, rcol: C.rGreen, rh: 4, flag: 1, dormers: 2 });
  T({ x: -4.6, z: 34.4, r: 2.2, fl: [3, 3, 2.8], wall: C.teal, trim: C.tTan, rcol: C.rOrange, rh: 3.6, chim: [[1.3, -1, 3]] });

  // ================= main street, water side =================
  H({ x: 23.6, z: 6.6, ry: -1.42, w: 6, d: 4.8, fl: [3], wall: C.blue, trim: C.tBlue, win: 'arch', winP: 0.85, rcol: C.rBrown, roof: 'hip', rh: 3.6, doors: [[0, 0.6, 'arch']], dorm: [[0, 0, 0.3]], chim: [[2, -1]], down: 1.6 });
  at(27.6, 0.3, 7.4); k.deckRound(0, 0, 0, 3.4, C.tBlue, { skirt: 2, thick: 0.3, gaps: [[3.9, 5.5]] });
  H({ x: 22.4, z: 17.8, ry: -1.5, w: 5, d: 4.8, fl: [2.7, 2.5], wall: C.cream, trim: C.tBrown, noTrim: true, rcol: C.rOrange, roof: 'hip', rh: 3.2, doors: [[0, 0.8]], dorm: [[0, -1, 0.25], [0, 1, 0.25]], chim: [[-1.4, -1, 4.4], [1.2, -1.4, 4.4]], down: 1.6 });
  T({ x: 24.6, z: 19, r: 1.9, fl: [2.7, 2], wall: C.cream, rcol: C.rOrange, rh: 2.2, down: 1.8, band: false });
  at(23, 0.3, 13.4); k.deck(0, 0, 0, 3.6, 3.2, C.tTan, { gaps: [[3, -1, 1]] }); at(23, 0.3, 22.4); k.deck(0, 0, 0, 3.8, 3.2, C.tTan, { gaps: [[3, -1, 1]] });
  covered([26.2, -0.1], [39.2, 2.5], 3.4, 0.35, { deck: C.tTan, post: C.tTan, roof: C.rOrange, rh: 1.7, h: 2.9 }); walk([[24.6, -0.4, 0.02], [26.4, -0.05, 0.36]], 2.6, { col: '#dcc39a', layer: L.stone }); walk([[39, 2.46, 0.36], [40.9, 2.85, 0.02]], 2.6, { col: '#dcc39a', layer: L.stone });
  covered([17.8, 31], [29, 34.9], 3.8, 0.35, { deck: C.tTan, post: C.tTan, roof: C.rGreen, rh: 2.1, h: 2.9 }); walk([[16, 30.4, 0.02], [18, 31.07, 0.36]], 2.8, { col: '#dcc39a', layer: L.stone, rail: C.tTan, fence: true }); walk([[28.8, 34.83, 0.36], [30.8, 35.5, 0.02]], 2.8, { col: '#dcc39a', layer: L.stone, rail: C.tTan, fence: true });
  for (const [x, z, r] of [[15.9, 28.8, 0.4], [15.2, 32.2, 0.2], [31, 33.6, 3], [16.2, 14.6, 0.5], [24.3, -2.4, 0.4], [24, 1.6, 0.2], [18.9, -22.6, 2.4], [-16.8, -28.4, 0.5], [-13.2, -28, 2.6], [24, -40, 2.6], [45.4, -2, 0], [45, 14, 2.6], [5.6, 45.4, 0.4], [47, -19, 3], [-46, -27.4, 0], [-25.6, -38.4, 0.3]]) k.lampPost(x, 0, z, r);
  // cottage on its stone terrace
  at(12.6, 0.02, 41.4, -0.35); for (let i = 0; i < 3; i++) { k.box(0, 0, 0, 8 - i * 0.7, 0.17 * (i + 1), 7 - i * 0.7, L.stone, shade(col('#ecd8ae'), 1 - i * 0.02), 'b'); k.floor(0, 0, 8 - i * 0.7, 7 - i * 0.7, 0.17 * (i + 1)); }
  H({ x: 11.3, z: 41.9, ry: 1.2, y: 0.5, w: 4.8, d: 4, fl: [2.6], wall: C.cream, noTrim: true, trim: C.tBrown, rcol: C.rOrange, roof: 'hip', rh: 3, doors: [[0, 0.9]], dorm: [[0, -0.8, 0.25]], chim: [[-1, -0.9]] }); at(14.2, 0.52, 42.8); k.pot(0.4, 0, 0.5); k.crate(-0.6, 0, 1, '#e39a3c');

  // ================= east bank =================
  const gr = { wall: C.stoneD, stone: true, trim: C.tGreen, win: 'arch', rcol: C.rRust };
  H({ x: 41.6, z: -7, w: 5, d: 3.6, fl: [2.8], wall: C.orange, trim: C.tGreen, roof: 'deck', dcol: C.tGreen, doors: [[0, 0.6], [1, 0]], down: 1 });
  T({ x: 42.6, z: -8, y: 2.8, r: 1.6, fl: [2.6, 2.3], down: 0, wall: C.peach, trim: C.tGreen, rcol: C.rTeal, rh: 5, flag: 1, dormers: 2 }); T({ x: 39.7, z: -8, r: 1.15, fl: [2.8, 2.6], wall: C.orange, trim: C.tGreen, rcol: C.rTeal, rh: 4.4, down: 2, flag: 1 });
  at(41.4, 0.35, -2.9); k.deckRound(0, 0, 0, 3, C.tGreen, { gaps: [[0.7, 1.8], [2.6, 3.7]], skirt: 1, thick: 0.3 });
  H({ ...gr, x: 42, z: 9.4, ry: E, w: 4.2, d: 4.2, fl: [3.2, 3.2], roof: 'hip', rh: 3.4, doors: [[0, 0, 'arch'], [3, 0, 'arch', 1]], chim: [[1, 0, 4.2]], dorm: [[0, 0, 0.3]] });
  H({ ...gr, x: 41.4, z: 24, ry: E, w: 4.2, d: 4.2, fl: [3.2, 3.2], roof: 'hip', rh: 3.4, doors: [[0, 0, 'arch'], [1, 0, 'arch', 1]], chim: [[1, 0, 4.2]], dorm: [[0, 0, 0.3]] });
  at(41, 3.25, 16.7); k.deck(0, 0, 0, 3.4, 10.6, C.tGreen, { open: [0, 2], posts: 2.9 }); k.line([1.75, -0.2, -5], [1.75, -0.2, 5], { flags: 1, sag: 0.5 }); at(36.6, 3.25, 25.4); k.deck(0, 0, 0, 5.2, 4.2, C.tGreen, { open: [1], posts: 2.9 });
  at(37.6, 0, 24.6); for (let i = 0; i < 3; i++) { k.box(0, -1.5, 0, 8.6 - i * 0.7, 1.5 + 0.17 * (i + 1), 7.6 - i * 0.7, L.stone, col('#e5b88c'), 'b'); k.floor(0, 0, 8.6 - i * 0.7, 7.6 - i * 0.7, 0.17 * (i + 1)); } at(40.2, 0, 16.4); k.box(0, -1.5, 0, 6.4, 1.75, 11, L.stone, col('#cdb291'), 'b'); k.floor(0, 0, 6.4, 11, 0.25);
  for (const [x, z] of [[44.2, 11], [43.6, 22.4]]) { at(x, 0, z, E); k.banner(0, 5.4, 0.1, 2.2, 0.8); }
  const rd = { wall: '#c4d2d4', trim: C.tRed, down: 0.6 };
  H({ ...rd, x: 52.4, z: 24.6, ry: W, w: 8, d: 5, fl: [2.9, 2.7], rcol: C.rOrange, roof: 'hip', rh: 3.2, doors: [[0, 2.4]], dorm: [[0, -1.5, 0.3], [0, 1.5, 0.3]], chim: [[2.6, -1]] });
  T({ ...rd, x: 50, z: 29.8, r: 1.9, fl: [2.8, 2.7, 2.6], deck: C.tRed }); H({ ...rd, x: 52.6, z: 16.6, ry: W, w: 7, d: 4.6, fl: [2.8], roof: 'deck', doors: [[0, 1]] }); at(52.6, 6.1, 16.8, W); k.deck(0, 0, 0, 4.6, 4.4, C.tRed, { posts: 3.2 });
  // chapel with the round lookout
  const gc = -2.45; at(43.6, 0.02, 41.2, gc); for (let i = 0; i < 3; i++) { k.box(0, 0, 0.9, 12.4 - i * 0.7, 0.17 * (i + 1), 9.2 - i * 0.7, L.stone, col('#ecbb8c'), 'b'); k.floor(0, 0.9, 12.4 - i * 0.7, 9.2 - i * 0.7, 0.17 * (i + 1)); }
  H({ x: 44.4, z: 42.2, ry: gc, y: 0.5, w: 10.4, d: 5.4, fl: [3.3], wall: C.peach, trim: C.tGreen, win: 'arch', winP: 0.9, rcol: C.rTeal, rh: 2.2, doors: [[0, 0, 'arch', 0, 1.3, 2.4]] });
  { const x = 44.4 + Math.sin(gc) * 3.1, z = 42.2 + Math.cos(gc) * 3.1; at(x, 5.3, z); k.deckRound(0, 0, 0, 2.1, C.tGreen, { thick: 0.35 }); at(x, 5.3, z, gc); k.post(-1.1, -0.35, 0.9, 4.5, C.tGreen); k.post(1.1, -0.35, 0.9, 4.5, C.tGreen); T({ x, z, y: 5.3, down: 0, r: 1.15, fl: [1.9], wall: C.peach, trim: C.tGreen, win: 'arch', rcol: C.rTeal, rh: 1.7, dormers: 4 }); }
  H({ x: 29.4, z: 41.6, ry: 2.7, w: 5.4, d: 4.8, fl: [2.5, 2.3], wall: C.cream, noTrim: true, trim: C.tBrown, rcol: C.rRust, roof: 'gablez', rh: 2.9, doors: [[0, 0, 'sq', 0, 1.5, 2.1]], stone: 0 });
  for (let i = 0; i < 26; i++) { at(48.3 + Math.sin(i * 2.4) * 0.8, 0, 19 + i * 0.44); k.plant(i % 3 ? 'spike' : 'bush', 0, 0, 0, 0.9); }

  // covered stone bridge
  covered([34.8, -37], [45.6, -30.6], 6.6, 0.55, { deck: '#dca57c', post: '#f0c088', roof: C.rBrown, rh: 2.9, h: 3.6, stone: true, posts: 2, noRail: true }); walk([[32.6, -38.3, 0.02], [35, -36.9, 0.56]], 3, { col: '#dcc39a', layer: L.stone, rail: C.tBlue, fence: true }); walk([[45.4, -30.7, 0.56], [47.8, -29.3, 0.02]], 3, { col: '#dcc39a', layer: L.stone, rail: C.tBlue, fence: true });

  // ================= north bank =================
  const inn = { wall: C.peach, trim: C.tNavy, rcol: C.rOchre };
  H({ ...inn, x: 5.4, z: -42, ry: N, w: 9.6, d: 5.4, fl: [2.8, 2.3], rh: 3.6, y: 0.5, doors: [[0, -3]], dorm: [[0, -3, 0.25], [2, -2, 0.25], [2, 1.4, 0.25]], chim: [[1.4, -0.8, 4.8], [-0.4, -0.8, 4.8]], down: 1 });
  T({ ...inn, x: 7.6, z: -45, y: 0.5, r: 1.8, fl: [2.7, 2.6], rh: 4.8, flag: 1, doors: [[3.1, 'sq']] }); at(8.4, 0.02, -46.2); for (let i = 0; i < 3; i++) { k.box(0, 0, 0, 6.4 - i * 0.7, 0.17 * (i + 1), 4.4 - i * 0.7, L.stone, col('#e9ab82'), 'b'); k.floor(0, 0, 6.4 - i * 0.7, 4.4 - i * 0.7, 0.17 * (i + 1)); }
  at(5.4, 0.45, -37.2); k.deck(0, 0, 0, 11, 4.2, C.tNavy, { thick: 0.5, gaps: [[3, -1, 1.2]], open: [] }); k.crate(-2, 0, 1.3, '#e39a3c'); k.crate(1, 0, 1.3, '#a9c25a');
  H({ x: -14.8, z: -44.8, ry: N, y: 0.5, w: 8.4, d: 6.4, fl: [2.8, 1.4], wall: C.peach, trim: C.tBlue, win: 'arch', rcol: C.rOchre, roof: 'gablez', rh: 3.8, doors: [[0, 2.4, 'arch', 0, 1.1, 2.2], [2, 0, 'arch', 0, 1.3, 2.2]], winP: 0.85, down: 1 });
  at(-14.8, 0.02, -49); for (let i = 0; i < 3; i++) { k.box(0, 0, 0, 9 - i * 0.7, 0.17 * (i + 1), 2.6 - i * 0.6, L.stone, col('#ecb088'), 'b'); k.floor(0, 0, 9 - i * 0.7, 2.6 - i * 0.6, 0.17 * (i + 1)); } at(-20.6, 3.35, -45.6); k.deck(0, 0, 0, 3.4, 5, C.tBlue, { posts: 3.2 });
  at(-14.8, 0.45, -39.9); k.deck(0, 0, 0, 10, 3.6, C.tBlue, { gaps: [[0, -1.2, 1.2], [3, -0.9, 0.9]], thick: 0.45 }); walk([[-14.8, -38.2, 0.46], [-15.2, -30.2, 0.4], [-15.3, -28.9, 0.02]], 2.3, { rail: C.tBlue, legs: 3, thick: 0.4 }); walk([[-19.7, -39.9, 0.46], [-23, -44, 0.3], [-24.6, -51, 0.05]], 1.8, { rail: C.tBlue, fence: true, legs: 3 });
  H({ ...mn, x: 15.6, z: -57.6, w: 8.6, d: 5.4, y: 0.5, fl: [2.9, 2.7], rh: 4.4, doors: [[0, 0.6], [0, 0.4, 'sq', 1]], dorm: [[0, -3, 0.25], [0, 3, 0.25]], chim: [[-3.4, 0, 5.4], [-2.4, 0, 5.4], [2.6, -0.4, 5.4]], ledges: [q => q.gable(0.4, 5.6, 1.4, 4, 3, 3.4, C.rBlue, { ry: E, wall: C.cream, trim: C.tNavy })] });
  at(16, 3.4, -53.6); k.deckRound(0, 0, 0, 2.3, C.tNavy, { gaps: [[2.3, 4]], thick: 0.4 }); k.post(-1.3, -0.4, 1, 2.6, C.tNavy); k.post(1.3, -0.4, 1, 2.6, C.tNavy);
  at(15, 0.02, -53.8); for (let i = 0; i < 3; i++) { k.box(0, 0, 0, 12 - i * 0.7, 0.17 * (i + 1), 5 - i * 0.7, L.stone, col('#d3b094'), 'b'); k.floor(0, 0, 12 - i * 0.7, 5 - i * 0.7, 0.17 * (i + 1)); }
  T({ ...mn, x: 22, z: -56.6, r: 2.3, fl: [2.9, 2.8, 2.6], rh: 4, flag: 1, doors: [[0, 'sq']] });
  T({ ...mn, x: 3.4, z: -59, r: 1.5, fl: [3, 3, 3, 2.6], rh: 4.4, flag: 1, dormers: 2, win: 'arch' }); T({ ...mn, x: 8.2, z: -59.4, r: 1.6, fl: [3, 3, 3, 3], rh: 4.6, flag: 1, dormers: 2, win: 'arch' }); H({ ...mn, x: 5.6, z: -57.8, w: 5.4, d: 3, fl: [3], win: 'arch', roof: 'deck', dcol: C.tNavy, doors: [[0, 0, 'round', 0, 1.6, 2.2]] }); at(5.8, 6, -59.2); k.deck(0, 0, 0, 3.4, 1.3, C.tNavy, { open: [1, 3] }); k.line([-1.2, 2.6, 0.6], [1.2, 2.6, 0.6], { flags: 1 });
  const rb = { wall: C.deep, trim: C.tRed };
  H({ ...rb, x: 29.6, z: -56.6, w: 6.4, d: 5, y: 0.55, fl: [2.9, 2.7], rcol: C.rRust, roof: 'gablez', rh: 2, doors: [[0, -1.6], [0, 0, 'sq', 1]], chim: [[-1.4, 1, 3.4], [1.4, 1, 3.4]] }); at(29.6, 3.5, -53.6); k.deck(0, 0, 0, 4, 1.4, C.tRed, { open: [2] });
  T({ ...rb, x: 34.6, z: -55.2, y: 0.55, r: 2.8, fl: [2.9], deck: C.tRed, down: 2.4 }); at(31.4, 0.55, -51.4); k.deckRound(0, 0, 0, 4.6, '#b9776a', { gaps: [[4.3, 6.28], [2.6, 3.9]], thick: 0.3, rail: C.tRed, skirt: 1 }); for (let i = 1; i < 3; i++) { k.floorRound(0, 0, 4.6 + i * 0.4, -0.18 * i); k.lathe(0, -0.6, 0, [[4.6 + i * 0.4, 0], [4.6 + i * 0.4, 0.6 - 0.18 * i], [4.4, 0.6 - 0.18 * i]], 30, L.stone, col('#e3c88f')); }

  // ================= harbour under the cliff =================
  const hb = { wall: C.cream, trim: C.tNavy, rcol: C.rBlue, down: 2.4 };
  at(-46.6, 0.4, 35); k.deckRound(0, 0, 0, 4.8, C.tNavy, { skirt: 2.2, wall: C.cream, gaps: [[3.1, 4.1], [0.8, 2.3], [-0.35, 0.3]], thick: 0.4 }); k.deck(4.6, 0, 1.4, 6.5, 4.2, C.tNavy, { noRail: true, thick: 0.4 }); walk([[-48.6, 29.3, 0.36], [-47.6, 31, 0.42]], 2.2, { col: '#dcc39a', layer: L.stone });
  H({ ...hb, x: -41.9, z: 31.4, y: 0.4, ry: -0.7, w: 5, d: 4.2, fl: [2.8, 2.5], roof: 'gable', rh: 3.4, doors: [[0, -1]], dorm: [[0, -1, 0.25], [0, 1, 0.25]] }); T({ ...hb, x: -38, z: 35.4, y: 0.4, r: 2.7, fl: [2.7], deck: C.tNavy, doors: [[-1.1, 'sq']] });
  H({ ...hb, x: -32.6, z: 37, y: 0.4, ry: -0.35, w: 5.6, d: 5, fl: [2.8], stone: 0, roof: 'deck', dcol: C.tNavy, doors: [[0, -1.6]] }); H({ ...hb, x: -32.2, z: 36.2, y: 3.25, ry: -0.35, w: 4, d: 3, down: 0, fl: [2.3], rh: 2.8, doors: [[0, 1]], dorm: [[0, -0.8, 0.25]] });
  T({ ...hb, x: -52.4, z: 37.4, y: 0.4, r: 2.2, fl: [2.7, 2.6, 2.5], rh: 4.6, doors: [[1.6, 'sq']] }); H({ ...hb, x: -52, z: 32, y: 0.4, ry: E, w: 4, d: 3.6, fl: [2.6, 1.6], rcol: C.rGrey, roof: 'hip', rh: 2.4, doors: [[0, 0]] });
  at(0, 0, 0); k.line([-50.3, 3.6, 36.8], [-40.6, 3, 35.2], { sag: 0.7 }); walk([[-46.8, 39.6, 0.42], [-47, 44.6, 0.7], [-47, 49.6, 0.05]], 2, { col: '#e0b65c', rail: '#dcb060', fence: true, legs: 2.5 });
  T({ x: -11.6, z: 30.4, y: 0.9, r: 2.7, fl: [2.6, 2.4], wall: C.orange, trim: C.tGreen, rcol: C.rGreen, rh: 3.8, doors: [[-0.5, 'sq']], down: 2.4, dormers: 3 }); at(-14, 0.4, 36); k.deckRound(0, 0, 0, 3, C.tNavy, { skirt: 2, wall: C.cream, gaps: [[2.1, 3.4]], thick: 0.35 });

  // ---- stairs and fences that follow the lanes
  for (const r of LANES) r.p.slice(1).forEach((b, i) => {
    const a = r.p[i];
    if (r.stairs) { at(0, 0, 0); k.stairs([a[0], a[2] + 0.02, a[1]], [b[0], b[2] + 0.02, b[1]], r.w, { rail: r.id === 'harbour stair' ? C.tNavy : C.tTan, deep: 0.6, noFloor: true }); const q = r.w / 2; }
    if (i && r.stairs) { at(a[0], a[2], a[1]); k.lathe(0, -0.5, 0, [[r.w / 2 - 0.02, 0], [r.w / 2 - 0.02, 0.49], [0.01, 0.5]], 14, L.stone, col('#dcc69a')); }
  });
}
