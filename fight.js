{
const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEYS = Object.keys(FIGHTERS), FACE_OF = { normal: 'a', ink: 'b', marshal: 'c', neon: 'a' }, img = k => FACES[FACE_OF[k]].img, LV = ['ง่าย', 'กลาง', 'โหด'];
const TINT = { normal: '#1668d8', ink: '#55505e', marshal: '#b8721a', neon: '#a3269a' };

/* ---------- save + sound ---------- */
const KEY = 'beach-fight-v1', S = { name: '', key: '', pid: '', skin: 'normal', lv: 1, pts: 0, win: 0, lose: 0 };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {} if (!FIGHTERS[S.skin]) S.skin = 'normal';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let AC; const snd = (f, f2, d, type = 'sine', v = .12, noise) => {
  if (!AC) return; const t = AC.currentTime, g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(AC.destination);
  if (noise) { const b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const s = AC.createBufferSource(), q = AC.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f2, t + d); s.buffer = b; s.connect(q); q.connect(g); s.start(); return; }
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(g); o.start(); o.stop(t + d);
};
const wake = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (AC && AC.state === 'suspended') AC.resume(); }; addEventListener('pointerup', wake); addEventListener('keydown', wake);

/* ---------- scene ---------- */
const R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.outputEncoding = THREE.sRGBEncoding; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); $('game').append(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 140), world = buildWorld(scene); world.zone(1);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshLambertMaterial({ color: new THREE.Color(ZONES[1].sand).convertSRGBToLinear() })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.09, 26); scene.add(ground);
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(.6, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const shadow = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ map: blobTex, color: '#2a0f1a', transparent: true, opacity: .55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .08; m.renderOrder = 1; scene.add(m); return m; };
let W = 1, H = 1; const size = () => { W = innerWidth; H = innerHeight; const m = $('menu'); if (!m.hidden && H > W && m.offsetTop > 120) H = m.offsetTop; /* above the menu sheet on a phone */ R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

/* fighters on stage */
const stage = [null, null], pool = {};
function put(i, skin) {
  const o = stage[i]; if (o) o.g.visible = o.sh.visible = false; if (!skin) { stage[i] = null; return; }
  const id = i + skin; if (!pool[id]) { const g = buildHero(skin), a = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); a.scale.set(2.3, 3.1, 1); a.position.y = 1.15; g.add(a); a.visible = false; scene.add(g); const mats = new Set(); g.traverse(m => { if (m.isMesh && m.material.isMeshToonMaterial) mats.add(m.material); }); pool[id] = { g, J: g.userData.J, sh: shadow(), aura: a, mats: [...mats], c: {}, flash: 0 }; }
  const n = stage[i] = pool[id]; n.g.visible = n.sh.visible = true; n.skin = skin; n.c = {}; n.x = null; n.flash = 0; n.gone = 0; return n;
}
const GUARD = { sx: .1, sy: 0, hdy: 0, hip: .89, R: [-1.05, -.15, -1.45], L: [-1.25, .15, -1.25], lR: [.3, .32], lL: [-.42, .4], roll: 0, spin: 0 };
function pose(f, time) {
  const P = { ...GUARD, R: [...GUARD.R], L: [...GUARD.L], lR: [...GUARD.lR], lL: [...GUARD.lL] }, t = f.t, b = Math.sin(time * 6) * .03; P.hip += b * .4; P.R[0] += b;
  if (f.act === 'idle' && f.y > 0) { P.lR = [-.9, 1.4]; P.lL = [-.3, 1.1]; P.R = [-.6, -.7, -.7]; P.L = [-.6, .7, -.7]; }
  else if (f.act === 'idle' && f.walk) { const s = Math.sin(time * 11 * f.walk) * .62; P.lR = [s, .35 + Math.max(0, -s) * .6]; P.lL = [-s, .35 + Math.max(0, s) * .6]; P.sx = .1 + .1 * f.walk; }
  else if (f.act === 'atk') { const c = COMBO[f.ci], go = t >= c.start - 2 && t < c.end - 5;
    if (f.ci === 0) { if (go) { P.R = [-1.6, .1, 0]; P.sy = .45; P.sx = .2; } else P.R = [-.5, -.3, -2]; }
    if (f.ci === 1) { if (go) { P.L = [-1.6, -.1, 0]; P.sy = -.45; P.sx = .2; } else P.L = [-.5, .3, -2]; }
    if (f.ci === 2) { if (go) { P.lR = [-1.65, .1]; P.lL = [.1, .15]; P.sx = -.42; P.R = [-.3, -.7, -.6]; } else P.lR = [-.9, 1.6]; }
    if (f.ci === 3) { if (go) { P.R = [-2.7, .1, -.1]; P.L = [-.5, .6, -.8]; P.sy = .7; P.hip = .98; P.sx = -.1; } else { P.hip = .72; P.R = [.6, -.2, -1]; P.lR = [-.4, 1]; P.lL = [-.9, 1.1]; P.sx = .45; P.sy = -.5; } } }
  else if (f.act === 'ult') { const film = t < 0, q = t + CINE, late = q > 150;
    if (f.skin === 'normal') { P.R = [-2.9, -.25, -.1]; P.L = film && !late ? [-1.1, .5, -1.3] : [-2.9, .25, -.1]; P.sx = -.12; P.hip = .95; if (!film) { P.R = [-1.5, .1, 0]; P.L = [-1.5, -.1, 0]; P.sx = .3; } }
    if (film && q < 150) { if (q < 70) { P.R = [.05, -.3, -.5]; P.L = [.05, .3, -.5]; P.hdx = .06; } else { const b2 = Math.sin(time * 40) * .04; P.R = [-.4 + b2, -.75, -.9]; P.L = [-.4 - b2, .75, -.9]; P.sx = -.2 + b2; } P.lR = [.08, .1]; P.lL = [-.1, .1]; P.hip = .92; }
    else if (film && q >= 300) { P.R = [-1.6, .12, 0]; P.L = [-1.6, -.12, 0]; P.sx = .3; P.lR = [.4, .2]; P.lL = [-.5, .4]; }
    else if (f.skin === 'ink') { if (!film) { P.R = [-1.6, .15, 0]; P.L = [-1.6, -.15, 0]; P.sx = .25; } else if (late) { P.R = [-1.45, .55, -.35]; P.L = [-1.45, -.55, -.35]; } else { P.R = [-1.5, -1.15, -.3]; P.L = [-1.5, 1.15, -.3]; } P.lR = [.1, .08]; P.lL = [-.12, .08]; P.hip = .93; }
    if (f.skin === 'marshal') { P.R = film && late || !film ? [-1.6, .05, 0] : [-3, 0, 0]; P.L = [.1, .35, -1.5]; P.sx = -.06; P.lR = [.05, .05]; P.lL = [-.08, .05]; P.hip = .93; }
    if (f.skin === 'neon') { const b = Math.abs(Math.sin(time * 9)); P.R = late || !film ? [-3, -.1, 0] : [-2.3, -.35, -2.1]; P.L = [-2.3, .35, -2.1]; P.hip = .88 + b * .06; P.sx = .1 * b; if (!film) { P.R = [-.4 - b * 2, -.4, -.3]; P.L = [-.4 - b * 2, .4, -.3]; } }
    if (film) P.front = 1; }
  else if (f.act === 'skill') { const k = FIGHTERS[f.skin].skills[f.si].pose, go = t > 10;
    if (k === 'cast') { if (go) { P.R = [-1.55, .22, -.05]; P.L = [-1.55, -.22, -.05]; P.sx = .25; } else { P.R = [.3, -.2, -1.5]; P.L = [.2, .2, -1.6]; P.sy = -.5; } }
    if (k === 'throw') P.R = go ? [-1.3, .1, 0] : [-2.9, -.2, -.6];
    if (k === 'slash') { P.R = go ? [-1.2, .9, 0] : [-2.6, -.9, -.5]; P.sy = go ? .8 : -.7; P.sx = .15; }
    if (k === 'up') { P.R = [-3, 0, 0]; P.L = [.1, .3, -.4]; P.sx = -.08; }
    if (k === 'dash') { P.sx = .75; P.R = [-1.7, .1, 0]; P.L = [.8, .2, -.6]; const s = Math.sin(time * 22) * .9; P.lR = [s, .9]; P.lL = [-s, .9]; }
    if (k === 'burst') { if (go) { P.R = [-1.4, -1.3, 0]; P.L = [-1.4, 1.3, 0]; P.sx = -.25; P.hip = .97; } else { P.sx = .6; P.hip = .74; P.R = [-.9, .5, -1.9]; P.L = [-.9, -.5, -1.9]; P.lR = [-.5, 1.1]; P.lL = [-.7, 1.1]; } } }
  else if (f.act === 'block') { P.R = [-1.75, .55, -1.35]; P.L = [-1.6, -.55, -1.5]; P.sx = .12; P.hip = .82; P.lR = [.35, .55]; P.lL = [-.6, .7]; P.hdx = .12; }
  else if (f.act === 'stun') { P.sx = -.42; P.R = [-.35, -.6, -.5]; P.L = [-.35, .6, -.5]; P.lR = [-.2, .5]; P.lL = [.15, .4]; P.hdx = -.25; }
  else if (f.act === 'lose') { P.roll = -1.5; P.hip = .2; P.R = [-.3, -1, -.2]; P.L = [-.3, 1, -.2]; P.lR = [-.1, .2]; P.lL = [-.25, .3]; }
  else if (f.act === 'win') { P.R = [-3, -.15, -.1]; P.L = [-.1, .4, -1.7]; P.hip = .93 + Math.abs(Math.sin(time * 5)) * .05; P.lR = [0, .05]; P.lL = [0, .05]; P.sx = -.05; P.front = 1; }
  if (f.view) { P.R = [.05, -.16, -.22]; P.L = [.05, .16, -.22]; P.lR = [0, .03]; P.lL = [0, .03]; P.sx = 0; P.hip = .92; }
  return P;
}
function draw(o, f, time, dt, yaw) {
  const J = o.J, c = o.c, e = (k, v, s = 22) => c[k] = c[k] === undefined ? v : c[k] + (v - c[k]) * Math.min(1, dt * s), P = pose(f, time);
  if (o.x === null || Math.abs(o.x - f.x) > 1.2) { o.x = f.x; o.y = f.y; } o.x += (f.x - o.x) * Math.min(1, dt * 30); o.y += (f.y - o.y) * Math.min(1, dt * 30);
  o.g.position.set(o.x, .03 + o.y, 0); const y = yaw !== undefined ? yaw : P.front ? .3 * f.face : 1.12 * f.face; o.g.rotation.y = P.spin ? y + P.spin : e('yaw', y, 18);
  J.hips.position.y = e('hip', P.hip); J.hips.rotation.x = e('roll', P.roll, 9); J.spine.rotation.x = e('sx', P.sx); J.spine.rotation.y = e('sy', P.sy); J.head.rotation.x = e('hdx', P.hdx || 0); J.head.rotation.y = e('hdy', yaw !== undefined || P.front ? 0 : -.5 * f.face - P.sy);
  for (const [n, a, l] of [['R', P.R, P.lR], ['L', P.L, P.lL]]) { J['sh' + n].rotation.x = e('a' + n, a[0], 30); J['sh' + n].rotation.z = e('b' + n, a[1], 30); J['el' + n].rotation.x = e('c' + n, a[2], 30); J['hp' + n].rotation.x = e('d' + n, l[0], 26); J['kn' + n].rotation.x = e('k' + n, l[1], 26); }
  if (!o.shield) { o.shield = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 18, 0, Math.PI * 2, 0, Math.PI), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.shield.scale.set(.85, 1.25, .85); o.shield.position.y = 1.12; o.g.add(o.shield); }
  { const on = f.act === 'block', m = o.shield.material; o.shield.visible = on; if (on) { m.color.set(f.gd < 35 ? '#ff4a5e' : SKINS[f.skin].a); m.opacity = .2 + .1 * Math.sin(time * 12) + o.flash * .5; } }
  if (o.gone) o.g.visible = false;
  o.sh.position.set(o.x, .08, 0); o.sh.scale.setScalar(Math.max(.4, 1 - o.y * .3)); o.flash = Math.max(0, o.flash - dt * 6);
  const blink = 0; for (const m of o.mats) m.emissive.setRGB(o.flash + blink, o.flash + blink * .9, o.flash + blink * .3);
  const a = o.aura, col = f.film ? '' : f.fast > 0 ? '#ff5cc8' : f.ult >= 100 ? SKINS[f.skin].a : ''; a.visible = !!col; if (col) { a.material.color.set(col); a.material.opacity = .4 + .15 * Math.sin(time * 14); }
}

