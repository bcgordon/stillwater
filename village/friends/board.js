// What friends.js has to show, on a wall (any panel like panel.js's) and on a page. THE SAME FILE IS IN OWN YOUR MEDIA HQ, SANTORINI CAMPUS AND THE VILLAGE.
import { names, clean } from './friends.js';

// ---------- the keyboard: numbers and letters all at once, where they are on a real one. It is the same in The Runaway Anchor, The Magic House and Micawber's (src/stand.js, src/friends.js), for a code and for your name
const KEYS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], CODE = '23456789ABCDEFGHJKMNPQRSTVWXYZ', NAME = 24, SIX = 6;   // CODE: what a code is made of. The other keys stay where they are and do nothing, so that the rest are where you look for them

// p: the panel, 900 by 620. F: friends.js. o: { ink: { soft, gold, lift, deep }, long: how long a code is, title, words, start: [label, go], join(code), name(), rename(s), look(), lonely: what it says before you have any friends, open: this is a place anybody can walk into, so there are no codes, and here() gives the people in it, whom you can ask to be friends }
export function board(p, F, o) {
  const { ink } = o, mid = p.W / 2; let mode = '', typed = '', big = true, then = null, page = 0;   // mode: code, name, pick (a friend to ask over while you are in a room) or forget. then: what you were about to do when you were asked for your name
  const go = (to, next = null) => { mode = to; then = next; typed = to === 'name' ? o.name() : ''; big = !typed || typed.endsWith(' '); page = 0; o.draw(); };
  const named = next => { if (o.name()) next(); else go('name', next); };   // nobody rings or comes without a name. It is asked for once, and remembered
  function type(k) { if (mode === 'code') typed = (typed + k).slice(0, o.long); else { if (typed.length < NAME && !(k === ' ' && (!typed || typed.endsWith(' ')))) typed += big ? k : k.toLowerCase(); big = !typed || typed.endsWith(' '); o.rename(typed); } o.draw(); }
  function keys() {
    const code = mode === 'code', ready = !code && !!o.name(), next = then, back = () => { typed = typed.slice(0, -1); if (!code) { big = !typed || typed.endsWith(' '); o.rename(typed); } o.draw(); }, all = typed.length === o.long;
    p.text(code ? 'Type the code you were given' : next ? 'First, what’s your name?' : 'What should friends call you?', 30, 62, { size: 40, weight: 900, max: 640 }); p.button(!ready ? 'Back' : next ? 'Next' : 'Done', 700, 18, 170, 68, () => { mode = ''; o.draw(); if (ready) next?.(); }, { size: 36, on: ready }); p.box(30, 98, 840, 88, ink.deep, 12);
    if (code) { const step = o.long > 8 ? 76 : 92, x0 = mid - (step * (o.long - 1) + 34) / 2; for (let i = 0; i < o.long; i++) { const x = x0 + i * step + (i >= o.long / 2 ? 34 : 0); p.box(x - 30, 170, 60, 5, i < typed.length ? ink.gold : ink.lift, 2); if (typed[i]) p.text(typed[i], x, 160, { size: 60, weight: 900, align: 'center', color: ink.gold }); } } else p.text(typed ? `${typed}${typed.length < NAME ? '|' : ''}` : 'Your name', mid, 160, { size: 54, weight: 900, align: 'center', color: typed ? ink.gold : ink.lift, max: 800 });
    KEYS.forEach((r, i) => {
      const y = 200 + i * 103, key = (label, c, n, f, q = {}) => p.button(label, 30 + c * 84.4, y, n * 84.4 - 8, 94, f, { size: label.length > 1 ? 32 : 46, max: 400, ...q });
      [...r].forEach((c, j) => { if (code && !CODE.includes(c)) p.text(c, 30 + j * 84.4 + 38, y + 63, { size: 46, align: 'center', color: ink.lift }); else key(!code && !big ? c.toLowerCase() : c, j, 1, () => type(c)); });
      if (i === 2) key('Del', 9, 1, back); if (i === 3) { if (code) key('Join', 7, 3, all ? () => { const c = typed; mode = ''; o.join(c); } : null, { size: 44, on: all }); else { key('Aa', 7, 1, () => { big = !big; o.draw(); }, { on: big, size: 38 }); key('Space', 8, 2, () => type(' ')); } }
    });
  }
  // six friends at a time, in two columns
  function some(y, press, on, all = F.all) { const pages = Math.max(1, Math.ceil(all.length / SIX)), at = (page %= pages) * SIX, called = names(all); all.slice(at, at + SIX).forEach((m, i) => { const alone = all.length === 1; p.button(called[at + i], alone ? 200 : i % 2 ? 460 : 30, y + (i >> 1) * 82, alone ? 500 : 410, 72, () => press(m), { size: 36, on }); }); return pages > 1 ? [['More friends', () => { page++; o.draw(); }]] : []; }
  const row = (y, h, all, size = 34) => { const w = (840 - 14 * (all.length - 1)) / all.length; all.forEach(([label, f, on], i) => p.button(label, 30 + i * (w + 14), y, w, h, f, { size, on: !!on })); };

  // Draws whatever has to do with friends, and says whether that was all there is to show. inside: you are in a room
  function draw(inside) {
    const k = F.knock, all = F.all, free = all.filter(m => !F.isHere(m.key)), note = F.note, small = (s, y, q = {}) => p.lines(s, mid, y, 800, { size: 32, align: 'center', color: ink.soft, ...q });
    if (inside && !o.open && ['code', 'forget'].includes(mode)) mode = ''; if (mode === 'pick' && (!inside || !free.length)) mode = '';
    if (k) { p.text(`${k.name || 'Your friend'} is at the door.`, mid, 200, { size: 56, weight: 900, align: 'center', color: ink.gold, max: 820 }); small(k.in && !inside ? 'They ask you to come over. Go to them?' : 'Let them in? They come to where you are.', 280); row(420, 130, [['Yes', () => F.yes(), true], ['Not now', () => F.no()]], 48); return true; }
    if (mode === 'code' || mode === 'name') { keys(); return true; }
    if (mode === 'pick') { p.text('Ask a friend over', 30, 76, { size: 46, weight: 900 }); p.text('If they have this place open, they hear a bell.', 30, 126, { size: 30, weight: 500, color: ink.soft, max: 840 }); const more = some(170, m => { mode = ''; named(() => F.ring(m.key)); }, true, free); row(500, 96, [['Back', () => go('')], ...more], 38); return true; }
    if (F.via && (!inside || o.open)) { p.text(`Ringing ${F.called(F.via)}`, mid, 180, { size: 56, weight: 900, align: 'center', max: 820 }); small(note, 270, { size: 36 }); p.button('Never mind', mid - 200, 440, 400, 110, () => F.stop(), { size: 44 }); return true; }
    if (mode === 'forget') { p.text('Forget a friend', 30, 76, { size: 46, weight: 900 }); p.text('They can’t ring you until you have met again.', 30, 126, { size: 30, weight: 500, color: ink.soft, max: 840 }); const more = some(170, m => { F.forget(m.key); if (!F.all.length) mode = ''; o.draw(); }, false); row(500, 96, [['Done', () => go(''), true], ...more], 38); return true; }
    if (o.open) { gathering(all, free, note); return true; } if (inside) return false;
    const line = o.note() || note; p.text(all.length ? 'Ring a friend' : o.title, 30, 66, { size: 46, weight: 900 }); let more = [];
    if (all.length) { p.text(line || 'If they have this place open, they hear a bell and can let you in.', 30, 112, { size: 29, weight: 500, color: line ? ink.gold : ink.soft, max: 840 }); more = some(136, m => named(() => F.ring(m.key)), true); }
    else { const y = p.lines(o.words, 30, 124, 830, { size: 32, color: ink.soft }); p.lines(line || 'Once you have met, you can ring each other without a code, here and in the other places.', 30, y + 16, 830, { size: 32, color: line ? ink.gold : ink.soft }); }
    row(396, 100, [[o.start[0], () => named(o.start[1]), !all.length], ['I have a code', () => named(() => go('code'))]], 42); row(510, 86, [['My look', o.look], [o.name() ? `I’m ${o.name()}` : 'Enter your name', () => go('name')], ...(all.length ? [['Forget…', () => go('forget')]] : []), ...more], 32); return true;
  }
  function gathering(all, free, note) {   // who is here, and what they are to you
    const people = o.here().slice(0, 5); let more = []; p.text('Friends', 30, 66, { size: 46, weight: 900 }); p.lines(note || (people.length || !free.length ? 'Add somebody you meet here, and you can ring each other from then on, here and in the other places.' : 'Ring a friend. If they have this place open, they hear a bell.'), 30, 112, 840, { size: 30, weight: 500, color: note ? ink.gold : ink.soft });
    people.forEach((q, i) => {
      const y = 176 + i * 64, is = F.is(q.id), b = (label, x, w, f, on) => p.button(label, x, y + 5, w, 46, f, { size: 28, on }); p.box(30, y, 840, 56, ink.lift, 12); p.text(is === 'asks' ? `${clean(q.name) || 'Someone'} wants to be friends` : clean(q.name) || 'Someone', 54, y + 39, { size: 32, max: 540 });
      if (is === 'asks') { b('Yes', 612, 120, () => F.add(q.id), true); b('No', 742, 118, () => F.ignore(q.id)); } else if (is === 'stranger') b('Add as a friend', 612, 248, () => F.add(q.id), true); else p.text({ friend: 'Friend', asked: 'Asked' }[is] || '', 846, y + 38, { size: 28, weight: 500, align: 'right', color: ink.soft });
    });
    if (!people.length) { if (free.length) more = some(190, m => named(() => F.ring(m.key)), true, free); else p.text('Nobody else is here yet.', mid, 320, { size: 36, align: 'center' }); }
    row(510, 86, [...(people.length && free.length ? [['Ring a friend', () => go('pick'), true]] : []), [o.name() ? `I’m ${o.name()}` : 'Enter your name', () => go('name')], ...(all.length ? [['Forget…', () => go('forget')]] : []), ...more], 32);
  }
  return { draw, go, get mode() { return mode; }, get typed() { return typed; } };
}

