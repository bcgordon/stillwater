// Friends you have met before, for the places where people meet in a room of up to a few (people.js): Own Your Media HQ, Santorini Campus and The Village. THE SAME FILE IS IN ALL THREE, and so is board.js beside it: change one, and copy it to the others.
// It is one list for all the places on lifeinthemeadow.com: make a friend in any of them, and you can ring them in the others. The Runaway Anchor, The Magic House and Micawber's have src/mates.js for it, which keeps the same list in the same way, so the two have to go on agreeing.
// This browser keeps the list, and nobody else has it. Two friends share a long secret of their own, which they agreed on over their own connection. All it is good for is ringing the bell: whoever is rung still has to say yes.

// ---------- the list. key: that secret. side: which end of the line you are on, as two people can't have the same one. name: what they called themselves. at: when they were last here
export const MOST = 12, KEY = 20; const SIDES = ['one', 'two'], LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ', utf = s => new TextEncoder().encode(s), hex = b => [...new Uint8Array(b)].map(n => n.toString(16).padStart(2, '0')).join('');
export const newCode = (long = 8) => { let s = ''; while (s.length < long) { const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < 240) s += LETTERS[n % 30]; } return s; };
const keptAt = k => ({ get: () => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: v => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private window: it just won't be remembered */ } } });
const ours = keptAt('runaway-anchor-friends'), older = keptAt('meadows-friends'), same = (a, b) => !!a.name && a.name.toLowerCase() === b.name.toLowerCase();   // older: the list Micawber's had of its own, until January 2, 2027. It is still read, and nothing is added to it
const isKey = k => typeof k === 'string' && k.length === KEY && [...k].every(c => LETTERS.includes(c)), fine = m => m && isKey(m.key) && SIDES.includes(m.side) && typeof m.name === 'string' && Number.isFinite(m.at);
const read = s => { try { const all = JSON.parse(s.get() || '[]'); return (Array.isArray(all) ? all : []).filter(fine); } catch { return []; } }, write = (s, all) => s.set(all.length ? JSON.stringify(all.slice(0, MOST)) : '');
const before = () => { const all = read(ours); return read(older).filter(m => !all.some(q => q.key === m.key)); };
export const mates = () => [...read(ours), ...before()].sort((a, b) => b.at - a.at).slice(0, MOST), mate = key => mates().find(m => m.key === key);   // whoever was here last comes first
export const shown = () => { const all = read(ours), old = before(); return mates().filter(m => !(old.some(q => q.key === m.key) && all.some(q => same(q, m)))); };   // the ones to put on a list: somebody from both of the old lists is on it once
export function keep({ key, side, name }) { const was = mate(key); write(ours, [{ key, side, name: name || was?.name || '', at: Date.now() }, ...read(ours).filter(m => m.key !== key)]); }
function drop(key) { for (const s of [ours, older]) if (read(s).some(m => m.key === key)) write(s, read(s).filter(m => m.key !== key)); }
export function forget(key) { const m = mate(key), twins = m && read(ours).some(q => q.key === key) ? before().filter(q => same(q, m)) : []; for (const q of [{ key }, ...twins]) drop(q.key); }
// What you said you are called in one of the places will do in the others
export const nameFrom = (...stores) => { for (const k of [...stores, 'runaway-anchor-name', 'meadows-name', 'brew-house-name', 'village-name']) if (keptAt(k).get()) return clean(keptAt(k).get()); try { return clean(JSON.parse(keptAt('osso-me').get() || '{}').name); } catch { return ''; } };
export const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
const ago = at => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); };
export const names = all => all.map(m => (m.name && all.filter(q => q.name === m.name).length === 1 ? m.name : `${m.name || 'A friend'}, ${ago(m.at)}`));   // friends with no name, or the same one, are told apart by when they were here

// Have two people met before? One sends a print of each secret they have, and the other looks for its own among them. Mixed into each print is the lock of this one connection, so it is no use anywhere else, and it can be compared but not read. There are always as many, so nobody learns how many friends the other has.
const lock = pc => [pc.localDescription, pc.remoteDescription].map(d => d.sdp.match(/^a=fingerprint:(.+)$/m)[1].trim().toLowerCase()).sort().join('|');
const print = async (pc, key) => hex(await crypto.subtle.digest('SHA-256', utf(`${lock(pc)}|${key}`)));
const prints = pc => { const all = mates().map(m => m.key); while (all.length < MOST) all.push(newCode(KEY)); return Promise.all(all.map(k => print(pc, k))); };
async function among(pc, list) { const all = []; if (Array.isArray(list) && list.length <= MOST) for (const m of mates()) if (list.includes(await print(pc, m.key))) all.push(m); return all; }   // more than one of them is the same person, met in different places before there was one list: then one is enough