/* ---------- effects ---------- */
const fx = [], pops = [], pv = V(0, 0, 0); let shake = 0, stop = 0;
const add = (o, life, up) => { scene.add(o); fx.push({ o, t: 0, life, up }); return o; }, kill = o => { if (o.parent) o.parent.remove(o); o.traverse(m => { if (m.isSprite) m.material.dispose(); else if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); };
const basic = (c, op = 1, ink) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
const spr = (c, s, ink) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, color: c, transparent: true, depthWrite: false, blending: ink ? THREE.NormalBlending : THREE.AdditiveBlending })); p.scale.setScalar(s); return p; };
function puff(x, y, c, s, life, vx = 0, vy = 0, ink, g = 0) { if (fx.length > 200) return; const p = spr(c, s, ink); p.position.set(x, y, .3); add(p, life, (o, u, dt, f) => { f.vy = (f.vy ?? vy) + g * dt; o.position.x += vx * dt; o.position.y += f.vy * dt; o.material.opacity = 1 - u; }); }
const burst = (x, y, c, n, sp, s, ink) => { for (let i = 0; i < n; i++) puff(x, y, c, s * rnd(.5, 1.2), rnd(.2, .5), rnd(-sp, sp), rnd(-sp * .4, sp), ink, -6); };
function ring(x, y, c, r, life, flat, ink) { const m = new THREE.Mesh(new THREE.RingGeometry(.87, 1, 44), basic(c, 1, ink)); m.position.set(x, y, flat ? 0 : .35); if (flat) m.rotation.x = -Math.PI / 2; add(m, life, (o, u) => { o.scale.setScalar(.1 + r * (1 - (1 - u) ** 3)); o.material.opacity = 1 - u; }); }
function arc(x, y, face, c, r, life, ink, tilt = 0, th = .5) { const m = new THREE.Mesh(new THREE.RingGeometry(r * (1 - th * .5), r, 36, 1, -.95, 1.9), basic(c, 1, ink)); m.position.set(x, y, .4); m.scale.x = face; m.rotation.z = tilt; add(m, life, (o, u) => { o.rotation.z = tilt + face * (.7 - u * 1.4); o.material.opacity = 1 - u * u; }); }
function pop(txt, x, y, cls) { const e = document.createElement('div'); e.className = 'pp ' + cls; e.textContent = txt; $('pops').append(e); pops.push({ e, x: x + rnd(-.2, .2), y, t: 0, life: cls === '' || cls === 'b' ? .7 : 1.1 }); if (pops.length > 16) pops.shift().e.remove(); }
const beachBall = () => { const g = new THREE.Group(), cs = ['#ff4d5e', '#ffffff', '#ffc629', '#ffffff', '#22a7f0', '#ffffff']; cs.forEach((c, i) => g.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 6, 14, i * Math.PI / 3, Math.PI / 3), toon(c)))); return g; };
const SHOT = {
  wave() { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(.42 - i * .035, .1, 8, 18, 3.4), new THREE.MeshToonMaterial({ color: new THREE.Color(i % 2 ? '#bdf2ff' : '#1b9fe8').convertSRGBToLinear(), gradientMap: toonRamp })); s.position.set(-.05 * i, .38 - i * .02, (i - 3) * .13); s.rotation.z = -.7; g.add(s); } return g; },
  ball: beachBall,
  shell() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(.34, 18, 14), toon('#2b2430')), f = spr('#ff9a2e', 1.4); f.position.y = .5; g.add(b, f); return g; } };
SHOT.tsunami = () => { const w = SHOT.wave(); w.scale.setScalar(4.6); const g = new THREE.Group(); g.add(w); return g; };
SHOT.void = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.92, 30, 22), new THREE.MeshBasicMaterial({ color: '#7a2be0' })), c = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 18), new THREE.MeshBasicMaterial({ color: '#f4e4ff' })); c.position.z = .6; const h = spr('#a45bff', 4.6, 1), k = spr('#1a0633', 3.2, 1); h.position.z = -.3; k.position.z = -.2; g.add(h, k, b, c); g.rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.1 + i * .16, .035, 8, 50, 4.4), basic(i % 2 ? '#ffffff' : '#0a0a0e')); m.rotation.set(i * 1.1, i * .8, 0); g.add(m); return m; }); return g; };
const live = new Map();
function drawShots(list, time, dt) {
  const seen = new Set(); for (const s of list) { seen.add(s.id); let m = live.get(s.id); if (!m) { m = { g: SHOT[s.k](), x: s.x, y: s.y }; if (s.k === 'shell') { m.mark = new THREE.Mesh(new THREE.RingGeometry(.75, 1, 40), basic('#ff2f3f', .9, 1)); m.mark.rotation.x = -Math.PI / 2; m.mark.position.set(s.x, .1, 0); scene.add(m.mark); } scene.add(m.g); live.set(s.id, m); }
    m.x += (s.x - m.x) * Math.min(1, dt * 30); m.y += (s.y - m.y) * Math.min(1, dt * 30); m.g.position.set(m.x, m.y, 0); if (s.k === 'wave') { m.g.scale.x = Math.sign(s.vx) || 1; puff(m.x, .2, '#d8f6ff', .5, .3, -s.vx * 8, 1.5, 1); } if (s.k === 'ball') m.g.rotation.z -= s.vx * 3.5; if (s.k === 'tsunami') { m.g.scale.x = Math.sign(s.vx); m.g.position.y = Math.min(0, -1.6 + s.t * .16); shake = Math.max(shake, .16); for (let q = 0; q < 2; q++) puff(m.x + rnd(-1, 1), rnd(.2, 3.4), '#e4f8ff', rnd(.4, 1), .4, -s.vx * 6, 2, 1, -5); } if (s.k === 'void') { m.g.rings.forEach((o, i) => { o.rotation.z += .3 + i * .08; o.rotation.x += .05; }); m.g.scale.setScalar(Math.min(1.25, .5 + s.t * .05) * (1 + Math.sin(time * 40) * .03)); shake = Math.max(shake, .18); puff(m.x - Math.sign(s.vx) * .8, 1.15 + rnd(-.8, .8), Math.random() < .5 ? '#0a0a0e' : '#b56bff', .6, .45, -s.vx * 10, rnd(-1, 1), 1); } if (m.mark) m.mark.scale.setScalar(1 + Math.sin(time * 22) * .08); }
  for (const [id, m] of live) if (!seen.has(id)) { kill(m.g); if (m.mark) kill(m.mark); live.delete(id); }
}
const umbrella = (() => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.ConeGeometry(1.05, .42, 14, 1, true), new THREE.MeshToonMaterial({ color: new THREE.Color('#1b57e0').convertSRGBToLinear(), gradientMap: toonRamp, side: THREE.DoubleSide, flatShading: true })), p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.3, 8), toon('#fff3d8')); c.position.y = .5; g.add(c, p); return g; })(), brollies = [umbrella, umbrella.clone()]; brollies.forEach(b => { b.visible = false; scene.add(b); });