// ---------- somebody rings while you are in a headset: the same panel comes up within reach, a little below your eyes, until you have answered. Call tick() in every frame
export function doorstep(THREE, { renderer, camera, scene }, p, F) {
  const w = .52, h = w * p.H / p.W, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: p.map, toneMapped: false, fog: false })), V = new THREE.Vector3(), S = new THREE.Vector3(); m.userData = { rows: p.rows, size: [w, h] }; m.visible = false; scene.add(m); let at = null;
  return { mesh: m, w, h, rows: p.rows, tick() {
    const k = renderer.xr.isPresenting ? F.knock : null; if (!k) { m.visible = false; at = null; return; } camera.getWorldPosition(V); if (at === k && m.position.distanceTo(V) < 2) return; at = k;
    camera.getWorldDirection(S).setY(0); if (S.lengthSq() < .01) S.set(0, 0, -1); m.position.copy(V).addScaledVector(S.normalize(), .8); m.position.y -= .2; m.lookAt(V); m.visible = true; m.updateMatrixWorld(true);
  } };
}
// two soft notes, for a place with no bell of its own. Before the first press on a page a browser keeps it silent
let air = null; export function bell() { try { air ||= new AudioContext(); air.resume().catch(() => {}); const t = air.currentTime + .05; [[880, 0], [1318.5, .22], [880, 1.1], [1318.5, 1.32]].forEach(([f, d]) => { const o = air.createOscillator(), g = air.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.16, t + d + .01); g.gain.exponentialRampToValueAtTime(.0005, t + d + 1); o.connect(g).connect(air.destination); o.start(t + d); o.stop(t + d + 1.05); }); } catch { /* no sound here */ } }