// ---------- the line to a friend, by way of the services that introduce people: our own (introductions/ in runaway-anchor-vr) and PeerJS, a free public one. They pass on an offer and an answer, and hear no name and no secret. After src/link.js and src/introduce.js of the Runaway Anchor
const asked = new URLSearchParams(location.search), local = location.hostname === 'localhost' && asked.get('link');   // tests bring their own
const HOSTS = local ? local.split(',') : ['wss://runaway-anchor-introductions.bc13256-64e.workers.dev/peerjs', 'wss://0.peerjs.com/peerjs'], ICE = { iceServers: local ? [] : [{ urls: 'stun:stun.l.google.com:19302' }] }, SILENCE = 1500, PATIENCE = 12000;
async function derive(code, salt) {
  const raw = await crypto.subtle.importKey('raw', utf(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf(salt), iterations: 1000 }, raw, 768)), part = (a, b) => hex(bits.slice(a, b));   // a secret this long can't be guessed, so it needs no slow lock like a short code
  return { key: await crypto.subtle.importKey('raw', bits.slice(0, 32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']), one: `lm${part(32, 48)}`, two: `lm${part(48, 64)}`, token: { one: part(64, 80), two: part(80, 96) } };
}
function line(secret, side, { salt, heard, state }) {   // state: 'on', 'off' (none of them can be reached; it keeps trying) or 'away' (nobody is there to hear it)
  const other = SIDES.find(s => s !== side), all = HOSTS.map(host => ({ host, ws: null, up: false, failed: false, wait: 1000, none: -1e9 })), last = new Map(); let keys = null, shut = false;
  const tell = w => { if (w.up) state('on'); else if (all.every(x => x.failed && !x.up)) state('off'); };
  const twice = (way, m) => { const k = `${m.type}|${m.payload.connectionId}`, l = last.get(k), at = Date.now(); if (l && l.way !== way && at - l.at < 4000) return true; if (last.size > 60) last.clear(); last.set(k, { way, at }); return false; };   // the same one can come by two ways
  function dial(way) {
    const mine = way.ws = new WebSocket(`${way.host}?${new URLSearchParams({ key: 'peerjs', id: keys[side], token: keys.token[side], version: '1.5.5' })}`); let said = false;
    const ready = () => { if (said || shut || way.ws !== mine || mine.readyState !== 1) return; said = way.up = true; way.failed = false; way.wait = 1000; tell(way); };   // PeerJS only says OPEN to a name it doesn't know yet, so silence means yes
    const slow = setTimeout(() => { if (shut || way.ws !== mine) return; way.failed = true; tell(way); }, PATIENCE), late = setTimeout(() => { if (mine.readyState === 0) mine.close(); }, PATIENCE * 5);
    mine.onopen = () => { clearTimeout(slow); clearTimeout(late); if (way.ws !== mine) return; clearInterval(way.beat); way.beat = setInterval(() => mine.readyState === 1 && mine.send('{"type":"HEARTBEAT"}'), 5000); setTimeout(ready, SILENCE); };
    mine.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { ready(); return; } if (m.type === 'ERROR' || m.type === 'ID-TAKEN') { said = true; return; }
      if (m.type === 'EXPIRE') { way.none = Date.now(); if (all.every(w => !w.up || way.none - w.none < 5000)) state('away'); return; }
      if (['OFFER', 'ANSWER'].includes(m.type) && m.src === keys[other] && typeof m.payload?.sdp?.sdp === 'string' && typeof m.payload.connectionId === 'string' && !twice(way, m)) heard({ type: m.type.toLowerCase(), sdp: m.payload.sdp.sdp, id: m.payload.connectionId });
    };
    mine.onclose = () => { clearTimeout(slow); clearTimeout(late); if (shut || way.ws !== mine) return; clearInterval(way.beat); way.up = false; way.failed = true; tell(way); way.again = setTimeout(() => dial(way), way.wait); way.wait = Math.min(30000, way.wait * 2); };
  }
  derive(secret, salt).then(k => { keys = k; if (!shut) for (const w of all) dial(w); });
  return {
    send({ type, sdp }, id) { for (const { ws } of all) if (ws?.readyState === 1) ws.send(JSON.stringify({ type: type.toUpperCase(), dst: keys[other], payload: { sdp: { type, sdp }, type: 'media', connectionId: id } })); },
    async prove(pc, channel) {   // settles once the far end has shown that it knows the secret too. What is signed names both ends' certificates, so nobody can sit in between and pass it on
      const own = d => d.sdp.match(/^a=fingerprint:(.+)$/m)[1].trim().toLowerCase(), here = own(pc.localDescription), there = own(pc.remoteDescription), words = who => utf([who, ...(side === 'two' ? [here, there] : [there, here])].join('|'));
      const first = new Promise((ok, no) => { channel.addEventListener('message', e => ok(String(e.data)), { once: true }); channel.addEventListener('close', () => no(new Error('closed')), { once: true }); }); first.catch(() => {});
      channel.send(hex(await crypto.subtle.sign('HMAC', keys.key, words(side)))); const theirs = await first;
      if (!/^[0-9a-f]{64}$/.test(theirs) || !await crypto.subtle.verify('HMAC', keys.key, Uint8Array.from(theirs.match(/../g), h => parseInt(h, 16)), words(other))) throw new Error('That was not the friend with this secret');
    },
    close() { shut = true; for (const w of all) { clearTimeout(w.again); clearInterval(w.beat); w.ws?.close(); } },
  };
}
const gathered = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') { ok(); return; } const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });

// ---------- ringing, and making friends
// salt: a name for the place, so that you ring a friend who is in the same one. app: how it is said, as in "isn't ... right now". name(): what you are called. ask: making a friend takes a yes from both, for a place where anybody can walk in. Without it everybody who meets is remembered, as they had to be given a code or let in
// room(): the room you are in (people.js), or null. code(): its code, or '' for a place with only one room. host(): a promise of the code of a room somebody can come to, when you have just said yes to them. come(code): go to the room of somebody you rang, or who rang you from one
// full(): whether there is no more place in your room. rang(knock): somebody is at the bell. changed(): something to show
export function friends({ salt, app, name, ask = false, room = () => null, code = () => '', host = async () => '', come = () => {}, full = () => false, rang = () => {}, changed = () => {} }) {
  const bells = new Map(), calls = new Set(), known = new Map(), strangers = new Set(), wanted = new Set(), asks = new Set(), told = new Map(), tried = new Map(); let on = false, via = null, out = null, note = '', welcome = '', knock = null, timer = 0, since = 0;
  const called = m => m?.name || 'Your friend', say = (c, m) => { try { if (c.channel.readyState === 'open') c.channel.send(JSON.stringify(m)); } catch { /* it is closing anyway */ } };
  const hang = (c, soon = 0) => { if (!c || c.dead) return; c.dead = true; calls.delete(c); setTimeout(() => c.pc.close(), soon); };
  const set = s => { note = s; changed(); };
  // There is a line for each friend, open for as long as the page is
  function answerable() {
    const all = on && window.RTCPeerConnection ? mates() : []; for (const [k, b] of bells) if (!all.some(m => m.key === k)) { b.close(); bells.delete(k); }
    for (const m of all) if (!bells.has(m.key)) bells.set(m.key, line(m.key, m.side, { salt: `${salt} friends`, heard: d => heard(m, d), state(s) {
      if (via?.key !== m.key || out?.proven) return; if (s === 'on' && out?.offer) bells.get(m.key)?.send(out.offer, out.id);
      const t = { on: /^The service/.test(note) ? `Ringing ${called(m)}…` : note, off: 'The service that introduces you can’t be reached. Trying again…', away: `${called(m)} isn’t ${app} right now. This keeps ringing until they are.` }[s]; if (t !== note) set(t);
    } }));
  }
  function open(m, id) {
    const pc = new RTCPeerConnection(ICE), c = { m, id, pc, at: performance.now(), channel: pc.createDataChannel('words', { negotiated: true, id: 0 }), proven: false }, early = [];
    c.channel.addEventListener('message', e => { if (c.proven) hear(c, e.data); else if (early.length < 4) early.push(e.data); }); c.channel.addEventListener('close', () => lost(c)); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(c); };
    c.channel.addEventListener('open', () => bells.get(m.key)?.prove(pc, c.channel).then(() => { if (c.dead) return; c.proven = true; if (c === out) { say(c, { type: 'ring', name: name(), code: code(), in: !!room() }); set(`Waiting for ${called(m)} to answer.`); } early.splice(0).slice(1).forEach(d => hear(c, d)); }, () => lost(c)));   // the first thing each of them says is the proof itself
    return c;
  }
  async function call() {   // as the one who rings: an offer, sent again every few seconds until it is answered, and a fresh one after a while
    const m = via; hang(out); const c = out = open(m, newCode(12)); await c.pc.setLocalDescription(await c.pc.createOffer()); await gathered(c.pc); if (c.dead) return; c.offer = { type: 'offer', sdp: c.pc.localDescription.sdp }; bells.get(m.key)?.send(c.offer, c.id);
  }
  function beat() {
    for (const c of [...calls]) if (!c.proven && performance.now() - c.at > 30000) lost(c); if (!via) return; const c = out, age = performance.now() - (c?.at || 0);
    if (!c || c.dead || (!c.proven && age > (c.answered ? 25000 : 12000))) call().catch(e => console.warn(e)); else if (!c.answered && c.offer) bells.get(via.key)?.send(c.offer, c.id);
    if (!c?.answered && performance.now() - since > 15000 && note === `Ringing ${called(via)}…`) set('No answer yet. This keeps ringing.');
  }
  async function heard(m, d) {
    if (d.type === 'answer') { if (out && !out.dead && out.id === d.id && !out.answered) { out.answered = true; await out.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(() => lost(out)); } return; }
    if (via?.key === m.key) { if (out?.proven || m.side !== SIDES[0]) return; stop(); welcome = m.key; }   // each was ringing the other, and that is a yes from both. One of the two has to open the door
    const had = [...calls].find(c => c.id === d.id); if (had) { if (had.answer) bells.get(m.key)?.send(had.answer, d.id); return; } if (calls.size > 8) return;
    const c = open(m, d.id); calls.add(c); timer ||= setInterval(beat, 3000); try { await c.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); await c.pc.setLocalDescription(await c.pc.createAnswer()); await gathered(c.pc); if (c.dead) return; c.answer = { type: 'answer', sdp: c.pc.localDescription.sdp }; bells.get(m.key)?.send(c.answer, c.id); } catch (e) { console.warn(e); lost(c); }
  }
  function hear(c, text) {
    let m; try { m = JSON.parse(text); } catch { return; } if (!m || c.dead) return;
    if (c === out) { const who = called(via); if (m.type === 'yes') { stop('', 800); set(`${who} said yes.`); come(typeof m.code === 'string' ? m.code.slice(0, 20) : '', c.m); } if (m.type === 'no') stop('Not right now, they said. Maybe another time.'); if (m.type === 'full') stop(`${who} has a full house just now.`); return; }
    if (m.type !== 'ring' || c.name !== undefined) return; c.name = clean(m.name) || c.m.name; c.code = typeof m.code === 'string' ? m.code.slice(0, 20) : ''; c.in = !!m.in; if (full()) { say(c, { type: 'full' }); hang(c, 800); return; }
    for (const q of [...calls]) if (q !== c && q.m.key === c.m.key) { if (q === knock) knock = null; hang(q); }
    if (c.m.key === welcome) { welcome = ''; knock = c; F.yes(); return; } if (!knock) next(); 
  }
  function next() { knock = [...calls].find(c => c.proven && c.name !== undefined && !c.done) || null; if (knock) rang(knock); changed(); }
  function lost(c) { if (c.dead) return; hang(c); if (c === out) { out = null; return; } if (c === knock && !c.done) { knock = null; note = `${c.name || called(c.m)} rang, but has gone again.`; next(); } }   // a ring that broke is tried again in a moment
  function stop(why = '', soon = 0) { if (!via) return; const c = out; via = out = null; hang(c, soon); note = why; if (!calls.size) { clearInterval(timer); timer = 0; } changed(); }

  // ---- in a room together. Whoever came later sends the prints, and the other one answers
  const person = id => room()?.people().find(p => p.id === id && p.kind === 'person'), pcOf = id => { const pc = Object.values(room()?.room.getPeers() || {}).find(p => p.userId === id)?.connection; return pc?.localDescription && pc.remoteDescription && pc.connectionState === 'connected' ? pc : null; };
  const theirName = id => { const n = clean(person(id)?.name); return n === 'Guest' ? '' : n; }, later = p => { const c = room().card; return c.joined > p.joined || (c.joined === p.joined && room().me > p.id); };
  function befriend(id, { key, side }) { known.set(id, key); strangers.delete(id); wanted.delete(id); asks.delete(id); keep({ key, side, name: theirName(id) }); answerable(); changed(); }
  const fresh = id => { const key = newCode(KEY); befriend(id, { key, side: SIDES[0] }); return { key }; }, reply = (id, m) => { told.set(id, m); room()?.say('mate', m, id); };
  async function about(m, id) {
    const pc = pcOf(id), p = person(id); if (!m || typeof m !== 'object' || !p) return;
    if (m.marks) {
      if (later(p)) return; if (told.has(id)) { room().say('mate', told.get(id), id); return; } if (!pc) return; told.set(id, { wait: true }); const [had, ...spare] = await among(pc, m.marks);   // told: in case the answer got lost, and they ask again
      if (had) { for (const q of spare) drop(q.key); befriend(id, had); reply(id, { mark: await print(pc, had.key), spare: await Promise.all(spare.map(q => print(pc, q.key))) }); } else if (ask) { strangers.add(id); reply(id, { stranger: true }); changed(); } else reply(id, fresh(id));
    } else if (typeof m.mark === 'string' && pc) {
      let had = null; for (const q of mates()) if (await print(pc, q.key) === m.mark) had = q; if (!had) return; if (Array.isArray(m.spare)) for (const s of m.spare.slice(0, MOST)) for (const q of mates()) if (q.key !== had.key && await print(pc, q.key) === s) drop(q.key); befriend(id, had);
    } else if (m.key !== undefined) { if (isKey(m.key) && !known.has(id) && !mate(m.key) && (!ask || wanted.has(id))) befriend(id, { key: m.key, side: SIDES[1] }); }
    else if (m.stranger) { if (!known.has(id)) { strangers.add(id); changed(); } }
    else if (m.ask && ask && !known.has(id)) { if (!wanted.has(id)) { asks.add(id); changed(); } else if (!later(p)) reply(id, fresh(id)); }   // both asked at the same moment: that is a yes from both
    else if (m.yes && ask && wanted.has(id) && !known.has(id)) reply(id, fresh(id));
  }
  setInterval(() => {   // who is here whom I haven't compared with yet
    const r = room(); if (!r || r.left) { if (known.size + told.size + tried.size + strangers.size) { for (const s of [known, told, tried, strangers, wanted, asks]) s.clear(); changed(); } return; }
    const here = r.people().filter(p => p.kind === 'person'); for (const s of [known, told, tried, strangers, wanted, asks]) for (const id of s.keys()) if (!here.some(p => p.id === id)) s.delete(id);
    for (const p of here) { const t = tried.get(p.id) || { n: 0, at: -1e9 }, pc = pcOf(p.id); if (!pc || known.has(p.id) || strangers.has(p.id) || !later(p) || t.n > 5 || performance.now() - t.at < 3000) continue; tried.set(p.id, { n: t.n + 1, at: performance.now() }); prints(pc).then(marks => r.say('mate', { marks }, p.id)).catch(e => console.warn(e)); }
  }, 700);

  const F = {
    get all() { return shown(); }, get via() { return via; }, get note() { return note; }, get knock() { return knock; }, called, ask,
    attend() { on = true; answerable(); },   // from now on friends can ring
    hush() { if (note && !via) { note = ''; changed(); } },
    ring(key) { const m = mate(key); if (!m) return; if (via) stop(); on = true; via = m; since = performance.now(); note = `Ringing ${called(m)}…`; answerable(); timer ||= setInterval(beat, 3000); call().catch(e => console.warn(e)); changed(); },
    stop: () => stop(),
    async yes() { const c = knock; if (!c || c.done) return; c.done = true; knock = null; note = ''; if (via) stop(); changed(); if (c.in && c.code && !room()) { say(c, { type: 'yes' }); hang(c, 1500); come(c.code, c.m); } else { const at = await host(c); say(c, { type: 'yes', code: at }); hang(c, 1500); } next(); },   // they ring from a room of their own, so you go there, or you have them over
    no() { const c = knock; if (!c) return; c.done = true; say(c, { type: 'no' }); hang(c, 800); knock = null; note = ''; next(); },
    forget(key) { forget(key); for (const [id, k] of known) if (k === key) known.delete(id); answerable(); changed(); },
    told: about,   // what came from somebody in the room, under the name 'mate'
    isHere: key => [...known.values()].includes(key), is: id => known.has(id) ? 'friend' : asks.has(id) ? 'asks' : wanted.has(id) ? 'asked' : strangers.has(id) ? 'stranger' : '',   // is: what somebody in the room is to you
    add(id) { if (!ask || known.has(id)) return; const yes = asks.has(id); wanted.add(id); asks.delete(id); room()?.say('mate', yes ? { yes: true } : { ask: true }, id); changed(); }, ignore(id) { asks.delete(id); changed(); },
  };
  return F;
}