function onEvent(e) {
  const me = e.i !== undefined && G ? G.S.p[e.i] : null, c = me ? SKINS[me.skin] : SKINS.normal, o = stage[e.i];
  switch (e.k) {
    case 'hit': if (o) o.flash = .8; if (e.u && G) nova(e.x, e.s, !['marshal', 'neon'].includes(e.s) || e.d > 90); { const h = SKINS[e.s]; burst(e.x, e.y, h.a, e.big ? 12 : 6, e.big ? 4 : 2.6, e.big ? .32 : .22, h.ink); puff(e.x, e.y, '#ffffff', e.big ? 1.5 : .9, .14); if (e.big) ring(e.x, e.y, h.a, 1.1, .28, 0, h.ink); } pop(e.d, e.x, e.y + .7, e.big ? 'b' : ''); shake = Math.max(shake, e.big ? .2 : .07); stop = Math.max(stop, e.big ? .07 : .03); snd(e.big ? 260 : 420, 60, e.big ? .22 : .1, 'square', .09); snd(1600, 200, .08, 'sine', .1, 1); break;
    case 'swing': arc(e.x + e.f * .35, e.y, e.f, c.a, [.8, .8, 1, 1.15][e.c], .16, c.ink, e.c === 3 ? e.f * .9 : 0, .35); snd(900, 300, .08, 'sine', .05, 1); break;
    case 'skill': pop(FIGHTERS[me.skin].skills[e.s].n, e.x, e.y + .25, 's'); break;
    case 'cast': case 'throw': snd(300, 900, .25, 'triangle', .1); break;
    case 'slash': for (let i = 0; i < 3; i++) arc(e.x + e.f * .5, 1.1, e.f, i ? '#0a0a0e' : '#ffffff', 2.2 - i * .25, .28 + i * .05, 1, 0, .22); burst(e.x + e.f * 1.6, 1.1, '#0a0a0e', 14, 3, .28, 1); snd(1200, 120, .25, 'sawtooth', .07); break;
    case 'blink': burst(e.x, 1, '#0a0a0e', 16, 2.6, .5, 1); snd(900, 100, .2, 'sine', .09); break;
    case 'order': snd(700, 700, .12, 'square', .06); break;
    case 'blast': burst(e.x, .4, '#ff8a1f', 18, 4.5, .6); burst(e.x, .3, '#5a4038', 10, 3, .6, 1); ring(e.x, .12, '#ffd04a', 1.5, .4, 1); puff(e.x, .6, '#fff2b8', 3.2, .22); shake = .32; snd(160, 30, .6, 'sine', .3, 1); snd(110, 40, .5, 'sine', .25); break;
    case 'ult': filmStart(e.i); break;
    case 'surge': snd(900, 80, 1.3, 'sine', .3, 1); break;
    case 'voidgo': snd(60, 240, 1, 'sawtooth', .13); snd(1500, 60, 1, 'sine', .2, 1); ring(e.x, 1.15, '#b56bff', 2.2, .4); break;
    case 'bomb': { const t = spr('#ffb03a', 1, 1); t.position.set(e.x, 3, .1); t.scale.set(.5, 6, 1); add(t, .18, (o, u) => { o.material.opacity = 1 - u; }); burst(e.x, .4, '#ff8a1f', 14, 4.5, .6); burst(e.x, .3, '#5a4038', 8, 3, .7, 1); ring(e.x, .12, '#ffd04a', e.last ? 2.6 : 1.5, .4, 1); puff(e.x, .7, '#fff2b8', e.last ? 5 : 3, .22); shake = e.last ? .5 : .3; snd(160, 30, .6, 'sine', .3, 1); break; }
    case 'drop': for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.2, 7), basic(i % 2 ? '#22e0ff' : '#ff5cc8', .85)); m.position.set(e.x + (i - 2.5) * .42, 3.4, -.2); add(m, .3, (o, u) => { o.scale.set(1 - u, 1, 1); o.material.opacity = .85 * (1 - u); }); } ring(e.x, .12, '#ff5cc8', e.last ? 3.4 : 1.9, .4, 1); ring(e.x, 1, '#22e0ff', e.last ? 3 : 1.6, .35); shake = e.last ? .45 : .22; snd(95, 35, e.last ? .9 : .35, 'sine', .32); break;
    case 'boom': for (let i = 0; i < 3; i++) ring(e.x, .9, i % 2 ? '#22e0ff' : '#ff5cc8', 1.5 + i * .4, .3 + i * .1); ring(e.x, .12, '#ff5cc8', 2.2, .45, 1); shake = .18; snd(90, 40, .5, 'sine', .3); break;
    case 'beam': { const g = new THREE.Group(); [[.42, '#7a2bff', .5], [.26, '#ff5cc8', .8], [.12, '#ffffff', 1]].forEach(([r, k, op]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, r * 2), basic(k, op)); m.position.set(e.f * 4.9, 0, .3 + r); g.add(m); }); g.position.set(e.x, e.y, 0); add(g, .42, (q, u) => { q.scale.y = Math.sin(Math.min(1, u * 1.1) * Math.PI) * (1 + Math.sin(u * 60) * .15) + .05; }); shake = .15; snd(120, 90, .45, 'sawtooth', .13); break; }
    case 'block': if (o) o.flash = .5; arc(e.x + e.f * .3, 1.15, e.f, c.a, 1, .22, 0, 0, .3); burst(e.x + e.f * .6, 1.2, '#ffffff', 5, 2.4, .2); pop('กัน ' + e.d, e.x, 2.3, 's'); if (e.u) { shake = .5; flashUI('#fff'); } snd(1400, 500, .12, 'square', .07); snd(300, 120, .12, 'triangle', .12); break;
    case 'gbreak': pop('การ์ดแตก!', e.x, 2.6, 'k'); burst(e.x, 1.2, '#ff5a6e', 22, 4.5, .3); ring(e.x, 1.1, '#ff5a6e', 2, .4); shake = .3; stop = .1; snd(1800, 90, .5, 'sawtooth', .12); break;
    case 'break': pop('หลุดสตั้น!', e.x, 2.6, 'k'); ring(e.x, 1.1, '#ffe04d', 2, .4); burst(e.x, 1.1, '#ffe04d', 18, 4, .3); snd(500, 1500, .3, 'triangle', .13); break;
    case 'land': puff(e.x, .15, '#ffe9c8', .6, .3, .6, .4, 1); puff(e.x, .15, '#ffe9c8', .6, .3, -.6, .4, 1); break;
    case 'ko': if (e.u) finisher(e); big('K.O.'); stop = .35; shake = .45; snd(200, 30, 1, 'sawtooth', .16); break;
    case 'time': big('หมดเวลา'); break;
    case 'round': resetStage(); break;
    case 'go': big('สู้!', 700); snd(600, 900, .3, 'square', .08); break;
    case 'over': finish(); break;
  }
}
/* ---------- ultimates: a seven second film in its own world, then a giant blow ---------- */
const FS = new THREE.Scene(), FC = new THREE.PerspectiveCamera(42, 1, .1, 900); FS.add(new THREE.HemisphereLight('#ffffff', '#5a4a70', .8)); const fDir = new THREE.DirectionalLight('#ffffff', .75); fDir.position.set(3, 5, 7); FS.add(fDir);
const MOOD = { normal: ['#031b4e', '#1c9be0', '#8fe6ff', '#1668ff'], ink: ['#07020f', '#4a1296', '#c78bff', '#7a2be0'], marshal: ['#2a0508', '#d8501c', '#ffd04a', '#ff6a1a'], neon: ['#08031c', '#8a1a9c', '#5cf0ff', '#ff2fb0'] };
const lin2 = c => new THREE.Color(c).convertSRGBToLinear(), P = (q, a, b) => Math.max(0, Math.min(1, (q - a) / (b - a))), ez = u => u * u * (3 - 2 * u), out = u => 1 - (1 - u) ** 3;
const flat = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, fog: false, side: THREE.DoubleSide, depthWrite: op >= 1 });
const glow = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, fog: false, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
const M3 = (g, m, par, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); par.add(o); return o; }, G3 = (par, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); return g; };
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; };
const flameTex = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 70; i++) { const a = Math.random() * w, l = rnd(.3, 1) * h, g = x.createLinearGradient(0, h, 0, h - l); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; const t = rnd(3, 15); x.beginPath(); x.moveTo(a - t, h); x.lineTo(a, h - l); x.lineTo(a + t, h); x.fill(); } }); flameTex.wrapS = THREE.RepeatWrapping;
const earthTex = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#1466c8'; x.fillRect(0, 0, w, h); for (let k = 0; k < 9; k++) { const cx = Math.random() * w, cy = rnd(.2, .8) * h; for (let i = 0; i < 26; i++) { x.fillStyle = i % 4 ? '#2f9a4c' : '#c9b36a'; x.beginPath(); x.ellipse(cx + rnd(-46, 46), cy + rnd(-26, 26), rnd(6, 24), rnd(4, 15), rnd(0, 3), 0, 7); x.fill(); } } x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 60; i++) { x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, rnd(12, 44), rnd(2, 6), 0, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 12, w, 12); });

