// Everybody's voices, each coming from where that person stands. After BC's Runaway Anchor VR (src/voice.js), made for more than one friend.
// On a screen a voice is played the ordinary way and only gets quieter with distance: that lets the browser take it back out of a laptop's microphone, so nobody hears themselves.
// In a headset voices are placed around you. Browsers built on Chrome forget to cancel sound placed like that, so all of it together takes a short trip through a connection from this page to itself, after which it counts as an ordinary call again.
const quiet = el => el.play().catch(() => {}), QUIETEST = .12;
async function roundTrip(stream) {
  const a = new RTCPeerConnection(), b = new RTCPeerConnection(), out = new Promise(ok => { b.ontrack = e => ok(new MediaStream([e.track])); });
  a.onicecandidate = e => { if (e.candidate) b.addIceCandidate(e.candidate).catch(() => {}); }; b.onicecandidate = e => { if (e.candidate) a.addIceCandidate(e.candidate).catch(() => {}); };
  a.addTrack(stream.getAudioTracks()[0], stream); await a.setLocalDescription(); await b.setRemoteDescription(a.localDescription); const answer = await b.createAnswer();
  answer.sdp = answer.sdp.replace(/(a=fmtp:\d+ .*useinbandfec=1)/g, '$1;stereo=1;sprop-stereo=1;maxaveragebitrate=96000'); await b.setLocalDescription(answer); await a.setRemoteDescription(answer);
  return { stream: await out, close() { a.close(); b.close(); } };
}
export function voices() {
  const all = new Map(); let around = null;
  function drop(id) { const v = all.get(id); if (!v) return; unplace(v); v.el.srcObject = null; all.delete(id); }
  function unplace(v) { v.from?.disconnect(); v.pan?.disconnect(); v.from = v.pan = null; }
  function placed(v) {
    if (v.pan || !around) return; const { ctx, mix } = around; v.from = ctx.createMediaStreamSource(v.stream);
    v.pan = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: .6 }); v.from.connect(v.pan).connect(mix);
  }
  async function placeAround() {
    const ctx = new AudioContext({ latencyHint: 'interactive' }), mix = ctx.createGain(), end = ctx.createMediaStreamDestination(), mine = around = { ctx, mix, ready: false }; mix.connect(end); await ctx.resume().catch(() => {});
    try { mine.trip = await roundTrip(end.stream); if (around !== mine) { mine.trip.close(); return; } mine.el = Object.assign(new Audio(), { srcObject: mine.trip.stream, autoplay: true }); await mine.el.play(); }
    catch { if (around !== mine) return; mix.connect(ctx.destination); }   // if the trip fails, better an echo than silence
    mine.ready = true;
  }
  function flat() { const was = around; around = null; if (!was) return; for (const v of all.values()) unplace(v); if (was.el) was.el.srcObject = null; was.trip?.close(); was.ctx.close().catch(() => {}); }
  return {
    drop,
    add(id, stream) { drop(id); const el = Object.assign(new Audio(), { srcObject: stream, autoplay: true }); quiet(el); all.set(id, { el, stream, track: stream.getAudioTracks()[0], receiver: null }); },
    // heads: Map of id to where that person's head is. ears: { p, ahead, up }
    place(heads, ears, vr) {
      if (vr && !around && all.size) placeAround().catch(() => {}); if (!vr && around) flat();
      const set = (o, k, v, t) => o[k]?.linearRampToValueAtTime(v, t);
      if (around?.ready) { const L = around.ctx.listener, t = around.ctx.currentTime + .03; for (const [k, a] of [['X', 'x'], ['Y', 'y'], ['Z', 'z']]) { set(L, `position${k}`, ears.p[a], t); set(L, `forward${k}`, ears.ahead[a], t); set(L, `up${k}`, ears.up[a], t); } }
      for (const [id, v] of all) {
        const p = heads.get(id); if (around?.ready) { placed(v); const t = around.ctx.currentTime + .03; if (p) for (const [k, a] of [['X', 'x'], ['Y', 'y'], ['Z', 'z']]) set(v.pan, `position${k}`, p[a], t); v.el.volume = 0; }
        else { const d = p ? Math.hypot(p.x - ears.p.x, p.y - ears.p.y, p.z - ears.p.z) : 3; v.el.volume = Math.max(QUIETEST, 1.6 / Math.max(1.6, 1.6 + .35 * (d - 1.6))); }
        if (v.el.paused) quiet(v.el);
      }
    },
    loud(id, connection) {   // how loud they are talking right now, for the mouth
      const v = all.get(id); if (!v) return 0; v.receiver ||= connection?.getReceivers().find(r => r.track === v.track); const l = v.receiver?.getSynchronizationSources?.()[0]?.audioLevel || 0; return l < .004 ? 0 : Math.min(1, l * 5);
    },
    has: id => all.has(id),
    get count() { return all.size; }, get around() { return !!around?.ready; },
  };
}
