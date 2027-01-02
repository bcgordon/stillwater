// Visiting The Village together: up to five people, who see each other, talk, and walk around the same place. This is the village's side of it: who is where, what they look like, the board in the headset and the panel on the page.
// people/people.js does the connecting. Browsers talk straight to each other. Nobody is contacted until you start a visit or join one; only a friend you already have can ring you before that (friends/).
// people/ and friends/ are the same as in Own Your Media HQ (bcgordon.github.io, brewhouse/): change them there, and copy them here.
import * as THREE from 'three';
import { gather } from './people/people.js';
import * as avatars from './people/avatars.js';
import { customizer } from './people/customizer.js';
import { voices } from './people/voices.js';
import { panel, INK } from './panel.js';
import { friends, nameFrom, newCode, clean } from './friends/friends.js';
import { board, friendsOn, bell } from './friends/board.js';

export const MOST = 5; const LONG = 10, LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ', HOME = 'lifeinthemeadow.com/village', GIANT = 14;
const tidy = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG), pretty = s => `${s.slice(0, LONG / 2)}-${s.slice(LONG / 2)}`, whole = s => s.length === LONG && [...s].every(c => LETTERS.includes(c));
const memory = k => ({ get: () => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: v => { try { localStorage.setItem(k, v); } catch { /* private window: it just won't be remembered */ } } });
const myName = memory('village-name'), myLook = memory('village-look'), $ = id => document.getElementById(id), { person, known, READY, PLAIN, around } = avatars;
const lookFrom = () => { let osso = ''; try { osso = JSON.parse(memory('osso-me').get() || '{}').look; } catch { /* not that, then */ } for (const l of [myLook.get(), memory('brew-house-look').get(), memory('meadows-look').get(), osso]) if (known(l)) return l; return READY[Math.floor(Math.random() * READY.length)]; };   // how you look in the other places will do here