const fw = {}; { // things every film shares
  fw.skyC = document.createElement('canvas'); fw.skyC.width = 8; fw.skyC.height = 256; fw.skyT = new THREE.CanvasTexture(fw.skyC); fw.skyT.encoding = THREE.sRGBEncoding; fw.dome = M3(new THREE.SphereGeometry(400, 24, 24), new THREE.MeshBasicMaterial({ map: fw.skyT, side: THREE.BackSide, fog: false, depthWrite: false }), FS);
  const sp = []; for (let i = 0; i < 700; i++) { const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(340); sp.push(v.x, v.y, v.z); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); fw.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false })); FS.add(fw.stars);
  fw.near = G3(FS); const fg = new THREE.CylinderGeometry(16, 11, 5, 40); fw.floor = M3(fg, toon('#6a5a6a'), fw.near, 0, -2.53, 0); fw.cracks = G3(fw.near, 0, .02, 0); fw.crackM = glow('#ffffff', .95); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + rnd(-.15, .15), n = 7, p = []; let r2 = .3, b = a; for (let k = 0; k <= n; k++) { const w = .16 * (1 - k / n) + .01; p.push([Math.cos(b) * r2, Math.sin(b) * r2, w, b]); r2 += rnd(.6, 1.5); b += rnd(-.14, .14); } const v = [], ix = []; p.forEach(([x, z, w, q], k) => { v.push(x - Math.sin(q) * w, 0, z + Math.cos(q) * w, x + Math.sin(q) * w, 0, z - Math.cos(q) * w); if (k < n) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); M3(g, fw.crackM, fw.cracks); }
  fw.rocks = Array.from({ length: 30 }, (_, i) => { const m = M3(new THREE.DodecahedronGeometry(rnd(.12, .55)), toon(i % 2 ? '#7a687a' : '#54465a'), fw.near), a = i * 2.4, r2 = rnd(1.8, 7); m.u = { x: Math.cos(a) * r2, z: Math.min(Math.sin(a) * r2 - .5, 1.1), s: rnd(.5, 1.6), d: rnd(0, 40) }; return m; });
  fw.aura = [1, 1.35, 1.8].map((r2, i) => { const t = flameTex.clone(); t.needsUpdate = true; t.repeat.set(2 + i, 1); const m = M3(new THREE.CylinderGeometry(r2 * 1.25, r2 * .8, 5.5 + i, 28, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false }), fw.near, 0, 2.7 + i * .5, 0); m.t = t; return m; });
  fw.pillar = M3(new THREE.CylinderGeometry(.9, 1.3, 90, 26, 1, true), glow('#ffffff', .5), fw.near, 0, 45, 0); fw.pillar.material.side = THREE.BackSide; // only the far half is drawn, so the hero stays clear in front
  fw.bolts = Array.from({ length: 7 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(54), 3)); const ix = []; for (let k = 0; k < 8; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(ix); const m = M3(g, glow('#ffffff', 1), FS); m.frustumCulled = false; return m; });
  fw.lines = G3(FC, 0, 0, -6); FS.add(FC); fw.lineM = flat('#ffffff', .8); for (let i = 0; i < 54; i++) { const a = i / 54 * 6.283 + rnd(-.05, .05), r2 = rnd(2.4, 3.6), w = rnd(.012, .05), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([Math.cos(a) * r2, Math.sin(a) * r2, 0, Math.cos(a - w) * 12, Math.sin(a - w) * 12, 0, Math.cos(a + w) * 12, Math.sin(a + w) * 12, 0], 3)); M3(g, fw.lineM, fw.lines); }
  // the planet, far from everything else
  const E = fw.earth = G3(FS, 0, 0, -3000); E.ball = M3(new THREE.SphereGeometry(10, 48, 32), new THREE.MeshLambertMaterial({ map: earthTex, fog: false }), E); E.air = spr('#7fc8ff', 27, 1); E.air.position.z = -4; E.add(E.air); E.hot = M3(new THREE.SphereGeometry(1, 32, 22), flat('#ffffff'), E, 0, 3, 9); E.hot2 = M3(new THREE.SphereGeometry(1, 32, 22), glow('#ffffff', .55), E, 0, 3, 9); E.beam = M3(new THREE.CylinderGeometry(.5, .9, 60, 24, 1, true), glow('#ffffff', .9), E, 0, 12, 36); E.beam.rotation.x = 1.25; E.rings = [0, 1, 2].map(i => { const m = M3(new THREE.RingGeometry(.9, 1, 80), glow('#ffffff', .9), E); m.rotation.set(1.25 + i * .12, i * .2, 0); return m; }); E.bits = Array.from({ length: 34 }, () => { const m = M3(new THREE.DodecahedronGeometry(rnd(.12, .5)), toon('#8a6a4a'), E); m.u = V(rnd(-1, 1), rnd(-.2, 1), rnd(.1, 1)).normalize().multiplyScalar(rnd(10, 26)); return m; });
}
const setSky = (a, b) => { const x = fw.skyC.getContext('2d'), g = x.createLinearGradient(0, 30, 0, 170); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 8, 256); fw.skyT.needsUpdate = true; };
function strike(m, a, b, w) { const p = m.geometry.attributes.position, d = b.clone().sub(a), l = d.length(); for (let k = 0; k <= 8; k++) { const t = k / 8, j = k && k < 8 ? l * .07 : 0, x = a.x + d.x * t + rnd(-j, j), y = a.y + d.y * t + rnd(-j, j) * .4, z = a.z + d.z * t + rnd(-j, j), q = w * (1 - t * .7); p.setXYZ(k * 2, x - q, y, z); p.setXYZ(k * 2 + 1, x + q, y, z); } p.needsUpdate = true; m.visible = true; }

/* the giant thing each fighter summons (third shot) and what is thrown (fourth shot) */
const EPIC = {
  normal() { const g = G3(FS), waves = Array.from({ length: 9 }, (_, i) => { const w = SHOT.wave(); w.scale.set(17 + i % 3 * 4, 20 + i % 4 * 5, 22); w.position.set((i - 4) * 13, -30, -30 - i % 2 * 9); w.rotation.y = -.5 + i * .12; g.add(w); return w; }), swirl = [0, 1, 2, 3].map(i => { const m = M3(new THREE.TorusGeometry(5 + i * 2.6, .5 + i * .12, 10, 60, 5.2), toon(i % 2 ? '#bdf2ff' : '#1b9fe8'), g, 0, 1 + i * 2.2, 0); m.rotation.x = 1.5; return m; }), um = umbrella.clone(); um.visible = true; um.scale.setScalar(9); g.add(um);
    const whale = G3(g); { const b = M3(new THREE.SphereGeometry(3.4, 26, 18), toon('#1a4f9c'), whale); b.scale.set(2.1, 1, 1); const u = M3(new THREE.SphereGeometry(3.2, 24, 16), toon('#d8f2ff'), whale, .3, -.7, 0); u.scale.set(2, .8, .96); const t = M3(new THREE.ConeGeometry(1.7, 5, 12), toon('#1a4f9c'), whale, -8, .6, 0); t.rotation.z = -1.4; for (const s of [-1, 1]) { const f = M3(new THREE.SphereGeometry(1.4, 14, 10), toon('#163f80'), whale, -10.6, 1.2, s * 1.4); f.scale.set(1.1, .25, 1.2); const p = M3(new THREE.SphereGeometry(1.4, 14, 10), toon('#163f80'), whale, 2, -1.6, s * 3.2); p.scale.set(.8, .2, 1.6); M3(new THREE.SphereGeometry(.3, 12, 10), toon('#0a0a14'), whale, 5, .5, s * 2.35); } }
    return { g, up(q) { const u = ez(P(q, 150, 235)); waves.forEach((w, i) => { w.position.y = -30 + u * (34 + i % 3 * 5) + Math.sin(time * 3 + i) * 1.1; }); swirl.forEach((m, i) => { m.rotation.z += .09 + i * .02; m.scale.setScalar(.2 + u * .8); }); um.position.set(0, 9 + u * 6, 0); um.rotation.set(.12, time * 13, .1); const w = P(q, 195, 285); whale.position.set(-34 + w * 62, -12 + Math.sin(w * 3.14) * 34, -17); whale.rotation.z = .85 - w * 1.8; whale.scale.setScalar(1.35); } }; },
  ink() { const g = G3(FS), orb = (c, h) => { const o = G3(g); M3(new THREE.SphereGeometry(6, 36, 26), flat(c), o); const s = spr(h, 24, 1); s.position.z = -2; o.add(s); o.r = [0, 1, 2].map(i => { const m = M3(new THREE.TorusGeometry(7.6 + i * 1.3, .13 + i * .07, 8, 70, 4.4), flat(c === '#ffffff' ? '#0a0a0e' : '#ffffff'), o); m.rotation.set(i * 1.1, i * .7, 0); return m; }); return o; }, w = orb('#ffffff', '#ffffff'), b = orb('#07070b', '#000000'), v = SHOT.void(); g.add(v); const br = Array.from({ length: 16 }, (_, i) => { const m = M3(new THREE.RingGeometry(9 + i * 1.7, 9.5 + i * 1.7 + i % 3 * .5, 60, 1, i * 1.3, 1 + i % 4 * .5), flat(i % 3 ? '#0a0a0e' : '#8a35f0'), g, 0, 9, -14 - i * .4); return m; });
    return { g, up(q) { const u = P(q, 165, 240), e = u * u * u, m = u >= 1; for (const [o, s] of [[w, -1], [b, 1]]) { o.visible = !m; o.position.set(s * (21 * (1 - e) + .1), 9 + Math.sin(time * 2 + s) * .5, -6); o.scale.setScalar(ez(P(q, 150, 185)) * (1 + Math.sin(time * 30) * .02) + .001); o.r.forEach((k, i) => { k.rotation.z += .07 + i * .03 + e * .3; }); } v.visible = m; v.position.set(0, 9, -6); v.scale.setScalar(m ? 5 + out(P(q, 240, 290)) * 6.5 + Math.sin(time * 40) * .25 : .001); v.rings.forEach((k, i) => { k.rotation.z += .25 + i * .1; k.rotation.x += .03; }); br.forEach((k, i) => { k.visible = q > 176 + i * 3; k.rotation.z += (i % 2 ? 1 : -1) * (.02 + e * .08); }); } }; },
  marshal() { const g = G3(FS), ships = Array.from({ length: 9 }, (_, i) => { const s = G3(g), hull = toon(i % 2 ? '#3a4256' : '#2b3246'), gold = toon('#f0b02c'), red = toon('#c22c1c'); const b = M3(new THREE.SphereGeometry(1, 26, 16), hull, s); b.scale.set(7.5, 1.7, 2.1); M3(new THREE.BoxGeometry(6, 1.3, 1.9), hull, s, -.6, 1.7, 0); M3(new THREE.BoxGeometry(2.6, 1.2, 1.4), red, s, -1, 2.9, 0); const t = M3(new THREE.TorusGeometry(1.95, .13, 8, 40), gold, s, 1.4, 0, 0); t.rotation.y = 1.57; const t2 = M3(new THREE.TorusGeometry(1.75, .13, 8, 40), gold, s, -3.2, 0, 0); t2.rotation.y = 1.57; for (const z of [-1, 1]) { const w = M3(new THREE.BoxGeometry(3.6, .18, 3), gold, s, -2, -.1, z * 2.8); w.rotation.x = z * .25; } s.fl = [0, 1, 2].map(k => { const c = M3(new THREE.CylinderGeometry(.27, .36, 4.4, 14), toon('#181b26'), s, 3.6 - k * 2.2, -1.35, 1.4); c.rotation.z = 1.15; const f = spr('#ffb84a', 5, 0); f.position.set(5.9 - k * 2.2, -2.5, 1.5); s.add(f); return f; }); s.u = { x: -15 + (i % 3) * 14 - (i > 5 ? 5 : 0), y: 12 + Math.floor(i / 3) * 6.2 + (i % 2) * 1.4, z: -12 - Math.floor(i / 3) * 10 }; return s; }), cones = [0, 1, 2, 3, 4].map(i => { const m = M3(new THREE.ConeGeometry(3, 34, 22, 1, true), glow('#ffd98a', .16), g, (i - 2) * 9, 15, -8); return m; });
    return { g, up(q) { const u = out(P(q, 150, 215)); ships.forEach((s, i) => { s.position.set(s.u.x - (1 - u) * (70 + i * 8), s.u.y + Math.sin(time * 1.5 + i) * .35, s.u.z); s.fl.forEach((f, k) => { const on = q > 235 && (Math.floor(q / 3) + i * 2 + k * 5) % 7 < 2; f.visible = on; if (on) f.scale.setScalar(rnd(4, 8)); }); }); if (q > 235) shake = Math.max(shake, .3); cones.forEach((c, i) => { c.rotation.z = Math.sin(time * 1.7 + i) * .3; }); } }; },
  neon() { const g = G3(FS), boxes = [], cols = ['#22e0ff', '#ff5cc8', '#ffe04d', '#8a5cff']; for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { if (y < 1 && x > 2 && x < 5) continue; const a = (x - 3.5) * .27, b = G3(g, Math.sin(a) * 26, 2.8 + y * 5.6, -Math.cos(a) * 26 + 8); b.rotation.y = -a; M3(new THREE.BoxGeometry(5.6, 5.3, 2), toon('#191230'), b); const c = M3(new THREE.CylinderGeometry(2.1, 1.3, .7, 26), toon('#3d2f70'), b, 0, 0, 1.15); c.rotation.x = 1.57; const d = M3(new THREE.TorusGeometry(2.25, .13, 8, 34), flat(cols[(x + y) % 4]), b, 0, 0, 1.2), e = M3(new THREE.CircleGeometry(.75, 22), flat(cols[(x + y + 1) % 4]), b, 0, 0, 1.6); boxes.push([b, c, e, d, x + y]); } const ball = M3(new THREE.IcosahedronGeometry(4.2, 2), new THREE.MeshPhongMaterial({ color: '#e8e4ff', specular: '#ffffff', shininess: 90, flatShading: true, fog: false }), g, 0, 16, 0), las = Array.from({ length: 22 }, (_, i) => { const p = G3(g, 0, 16, 0), m = M3(new THREE.CylinderGeometry(.09, .09, 90, 6, 1, true), glow(cols[i % 4], .85), p, 0, 45, 0); p.u = [i * 2.4, .7 + i % 5 * .5]; return p; });
    return { g, up(q) { const beat = Math.abs(Math.sin(time * 9)), u = P(q, 150, 200); boxes.forEach(([b, c, e, d, n]) => { const k = ez(P(q, 150 + n * 4, 172 + n * 4)); b.scale.setScalar(k * (1 + beat * .05) + .001); c.position.z = 1.15 + beat * .5; e.position.z = 1.55 + beat * .5; }); ball.position.y = 34 - out(P(q, 170, 225)) * 17; ball.scale.setScalar(1 + P(q, 235, 290) * 1.3 + beat * .06); ball.rotation.y += .05; las.forEach((p, i) => { p.visible = q > 205 + i; p.position.y = ball.position.y; p.rotation.set(p.u[1] + Math.sin(time * 2 + i) * .5 + 1, 0, p.u[0] + time * (i % 2 ? 1.1 : -1.1)); }); shake = Math.max(shake, beat > .9 && q > 180 ? .16 : 0); } }; } };
