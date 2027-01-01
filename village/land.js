// The shape of the land: castle hill, lanes, canal, meadows. Metres, north is -z.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// castle corner towers, clockwise from the north one
export const KEEP = { N: [-12.4, -4.1], E: [-3.6, 5.8], SE: [-9, 18], S: [-23.2, 33.7], SW: [-33, 27.7], W: [-42, 18.6], NW: [-26.6, 2.9] };
const hill = Object.values(KEEP);
const shelf = [[-48, -1.5], [-36, -3.5], [-27, 2], [-41, 16.5], [-46, 15], [-51, 13], [-50, 4]];

// centre line with half width
const canal = [[-41, -46.6, 2.4], [-36, -48.2, 3.2], [-29, -48.4, 3.4], [-23.5, -42, 3.8], [-16, -34.6, 4.1], [-6, -33.3, 3.4], [4, -32.2, 3.6], [14, -30.6, 5], [26, -29, 6], [35, -25, 6.6], [36.3, -16, 6], [33.8, -7, 5.4], [32.6, 2, 5.4], [30.2, 11, 5], [28, 20, 5], [24.5, 29, 4.8], [21, 38, 4.5], [19, 48, 4.3], [16, 60, 5], [10, 76, 6]];
const pond = [[36, -27, 5], [40, -35, 5], [42.5, -48, 5.5], [43, -56, 4]];
const harbour = [[-68, 46, 4], [-56, 45, 3.6], [-44, 43.6, 4.4], [-30, 44.4, 3.8], [-19, 41.5, 4.2], [-13.5, 37.6, 3.4]];
const waters = [canal, pond, harbour];

