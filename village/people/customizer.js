// Choosing how you look. One module for every building: a card on the page (mouse, touch, keyboard) and a screen for a wall (pointed at in a headset), both working the same choice.
// It knows nothing about any building or any set of avatars. What can be chosen comes from `avatars`; keeping the choice and telling others is up to whoever uses it.
//
//   const me = customizer({ avatars, renderer, look: saved, changed: look => { save(look); tellTheOthers(look); }, theme });
//   me.card(element)            fills an element on the page. me.card(element, { done }) adds a Done button
//   me.screen({ done })         { map, rows, W, H, draw() }: a texture for a wall, and the parts of it that can be pressed, as { left, right, top, bottom, go } from 0 to 1
//   me.paint(g, W, H, zone, { done })   the same drawing on a canvas of your own; zone(x, y, w, h, go) is called for each part that can be pressed
//   me.look  me.set(look)  me.pick(row, value)  me.step(row, by)  me.shuffle()  me.picture  me.onChange(f)
//
// avatars: {
//   ROWS: [{ key, name, page, of: [[value, name, color?], ...] }],   PAGES: ['Head', ...] (optional),      of can be a function of the other choices; a row with nothing to choose is not shown
//   parse(look) -> { key: value } or null,   write({ key: value }) -> look,   known(look) -> look, or '' if this set can't draw it,
//   person(look, env) -> a promise of { group, follow(pose, dt, how), dispose() },
//   change(parts, key, value) -> parts, and anybody() -> parts (both optional: for choices that depend on each other),
//   START: { key: value } (optional: what a look begins from; otherwise anybody),   frame: { from, to, fov, turn } (optional: where the picture is taken from)
// }
// A saved look from another set of avatars is not `known`, so it is quietly replaced by START or anybody.
import * as THREE from 'three';

const COLORS = { ground: '#231a14', deep: '#19120e', lift: '#443427', accent: '#e9a970', onAccent: '#231a14', text: '#f4e9d8', soft: '#c4b5a2', behind: '#5b4636', font: '"Public Sans", system-ui, sans-serif' };
const hex = c => typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c, W = 360, H = 450, PER = 5, one = list => list[Math.floor(Math.random() * list.length)][0];
let cards = 0;