const THROW = {
  normal() { const g = G3(FS); for (let i = 0; i < 5; i++) { const w = SHOT.wave(); w.scale.set(7, 8 - i % 2, 11); w.position.set(-i * 1.1, -.3, (i - 2) * 2.6); g.add(w); } return g; },
  ink() { const g = G3(FS), v = SHOT.void(); v.scale.setScalar(2.4); v.position.y = 2.1; g.add(v); g.v = v; return g; },
  marshal() { const g = G3(FS); g.s = Array.from({ length: 22 }, (_, i) => { const b = G3(g, rnd(-7, 4), rnd(-.5, 9), rnd(-6, 6)); M3(new THREE.SphereGeometry(.45, 14, 10), toon('#2b2430'), b); const f = spr('#ff9a2e', 3, 0); f.scale.set(4.6, 1.5, 1); f.position.x = -1.7; b.add(f); return b; }); return g; },
  neon() { const g = G3(FS); ['#8a5cff', '#ff5cc8', '#22e0ff', '#ffffff'].forEach((c, i) => { const m = M3(new THREE.CylinderGeometry(2.6 - i * .6, 2.6 - i * .6, 60, 26, 1, true), i === 3 ? flat(c) : glow(c, .5), g, -30, 1.6, 0); m.rotation.z = 1.57; }); g.r = Array.from({ length: 7 }, (_, i) => { const m = M3(new THREE.TorusGeometry(3.2, .16, 8, 40), flat(i % 2 ? '#22e0ff' : '#ff5cc8'), g, -i * 4, 1.6, 0); m.rotation.y = 1.57; return m; }); return g; } };