// walkable lanes: points [x, z, height], width, kind of paving
export const LANES = [
  { id: 'upper', w: 2.2, p: [[-34.3, -11, 4.4], [-32.4, -13.7, 4.5], [-28.5, -14.9, 4.6], [-21, -16.4, 4.7], [-13, -18.1, 4.8], [-7, -17.5, 4.8], [-3.6, -16, 4.8], [-1, -15.2, 4.6]] },
  { id: 'market stair', w: 2.3, stairs: true, p: [[-41.6, -10.5, 0], [-34.3, -11, 4.4]] },
  { id: 'plaza stair', w: 1.8, stairs: true, p: [[6.4, -16.3, 0], [-1, -15.2, 4.6]] },
  { id: 'castle stair', w: 2.8, stairs: true, p: [[-3.6, -15.8, 4.8], [-1.6, -11.4, 7.2], [-1.8, -7, 9.4], [-4, -2.9, 11.5]] },
  { id: 'gate', w: 3.2, p: [[-4, -2.9, 11.5], [-6.9, -0.6, 12], [-9, 1.6, 12]] },
  { id: 'castle walk', w: 2, p: [[-6.9, -0.6, 12], [-10, -7.2, 11.7], [-15, -7.6, 11.4], [-20, -7.1, 10.8], [-25, -5.2, 10], [-30.5, -2.6, 8.9], [-36.4, -0.3, 7.55]] },
  { id: 'harbour stair', w: 2.1, stairs: true, p: [[-47.2, 9, 7.5], [-47.9, 14, 6], [-50, 19.5, 3.4], [-50.3, 25, 1.2], [-48.8, 29.5, 0.35]] },
];
const FLAT = [
  { w: 7, p: [[16, -19], [17, -8], [17.6, 8], [17, 20], [14.6, 28], [9.4, 34.8], [5.6, 41], [3, 47]] },
  { w: 8, p: [[20, -12], [13, -20], [3, -24.5], [-10, -28.2]] },
  { w: 6.4, p: [[-10, -28.2], [-20, -30], [-29, -27], [-38, -26.5], [-47, -24]] },
  { w: 5, p: [[-47, -24], [-47, -16.5], [-43, -11]] }, { w: 5.4, p: [[-38, -26.5], [-40, -18], [-43, -11]] },
  { w: 4.6, p: [[-20, -30], [-26.5, -35.5], [-34, -37.6], [-43, -38], [-46, -38.6]] },
  { w: 2.6, p: [[3, 47], [-6, 49.3], [-20, 50.6], [-34, 50.6], [-47, 50]] },
  { w: 11, p: [[17, -45], [27, -45.6]] }, { w: 4.6, p: [[17, -45], [10, -49.8], [2, -52.4], [-8, -52.6], [-18, -53], [-30, -54.4], [-40, -53]] },
  { w: 3.4, p: [[27, -42], [33.5, -38.2]] }, { w: 3.2, p: [[47.5, -30], [50, -26], [48.8, -15], [47, -4], [46.8, 8], [46.4, 18], [45, 27], [39, 34.6], [31, 36.6]] },
  { w: 3, p: [[39, 2.6], [46.8, 4]] }, { w: 3.2, p: [[39, 34.6], [37, 42], [30, 47]] },
];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
function poly(x, z, P) { // signed distance, negative inside
  let d = 1e9, inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { d = Math.min(d, seg(x, z, P[i], P[j])[0]); if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside; }
  return inside ? -d : d;
}
export function waterDist(x, z) { // below zero means in the water
  let d = 1e9;
  for (const w of waters) for (let i = 0; i < w.length - 1; i++) { const [q, t] = seg(x, z, w[i], w[i + 1]); d = Math.min(d, q - mix(w[i][2], w[i + 1][2], t)); }
  return d + Math.sin(x * 0.9 + z * 0.4) * 0.22 + Math.sin(z * 1.3 - x * 0.5) * 0.16;
}
export function paving(x, z) { // how cobbled: 1 on a path, 0 on grass
  let c = 0;
  for (const r of FLAT) for (let i = 0; i < r.p.length - 1; i++) { const d = seg(x, z, r.p[i], r.p[i + 1])[0]; c = Math.max(c, 1 - smooth(r.w / 2 - 0.5, r.w / 2 + 0.9, d)); }
  for (const r of LANES) for (let i = 0; i < r.p.length - 1; i++) { const d = seg(x, z, r.p[i], r.p[i + 1])[0]; c = Math.max(c, 1 - smooth(r.w / 2 - 0.3, r.w / 2 + 0.5, d)); }
  return Math.max(c, 1 - smooth(-3.4, -2, poly(x, z, hill)));
}
const wob = (x, z) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + Math.sin(x * 0.043 - z * 0.061) * 1.3;
function slopes(x, z) {
  const d = poly(x, z, hill) - 2.2, dx = x + 22, dz = z - 15, l = Math.hypot(dx, dz) || 1;
  const cliff = clamp(0.5 + 2.2 * (dz / l * 0.75 - dx / l * 0.65)), east = clamp(dx / l * 1.4 - Math.abs(dz / l) * 0.3);
  const f = mix(mix(15, 10.5, east), 2.4, cliff), rag = cliff > 0.3 ? Math.sin(x * 1.1 + z * 0.7) * 0.5 + Math.sin(x * 2.3 - z * 1.9) * 0.3 : 0;
  return 12 * Math.pow(1 - clamp((d + rag) / f), mix(1.15, 0.8, cliff));
}
export function ground(x, z) {
  const R = Math.hypot(x, z * 1.05);
  let h = smooth(58, 120, R) * (wob(x, z) * 1.2 + 1.5) + smooth(110, 330, R) * (10 + wob(x * 0.35, z * 0.35) * 7);
  if (R < 90) {
    h = Math.max(h, slopes(x, z));
    const s = poly(x, z, shelf); h = Math.max(h, 7.3 * (1 - smooth(0, 2.6, s)));
    let bw = 0, bh = 0; // the nearest lane wins
    for (const r of LANES) for (let i = 0; i < r.p.length - 1; i++) { const [d, t] = seg(x, z, r.p[i], r.p[i + 1]), w = 1 - smooth(r.w / 2 + 0.25, r.w / 2 + 2, d) + (d < r.w / 2 ? (1 - d / r.w) * 0.01 : 0); if (w > bw) { bw = w; bh = mix(r.p[i][2], r.p[i + 1][2], t); } }
    h = mix(h, bh - (bw > 0.99 ? 0.03 : 0), Math.min(1, bw));
  }
  const w = waterDist(x, z); if (w < 0.7) h = Math.min(h, mix(h, -2.1, smooth(0.7, -1.3, w)));
  return h;
}
export const WATER = -0.75;
export { clamp, smooth, mix };
