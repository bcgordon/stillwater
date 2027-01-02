// People in the same place: who is here, where they stand, their voices, and one shared picture. Nothing here draws anything, so any of the VR places can use it.
// Browsers talk straight to each other, encrypted. Public Nostr relays only introduce them, and see neither the room code nor anything said or shown.
// There is no server of ours, so on a network that blocks direct connections two people may not reach each other.
import { joinRoom, getRelaySockets } from './net/trystero.js';

const local = location.hostname === 'localhost' && new URLSearchParams(location.search).get('relay');   // tests bring their own relay
// The room's name and password come from the code slowly, so nobody can work the code back from what the relays see.
async function slowly(text) {
  const utf = s => new TextEncoder().encode(s), key = await crypto.subtle.importKey('raw', utf(text), 'PBKDF2', false, ['deriveBits']);
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf('lifeinthemeadow campus'), iterations: 400000 }, key, 512))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export const tidyCode = s => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);

// site: a name for the place. code: people with the same code meet; none is the open room. max: how many people fit.
// kind: 'person', or 'computer' for a page that only shares its screen and takes nobody's place.
// on: { people(list), pose(id, Float32Array), gone(id), said(type, data, id), voice(id, stream), shared(key, value), picture(stream or null), slide(blob, id, n), turn(step), full(), trouble(text) }
export async function gather({ site, code = '', max = 6, kind = 'person', name = '', shared = {}, on = {} }) {
  const secret = await slowly(`${site}/${code || 'open'}`), joined = Date.now(), tell = (k, ...a) => on[k]?.(...a), who = { name, kind, joined, muted: true, vr: false, sharing: false };
  const room = joinRoom({ appId: `lifeinthemeadow.${site}`, password: secret.slice(32), identity: 'none', maxUsers: max * 2, relayConfig: local ? { urls: [local], redundancy: 1 } : { redundancy: 6 } }, secret.slice(0, 32));
  const card = room.makeUserState('who', who), poses = room.makeAction('pose'), slides = room.makeAction('slide'), turns = room.makeAction('turn'), events = room.makeAction('event'), beats = room.makeAction('beat'), heard = new Map();   // when each one last gave a sign of life: a headset that falls asleep never says goodbye
  const states = Object.fromEntries(Object.entries(shared).map(([k, v]) => [k, room.makeState(k, v)])), peers = new Map();   // user id -> connection id
  let me = '', left = false, mic = null, screen = null, settled = 0, claim = null, sending = new Set(), incoming = new Map(), slide = null;

  const online = () => new Set(Object.values(room.getPeers()).map(p => p.userId));
  function people() {   // everyone here but me, first come first
    const here = online(); return Object.entries(card.getAll()).filter(([id]) => id !== me && here.has(id) && performance.now() - (heard.get(id) ?? performance.now()) < 14000).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
  }
  function news() {
    if (left) return; const list = people();
    if (kind === 'person' && list.filter(p => p.kind === 'person' && (p.joined < joined || p.joined === joined && p.id < me)).length >= max) { leave(); tell('full'); return; }
    tell('people', list); steer();
    reclaim();
  }
  // Shared before anyone was found: what they already had up arrives over the next moments and would win, so ask for the screen again until it has settled. A choice someone makes after that is newer, and stays.
  function reclaim() {
    if (screen && !left && states.screen.get()?.gone === me) { states.screen.set({ kind: 'live', by: me, at: Date.now() }); return; }   // someone thought this computer had left
    if (!claim || !screen || !people().length) return; const now = performance.now(); claim.until ||= now + 7000;
    if (now > claim.until || !claim.tries) { claim = null; return; }
    const v = states.screen.get(); if (v?.by !== me && !((v?.at || 0) > claim.at) && !claim.waiting) { claim.tries--; claim.waiting = setTimeout(() => { if (claim && screen && !left) { claim.waiting = 0; if (!((states.screen.get()?.at || 0) > claim.at)) states.screen.set({ kind: 'live', by: me, at: claim.at }); } }, 400); }
  }
  const set = part => { Object.assign(who, part); if (!left) card.set({ ...who }); };

  // ---------- the shared picture. Only the computer that is on the screen sends anything, and each viewer gets its own copy.
  function steer() {   // waits a moment before sending: while the screen is still settling, sending, stopping and sending again can leave a viewer with a black one
    const on_ = states.screen?.get(), mine = !!screen && on_?.kind === 'live' && on_.by === me, here = Object.entries(room.getPeers());
    const viewers = new Map(here.filter(([, p]) => card.has(p.userId) && card.get(p.userId)?.kind === 'person').map(([id, p]) => [id, p.connection]));
    for (const id of sending) if (!mine || !viewers.has(id)) { sending.delete(id); if (screen) room.removeStream(screen, { target: id }); }
    if (!mine) settled = 0; else if (!settled) { settled = performance.now(); setTimeout(steer, 650); }
    if (mine && performance.now() - settled > 600) for (const [id] of viewers) if (!sending.has(id)) { sending.add(id); send(id); }
    if (mine) for (const id of sending) tune(id, viewers.size);
    tell('picture', mine ? screen : on_?.kind === 'live' ? incoming.get(on_.by) || null : null, mine);
  }
  async function send(id) {
    const s = screen; try { await room.addStream(s, { target: id, metadata: { is: 'screen' } }); } catch { sending.delete(id); return; }
    const pc = room.getPeers()[id]?.connection, t = pc?.getTransceivers().find(x => x.sender.track && s.getVideoTracks().includes(x.sender.track)); if (!t) return;
    const rank = c => ['video/H264', 'video/VP9', 'video/VP8'].indexOf(c.mimeType) + 1 || 9;   // most computers have a chip for H264, and may have to do this five times over
    try { t.setCodecPreferences(RTCRtpReceiver.getCapabilities('video').codecs.sort((a, b) => rank(a) - rank(b))); } catch { /* the browser's own order will do */ }
  }
  function tune(id, n) {
    const pc = room.getPeers()[id]?.connection, s = pc?.getSenders().find(x => x.track && screen?.getVideoTracks().includes(x.track)), p = s?.getParameters(), most = n > 2 ? 3e6 : 6e6;
    if (p?.encodings?.[0] && p.encodings[0].maxBitrate !== most) { p.encodings[0].maxBitrate = most; p.degradationPreference = 'maintain-resolution'; s.setParameters(p).catch(() => {}); }
  }
  async function share(s) {
    s ||= await pick();
    if (left) { s.getTracks().forEach(t => t.stop()); return; }
    unshare(true); screen = s; const [t] = s.getVideoTracks(); t.contentHint = 'detail'; t.addEventListener('ended', () => { if (screen === s) unshare(); });
    set({ sharing: true }); show({ kind: 'live', by: me }); claim = people().length ? null : { at: Date.now(), until: 0, tries: 4, waiting: 0 };
  }
  function unshare(again) {
    if (!screen) return; const s = screen; for (const id of sending) room.removeStream(s, { target: id }); sending.clear(); screen = null; claim = null; s.getTracks().forEach(t => t.stop());
    if (again) return; set({ sharing: false }); const v = states.screen.get(); if (v?.kind === 'live' && v.by === me) show(shared.screen); else steer();
  }
  function show(v) { claim = null; if (!left) states.screen.set({ at: Date.now(), ...v }); }
  // Slides are sent one at a time, as pictures, by the person who brought them.
  function sendSlide(blob, n, of) { slide = { blob, n }; slides.send(blob, { metadata: { n } }); show({ kind: 'slide', by: me, n, of }); }

  // ---------- voices
  async function talk(want) {
    if (want && !mic) {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (left) { mic.getTracks().forEach(t => t.stop()); return; }
      for (const id of Object.keys(room.getPeers())) voiceTo(id);
    }
    mic?.getAudioTracks().forEach(t => { t.enabled = want; }); set({ muted: !want });
  }
  const voiceTo = id => mic && room.addStream(mic, { target: id, metadata: { is: 'voice' } }).catch(() => {});

  // ---------- comings and goings
  room.onPeerJoin(({ peerId, userId }) => { peers.set(userId, peerId); heard.set(userId, performance.now()); voiceTo(peerId); if (slide && states.screen?.get()?.by === me) slides.send(slide.blob, { target: peerId, metadata: { n: slide.n } }); news(); });
  room.onPeerLeave(({ peerId, userId }) => { sending.delete(peerId); if (peers.get(userId) !== peerId) return; peers.delete(userId); incoming.delete(userId); tell('gone', userId); news(); });
  room.onPeerStream((stream, { userId, metadata }) => {
    if (metadata?.is === 'voice') tell('voice', userId, stream);
    if (metadata?.is === 'screen') { incoming.set(userId, stream); steer(); }
  });
  beats.onMessage((_, { userId }) => { const was = heard.get(userId); heard.set(userId, performance.now()); if (was && performance.now() - was > 14000) news(); });
  let before = ''; const pulse = setInterval(() => { if (peers.size) beats.send(1); const now = people().map(p => p.id).join(); if (now !== before) { before = now; news(); } reclaim(); }, 2000);
  card.onChange(() => news());
  poses.onMessage((d, { userId }) => tell('pose', userId, d instanceof Float32Array ? d : new Float32Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d)));
  slides.onMessage((d, { userId, metadata }) => tell('slide', d instanceof Blob ? d : new Blob([d]), userId, metadata?.n));
  turns.onMessage(step => { if (states.screen?.get()?.by === me) tell('turn', Math.sign(+step) || 1); });
  events.onMessage((m, { userId }) => { if (m && typeof m.type === 'string') tell('said', m.type, m.data, userId); });
  for (const [k, s] of Object.entries(states)) s.onChange(v => { tell('shared', k, v); if (k === 'screen') { steer(); reclaim(); } });
  room.onError(e => { if (e.code !== 'room-full') tell('trouble', e.code, e.message); else if (!Object.keys(room.getPeers()).length && !left) { leave(); tell('full'); } });
  for (const a of [poses, slides, turns, events, beats]) { const send = a.send; a.send = (...x) => Promise.resolve(send(...x)).catch(() => {}); }   // someone left while it was on its way
  const ready = room.getSelf().then(s => { me = s.userId; card.set({ ...who }); news(); });
  function leave() { if (left) return; left = true; clearInterval(pulse); screen?.getTracks().forEach(t => t.stop()); mic?.getTracks().forEach(t => t.stop()); room.leave(); }
  addEventListener('pagehide', leave);

  await ready;
  return {
     leave, share, unshare, talk, show, sendSlide, set, people,
    put: (k, v) => { if (k === 'screen') show(v); else if (!left) states[k].set(v); }, get: k => states[k].get(),
    say: (type, data = null, to) => { if (!left && (!to || peers.has(to))) events.send({ type, data }, to ? { target: peers.get(to) } : {}); },
    pose: d => { if (!left && peers.size) poses.send(d); },
    turn: step => { const by = states.screen.get()?.by, to = peers.get(by); if (to) turns.send(step, { target: to }); },
    get me() { return me; }, get sharing() { return !!screen; }, get talking() { return !!mic && !who.muted; }, get left() { return left; }, get card() { return who; },
    get introduced() { return Object.values(getRelaySockets()).filter(s => s.readyState === 1).length; }, room,
  };
}
// Asks which screen, window or tab. Must come straight from a click.
export const pick = () => navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 1920 }, height: { max: 1200 }, frameRate: { max: 20 } }, audio: true, selfBrowserSurface: 'exclude', systemAudio: 'include' });
export const canShare = () => !!navigator.mediaDevices?.getDisplayMedia && !/OculusBrowser|Quest|Android|iPhone|iPad/.test(navigator.userAgent);