const epic = {}, thrown = {}; let filming = null;
function filmStart(i) {
  const f = G.S.p[i], k = f.skin, m = MOOD[k]; if (!epic[k]) { epic[k] = EPIC[k](); thrown[k] = THROW[k](); }
  Object.keys(epic).forEach(n => { epic[n].g.visible = thrown[n].visible = false; }); filming = { i, k, last: 0, m, ext: 0 }; FS.add(stage[0].g, stage[1].g); FS.add(brollies[i]); stage[i].c = {}; stage[1 - i].c = {};
  pops.splice(0).forEach(q => q.e.remove()); setSky(m[0], m[1]); fDir.color.copy(lin2(m[2])); fw.crackM.color.copy(lin2(m[2])); fw.pillar.material.color.copy(lin2(m[3])); fw.aura.forEach((a, n) => a.material.color.copy(lin2(n % 2 ? m[2] : m[3]))); fw.lineM.color.copy(lin2(k === 'ink' ? '#ffffff' : m[2])); fw.bolts.forEach((b, n) => b.material.color.copy(lin2(n % 2 ? '#ffffff' : m[2]))); const E = fw.earth; for (const o of [E.hot2, E.beam, ...E.rings]) o.material.color.copy(lin2(m[3]));
  $('cut').className = 'c' + i + ' ' + k; $('cn').textContent = FIGHTERS[k].ult.n; $('cl').textContent = FIGHTERS[k].ult.line; $('cut').hidden = false; $('skip').hidden = G.mode !== 'bot'; document.body.classList.add('film'); navigator.vibrate && navigator.vibrate(60);
}
function filmOff() { if (filming) { filming = null; stage.forEach(o => { if (o) { scene.add(o.g); o.c = {}; o.g.visible = !o.gone; } }); brollies.forEach(b => { scene.add(b); b.visible = false; b.scale.setScalar(1); }); } $('cut').hidden = $('skip').hidden = true; document.body.classList.remove('film'); }
const flashUI = c => { const e = $('fl'); e.style.background = c; e.className = ''; void e.offsetWidth; e.className = 'on'; };
const BEATS = [[1, () => { snd(70, 200, 1.4, 'sawtooth', .1); snd(3000, 400, .6, 'sine', .14, 1); }], [70, () => { flashUI('#fff'); snd(60, 40, 1.4, 'sine', .32); snd(400, 40, 1.2, 'sine', .3, 1); }], [105, () => snd(90, 1400, 1.6, 'sawtooth', .09)], [150, k => { flashUI(k === 'ink' ? '#000' : '#fff'); snd(50, 30, 2, 'sine', .34); snd(200, 900, 1.3, 'triangle', .13); }], [240, k => { flashUI('#fff'); shake = .8; if (k === 'ink') setSky('#2a0a5c', '#c78bff'); snd(140, 25, 1.6, 'sine', .36); snd(2500, 60, 1.4, 'sine', .3, 1); }], [300, () => { flashUI('#fff'); snd(120, 700, 1, 'sawtooth', .14); snd(1800, 90, 1.1, 'sine', .28, 1); }], [362, () => flashUI('#fff')], [366, () => { snd(40, 25, 2, 'sine', .4); }], [384, () => { shake = 1; snd(200, 20, 2, 'sine', .4, 1); snd(90, 25, 1.8, 'sawtooth', .16); }], [CINE - 8, () => flashUI('#fff')]];
function filmFrame(dt) {
  const F = filming, q = G.S.cine ? G.S.cine.t : CINE, k = F.k, me = stage[F.i], foe = stage[1 - F.i], E = fw.earth, near = q < 362, epicOn = q >= 150 && q < 300, thr = q >= 300 && q < 362;
  for (const [t, fn] of BEATS) if (F.last < t && q >= t) fn(k); if (k === 'ink' && F.last < 176 && q >= 176) { setSky('#ffffff', '#d9d4e6'); flashUI('#fff'); } if (k === 'ink' && F.last < 300 && q >= 300) setSky(F.m[0], F.m[1]); F.last = q;
  const lift = ez(P(q, 95, 150)) * 1.6, y = thr ? .4 : lift; draw(me, { ...G.S.p[F.i], x: 0, y, face: 1, act: 'ult', t: q - CINE, film: 1 }, time, dt, thr ? 1.45 : q >= 150 ? .1 : .3); me.g.visible = near; me.sh.visible = foe.sh.visible = false; foe.g.visible = thr; if (thr) draw(foe, { ...G.S.p[1 - F.i], x: 9, y: 0, face: -1, act: 'stun', t: 5, stun: 99 }, time, dt, -1.35);
  const br = brollies[F.i]; br.visible = near && k === 'normal' && !epicOn; if (br.visible) { br.position.set(0, 2.6 + y, 0); br.rotation.set(.2, time * 24, .15); br.scale.setScalar(1.2); }
  fw.near.visible = near; fw.earth.visible = !near; fw.stars.visible = !near || k !== 'normal'; epic[k].g.visible = epicOn; if (epicOn) epic[k].up(q); const T3 = thrown[k]; T3.visible = thr;
  const pw = ez(P(q, 74, 125)); fw.floor.visible = near; fw.cracks.scale.setScalar(.05 + pw * 1.1); fw.crackM.opacity = .7 + .3 * Math.sin(time * 30); fw.rocks.forEach(m => { const u = P(q, 80 + m.u.d, 150); m.position.set(m.u.x, -.3 + ez(u) * m.u.s * 2.6 + Math.sin(time * 2 + m.u.d) * .15 * u + Math.max(0, q - 150) * .012 * m.u.s, m.u.z); m.rotation.x += .02 * m.u.s; m.rotation.y += .03; });
  fw.aura.forEach((a, i) => { a.visible = near && q > 40; a.position.y = 2.7 + i * .5 + y * .6; a.t.offset.x += dt * (i % 2 ? 1.3 : -1.7); a.scale.set(1, .5 + P(q, 40, 130) * (1 + Math.sin(time * 17 + i) * .12), 1); a.material.opacity = (q < 70 ? .35 : epicOn ? .7 : .5) * (thr ? .6 : 1); }); fw.pillar.visible = near && q > 104 && !thr; fw.pillar.scale.set(pw * (1 + Math.sin(time * 34) * .16), 1, pw * (1 + Math.sin(time * 34) * .16)); fw.pillar.material.opacity = epicOn ? .22 : .4;
  if (Math.floor(time * 18) !== F.ext) { F.ext = Math.floor(time * 18); fw.bolts.forEach((b, i) => { b.visible = false; if (near && q > 55 && Math.random() < (epicOn ? .55 : .7)) { const a = rnd(0, 6.3), r2 = epicOn ? rnd(6, 26) : rnd(1.2, 4.5); strike(b, V(Math.cos(a) * r2, epicOn ? 34 : rnd(4, 9), Math.sin(a) * r2 - (epicOn ? 14 : 0)), V(Math.cos(a + .5) * r2 * .5, .05, Math.sin(a + .5) * r2 * .5 - (epicOn ? 8 : 0)), epicOn ? .22 : .06); } }); }
  if (near && !epicOn && !thr && Math.random() < .8) { const a = rnd(0, 6.3), r2 = rnd(1.4, 3), p = spr(F.m[Math.random() < .5 ? 2 : 3], rnd(.12, .4)); p.position.set(Math.cos(a) * r2, rnd(0, 3) + y, Math.sin(a) * r2 * .7); const v = V(0, 1.3 + y, 0).sub(p.position).multiplyScalar(2.2); FS.add(p); fx.push({ o: p, t: 0, life: .42, up: (o, u, d2) => { o.position.addScaledVector(v, d2); o.material.opacity = u < .2 ? u * 5 : 1 - u; } }); }
  if (thr) { const u = P(q, 300, 362), e = u * u; T3.position.set(.8 + e * 8.6, 0, 0); T3.scale.setScalar(k === 'ink' ? .6 + e * .9 : k === 'neon' ? .5 + e * .55 : .55 + e * .5); if (T3.v) T3.v.rings.forEach((o, i) => { o.rotation.z += .3 + i * .1; }); if (T3.s) T3.s.forEach((s, i) => { s.position.y = Math.max(.3, s.position.y); }); if (T3.r) T3.r.forEach((o, i) => { o.position.x = -((i * 4 + time * -26) % 28 + 28) % 28; }); shake = Math.max(shake, .35); }
  if (!near) { const u = P(q, 384, 440), h = out(u); E.ball.rotation.y = 1.2 + time * .05; E.hot.scale.setScalar(.02 + h * 4.2); E.hot2.scale.setScalar(.03 + h * 7.6 + Math.sin(time * 40) * .15); E.beam.visible = q > 372; E.beam.scale.set(.4 + h * 2.4, 1, .4 + h * 2.4); E.rings.forEach((m, i) => { m.visible = u > 0; m.scale.setScalar(8 + out(P(q, 384 + i * 8, 450)) * (26 + i * 9)); m.material.opacity = .95 - u * .5; }); E.bits.forEach(m => { m.visible = u > 0; m.position.set(0, 3, 9).addScaledVector(m.u, h); m.rotation.x += .07; }); }
  // camera
  const wide = Math.max(1, .85 / FC.aspect), hy = 1.72 + y; let p, l, fov = 42, roll = 0;
  if (q < 38) { p = [.32 - q * .004, 1.74, (1.5 - q * .008) * wide]; l = [0, 1.73, 0]; fov = 38; } // eyes
  else if (q < 70) { const u = q - 38; p = [-1.1 - u * .01, 1.1, (2.6 + u * .02) * wide]; l = [0, 1.45, 0]; roll = -.16; }
  else if (q < 150) { const u = q - 70, a = -.7 + u * .0165; p = [Math.sin(a) * (4 + u * .012) * wide, .35 + u * .006, Math.cos(a) * (4 + u * .012) * wide]; l = [0, 1.3 + y * .8, 0]; roll = Math.sin(u * .04) * .08; fov = 48; }
  else if (q < 300) { const u = P(q, 150, 300), z = ez(P(q, 150, 200)); p = [Math.sin(-.35 + u * .7) * 26 * Math.sqrt(wide), 2.2 + z * 3 - u * 1.5, 7 + z * 23 * Math.sqrt(wide)]; l = [0, 3 + z * 8, -4]; fov = 52; roll = Math.sin(u * 5) * .06; if (q > 240) { p[2] -= out(P(q, 240, 300)) * 5; } }
  else if (q < 326) { const u = q - 300; p = [-3.4 - u * .03, 2.7, 3.2 * wide]; l = [6, 1.5, 0]; fov = 54; roll = .1; }
  else if (q < 362) { const u = q - 326; p = [13.4 + u * .02, 1.25, 1.05]; l = [3, 2, 0]; fov = 60; roll = -.12; }
  else { const u = P(q, 362, CINE); p = [Math.sin(-.3 + u * .5) * 34, 6 + u * 4, -3000 + (34 + ez(u) * 22) * Math.sqrt(wide)]; l = [0, 1.5, -3000]; fov = 46; }
  const s = calm ? 0 : shake * (q >= 150 && q < 300 || q >= 362 ? .9 : .22); FC.aspect = W / H; FC.fov = fov; FC.position.set(p[0] + rnd(-s, s), p[1] + rnd(-s, s), p[2]); FC.up.set(Math.sin(roll), Math.cos(roll), 0); FC.lookAt(l[0], l[1], l[2]); FC.updateProjectionMatrix(); fw.dome.position.copy(FC.position); fw.stars.position.copy(FC.position); fw.lines.visible = q < 70 || thr; fw.lines.rotation.z = Math.floor(time * 20) * .7; fw.lines.scale.set(Math.max(.55, FC.aspect * .8), 1, 1); shake = Math.max(0, shake - dt);
  $('cl').style.opacity = q > 12 && q < 148 ? 1 : 0; const n = $('cn'), on = q > 186 && q < 298; if (on !== F.on) { F.on = on; n.className = on ? 'on' : ''; if (on) { shake = .6; snd(180, 60, .5, 'square', .12); } }
}
/* the blow itself, back on the beach */
function nova(x, skin, last) {
  const m = MOOD[skin], ink = skin === 'ink', R3 = last ? 3.4 : 1.6; flashUI(ink ? '#1a0633' : '#fff'); shake = last ? .9 : .4; stop = Math.max(stop, last ? .16 : .06); if (last) { document.body.classList.remove('neg'); void document.body.offsetWidth; document.body.classList.add('neg'); setTimeout(() => document.body.classList.remove('neg'), 170); navigator.vibrate && navigator.vibrate(120); }
  for (const [c, s, op] of [[m[3], 1, .55], [m[2], .72, .8], ['#ffffff', .45, 1]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), basic(c, op)); o.position.set(x, .7, -.2); add(o, last ? .75 : .4, (b, u) => { b.scale.setScalar(.2 + out(u) * R3 * s); b.material.opacity = op * (1 - u * u); }); }
  for (const [c, w, op] of [[m[3], 1, .6], ['#ffffff', .45, .95]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 1.2, 26, 22, 1, true), basic(c, op)); o.position.set(x, 13, -.3); add(o, last ? 1 : .4, (b, u) => { const k = Math.sin(Math.min(1, u * 1.3 + .15) * Math.PI) * (last ? 1.3 : .6) + .02; b.scale.set(k, 1, k); b.material.opacity = op * (1 - u); }); }
  for (let i = 0; i < (last ? 4 : 2); i++) { ring(x, .1, i % 2 ? '#ffffff' : m[2], (last ? 5 : 2.4) + i, .5 + i * .14, 1); ring(x, 1.1, i % 2 ? m[2] : m[3], (last ? 4 : 2) + i * .6, .4 + i * .1); }
  for (let i = 0; i < (last ? 22 : 7); i++) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(.06, .24)), toon(i % 3 ? '#b98a5e' : '#8a6a54')); o.position.set(x + rnd(-.6, .6), .2, rnd(-.6, .8)); const v = V(rnd(-4, 4), rnd(3, 9), rnd(-1.5, 2.5)); add(o, rnd(.8, 1.4), (b, u, d2) => { v.y -= 14 * d2; b.position.addScaledVector(v, d2); if (b.position.y < .1) { b.position.y = .1; v.set(0, 0, 0); } b.rotation.x += d2 * 9; b.scale.setScalar(1 - u * u); }); }
  snd(150, 22, last ? 1.6 : .5, 'sine', .4, 1); snd(75, 24, last ? 1.5 : .4, 'sine', .34);
}
let snap = 0;
function finisher(e) { // the loser bursts into colour; for ink the picture itself is slashed in two
  const o = stage[e.i], h = SKINS[e.s], ink = e.s === 'ink'; if (o) { o.gone = 1; o.g.visible = o.sh.visible = false; }
  for (let i = 0; i < 46; i++) puff(e.x + rnd(-.3, .3), rnd(.1, 2.2), ink ? ['#0a0a0e', '#8a35f0', '#ffffff'][i % 3] : i % 2 ? h.a : '#ffffff', rnd(.2, .6), rnd(.6, 1.3), rnd(-3.4, 3.4), rnd(-.5, 4), ink, -5); ring(e.x, 1.1, ink ? '#8a35f0' : h.a, 3.4, .6); if (ink) snap = 2;
}
function slash() { // two halves of the last picture slide apart
  const box = $('slash'); box.textContent = ''; box.className = G.S.p[G.S.win] && G.S.p[G.S.win].face < 0 ? 'm' : ''; for (const n of ['a', 'b']) { const c = document.createElement('canvas'), k = Math.min(1, 900 / R.domElement.width); c.width = R.domElement.width * k; c.height = R.domElement.height * k; c.getContext('2d').drawImage(R.domElement, 0, 0, c.width, c.height); c.className = n; box.append(c); } box.hidden = false; snd(3000, 150, .5, 'sine', .3, 1); setTimeout(() => { box.hidden = true; box.textContent = ''; }, 1150);
}
let bt; function big(t, ms) { const e = $('big'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'pop'; clearTimeout(bt); if (ms) bt = setTimeout(() => e.textContent = '', ms); }

/* ---------- input: keyboard + touch ---------- */
let held = 0, tapped = 0; const keyMask = { a: IN.L, arrowleft: IN.L, d: IN.R, arrowright: IN.R, ' ': IN.B, s: IN.B, arrowdown: IN.B, j: IN.A, k: IN.S1, l: IN.S2, u: IN.S3, 1: IN.S1, 2: IN.S2, 3: IN.S3 }, codeMask = { KeyA: IN.L, KeyD: IN.R, KeyS: IN.B, KeyJ: IN.A, KeyK: IN.S1, KeyL: IN.S2, KeyU: IN.S3, Digit1: IN.S1, Digit2: IN.S2, Digit3: IN.S3, Space: IN.B };
const maskOf = e => codeMask[e.code] || keyMask[e.key.toLowerCase()] || 0; // e.code keeps working on a Thai keyboard layout
addEventListener('keydown', e => { if (!G || e.target.tagName === 'INPUT') return; const m = maskOf(e); if (!m) return; e.preventDefault(); if (!e.repeat) { held |= m; tapped |= m; } }); addEventListener('keyup', e => { held &= ~maskOf(e); }); addEventListener('blur', () => { held = 0; });
for (const [id, m] of [['k0', IN.S1], ['k1', IN.S2], ['k2', IN.S3], ['guard', IN.B], ['hit', IN.A]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); held |= m; tapped |= m; b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { held &= ~m; b.classList.remove('on'); }); }
const mv = $('move'); let mp = null; const steer = e => { const r = mv.getBoundingClientRect(), l = e.clientX < r.left + r.width / 2, m = l ? IN.L : IN.R; held = held & ~(IN.L | IN.R) | m; $('ml').classList.toggle('on', l); $('mr').classList.toggle('on', !l); };
mv.addEventListener('pointerdown', e => { e.preventDefault(); mp = e.pointerId; try { mv.setPointerCapture(mp); } catch (x) {} steer(e); tapped |= held & (IN.L | IN.R); }); mv.addEventListener('pointermove', e => { if (e.pointerId === mp) steer(e); }); for (const n of ['pointerup', 'pointercancel']) mv.addEventListener(n, e => { if (e.pointerId !== mp) return; mp = null; held &= ~(IN.L | IN.R); $('ml').classList.remove('on'); $('mr').classList.remove('on'); }); addEventListener('contextmenu', e => e.preventDefault());
const take = () => { const m = held | tapped; tapped = 0; return m; };

