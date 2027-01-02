// A screen you can press: a canvas, and a list of the parts of it that do something. From BC's Runaway Anchor VR (src/panel.js), in the village's colors.
import * as THREE from 'three';
export const INK = { navy: '#2d4a73', deep: '#1f3554', lift: '#45659a', gold: '#f0b45c', cream: '#fff8e8', soft: '#cfdaea', dark: '#40302e' };
// W, H are the drawing's own units; `sharp` is how many real pixels each one gets.
export function panel(W, H, sharp = 1) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(W * sharp), height: Math.round(H * sharp) }), g = c.getContext('2d'), map = new THREE.CanvasTexture(c), rows = []; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const F = (size, weight = 700) => { g.font = `${weight} ${size}px Grenze, Georgia, serif`; };
  const p = {
    W, H, g, map, rows,
    clear(bg = INK.navy) { rows.length = 0; g.setTransform(sharp, 0, 0, sharp, 0, 0); g.fillStyle = bg; g.fillRect(0, 0, W, H); }, done() { map.needsUpdate = true; },
    zone(x, y, w, h, go) { rows.push({ left: x / W, right: (x + w) / W, top: y / H, bottom: (y + h) / H, go }); },
    box(x, y, w, h, fill, r = 18) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); },
    // one line of text, shortened with … if it is too long
    text(s, x, y, { size = 56, weight = 700, color = INK.cream, align = 'left', max = 1e9 } = {}) { F(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; s = String(s ?? ''); if (g.measureText(s).width > max) { while (s && g.measureText(`${s}…`).width > max) s = s.slice(0, -1); s = `${s.trimEnd()}…`; } g.fillText(s, x, y); return g.measureText(s).width; },
    lines(s, x, y, max, { size = 56, weight = 400, color = INK.cream, align = 'left', gap = 1.3 } = {}) { F(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; let line = ''; for (const w of s.split(' ')) { const t = line ? `${line} ${w}` : w; if (line && g.measureText(t).width > max) { g.fillText(line, x, y); y += size * gap; line = w; } else line = t; } g.fillText(line, x, y); return y + size * gap; },
    button(label, x, y, w, h, go, { on = false, size = 56, max = w - 30 } = {}) { p.box(x, y, w, h, on ? INK.gold : INK.lift, h * .2); p.text(label, x + w / 2, y + h / 2 + size * .35, { size, color: on ? INK.dark : INK.cream, align: 'center', max }); if (go) p.zone(x, y, w, h, go); },
  };
  return p;
}