// h: what the village lends us. { scene, rig, camera, renderer, hands, scale(): 14 when you are a giant, floor(): where your feet are, enter(): come down into the village if you are still looking at it from above, beside(x, y, z): stand next to somebody there, free(): whether you still stand where you arrived, hide: things people don't reflect, canvas }
export function together(h) {
  let room = null, busy = false, code = '', note = '', micNote = '', sent = 0, landed = false, light = null, coming = false; const mates = new Map(), sound = voices(), ui = panel(900, 620, 1.3), link = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#with=${code}`;
  let looking = false; const you = customizer({ avatars, renderer: h.renderer, look: lookFrom(), changed: l => { myLook.set(l); room?.set({ look: l }); }, theme: { ground: INK.navy, deep: INK.deep, lift: INK.lift, accent: INK.gold, onAccent: INK.dark, text: INK.cream, soft: INK.soft, behind: '#b9d3e2', font: 'Grenze, Georgia, serif' } });
  you.onChange(() => { if (looking) draw(); portrait(); }); if (!myName.get()) myName.set(nameFrom());
  const rename = s => { myName.set(clean(s)); room?.set({ name: myName.get() }); };

  // ---------- friends you have met before, here or in any of the other places on lifeinthemeadow.com. They ring, and you let them in
  const F = friends({ salt: 'the village', app: 'in The Village', name: () => myName.get(), room: () => room, code: () => code, full: () => !!room && mates.size + 1 >= MOST, changed: () => draw(), rang() { bell(); if (!h.renderer.xr.isPresenting && $('crew').hidden) open(); },
    async host() { if (!room) { while (busy) await new Promise(ok => setTimeout(ok, 100)); await join(newCode(LONG)); } return code; }, async come(c) { const t = tidy(c); if (!whole(t)) return; if (room) leave(); await join(t); } });
  const B = board(ui, F, { ink: INK, long: LONG, title: 'Visit together', words: `Up to ${MOST} people can be in the village at once. You see each other, talk, and walk around together.`, start: ['Start a visit', () => join()], join: c => join(c), name: () => myName.get(), rename: s => { rename(s); if (document.activeElement !== $('myname')) $('myname').value = myName.get(); }, look: () => { looking = true; draw(); }, note: () => note, draw: () => draw() });

  // ---------- coming and going
  async function join(with_ = newCode(LONG)) {
    if (room || busy) return; busy = true; code = tidy(with_); note = 'Connecting…'; micNote = ''; F.hush(); landed = false; draw();
    try {
      const r = await gather({ site: 'the-village', code, max: MOST, kind: 'person', name: myName.get() || 'Guest', on: { people, pose, gone, voice: (id, s) => sound.add(id, s), said: (type, m, id) => { if (type === 'mate') F.told(m, id); }, full, trouble: (c, t) => { if (/turn|handshake|peer|link|connect/i.test(c)) note = 'Someone is here, but your two networks won’t connect.'; console.warn(c, t); draw(); } } });
      await r.ready; if (r.left) return; h.enter(); room = r; coming = h.free(); room.set({ look: you.look, vr: h.renderer.xr.isPresenting }); note = ''; people(room.people()); talk(true); if (!light) relight();
    } catch (e) { console.warn(e); note = 'Could not connect. Check the internet and try again.'; room = null; } finally { busy = false; draw(); }
  }
  function leave(why = '') { const r = room; room = null; if (r && !r.left) r.leave(); for (const id of [...mates.keys()]) gone(id, true); note = why; draw(); }
  function full() { leave(`That visit already has ${MOST} people.`); busy = false; draw(); }
  async function talk(on) { if (!room) return; micNote = ''; try { await room.talk(on); } catch { micNote = 'Your microphone is off, so you can listen but not talk.'; } draw(); }
  // what crystal reflects: the village from where you stand
  const relight = () => around(h.renderer, h.scene, h.camera.getWorldPosition(new THREE.Vector3()).toArray(), { far: 900, hide: [...h.hide, mesh, beam, ...[...mates.values()].flatMap(m => [m.body?.group, m.tag].filter(Boolean))], expose: 2.8 }).then(l => { light = l; for (const m of mates.values()) m.body?.env(light); }, e => console.warn(e));

  // ---------- the others
  function people(list) {
    if (!room) return; const here = list.filter(p => p.kind === 'person');
    for (const p of here) { let m = mates.get(p.id); if (!m) { m = { id: p.id, pose: null, body: null, tag: null, name: '' }; mates.set(p.id, m); if (p.joined > room.card.joined) bell(); } const nm = clean(p.name) || 'Guest', lk = known(p.look) || PLAIN; if (m.name !== nm || m.muted !== p.muted) { m.name = nm; m.muted = p.muted; tag(m); } m.joined = p.joined; if (p.look && m.look !== lk) dress(m, lk); }
    for (const id of [...mates.keys()]) if (!here.some(p => p.id === id)) gone(id); draw();
  }
  async function dress(m, lk) { m.look = lk; let b; try { b = await person(lk, light); } catch (e) { console.warn(e); return; } if (mates.get(m.id) !== m || m.look !== lk) { b.dispose(); return; } m.body?.dispose(); m.body = b; if (light) b.env(light); b.group.visible = false; h.scene.add(b.group); }
  function tag(m) {
    if (!m.tag) { const c = Object.assign(document.createElement('canvas'), { width: 512, height: 96 }), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.tag.renderOrder = 12; m.tag.visible = false; h.scene.add(m.tag); }   // no depth: you can find each other from behind a house
    const t = m.tag.material.map, c = t.image.getContext('2d'); c.clearRect(0, 0, 512, 96); c.font = '600 52px Grenze, Georgia, serif'; const s = m.name + (m.muted ? '  · muted' : ''), w = Math.min(500, c.measureText(s).width + 52); c.fillStyle = 'rgba(45,74,115,.88)'; c.beginPath(); c.roundRect(256 - w / 2, 10, w, 76, 38); c.fill(); c.fillStyle = m.muted ? INK.soft : INK.cream; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 256, 48, 456); t.needsUpdate = true;
  }
  function gone(id, quiet) { const m = mates.get(id); if (!m) return; mates.delete(id); m.body?.dispose(); sound.drop(id); if (m.tag) { m.tag.removeFromParent(); m.tag.material.map.dispose(); m.tag.material.dispose(); } if (!quiet) draw(); }
  const wire = id => Object.values(room?.room.getPeers() || {}).find(p => p.userId === id)?.connection;
  // a pose: which way of being here (2 headset, 4 right hand, 8 left hand, 16 right closed, 32 left closed), how big, the floor, then seven numbers for the eyes and for each hand
  const P = new Float32Array(24), V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), N = new THREE.Vector3();
  function pose(id, d) {
    const m = mates.get(id); if (!m || d.length !== 24 || !d.every(Number.isFinite)) return; m.pose = d; m.heard = performance.now();
    if (!landed) { landed = true; if (coming && m.joined < room?.card.joined) visit(id); }   // whoever comes later arrives beside somebody who was here
  }
  const read = d => { const s = d[1] > 1.5 ? GIANT : 1, seven = i => [d[i] / s, d[i + 1] / s, d[i + 2] / s, d[i + 3], d[i + 4], d[i + 5], d[i + 6]]; return { s, h: seven(3), f: d[2] / s, r: d[0] & 4 ? [...seven(10), d[0] & 16] : null, l: d[0] & 8 ? [...seven(17), d[0] & 32] : null }; };   // somebody who is a giant is worked out at our size, and then made bigger
  function visit(id) { const m = mates.get(id), d = m?.pose; if (d) h.beside(d[3], d[2], d[5]); }
  function send(now) {
    if (now - sent < 66) return; sent = now; const vr = h.renderer.xr.isPresenting; let flags = 2 * vr; h.camera.getWorldPosition(V); h.camera.getWorldQuaternion(Q); P.fill(0); P.set([V.x, V.y, V.z, Q.x, Q.y, Q.z, Q.w], 3); P[1] = h.scale(); P[2] = h.floor();
    const frame = vr && h.renderer.xr.getFrame(), space = vr && h.renderer.xr.getReferenceSpace(); if (frame) for (const c of h.hands) { const src = c.userData.src, i = src?.handedness === 'left' ? 1 : src?.handedness === 'right' ? 0 : -1, g = i >= 0 && src.gripSpace && frame.getPose(src.gripSpace, space); if (!g) continue; M.fromArray(g.transform.matrix).premultiply(h.rig.matrixWorld).decompose(V, Q, S); P.set([V.x, V.y, V.z, Q.x, Q.y, Q.z, Q.w], 10 + i * 7); flags |= 4 << i; if (src.gamepad?.buttons.some((b, k) => k < 2 && b.pressed)) flags |= 16 << i; }
    P[0] = flags; room.pose(P);
  }

  // ---------- the board in the headset: it comes up in front of you when you press Y or somebody rings, and stays with you as you walk
  const w = .62, high = w * ui.H / ui.W, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, high), new THREE.MeshBasicMaterial({ map: ui.map, toneMapped: false, fog: false, transparent: true, depthTest: false })); mesh.renderOrder = 20; mesh.visible = false; h.rig.add(mesh);
  const beam = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: INK.gold, fog: false, depthTest: false, transparent: true })), dot = new THREE.Mesh(new THREE.CircleGeometry(.006, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, fog: false })); beam.frustumCulled = false; beam.visible = false; beam.renderOrder = 21; dot.renderOrder = 22; dot.position.z = .002; mesh.add(dot); h.scene.add(beam);
  let up = false, rang = false; const E = new THREE.Euler(), ray = new THREE.Raycaster(), down = new Set();
  function show(on) { up = on; if (on) { E.setFromQuaternion(h.camera.quaternion, 'YXZ'); mesh.position.set(-Math.sin(E.y) * .85, -.16, -Math.cos(E.y) * .85).add(h.camera.position); mesh.lookAt(0, 0, 0); N.copy(h.camera.position).sub(mesh.position); mesh.rotation.set(-Math.atan2(N.y, Math.hypot(N.x, N.z)), Math.atan2(N.x, N.z), 0, 'YXZ'); draw(); } else { looking = false; if (B.mode) B.go(''); } mesh.visible = up; }
  // Is this hand pointing at the board? Then the trigger presses it, and doesn't walk. Called for each hand in every frame in a headset
  function point(c, trigger) {
    if (!up) { down.delete(c); return false; } c.getWorldPosition(ray.ray.origin); ray.ray.direction.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(Q)); ray.far = 5 * h.scale(); const at = ray.intersectObject(mesh, false)[0]; const held = down.has(c); if (!at) { if (!trigger) down.delete(c); return held; }
    const a = beam.geometry.attributes.position; a.setXYZ(0, ...ray.ray.origin); a.setXYZ(1, ...at.point); a.needsUpdate = true; beam.visible = true; dot.visible = true; dot.position.set((at.uv.x - .5) * w, (at.uv.y - .5) * high, .002);
    if (trigger && !held) { down.add(c); const x = at.uv.x, y = 1 - at.uv.y; [...ui.rows].reverse().find(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)?.go(); } if (!trigger) down.delete(c); return true;
  }

  // ---------- every frame
  const ears = { p: new THREE.Vector3(), ahead: new THREE.Vector3(), up: new THREE.Vector3() };
  function tick(dt, now) {
    dot.visible = beam.visible; const vr = h.renderer.xr.isPresenting; if (vr && !!F.knock !== rang) { rang = !!F.knock; if (rang) { looking = false; show(true); } } if (!vr && up) show(false); if (!vr) { beam.visible = false; rang = false; } if (!room) return;
    send(now); if (room.card.vr !== vr) room.set({ vr }); h.camera.getWorldPosition(ears.p); h.camera.getWorldQuaternion(Q); ears.ahead.set(0, 0, -1).applyQuaternion(Q); ears.up.set(0, 1, 0).applyQuaternion(Q);
    const heads = new Map(); for (const m of mates.values()) {
      const on = m.pose && now - m.heard < 15000, p = on && read(m.pose); if (m.body) { m.body.group.visible = !!on; if (on) { m.body.group.scale.setScalar(p.s); m.body.follow(p, dt, { loud: m.muted ? 0 : sound.loud(m.id, wire(m.id)), asleep: now - m.heard > 4000 }); } }
      if (m.tag) { m.tag.visible = !!on; if (on) { const at = m.body ? V.copy(m.body.head.position) : V.fromArray(p.h); m.tag.position.set(at.x, at.y + .3, at.z).multiplyScalar(p.s); const k = Math.max(p.s > 1 ? 6 : 1, (m.tag.position.distanceTo(ears.p) / 3.2) ** .85); m.tag.scale.set(.48 * k, .09 * k, 1); } }   // names get bigger with distance, so that you can find each other
      if (p) heads.set(m.id, { x: p.h[0] * p.s, y: p.h[1] * p.s, z: p.h[2] * p.s });
    }
    sound.place(heads, ears, vr);
  }

  // ---------- what is on the board
  function draw() {
    const p = ui; p.clear(); if (looking) { you.paint(p.g, p.W, p.H, p.zone, { done: () => { looking = false; draw(); } }); p.done(); page(); return; }
    if (busy && !F.knock) p.text('Connecting…', 450, 300, { size: 54, weight: 600, align: 'center' });
    else if (!B.draw(!!room)) {
      p.text(`Visiting code  ${pretty(code)}`, 30, 66, { size: 46, weight: 600, color: INK.gold, max: 840 }); p.text(`Others open ${HOME} and press Friends.`, 30, 112, { size: 30, weight: 500, color: INK.soft, max: 840 });
      const list = [{ name: `${room.card.name} (you)`, muted: room.card.muted }, ...mates.values()]; for (let i = 0; i < MOST; i++) { const m = list[i], y = 134 + i * 64; p.box(30, y, 840, 56, m ? INK.lift : INK.deep, 12); p.text(m ? `${m.name}${m.muted ? ' · muted' : ''}` : 'Empty place', 54, y + 39, { size: 34, weight: m ? 600 : 500, color: m ? INK.cream : INK.soft, max: 540 }); if (m?.id) p.button('Go to them', 612, y + 5, 248, 46, () => { show(false); visit(m.id); }, { size: 28, on: true }); if (!m && i === list.length && !F.via && F.all.some(q => !F.isHere(q.key))) p.button('Ask a friend over', 612, y + 5, 248, 46, () => B.go('pick'), { size: 28, on: true }); }
      const s = micNote || note || F.note || (list.length === 1 ? 'Waiting for the others.' : ''); p.text(s, 30, 490, { size: 30, weight: 500, color: INK.soft, max: F.via ? 600 : 840 }); if (F.via) p.button('Never mind', 660, 456, 210, 48, () => F.stop(), { size: 28 });
      p.button(room.card.muted ? 'Talk' : 'Mute me', 30, 510, 270, 90, () => talk(room.card.muted), { on: !room.card.muted, size: 40 }); p.button('Leave', 315, 510, 270, 90, () => leave(), { size: 40 }); p.button('My look', 600, 510, 270, 90, () => { looking = true; draw(); }, { size: 40 });
    }
    p.done(); page();
  }

  // ---------- the same on the page
  function portrait() { $('face').getContext('2d').drawImage(you.picture, 40, 0, 280, 280, 0, 0, 240, 240); }   // the top of the picture of you
  let choosing = false, card = null; function choose(on) { choosing = on; card ||= you.card($('looks'), { done: () => { choose(false); $(room ? 'relook' : 'mylook').focus(); } }); page(); if (on) { $('crew').scrollTop = 0; $('looks').querySelector('button').focus(); } }
  const invited = () => tidy($('with').value), say = s => { note = s; draw(); }; let friendly = null, seen = '';
  function page() {
    friendly?.(); const on = !!room; $('meetup').textContent = F.knock ? 'Someone’s at the door' : on ? `Visiting (${mates.size + 1} of ${MOST})` : busy ? 'Connecting…' : 'Friends'; $('meetup').classList.toggle('main', !!F.knock); $('before').hidden = on || choosing; $('during').hidden = !on || choosing; $('looks').hidden = !choosing; $('pals').hidden = choosing; $('mnote').hidden = choosing; $('mnote').textContent = micNote || note; $('joinit').disabled = busy; $('joinit').textContent = busy ? 'Connecting…' : invited() ? 'Join the visit' : 'Start a visit'; if (!on) { seen = ''; return; }
    $('roomcode').textContent = pretty(code); $('mute').textContent = room.card.muted ? 'Turn mic on' : 'Turn mic off'; const all = [...mates.values()].map(m => [m.id, m.name, m.muted]), key = JSON.stringify([room.card.name, all]); if (key === seen) return; seen = key;
    $('who').replaceChildren(...[[null, `${room.card.name} (you)`], ...all].map(([id, name, muted]) => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('span'), { textContent: name + (muted ? ' · muted' : '') })); if (id) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Go to them', onclick: () => { visit(id); h.canvas.focus(); } }); b.setAttribute('aria-label', `Go to ${name}`); li.append(b); } return li; }));
  }
  const open = () => { $('crew').hidden = false; page(); portrait(); if (you.picture && !card) you.snap(); }, shut = () => { $('crew').hidden = true; if (choosing) choose(false); h.canvas.focus(); }, named = f => { if (!myName.get()) rename($('myname').value); if (myName.get()) { f(); return; } say('First, enter your name, so your friend knows it’s you.'); $('myname').focus(); };
  $('myname').value = myName.get(); $('myname').oninput = () => { rename($('myname').value); if (/^First, enter/.test(note)) say(''); }; $('with').oninput = page; friendly = friendsOn($('pals'), F, { go: named, inside: () => !!room });
  $('meetup').hidden = false; $('meetup').onclick = () => ($('crew').hidden ? open() : shut()); $('shutit').onclick = shut; $('crew').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') shut(); });
  $('form').onsubmit = e => { e.preventDefault(); const c = invited(); if (c && !whole(c)) { say('That code should have ten letters and numbers.'); return; } named(() => join(c || undefined)); };
  $('mylook').onclick = $('relook').onclick = () => choose(true); $('mute').onclick = () => talk(room.card.muted); $('leaveit').onclick = () => leave();
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = link(); } setTimeout(() => { $('copy').textContent = 'Copy the invite link'; }, 4000); };
  const at = tidy(decodeURIComponent(location.hash.match(/with=([^&]+)/)?.[1] || '')); if (whole(at)) { $('with').value = pretty(at); open(); }
  F.attend(); draw(); document.fonts?.ready.then(draw);
  return { tick, point, show, join, leave, talk, visit, draw, ui, mesh, beam, friends: F, board: B, mates, you, relight, read, get up() { return up; }, get room() { return room; }, get code() { return code; }, get note() { return note; }, get light() { return light; } };
}
