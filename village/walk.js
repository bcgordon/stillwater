// Where your feet go: floors, slopes, and things you bump into.
import { ground } from './land.js';
const CELL = 4, STEP = 0.62, BODY = 0.27;
export class Walker {
  constructor(solids, floors) {
    this.s = new Map(); this.f = new Map();
    const put = (map, o) => { const r = o.r ?? Math.hypot(o.hx, o.hz), e = r + 0.5; for (let i = Math.floor((o.x - e) / CELL); i <= Math.floor((o.x + e) / CELL); i++) for (let j = Math.floor((o.z - e) / CELL); j <= Math.floor((o.z + e) / CELL); j++) { const k = i * 4096 + j; if (!map.has(k)) map.set(k, []); map.get(k).push(o); } };
    solids.forEach(o => put(this.s, o)); floors.forEach(o => put(this.f, o));
  }
  near(map, x, z) { return map.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []; }
  // the height you would stand at, coming from height y
  floorAt(x, z, y) {
    const g = ground(x, z); let best = g, real = false;
    for (const f of this.near(this.f, x, z)) {
      let h; const dx = x - f.x, dz = z - f.z;
      if (f.r !== undefined) { if (dx * dx + dz * dz > f.r * f.r) continue; h = f.y0; }
      else { const c = Math.cos(f.ry), s = Math.sin(f.ry), u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) > f.hx || Math.abs(v) > f.hz) continue; h = f.y0 + (f.y1 - f.y0) * (u / f.hx + 1) / 2; }
      if (h <= y + STEP && h > best) { best = h; real = true; }
    }
    return { y: best, real, g };
  }
  blocked(x, z, y) { const q = this.push(x, z, y); return Math.hypot(q[0] - x, q[1] - z) > 0.12; }
  push(x, z, y) {
    for (let n = 0; n < 3; n++) { let moved = false;
      for (const s of this.near(this.s, x, z)) {
        if (y + 0.5 > s.y1 || y + 1.55 < s.y0) continue; const dx = x - s.x, dz = z - s.z;
        if (s.r !== undefined) { const d = Math.hypot(dx, dz), m = s.r + BODY; if (d < m) { const k = d > 1e-3 ? m / d : 1; x = s.x + dx * k; z = s.z + dz * k; moved = true; } }
        else { const c = Math.cos(s.ry), q = Math.sin(s.ry), u = dx * c - dz * q, v = dx * q + dz * c, a = s.hx + BODY - Math.abs(u), b = s.hz + BODY - Math.abs(v); if (a > 0 && b > 0) { let U = u, V = v; if (a < b) U = Math.sign(u || 1) * (s.hx + BODY); else V = Math.sign(v || 1) * (s.hz + BODY); x = s.x + U * c + V * q; z = s.z - U * q + V * c; moved = true; } }
      }
      if (!moved) break; }
    return [x, z];
  }
  ok(x, z, y, fx, fz) { // may you stand here, having come from fx, fz?
    const f = this.floorAt(x, z, y); if (Math.hypot(x, z) > 92) return null;
    if (!f.real) { if (f.y < -0.62) return null; const d = Math.hypot(x - fx, z - fz) || 1e-3, ux = (x - fx) / d, uz = (z - fz) / d; if (ground(x + ux * 0.35, z + uz * 0.35) - f.y > 0.5 || f.y - y > STEP) return null; }
    if (y - f.y > 1.3) return null; return f;
  }
  step(p, dx, dz) { // p = {x, y, z}; slides along walls and edges
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)); dx /= n; dz /= n;
    for (let i = 0; i < n; i++) for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) {
      if (!a && !b) continue; const [x, z] = this.push(p.x + a, p.z + b, p.y); if (Math.hypot(x - p.x, z - p.z) < 1e-4) continue;
      const f = this.ok(x, z, p.y, p.x, p.z); if (f && !this.blocked(x, z, f.y)) { p.x = x; p.z = z; p.y = f.y; break; }
    }
  }
}