/* ---------- match ---------- */
let G = null; // {S, mode:'bot'|'host'|'guest', me, names, lv}
function resetStage() { G.S.p.forEach((f, i) => { const o = stage[i]; o.x = null; o.c = {}; o.gone = 0; o.g.visible = o.sh.visible = true; }); }
function begin(mode, me, a, b, lv) {
  G = { S: Core.make(a.skin, b.skin), mode, me, names: [a.name, b.name], lv, bot: {}, acc: 0, q: [], sent: -1, out: [], n: 0, heard: performance.now(), done: false }; put(0, a.skin); put(1, b.skin); held = tapped = 0;
  for (const id of ['menu', 'title', 'end', 'wait', 'rank']) $(id).hidden = true; $('home').hidden = true; size(); for (const id of ['hud', 'pad', 'quit']) $(id).hidden = false;
  [a, b].forEach((p, i) => { const s = document.querySelector('.s' + i); s.querySelector('img').src = img(p.skin); s.querySelector('span').textContent = p.name; });
  FIGHTERS[[a, b][me].skin].skills.forEach((k, i) => { const e = $('k' + i); e.innerHTML = '<span></span><u></u><b></b>'; e.firstChild.textContent = k.n; e.style.setProperty('--c', TINT[[a, b][me].skin] + 'e6'); e.setAttribute('aria-label', k.n); }); $('k2').innerHTML = '<span>อันติ</span><b></b>'; $('k2').setAttribute('aria-label', 'อันติ ' + FIGHTERS[[a, b][me].skin].ult.n); last5 = {};
}
const botStart = () => { const ks = KEYS.filter(k => k !== S.skin), k = ks[Math.floor(Math.random() * ks.length)]; begin('bot', 0, { skin: S.skin, name: S.name || 'คุณ' }, { skin: k, name: 'บอท ' + LV[S.lv] }, S.lv); };
const slim = (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;
function tick(dt) {
  G.acc = Math.min(G.acc + dt, .1);
  while (G && G.acc >= 1 / 60) {
    G.acc -= 1 / 60; const mine = take();
    if (G.mode === 'guest') { if (mine !== G.sent) { G.sent = mine; ws.say(mine); } if (performance.now() - G.heard > 9000) return dropped(); continue; }
    let foe; if (G.mode === 'bot') foe = Core.bot(G.S, 1, G.bot, G.lv); else { if (G.q.length) G.rin = G.q.shift(); foe = G.rin || 0; }
    Core.step(G.S, mine, foe); const ev = G.S.ev;
    if (G.mode === 'host') { G.out.push(...ev); if (++G.n % 2 === 0 || G.S.phase === 'over') { ws.say({ s: { ...G.S, ev: G.out } }); G.out = []; } }
    for (const e of ev) { onEvent(e); if (!G) return; }
  }
}
function finish() {
  if (G.done) return; G.done = true; const won = G.S.w[G.me] >= RULE.wins, on = G.mode !== 'bot', p = won ? on ? 5 : G.lv + 1 : 0; result(won, p, won ? `ชนะ ${G.names[1 - G.me]}` : `${G.names[1 - G.me]} ชนะไป`);
}
function result(won, p, text) {
  G.done = true; if (won) { S.win++; S.pts += p; } else S.lose++; save(); NET.push(); const on = G.mode !== 'bot';
  setTimeout(() => { if (!G || !G.done) return; $('big').textContent = ''; $('et').textContent = won ? 'ชนะ!' : 'แพ้แล้ว'; $('ep').textContent = text + (p ? ` ได้ +${p} คะแนน รวม ${S.pts}` : '') + (won && !S.name ? ' ตั้งชื่อในหน้าอันดับเพื่อขึ้นตาราง' : ''); $('again').textContent = on ? 'หาคู่ใหม่' : 'สู้อีกครั้ง'; $('end').hidden = false; $('pad').hidden = $('quit').hidden = true; }, 900); if (won) [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => snd(f, f, .25, 'triangle', .12), i * 120));
}
function dropped() { if (!G || G.done) return; const n = G.names[1 - G.me]; G.done = true; ws.close(); $('et').textContent = 'หลุดการเชื่อมต่อ'; $('ep').textContent = `ขาดการติดต่อกับ ${n} แมตช์นี้ไม่คิดคะแนน`; $('again').textContent = 'หาคู่ใหม่'; $('end').hidden = false; $('pad').hidden = $('quit').hidden = true; }
function menu() {
  G = null; filmOff(); $('slash').hidden = true; ws.close(); $('big').textContent = ''; for (const id of ['hud', 'pad', 'quit', 'end', 'wait']) $(id).hidden = true; for (const id of ['menu', 'title']) $(id).hidden = false; $('home').hidden = NET.kind !== 'http'; drawShots([], 0, 0); brollies.forEach(b => b.visible = false); put(1, null); put(0, S.skin); menuUI(); size();
}

/* ---------- live play over the game server ---------- */
const ws = { w: null,
  open(first) { ws.close(); let w; try { w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); } catch (e) { return waitUI('ต่อไม่ได้', 'เซิร์ฟเวอร์ออนไลน์ใช้ไม่ได้ตอนนี้'); } ws.w = w;
    w.onopen = () => w.send(JSON.stringify({ ...first, name: S.name || 'ไร้ชื่อ', skin: S.skin }));
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (w !== ws.w) return;
      if (m.t === 'wait') waitUI(m.code ? 'รอเพื่อน' : 'กำลังหาคู่…', m.code ? 'ให้เพื่อนกด ห้องเพื่อน แล้วใส่รหัสนี้' : 'เปิดหน้านี้ค้างไว้ เจอคู่เมื่อไหร่เริ่มทันที', m.code);
      else if (m.t === 'err') { waitUI('ไม่พบห้องนี้', 'เช็กรหัสอีกครั้ง หรือให้เพื่อนสร้างห้องใหม่', '', 1); }
      else if (m.t === 'start') { const me = { skin: S.skin, name: S.name || 'คุณ' }, f = { skin: FIGHTERS[m.foe.skin] ? m.foe.skin : 'normal', name: String(m.foe.name).slice(0, 14) }; m.you ? begin('guest', 1, f, me) : begin('host', 0, me, f); }
      else if (m.t === 'm' && G) { if (G.mode === 'host' && typeof m.d === 'number') { if (G.q.length < 30) G.q.push(m.d & 127); } else if (G.mode === 'guest' && m.d && m.d.s && !G.done) { G.heard = performance.now(); const s = m.d.s; if (!Array.isArray(s.p) || s.p.length !== 2 || s.p.some((p, i) => !p || p.skin !== G.S.p[i].skin)) return; G.S = s; for (const x of s.ev || []) { onEvent(x); if (!G) break; } } }
      else if (m.t === 'left' && G && !G.done) result(true, 5, `${G.names[1 - G.me]} ออกจากแมตช์`); };
    w.onclose = () => { if (w !== ws.w) return; ws.w = null; if (G && G.mode !== 'bot') dropped(); else if (!$('wait').hidden) waitUI('ต่อไม่ได้', 'เซิร์ฟเวอร์อาจกำลังตื่น รอสัก 1 นาทีแล้วลองใหม่', '', 1); }; },
  say(d) { if (ws.w && ws.w.readyState === 1) ws.w.send(JSON.stringify({ t: 'm', d }, slim)); },
  close() { const w = ws.w; ws.w = null; if (w) w.close(); } };
function waitUI(t, p, code, form) { $('wait').hidden = false; $('wt').textContent = t; $('wp').textContent = p; $('code').textContent = code || ''; $('join').hidden = $('make').hidden = !form; }
const online = f => () => { wake(); if (NET.kind !== 'http') return waitUI('ยังสู้ออนไลน์ไม่ได้', NET.kind === 'db' ? 'โหมดสู้คนจริงใช้ได้ในเว็บ Render ของเกม ในหน้านี้เล่นกับบอทและเก็บอันดับได้' : 'ยังต่อเซิร์ฟเวอร์ไม่ได้ เล่นกับบอทไปก่อนได้เลย'); f(); };
$('find').onclick = online(() => { waitUI('กำลังเชื่อมต่อ…', ''); ws.open({ t: 'find' }); }); $('friend').onclick = online(() => waitUI('ห้องเพื่อน', 'สร้างห้องแล้วส่งรหัสให้เพื่อน หรือใส่รหัสที่ได้มา', '', 1));
$('make').onclick = () => { waitUI('กำลังสร้างห้อง…', ''); ws.open({ t: 'make' }); }; $('join').onsubmit = e => { e.preventDefault(); const c = $('jc').value.trim(); if (/^\d{4}$/.test(c)) { waitUI('กำลังเข้าห้อง…', ''); ws.open({ t: 'join', code: c }); } }; $('cancel').onclick = () => { ws.close(); $('wait').hidden = true; };