export function customizer({ avatars: A, renderer, look = '', changed = () => {}, theme = {} }) {
  const C = { ...COLORS, ...theme }, picture = Object.assign(document.createElement('canvas'), { width: W, height: H }), listeners = new Set(), F = { from: [0, 1.46, -2.05], to: [0, 1.36, 0], fov: 26, turn: -.32, ...(A.frame || {}) };
  const pages = A.PAGES && A.ROWS.every(r => r.page < A.PAGES.length) ? A.PAGES.map((name, i) => ({ name, rows: A.ROWS.filter(r => r.page === i) })).flatMap(p => p.rows.length <= PER ? [p] : [...Array(Math.ceil(p.rows.length / PER))].map((_, i) => ({ name: `${p.name} ${i + 1}`, rows: p.rows.slice(i * PER, i * PER + PER) }))) : [...Array(Math.ceil(A.ROWS.length / PER))].map((_, i) => ({ name: `${i + 1}`, rows: A.ROWS.slice(i * PER, i * PER + PER) }));
  // Anybody. A row that starts with None is None most of the time.
  const of = (r, P) => typeof r.of === 'function' ? r.of(P) : r.of, anybody = () => { if (A.anybody) return A.anybody(); const P = {}; for (const r of A.ROWS) { const l = of(r, P); if (l.length) P[r.key] = one(l[0][0] === 'none' ? [...Array(l.length * 2).fill(l[0]), ...l] : l); } return P; };
  const fresh = () => A.write(A.START || anybody());
  let now = A.known(look) || A.write(anybody()), page = 0, shot = '', busy = false, waiting = 0;
  const parts = () => A.parse(now) || { ...(A.START || anybody()) }, tell = () => { for (const f of listeners) f(now); };
  function set(to, quiet) { const k = A.known(to) || fresh(); if (k === now) return; now = k; tell(); clearTimeout(waiting); waiting = setTimeout(snap, 120); if (!quiet) changed(now); }
  const me = {
    picture, pages, get look() { return now; }, get parts() { return parts(); }, set: l => set(l, true), pick: (key, value) => set(A.write(A.change ? A.change(parts(), key, value) : { ...parts(), [key]: value })),
    step(key, by) { const P = parts(), l = of(A.ROWS.find(r => r.key === key), P), i = l.findIndex(([v]) => v === P[key]); if (l.length) me.pick(key, l[(i + by + l.length) % l.length][0]); },
    shuffle: () => set(A.write(anybody())), turn(i) { page = i; tell(); }, onChange(f) { listeners.add(f); return () => listeners.delete(f); }, snap, card, screen, paint,
  };

  // ---------- a picture of you, drawn off to the side of the place you are in
  async function snap() {
    if (busy) return; busy = true;
    try { while (now !== shot) { const want = now, you = await A.person(want, null); try { if (want === now) { draw(you); shot = want; tell(); } } finally { you.dispose(); } } } catch (e) { console.warn(e); } finally { busy = false; }
  }
  function draw(you) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(F.fov, W / H, .1, 10), to = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), was = renderer.getRenderTarget(), xr = renderer.xr.enabled; scene.background = new THREE.Color(C.behind);
    you.follow({ h: [0, 1.6, 0, 0, 0, 0, 1], f: 0 }, .01, {}); you.group.rotation.y = F.turn; you.group.visible = true; scene.add(you.group); you.group.updateMatrixWorld(true); cam.position.set(...F.from); cam.lookAt(...F.to);
    const px = new Uint16Array(W * H * 4); renderer.xr.enabled = false; try { renderer.setRenderTarget(to); renderer.render(scene, cam); renderer.readRenderTargetPixels(to, 0, 0, W, H, px); } finally { renderer.setRenderTarget(was); renderer.xr.enabled = xr; to.dispose(); }
    const g = picture.getContext('2d'), out = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4; for (let k = 0; k < 3; k++) { const v = Math.min(1, Math.max(0, THREE.DataUtils.fromHalfFloat(px[b + k]))); out.data[a + k] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } out.data[a + 3] = 255; } g.putImageData(out, 0, 0);
  }

  // ---------- on a wall: your picture, and a row for each choice with an arrow on either side. Drawn on 900 by 620, and fitted to whatever it is given
  function paint(g, w, h, zone, { done } = {}) {
    if (shot !== now) snap(); const s = Math.min(w / 900, h / 620), P = parts(), box = (x, y, bw, bh, fill, r = 14) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); };
    const text = (t, x, y, size, { weight = 700, color = C.text, align = 'left', max = 1e9 } = {}) => { g.font = `${weight} ${size}px ${C.font}`; const wide = g.measureText(t).width; if (wide > max) g.font = `${weight} ${size * max / wide}px ${C.font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
    const press = (x, y, bw, bh, go) => zone(x * s, y * s, bw * s, bh * s, go), button = (t, x, y, bw, bh, go, on, size = 36) => { box(x, y, bw, bh, on ? C.accent : C.lift); text(t, x + bw / 2, y + bh / 2 + size * .35, size, { color: on ? C.onAccent : C.text, align: 'center', max: bw - 20 }); press(x, y, bw, bh, go); };
    g.save(); g.scale(s, s); g.fillStyle = C.ground; g.fillRect(0, 0, w / s, h / s);
    box(28, 28, 288, 360, C.behind); g.save(); g.beginPath(); g.roundRect(28, 28, 288, 360, 14); g.clip(); g.drawImage(picture, 28, 28, 288, 360); g.restore();
    button('Surprise me', 28, 404, 288, 86, me.shuffle, false, 38); if (done) button('Done', 28, 506, 288, 86, done, true, 42);
    const gap = 12, bw = (532 - gap * (pages.length - 1)) / pages.length; if (pages.length > 1) pages.forEach((p, i) => button(p.name, 340 + i * (bw + gap), 28, bw, 68, () => me.turn(i), i === page, 34));
    pages[page].rows.filter(r => of(r, P).length).forEach((r, i) => {
      const y = (pages.length > 1 ? 110 : 28) + i * 98, l = of(r, P), [, name, color] = l.find(([v]) => v === P[r.key]) || l[0]; box(340, y, 532, 88, C.deep); button('\u2039', 340, y, 96, 88, () => me.step(r.key, -1), false, 62); button('\u203a', 776, y, 96, 88, () => me.step(r.key, 1), false, 62);
      text(r.name, 606, y + 32, 25, { weight: 500, color: C.soft, align: 'center', max: 320 }); if (color === undefined) text(name, 606, y + 72, 36, { align: 'center', max: 320 }); else { box(466, y + 44, 280, 32, C.text, 9); box(469, y + 47, 274, 26, hex(color), 7); }
    });
    g.restore();
  }
  function screen({ done, sharp = 1 } = {}) {   // a whole screen of its own
    const c = Object.assign(document.createElement('canvas'), { width: 900 * sharp, height: 620 * sharp }), map = new THREE.CanvasTexture(c), rows = []; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const s = { map, rows, W: 900, H: 620, draw() { rows.length = 0; paint(c.getContext('2d'), c.width, c.height, (x, y, w, h, go) => rows.push({ left: x / c.width, right: (x + w) / c.width, top: y / c.height, bottom: (y + h) / c.height, go }), { done }); map.needsUpdate = true; } }; me.onChange(s.draw); s.draw(); return s;
  }

  // ---------- on the page: the same choices as buttons
  function card(at, { done } = {}) {
    const id = `look${++cards}`, make = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; }, inputs = [];
    if (!document.getElementById('look-style')) document.head.append(make('style', { id: 'look-style', textContent: STYLE }));
    at.classList.add('look-card'); for (const [k, v] of Object.entries(C)) at.style.setProperty(`--look-${k}`, v);
    const mirror = make('canvas', { width: W, height: H }), g = mirror.getContext('2d'); mirror.setAttribute('role', 'img'); mirror.setAttribute('aria-label', 'How you look');
    const again = make('button', { type: 'button', textContent: 'Surprise me', onclick: me.shuffle }), end = done && make('button', { type: 'button', className: 'look-done', textContent: 'Done', onclick: done });
    const list = make('div', { className: 'look-rows' }), kinds = P => JSON.stringify(A.ROWS.map(r => of(r, P).map(([v]) => v))); let made = ''; at.replaceChildren(make('div', { className: 'look-top' }, mirror, make('div', {}, ...(end ? [end] : []), again)), list);
    function rows(P) {   // again when what can be chosen has changed
      const held = list.contains(document.activeElement) && document.activeElement; made = kinds(P); inputs.length = 0; list.replaceChildren(...A.ROWS.filter(r => of(r, P).length).map(r => make('fieldset', {}, make('legend', { textContent: r.name }), make('div', {}, ...of(r, P).map(([v, name, color]) => {
        const input = make('input', { type: 'radio', name: `${id}-${r.key}`, value: v }), shown = make('span', { textContent: color === undefined ? name : '' }); if (color !== undefined) { input.setAttribute('aria-label', name); shown.className = 'look-swatch'; shown.title = name; shown.style.setProperty('--c', hex(color)); }
        input.addEventListener('change', () => me.pick(r.key, v)); inputs.push([input, r.key]); return make('label', {}, input, shown);
      }))))); if (held) inputs.find(([i]) => i.name === held.name && i.value === held.value)?.[0].focus({ preventScroll: true });
    }
    const show = () => { const P = parts(); if (made !== kinds(P)) rows(P); for (const [i, k] of inputs) i.checked = P[k] === i.value; g.drawImage(picture, 0, 0); }, stop = me.onChange(show); show(); snap(); return { show, remove() { stop(); at.replaceChildren(); } };
  }
  return me;
}
const STYLE = `
.look-card{color:var(--look-text);font-family:var(--look-font)}
.look-card .look-top{position:sticky;top:0;z-index:1;display:grid;grid-template-columns:128px 1fr;gap:16px;align-items:end;padding:0 0 12px;background:var(--look-ground);box-shadow:0 -24px 0 var(--look-ground)}
.look-card .look-top canvas{position:static;display:block;width:128px;height:160px;border-radius:8px;background:var(--look-behind);cursor:default;touch-action:auto}
.look-card .look-top>div{display:grid;gap:8px}
.look-card button{min-height:44px;margin:0;padding:0 16px;border:0;border-radius:6px;font:600 16px/1.2 var(--look-font);color:var(--look-text);background:var(--look-lift);cursor:pointer}
.look-card button.look-done{color:var(--look-onAccent);background:var(--look-accent)}
.look-card button:focus-visible{outline:3px solid var(--look-accent);outline-offset:2px}
.look-card fieldset{min-width:0;margin:0 0 14px;padding:0;border:0}
.look-card legend{padding:0;margin:0 0 6px;font-weight:600}
.look-card fieldset>div{display:flex;flex-wrap:wrap;gap:6px}
.look-card label{position:relative;display:block;margin:0;font-weight:500}
.look-card input[type=radio]{position:absolute;inset:0;width:100%;height:100%;min-height:0;margin:0;padding:0;opacity:0;cursor:pointer}
.look-card label span{display:grid;place-items:center;min-height:40px;padding:0 12px;border-radius:6px;background:var(--look-lift);color:var(--look-text)}
.look-card label .look-swatch{width:40px;padding:0;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff40}
.look-card input:checked+span{background:var(--look-accent);color:var(--look-onAccent)}
.look-card input:checked+.look-swatch{background:var(--c);box-shadow:inset 0 0 0 3px var(--look-ground),0 0 0 3px var(--look-accent)}
.look-card input:focus-visible+span{outline:3px solid var(--look-text);outline-offset:3px}
`;