// ---------- the same on a page, in an element of its own: who is at the door, whom you are ringing, and your friends. go(f): called with what to do when somebody presses a name or an answer, after checking what has to be checked first, such as your name
export function friendsOn(box, F, { go = f => f(), inside = () => false, title = 'Ring a friend you have met before:', yes = k => (k.in && !inside() ? 'Go to them' : 'Let them in'), said = k => (k.in && !inside() ? 'They ask you to come over.' : 'They come to where you are.'), here = () => [] } = {}) {
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, button = (textContent, onclick, className = '', label = '') => { const b = make('button', { type: 'button', textContent, onclick, className }); if (label) b.setAttribute('aria-label', label); return b; }, state = make('p', { className: 'fnote' }), list = make('div', { className: 'flist' }); state.setAttribute('role', 'status'); box.replaceChildren(state, list); let was = '';
  return function draw() {
    const k = F.knock, all = F.all, called = names(all), people = F.ask ? here() : [], news = people.filter(p => ['stranger', 'asked', 'asks'].includes(F.is(p.id))), key = JSON.stringify([k?.name, k?.in, F.via?.key, F.note, all.map((m, i) => [called[i], F.isHere(m.key)]), news.map(p => [p.id, p.name, F.is(p.id)]), inside()]); if (key === was) return; was = key;
    state.textContent = k ? `${k.name || 'Your friend'} is at the door. ${said(k)}` : F.note; state.hidden = !state.textContent; const held = list.contains(document.activeElement), rows = [];
    if (k) rows.push(make('div', {}, button(yes(k), () => go(() => F.yes()), 'main'), button('Not now', () => F.no())));
    else if (F.via) rows.push(make('div', {}, button('Never mind', () => F.stop())));
    else {
      for (const p of news) { const n = clean(p.name) || 'Someone', is = F.is(p.id); rows.push(is === 'asks' ? make('div', {}, make('span', { textContent: `${n} wants to be friends.` }), button('Yes', () => F.add(p.id), 'main', `Yes, be friends with ${n}`), button('No', () => F.ignore(p.id), '', `Don’t be friends with ${n}`)) : make('div', {}, make('span', { textContent: is === 'asked' ? `Asked ${n}. Waiting for a yes.` : n }), ...(is === 'asked' ? [] : [button('Add as a friend', () => F.add(p.id), '', `Add ${n} as a friend`)]))); }
      if (all.length) rows.push(...(all.some(m => !F.isHere(m.key)) ? [make('p', { textContent: title })] : []), ...all.map((m, i) => make('div', {}, F.isHere(m.key) ? make('span', { textContent: `${called[i]} is here` }) : button(called[i], () => go(() => F.ring(m.key)), 'name', `Ring ${called[i]}`), button('Forget', () => F.forget(m.key), '', `Forget ${called[i]}`))));
    }
    list.replaceChildren(...rows); if (held) list.querySelector('button')?.focus();
  };
}