/* ---------- ranking ---------- */
const num = v => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.min(1e6, Math.max(0, v)) : 0; }, clean = (id, d) => ({ id, name: String(d.name || 'ไร้ชื่อ').slice(0, 14), pts: num(d.pts), win: num(d.win), lose: num(d.lose), skin: Object.hasOwn(FIGHTERS, d.skin) ? d.skin : 'normal' });
const NET = { kind: '', db: null, rows: [], state: 'load', busy: false, again: false,
  async init() {
    try { if (window.claude && claude.use) {
      NET.kind = 'db'; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db) { NET.state = 'off'; return rankUI(); }
      const id = user ? await user.id() : null; S.pid = id || S.pid || 'g_' + Math.random().toString(36).slice(2, 12); save(); NET.db = db;
      db.collection('fighters').orderBy('pts', 'desc').limit(200).onSnapshot(q => { NET.rows = q.docs.map(d => clean(d.id, d.data() || {})); if (NET.state !== 'deny') NET.state = 'ok'; rankUI(); }, () => { NET.state = 'off'; rankUI(); });
    } else { if (!/^[a-f0-9]{32}$/.test(S.key)) { S.key = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); save(); } await NET.load(); } } catch (e) { NET.state = 'off'; rankUI(); }
  },
  async load() { if (NET.kind === 'db') return; try { const q = await fetch('api/fight'); if (!q.ok) throw 0; NET.rows = (await q.json()).rows.map(d => clean(d.id, d.data || {})); NET.kind = 'http'; NET.state = 'ok'; if (!G) $('home').hidden = false; } catch (e) { NET.state = 'off'; } rankUI(); },
  async push() {
    if (!S.name) return; if (NET.busy) { NET.again = true; return; } NET.busy = true; const data = { name: S.name, pts: S.pts, win: S.win, lose: S.lose, skin: S.skin };
    try { if (NET.db) await NET.db.doc('fighters/' + S.pid).set(data); else if (NET.kind !== 'db') { const q = await fetch('api/fight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: S.key, data }) }); if (!q.ok) throw 0; S.pid = (await q.json()).id; save(); await NET.load(); } }
    catch (e) { NET.state = e && e.code === 'invalid_argument' ? 'deny' : 'off'; rankUI(); }
    NET.busy = false; if (NET.again) { NET.again = false; NET.push(); }
  } };
function rankUI() {
  if ($('rank').hidden) return; const L = $('rlist'); L.textContent = '';
  $('rmsg').textContent = !S.name ? 'ตั้งชื่อก่อน แล้วคะแนนจะขึ้นอันดับเอง' : NET.state === 'load' ? 'กำลังเชื่อมต่อ…' : NET.state === 'off' ? 'ต่อเซิร์ฟเวอร์อันดับไม่ได้ คะแนนของคุณยังเก็บไว้ในเครื่อง' : NET.state === 'deny' ? 'ดูอันดับได้ แต่บัญชีนี้ยังส่งคะแนนไม่ได้' : 'ชนะบอท +1 ถึง +3 ชนะคนจริง +5';
  NET.rows.slice().sort((a, b) => b.pts - a.pts || b.win - a.win).slice(0, 100).forEach((r, i) => { const e = document.createElement('div'), n = document.createElement('b'), im = document.createElement('img'), t = document.createElement('span'), nm = document.createElement('strong'), p = document.createElement('em'); e.className = 'rk' + (r.id === S.pid ? ' me' : ''); n.textContent = i + 1; im.alt = ''; im.src = img(r.skin); nm.textContent = r.name; t.append(nm, `ชนะ ${r.win} แพ้ ${r.lose}`); p.textContent = r.pts; e.append(n, im, t, p); L.append(e); });
}
$('ranks').onclick = () => { $('rank').hidden = false; $('nick').value = S.name; rankUI(); NET.load(); }; $('rclose').onclick = () => { $('rank').hidden = true; };
$('nform').onsubmit = e => { e.preventDefault(); const v = $('nick').value.trim().slice(0, 14); if (!v) return; S.name = v; save(); $('nick').blur(); rankUI(); NET.push(); };

/* ---------- menu ---------- */
function menuUI() {
  $('pick').innerHTML = KEYS.map(k => `<button id="p-${k}" class="${k === S.skin ? 'on' : ''}"><img alt="" src="${img(k)}">${SKINS[k].n}</button>`).join(''); KEYS.forEach(k => $('p-' + k).onclick = () => { S.skin = k; save(); put(0, k); menuUI(); snd(500, 800, .1, 'triangle', .08); });
  const f = FIGHTERS[S.skin]; $('info').innerHTML = `<div><b>สไตล์</b><span>${f.style}</span></div>` + f.skills.map(s => `<div><b>${s.n}</b><span>${s.d}</span></div>`).join('') + `<div class="ui"><b>อันติ ${f.ult.n}</b><span>${f.ult.d}</span></div>`; size(); [0, 1, 2].forEach(i => { const b = $('l' + i); b.setAttribute('aria-pressed', S.lv === i); b.onclick = () => { S.lv = i; save(); menuUI(); }; });
}
$('skip').onclick = () => { if (G && G.mode === 'bot' && G.S.cine) G.S.cine.t = Math.max(G.S.cine.t, CINE - 10); };
$('start').onclick = () => { wake(); botStart(); }; $('again').onclick = () => { if (G && G.mode !== 'bot') { menu(); $('find').click(); } else botStart(); }; $('tomenu').onclick = $('quit').onclick = menu;

/* ---------- drawing ---------- */
const camP = V(0, 1.5, 8), camL = V(0, 1, 0); let time = 0, last5 = {}, ghost = [1, 1];
const set = (k, v, fn) => { if (last5[k] !== v) { last5[k] = v; fn(v); } };
function hud(dt) {
  const s = G.S; s.p.forEach((f, i) => { const el = document.querySelector('.s' + i), h = f.hp / RULE.hp; ghost[i] = h > ghost[i] ? h : ghost[i] + (h - ghost[i]) * Math.min(1, dt * (f.act === 'stun' ? .6 : 5)); el.querySelector('.g').style.transform = `scaleX(${h})`; el.querySelector('.w').style.transform = `scaleX(${ghost[i]})`; el.querySelector('.ug i').style.transform = `scaleX(${f.ult / 100})`; set('ur' + i, f.ult >= 100, v => { el.querySelector('.ug').classList.toggle('full', v); if (i === G.me) { $('k2').classList.toggle('ready', v); if (v) snd(700, 1400, .3, 'triangle', .1); } }); set('low' + i, h < .28, v => el.querySelector('.hp').classList.toggle('low', v)); set('w' + i, s.w[i], v => el.querySelectorAll('.rw i').forEach((d, k) => d.classList.toggle('on', k < v))); set('c' + i, f.hits > 1 ? f.hits + ' ฮิต' : '', v => $('c' + i).textContent = v); });
  set('t', Math.ceil(s.time / 60), v => $('time').textContent = v); if (s.phase === 'intro' && s.pt > 0) set('r', s.round, v => { big('ยก ' + v); });
  const me = s.p[G.me]; FIGHTERS[me.skin].skills.forEach((k, i) => { const e = $('k' + i), c = me.cd[i]; e.children[1].style.transform = `scaleY(${c / k.cd})`; set('cd' + i, c > 0 ? Math.ceil(c / 60) : '', v => e.children[2].textContent = v); });
  $('guard').style.setProperty('--g', me.gd + '%');
  $('k2').style.setProperty('--g', me.ult + '%'); set('up', me.ult >= 100 ? '' : Math.floor(me.ult) + '%', v => $('k2').children[1].textContent = v);
}
function runFx(dt) { for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t >= f.life) { kill(f.o); fx.splice(i, 1); } else f.up(f.o, f.t / f.life, dt, f); } }
function frame(dt) {
  time += dt; world.tick(dt); const land = innerWidth > innerHeight, tan = Math.tan(cam.fov * Math.PI / 360);
  if (stop > 0) stop -= dt; else if (G) { tick(dt); if (!G) return; }
  if (filming && (!G || !G.S.cine)) filmOff();
  if (filming) { filmFrame(dt); hud(dt); runFx(dt); return; }
  let lx = 0, ly, d;
  if (G) {
    const p = G.S.p; p.forEach((f, i) => { if (stage[i]) draw(stage[i], f, time, dt); const b = brollies[i], on = f.act === 'ult' && f.skin === 'normal'; b.visible = on; if (on) { b.position.set(stage[i].x, 2.55 + f.y, 0); b.rotation.set(.25, time * 20, .2); } }); drawShots(G.S.shots, time, dt); hud(dt);
    const sep = Math.abs(p[0].x - p[1].x), w = Math.max(3.7, sep + 1.9), h = Math.max(3.5, w / cam.aspect, 2.8 + Math.max(p[0].y, p[1].y) * .7); d = h / 2 / tan; lx = (p[0].x + p[1].x) / 2; ly = (land ? .27 : .06) * h;
  } else { if (stage[0]) draw(stage[0], { x: 0, y: 0, act: 'idle', t: 0, face: 1, view: 1, inv: 0 }, time, dt, .25 + Math.sin(time * .7) * .5); const h = land ? 3.1 : 3; d = h / 2 / tan; ly = 1.15; lx = land ? h * cam.aspect * .26 : 0; }
  const k = Math.min(1, dt * 6); camL.x += (lx - camL.x) * k; camL.y += (ly - camL.y) * k; camP.set(camL.x, camP.y + (ly + .35 - camP.y) * k, camP.z + (d - camP.z) * k); cam.position.copy(camP); shake = Math.max(0, shake - dt); if (!calm) { cam.position.x += rnd(-1, 1) * shake * .3; cam.position.y += rnd(-1, 1) * shake * .3; } cam.lookAt(camL.x, camL.y, 0);
  runFx(dt);
  cam.updateMatrixWorld(); for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; if (q.t > q.life) { q.e.remove(); pops.splice(i, 1); continue; } pv.set(q.x, q.y + q.t * .7, 0).project(cam); q.e.style.transform = `translate(${(pv.x + 1) / 2 * W}px,${(1 - pv.y) / 2 * H}px) translate(-50%,-50%) scale(${Math.min(1, .5 + q.t * 6)})`; q.e.style.opacity = Math.min(1, (q.life - q.t) * 4); }
}
let last = 0; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!FIGHT.hold) frame(dt); if (filming) R.render(FS, FC); else R.render(scene, cam); if (snap && --snap === 0 && G) slash(); };
window.FIGHT = { hold: false, frame, get G() { return G; }, fire: () => { snap = 1; }, S, NET, begin, menu, onEvent };
$('load').remove(); menu(); requestAnimationFrame(loop); NET.init();
}
