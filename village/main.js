// Puts the village together and lets you walk around it, in a headset or on a screen.
import * as THREE from 'three';
import { makeTextures, sky } from './textures.js';
import { Kit } from './kit.js';
import { buildVillage } from './village.js';
import { buildGround, buildWater, buildNature, buildLanterns, buildFlags, buildSmoke, buildAnimals, time } from './nature.js';
import { Walker } from './walk.js';
import { together } from './together.js';

const $ = id => document.getElementById(id), rest = () => new Promise(r => setTimeout(r, 0));
const say = async (t, f) => { $('bar').style.width = f + '%'; $('status').textContent = t; await rest(); await rest(); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
// name, x, z, height you arrive at, direction you face in degrees (0 north, 90 east), tilt
export const PLACES = [
  ['Plaza', 17.5, -5, 0, -20, 4], ['Market', -31, -26.5, 0, -95, 4], ['Main street', 17.2, 24, 0, -4, 4], ['Gate bridge', 12.4, -27.2, 0.4, 200, 6],
  ['Upper lane', -33, -13.4, 4.5, 100, 2], ['Castle gate', -2.4, -6.2, 9.8, 215, 16], ['Green deck', -37.4, 1.4, 7.6, -150, 4], ['Harbor', -47.4, 38.6, 0.4, 15, 14], ['North bank', 20, -47, 0, 195, 8], ['East bank', 48, 10, 0, 200, 4],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.75 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
$('view').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.08, 900), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.rotation.order = 'YXZ';
const me = { x: 17.5, y: 0, z: -5 }, look = { yaw: 0.35, pitch: 0 }; let eye = 1.65, fly = false;

const SUN = new THREE.Vector3(0.174, 0.545, -0.82).normalize();
scene.fog = new THREE.FogExp2('#cdd6d3', 0.0036);
const hemi = new THREE.HemisphereLight('#c3c6ea', '#c0a488', 2.3), sun = new THREE.DirectionalLight('#ffdca4', 3.5); scene.add(hemi, sun, sun.target);
sun.position.copy(SUN).multiplyScalar(150); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -94, right: 94, top: 78, bottom: -78, near: 10, far: 330 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.09;

if (touch) $('how').textContent = 'Slide your left thumb to walk and your right thumb to look around.';
async function build() {
  await say('Mixing paint', 8); const tex = makeTextures();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 40, 24), new THREE.MeshBasicMaterial({ map: sky(SUN), side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -1; dome.scale.x = -1; dome.frustumCulled = false; scene.add(dome); scene.userData.dome = dome;
  await say('Shaping the hill and the canal', 22); scene.add(buildGround(tex), buildWater(SUN));
  await say('Raising the houses', 45); const kit = new Kit(); buildVillage(kit);
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = s => {
    s.uniforms.tK = { value: tex.array }; s.uniforms.gain = { value: tex.gain };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; varying vec3 vCol; flat varying float vLay; varying vec2 vKuv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol.rgb * 1.25; vLay = floor(aCol.a * 65535. + .5); vKuv = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; flat varying float vLay; varying vec2 vKuv; uniform highp sampler2DArray tK; uniform vec3 gain[8];').replace('#include <color_fragment>', 'diffuseColor.rgb = vCol * texture(tK, vec3(vKuv, vLay)).rgb * gain[int(vLay + .5)];');
  };
  let tris = 0; for (const c of kit.chunks.values()) { const m = new THREE.Mesh(c.geometry(), mat); m.castShadow = m.receiveShadow = true; scene.add(m); tris += c.i.length / 3; c.p = c.n = c.u = c.c = c.i = null; }
  await say('Planting trees', 70); const nat = buildNature(kit); nat.scatters.push(...buildLanterns(kit)); nat.scatters.forEach(s => scene.add(s.group)); scene.add(buildFlags(kit), buildSmoke(kit)); const animals = buildAnimals(); scene.add(animals.group);
  await say('Lighting the lanterns', 88);
  const walker = new Walker([...kit.solids, ...nat.solids], kit.floors);
  const plants = (yaw, all) => nat.scatters.forEach(s => s.place(me.x, me.z, all ? null : yaw)); // detailed trees and grass follow you
  nat.scatters.forEach(s => s.place(0, 0, null, s.near2 ? 0 : 200)); camera.position.y = 30; camera.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; renderer.shadowMap.autoUpdate = false; size(); renderer.render(scene, camera); plants(0, true);
  return { walker, plants, animals, tris, kit, nat };
}
function size() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 82 : 66; camera.updateProjectionMatrix(); }
addEventListener('resize', size);

build().then(world => {
  const { walker, plants, animals } = world; let last = { x: me.x, z: me.z, yaw: 0 };
  function go(i) { const p = PLACES[i]; fly = false; me.x = p[1]; me.z = p[2]; me.y = walker.floorAt(p[1], p[2], p[3] + 0.3).y; look.yaw = -p[4] * Math.PI / 180; look.pitch = p[5] * Math.PI / 180; if (renderer.xr.isPresenting) { giant = false; faceTo(look.yaw); } }
  function above() { fly = true; Object.assign(me, { x: -12, y: 31, z: -72 }); look.yaw = 3.24; look.pitch = -0.3; }
  const pl = $('places'); PLACES.forEach((p, i) => { const b = document.createElement('button'); b.textContent = p[0]; b.onclick = () => { go(i); start(); }; pl.append(b); }); const ab = document.createElement('button'); ab.textContent = 'From above'; ab.onclick = () => { above(); start(); }; pl.append(ab);

  // ---- keyboard, mouse, touch
  const keys = {}, stick = { x: 0, y: 0 }; let started = false;
  function start() { started = true; document.body.classList.add('in'); $('menu').open = false; }
  const begin = () => { if (!started) go(0); start(); };
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
  addEventListener('keydown', e => { const k = KEY[e.code]; if (!k || e.metaKey || e.ctrlKey) return; if (!started && (e.target.tagName === 'BUTTON' || e.target.tagName === 'SUMMARY')) return; keys[k] = 1; begin(); e.preventDefault(); }); addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  const cv = renderer.domElement, fingers = new Map(); cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => { const walk = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && ![...fingers.values()].some(f => f.walk); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, walk }); try { cv.setPointerCapture(e.pointerId); } catch {} begin(); if (walk) { $('thumb').hidden = false; $('thumb').style.transform = `translate(${e.clientX}px,${e.clientY}px)`; } });
  cv.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; if (f.walk) { const dx = e.clientX - f.x0, dy = e.clientY - f.y0, d = Math.hypot(dx, dy), m = Math.min(1, d / 60) / (d || 1); stick.x = dx * m; stick.y = dy * m; $('thumb').firstElementChild.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; } else { const s = e.pointerType === 'mouse' ? 0.0034 : 0.0052; look.yaw += (e.clientX - f.x) * s; look.pitch = Math.max(-1.45, Math.min(1.45, look.pitch + (e.clientY - f.y) * s)); } f.x = e.clientX; f.y = e.clientY; });
  const up = e => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.walk) { stick.x = stick.y = 0; $('thumb').hidden = true; $('thumb').firstElementChild.style.transform = ''; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('walk').onclick = begin;

  // ---- headset
  let giant = false; const S = () => giant ? 14 : 1, head = new THREE.Vector3(), fwd = new THREE.Vector3(), turned = [false, false], held = {};
  const headLocal = () => head.copy(camera.position).multiplyScalar(S()).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rig.rotation.y); // camera relative to the rig, turned to world
  const seat = () => { headLocal(); rig.position.set(me.x - head.x, me.y, me.z - head.z); rig.scale.setScalar(S()); };
  const headYaw = () => { camera.getWorldDirection(fwd); return Math.atan2(-fwd.x, -fwd.z); };
  const faceTo = y => { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); rig.rotation.y = y - e.y; seat(); };
  const lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(31 * 3), 3)); const arc = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: '#fff3d0' })), spot = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d0', side: THREE.DoubleSide })); arc.frustumCulled = spot.frustumCulled = false; arc.visible = spot.visible = false; scene.add(arc, spot);
  const hands = [0, 1].map(i => { const c = renderer.xr.getController(i), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 4, 10).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c98f5a' })); c.add(m); c.addEventListener('connected', e => c.userData.src = e.data); c.addEventListener('disconnected', () => c.userData.src = null); rig.add(c); return c; });
  const shade = new THREE.Mesh(new THREE.RingGeometry(0.34, 1.6, 40, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float a; varying float r; void main(){ gl_FragColor = vec4(.10, .09, .12, a * smoothstep(.34, .62, r)); }' })); shade.position.z = -0.5; shade.renderOrder = 10; shade.visible = false; camera.add(shade);
  let target = null, aiming = null, smoothY = me.y; const o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion();
  function aim(c) { // a tossed arc; lands on any walkable floor in reach
    c.getWorldPosition(o); d.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(q)); const v = 9, a = lineG.attributes.position.array; target = null; let x = o.x, y = o.y, z = o.z, n = 0, vy = d.y * v + 1.4;
    for (; n < 31; n++) { a.set([x, y, z], n * 3); const f = walker.floorAt(x, z, y - 0.5); if (y <= f.y + 0.1) { if (f.g < -0.62 && !f.real) break; if (!walker.blocked(x, z, f.y) && Math.abs(f.y - me.y) < 4.5) target = { x, y: f.y, z }; break; } x += d.x * v * 0.05; z += d.z * v * 0.05; y += vy * 0.05; vy -= 9.8 * 0.05; }
    lineG.setDrawRange(0, Math.min(31, n + 1)); lineG.attributes.position.needsUpdate = true; arc.visible = true; spot.visible = !!target; if (target) spot.position.set(target.x, target.y + 0.06, target.z);
  }
  // ---- the others (together.js)
  const eyes = new THREE.Vector3(), arrived = { x: PLACES[0][1], z: PLACES[0][2] };
  const crew = together({
    scene, rig, camera, renderer, hands, canvas: cv, hide: [arc, spot, shade, ...hands], scale: S, floor: () => (renderer.xr.isPresenting ? me.y : smoothY), enter: begin, free: () => !giant && !fly && Math.hypot(me.x - arrived.x, me.z - arrived.z) < 4,
    beside(x, y, z) { // the nearest open ground around them, and you look at them
      start(); let best = null; for (let r = 1.3; r < 9 && !best; r += 0.6) for (let i = 0; i < 12; i++) { const X = x + Math.sin(i / 12 * 6.283) * r, Z = z + Math.cos(i / 12 * 6.283) * r, f = walker.floorAt(X, Z, y + 0.3); if ((f.y < -0.6 && !f.real) || walker.blocked(X, Z, f.y) || (Math.abs(f.y - y) > 1.4 && y < 14)) continue; const d = Math.hypot(X - me.x, Z - me.z); if (!best || d < best.d) best = { x: X, y: f.y, z: Z, d }; }
      const to = best || landing(x, z); fly = giant = false; Object.assign(me, { x: to.x, y: to.y, z: to.z }); smoothY = me.y; look.yaw = Math.atan2(me.x - x, me.z - z); look.pitch = 0; if (renderer.xr.isPresenting) faceTo(look.yaw);
    },
  });
  const press = (k, now) => { const was = held[k]; held[k] = now; return now && !was; };
  function xrMove(dt) {
    // real steps move you too
    headLocal(); const wx = rig.position.x + head.x - me.x, wz = rig.position.z + head.z - me.z; if (giant) { me.x += wx; me.z += wz; } else walker.step(me, wx, wz);
    let mx = 0, mz = 0, aimed = null; crew.beam.visible = false;
    for (const c of hands) { const s = c.userData.src, g = s?.gamepad; if (!g) continue; const ax = g.axes[2] ?? g.axes[0] ?? 0, ay = g.axes[3] ?? g.axes[1] ?? 0, L = s.handedness === 'left';
      if (L) { mx = Math.abs(ax) > 0.15 ? ax : 0; mz = Math.abs(ay) > 0.15 ? ay : 0; }
      else { const i = 1; if (Math.abs(ax) > 0.65 && !turned[i]) { turned[i] = true; rig.rotation.y -= Math.sign(ax) * Math.PI / 6; } else if (Math.abs(ax) < 0.3) turned[i] = false; if (ay < -0.6 && Math.abs(ax) < 0.6 && !giant) aimed = c; }
      if (crew.point(c, !!g.buttons[0]?.pressed)) { if (aimed === c) aimed = null; } else if (g.buttons[0]?.pressed && !giant) aimed = c;
      if (L && press('y', !!g.buttons[5]?.pressed)) crew.show(!crew.up);
      if (press(s.handedness + 'a', !!(g.buttons[4]?.pressed || (!L && g.buttons[5]?.pressed)))) { if (L) { place = (place + 1) % PLACES.length; go(place); } else { giant = !giant; if (!giant) { const f = landing(me.x, me.z); Object.assign(me, f); } } }
    }
    if (aimed) { aiming = aimed; aim(aimed); } else { if (aiming && target) Object.assign(me, target); aiming = target = null; arc.visible = spot.visible = false; }
    const sp = giant ? 11 : 2.3, yaw = headYaw(), c = Math.cos(yaw), s = Math.sin(yaw), dx = (mx * c + mz * s) * sp * dt, dz = (-mx * s + mz * c) * sp * dt; if (giant) { me.x += dx; me.z += dz; me.y = 0; } else if (dx || dz) walker.step(me, dx, dz); else me.y = walker.floorAt(me.x, me.z, me.y).y;
    const mo = Math.min(1, Math.hypot(mx, mz)) * (giant ? 0.4 : 0.8); shade.material.uniforms.a.value += (mo - shade.material.uniforms.a.value) * Math.min(1, dt * 8); shade.visible = shade.material.uniforms.a.value > 0.02; seat();
  }
  // back to walking size on the nearest open ground
  function landing(x, z) { for (let r = 0; r < 14; r += 0.5) for (let i = 0; i < 12; i++) { const X = x + Math.sin(i / 12 * 6.283) * r, Z = z + Math.cos(i / 12 * 6.283) * r, f = walker.floorAt(X, Z, 13); if (f.y > -0.6 && !walker.blocked(X, Z, f.y)) return { x: X, z: Z, y: f.y }; } return { x: 17.5, y: 0, z: -5 }; }
  let place = 0; const vr = $('vr');
  const offer = ok => { vr.hidden = !ok; $('novr').hidden = ok || touch || self !== top; if (ok) $('how').textContent = 'Left stick walks, right stick turns. Push the right stick forward and let go to hop ahead. A makes you a giant, X takes you to the next place, and Y opens your friends.'; };
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(offer, () => offer(false)); else offer(false);
  vr.onclick = async () => { try { if (!started || fly) go(0); const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); await renderer.xr.setSession(s); start(); fly = false; let n = 0; s.addEventListener('end', () => { giant = false; rig.scale.setScalar(1); rig.rotation.y = 0; shade.visible = arc.visible = spot.visible = false; size(); }); world.enter = () => { if (++n === 4) faceTo(look.yaw); }; } catch (e) { $('status').textContent = 'The headset did not start: ' + e.message; } };

  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(0.05, clock.getDelta()); time.value += calm ? 0 : dt; animals.tick(time.value);
    if (renderer.xr.isPresenting) { world.enter?.(); xrMove(dt); }
    else {
      look.yaw += ((keys.tl ?? 0) - (keys.tr ?? 0)) * 1.7 * dt; const mx = (keys.r ?? 0) - (keys.l ?? 0) + stick.x, mz = (keys.b ?? 0) - (keys.f ?? 0) + stick.y, sp = (fly ? 16 : 2.9) * (keys.run ? 2.2 : 1), c = Math.cos(look.yaw), s = Math.sin(look.yaw), dx = (mx * c + mz * s) * sp * dt, dz = (-mx * s + mz * c) * sp * dt;
      if (fly) { me.x += dx; me.z += dz; } else if (dx || dz) walker.step(me, dx, dz);
      smoothY += Math.abs(me.y - smoothY) > 2.5 ? me.y - smoothY : (me.y - smoothY) * Math.min(1, dt * 11);
      rig.position.set(me.x, smoothY, me.z); rig.rotation.y = 0; camera.position.set(0, eye, 0); camera.rotation.set(look.pitch, look.yaw, 0);
    }
    const vy = headYaw(), all = fly || giant || Math.abs(fwd.y) > 0.7; // only dress what you can see
    if (Math.hypot(me.x - last.x, me.z - last.z) > 2 || Math.abs(Math.atan2(Math.sin(vy - last.yaw), Math.cos(vy - last.yaw))) > 0.16 || all !== last.all) { last = { x: me.x, z: me.z, yaw: vy, all }; plants(vy, all); }
    crew.tick(dt, performance.now()); scene.userData.dome.position.set(me.x, 0, me.z); renderer.render(scene, camera);
  }
  above(); last = { x: 1e3, z: 0 }; renderer.setAnimationLoop(frame); document.body.classList.add('ready'); $('status').textContent = '';
  const h = location.hash.slice(1).toLowerCase(), i = PLACES.findIndex(p => p[0].toLowerCase().replace(/ /g, '-') === h); if (i >= 0) { go(i); start(); } else if (h === 'above') { above(); start(); }
  window.village = { crew, THREE, me, look, walker, renderer, scene, camera, rig, world, go, above, start, PLACES, set(x, y, z, yaw, pitch, f = true) { fly = f; Object.assign(me, { x, y, z }); smoothY = y; look.yaw = -yaw * Math.PI / 180; look.pitch = pitch * Math.PI / 180; plants(look.yaw, f || Math.abs(look.pitch) > 0.8); last = { x, z, yaw: look.yaw, all: f }; }, isGiant: () => giant };
}).catch(e => { console.error(e); $('status').textContent = 'Something went wrong while building: ' + e.message; });
