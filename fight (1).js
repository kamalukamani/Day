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

const decor = scene.children.filter(o => o.isGroup); // umbrellas and palms, hidden while an ultimate film plays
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
  else if (f.act === 'ult') { const film = t < 0, q = t + CINE, late = q > 66;
    if (f.skin === 'normal') { P.R = [-2.9, -.25, -.1]; P.L = film && !late ? [-1.1, .5, -1.3] : [-2.9, .25, -.1]; P.sx = -.12; P.hip = .95; if (!film) { P.R = [-1.5, .1, 0]; P.L = [-1.5, -.1, 0]; P.sx = .3; } }
    if (f.skin === 'ink') { if (!film) { P.R = [-1.6, .15, 0]; P.L = [-1.6, -.15, 0]; P.sx = .25; } else if (late) { P.R = [-1.45, .55, -.35]; P.L = [-1.45, -.55, -.35]; } else { P.R = [-1.5, -1.15, -.3]; P.L = [-1.5, 1.15, -.3]; } P.lR = [.1, .08]; P.lL = [-.12, .08]; P.hip = .93; }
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
  if (o.gone) o.g.visible = false;
  o.sh.position.set(o.x, .08, 0); o.sh.scale.setScalar(Math.max(.4, 1 - o.y * .3)); o.flash = Math.max(0, o.flash - dt * 6);
  const inv = f.inv > 0 && f.act !== 'ult', blink = inv ? .3 + .3 * Math.sin(time * 40) : 0; for (const m of o.mats) m.emissive.setRGB(o.flash + blink, o.flash + blink * .9, o.flash + blink * .3);
  const a = o.aura, col = inv ? '#ffe04d' : f.fast > 0 ? '#ff5cc8' : f.ult >= 100 ? SKINS[f.skin].a : ''; a.visible = !!col; if (col) { a.material.color.set(col); a.material.opacity = .4 + .15 * Math.sin(time * 14); }
}

/* ---------- effects ---------- */
const fx = [], pops = [], pv = V(0, 0, 0); let shake = 0, stop = 0;
const add = (o, life, up) => { scene.add(o); fx.push({ o, t: 0, life, up }); return o; }, kill = o => { scene.remove(o); o.traverse(m => { if (m.isSprite) m.material.dispose(); else if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); };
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
    case 'hit': if (o) o.flash = .8; { const h = SKINS[e.s]; burst(e.x, e.y, h.a, e.big ? 12 : 6, e.big ? 4 : 2.6, e.big ? .32 : .22, h.ink); puff(e.x, e.y, '#ffffff', e.big ? 1.5 : .9, .14); if (e.big) ring(e.x, e.y, h.a, 1.1, .28, 0, h.ink); } pop(e.d, e.x, e.y + .7, e.big ? 'b' : ''); shake = Math.max(shake, e.big ? .2 : .07); stop = Math.max(stop, e.big ? .07 : .03); snd(e.big ? 260 : 420, 60, e.big ? .22 : .1, 'square', .09); snd(1600, 200, .08, 'sine', .1, 1); break;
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
    case 'break': pop('หลุดสตั้น! อมตะ 1 วิ', e.x, 2.6, 'k'); ring(e.x, 1.1, '#ffe04d', 2, .4); burst(e.x, 1.1, '#ffe04d', 18, 4, .3); snd(500, 1500, .3, 'triangle', .13); break;
    case 'land': puff(e.x, .15, '#ffe9c8', .6, .3, .6, .4, 1); puff(e.x, .15, '#ffe9c8', .6, .3, -.6, .4, 1); break;
    case 'jump': snd(300, 600, .1, 'sine', .06); break;
    case 'ko': if (e.u) finisher(e); big('K.O.'); stop = .35; shake = .45; snd(200, 30, 1, 'sawtooth', .16); break;
    case 'time': big('หมดเวลา'); break;
    case 'round': resetStage(); break;
    case 'go': big('สู้!', 700); snd(600, 900, .3, 'square', .08); break;
    case 'over': finish(); break;
  }
}
/* ---------- ultimates: intro film and finishing blow ---------- */
const film = new THREE.Group(); film.visible = false; scene.add(film);
const FILM = { normal: ['#0b4fae', '#39b8f2'], ink: ['#120720', '#6a24c4'], marshal: ['#5a0f12', '#f08a1c'], neon: ['#150a35', '#d92a9c'] };
const rays = (() => { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, w = .05 + (i * 7 % 5) * .016; p.push(Math.cos(a) * (1.2 + i % 3 * .3), Math.sin(a) * (1.2 + i % 3 * .3), 0, Math.cos(a - w) * 22, Math.sin(a - w) * 22, 0, Math.cos(a + w) * 22, Math.sin(a + w) * 22, 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })); })();
const back = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ fog: false })); back.position.z = -3.4; rays.position.z = -3.2; film.add(back, rays); let props = null;
function filmStart(i) {
  const f = G.S.p[i], k = f.skin, [c1, c2] = FILM[k], lin2 = c => new THREE.Color(c).convertSRGBToLinear(); back.material.color.copy(lin2(c1)); rays.material.color.copy(lin2(c2)); if (props) { film.remove(props); kill(props); } props = new THREE.Group(); film.add(props); props.u = {};
  if (k === 'normal') props.u.cols = Array.from({ length: 9 }, (_, n) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 5, 12), toon(n % 2 ? '#bdf2ff' : '#1b9fe8')); m.position.set((n - 4) * .75, -4, -1.6 - (n % 3) * .3); props.add(m); return m; });
  if (k === 'ink') { const orb = (c, r2, e) => { const g = new THREE.Group(), h = spr(e, r2 * 4.6, 1), m = new THREE.Mesh(new THREE.SphereGeometry(r2, 24, 18), new THREE.MeshBasicMaterial({ color: c, fog: false })); h.position.z = -.1; g.add(h, m); props.add(g); return g; }; props.u.w = orb('#ffffff', .2, '#cfcfe0'); props.u.b = orb('#08080c', .2, '#000000'); props.u.v = SHOT.void(); props.add(props.u.v); }
  if (k === 'marshal') props.u.tr = Array.from({ length: 5 }, (_, n) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 10), toon('#2b2430')), t = spr('#ffcf4a', 1.1, 1); t.scale.set(.5, 2.2, 1); t.position.y = -1; g.add(t, m); g.position.set((n - 2) * .95, -2, -1.4); props.add(g); return g; });
  if (k === 'neon') props.u.bars = Array.from({ length: 13 }, (_, n) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.3, 1, .1), new THREE.MeshBasicMaterial({ color: n % 2 ? '#22e0ff' : '#ff5cc8', fog: false })); m.position.set((n - 6) * .44, 0, -1.7); props.add(m); return m; });
  $('cut').className = 'c' + i + ' ' + k; $('cn').textContent = FIGHTERS[k].ult.n; $('cl').textContent = FIGHTERS[k].ult.line; $('cut').hidden = false; decor.forEach(o => { o.visible = false; }); document.body.classList.add('film'); snd(120, 900, 1, 'sawtooth', .09); snd(2000, 200, .5, 'sine', .1, 1); setTimeout(() => snd(80, 1200, .7, 'triangle', .14), 1000); navigator.vibrate && navigator.vibrate(60);
}
function filmOff() { film.visible = false; $('cut').hidden = true; decor.forEach(o => { o.visible = true; }); document.body.classList.remove('film'); }
function filmTick(dt) { // returns the camera shot, or null when no film is on
  const c = G && G.S.cine; if (!c) { if (film.visible) { filmOff(); stage.forEach(o => { if (o && !o.gone) o.g.visible = o.sh.visible = true; }); shake = .2; } return null; }
  const f = G.S.p[c.i], o = stage[c.i], q = c.t, u = props && props.u; film.visible = true; film.position.set(f.x, 0, 0); rays.position.y = 1.5 + f.y; rays.rotation.z += dt * .5; if (stage[1 - c.i]) stage[1 - c.i].g.visible = stage[1 - c.i].sh.visible = false; o.sh.visible = f.y <= 0;
  $('cl').style.opacity = q > 14 ? 1 : 0; $('cn').style.opacity = q > 56 ? 1 : 0;
  if (props) { props.position.y = f.y; if (u.v) u.v.rings.forEach((o, i) => { o.rotation.z += .25 + i * .08; o.rotation.x += .04; });
    if (u.cols) u.cols.forEach((m, n) => { m.position.y = -4 + Math.max(0, Math.min(1, (q - 40 - n % 4 * 5) / 26)) * 4.6 + Math.sin(time * 9 + n) * .12; });
    if (u.w) { const m = Math.max(0, Math.min(1, (q - 52) / 22)), e = m * m, L = o.J.haL.getWorldPosition(V(0, 0, 0)), Rr = o.J.haR.getWorldPosition(V(0, 0, 0)), cx = f.x, cy = 1.22 + f.y, z = .75; const pl = (g, h) => { g.position.set(h.x - f.x + (cx - h.x) * e, h.y - f.y + (cy - h.y) * e, h.z + .1 + (z - h.z) * e); g.scale.setScalar(Math.min(1, q / 26) * (1 + Math.sin(time * 30) * .08)); g.visible = m < 1; }; pl(u.w, L); pl(u.b, Rr); u.v.visible = m >= 1; u.v.position.set(0, cy - f.y, z); u.v.scale.setScalar(m < 1 ? .01 : Math.min(.5, .16 + (q - 74) * .02) * (1 + Math.sin(time * 45) * .06)); if (q === 74 || (q > 73 && !u.done)) { u.done = 1; shake = .4; $('cut').classList.remove('fl'); void $('cut').offsetWidth; $('cut').classList.add('fl'); } }
    if (u.tr) u.tr.forEach((g, n) => { g.position.y = -2 + Math.max(0, q - 34 - n * 7) * .19; });
    if (u.bars) u.bars.forEach((m, n) => { const h = .4 + Math.abs(Math.sin(time * 8 + n * 1.3)) * (q > 56 ? 4.4 : 2); m.scale.y = h; m.position.y = h / 2; }); }
  const wide = Math.max(1, .8 / cam.aspect), y = f.y, s = f.face; // close-up on the face, then a low shot of the whole body
  return q < 50 ? { x: f.x + s * (.55 - q * .006), y: 1.72 + y, z: (1.75 + q * .004) * wide, lx: f.x, ly: 1.72 + y, cut: q < 3 } : { x: f.x - s * .5, y: .75 + y, z: (4.1 + (q - 50) * .012) * wide, lx: f.x, ly: 1.32 + y, cut: q < 53 };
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
let held = 0, tapped = 0; const keyMask = { a: IN.L, arrowleft: IN.L, d: IN.R, arrowright: IN.R, ' ': IN.J, w: IN.J, arrowup: IN.J, j: IN.A, k: IN.S1, l: IN.S2, u: IN.S3, 1: IN.S1, 2: IN.S2, 3: IN.S3 }, codeMask = { KeyA: IN.L, KeyD: IN.R, KeyW: IN.J, KeyJ: IN.A, KeyK: IN.S1, KeyL: IN.S2, KeyU: IN.S3, Digit1: IN.S1, Digit2: IN.S2, Digit3: IN.S3, Space: IN.J };
const maskOf = e => codeMask[e.code] || keyMask[e.key.toLowerCase()] || 0; // e.code keeps working on a Thai keyboard layout
addEventListener('keydown', e => { if (!G || e.target.tagName === 'INPUT') return; const m = maskOf(e); if (!m) return; e.preventDefault(); if (!e.repeat) { held |= m; tapped |= m; } }); addEventListener('keyup', e => { held &= ~maskOf(e); }); addEventListener('blur', () => { held = 0; });
for (const [id, m] of [['k0', IN.S1], ['k1', IN.S2], ['k2', IN.S3], ['jump', IN.J], ['hit', IN.A]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); held |= m; tapped |= m; b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { held &= ~m; b.classList.remove('on'); }); }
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
$('start').onclick = () => { wake(); botStart(); }; $('again').onclick = () => { if (G && G.mode !== 'bot') { menu(); $('find').click(); } else botStart(); }; $('tomenu').onclick = $('quit').onclick = menu;

/* ---------- drawing ---------- */
const camP = V(0, 1.5, 8), camL = V(0, 1, 0); let time = 0, last5 = {}, ghost = [1, 1];
const set = (k, v, fn) => { if (last5[k] !== v) { last5[k] = v; fn(v); } };
function hud(dt) {
  const s = G.S; s.p.forEach((f, i) => { const el = document.querySelector('.s' + i), h = f.hp / RULE.hp; ghost[i] = h > ghost[i] ? h : ghost[i] + (h - ghost[i]) * Math.min(1, dt * (f.act === 'stun' ? .6 : 5)); el.querySelector('.g').style.transform = `scaleX(${h})`; el.querySelector('.w').style.transform = `scaleX(${ghost[i]})`; el.querySelector('.ug i').style.transform = `scaleX(${f.ult / 100})`; set('ur' + i, f.ult >= 100, v => { el.querySelector('.ug').classList.toggle('full', v); if (i === G.me) { $('k2').classList.toggle('ready', v); if (v) snd(700, 1400, .3, 'triangle', .1); } }); set('low' + i, h < .28, v => el.querySelector('.hp').classList.toggle('low', v)); set('w' + i, s.w[i], v => el.querySelectorAll('.rw i').forEach((d, k) => d.classList.toggle('on', k < v))); set('c' + i, f.hits > 1 ? f.hits + ' ฮิต' : '', v => $('c' + i).textContent = v); });
  set('t', Math.ceil(s.time / 60), v => $('time').textContent = v); if (s.phase === 'intro' && s.pt > 0) set('r', s.round, v => { big('ยก ' + v); });
  const me = s.p[G.me]; FIGHTERS[me.skin].skills.forEach((k, i) => { const e = $('k' + i), c = me.cd[i]; e.children[1].style.transform = `scaleY(${c / k.cd})`; set('cd' + i, c > 0 ? Math.ceil(c / 60) : '', v => e.children[2].textContent = v); });
  $('k2').style.setProperty('--g', me.ult + '%'); set('up', me.ult >= 100 ? '' : Math.floor(me.ult) + '%', v => $('k2').children[1].textContent = v);
}
function frame(dt) {
  time += dt; world.tick(dt); const land = innerWidth > innerHeight, tan = Math.tan(cam.fov * Math.PI / 360);
  if (stop > 0) stop -= dt; else if (G) { tick(dt); if (!G) return; }
  let lx = 0, ly, d;
  if (G) {
    const p = G.S.p; p.forEach((f, i) => { if (stage[i]) draw(stage[i], f, time, dt); const b = brollies[i], on = f.act === 'ult' && f.skin === 'normal'; b.visible = on; if (on) { b.position.set(stage[i].x, 2.55 + f.y, 0); b.rotation.set(.25, time * 20, .2); } }); drawShots(G.S.shots, time, dt); hud(dt);
    const sep = Math.abs(p[0].x - p[1].x), w = Math.max(3.7, sep + 1.9), h = Math.max(3.5, w / cam.aspect, 2.8 + Math.max(p[0].y, p[1].y) * .7); d = h / 2 / tan; lx = (p[0].x + p[1].x) / 2; ly = (land ? .27 : .06) * h;
  } else { if (stage[0]) draw(stage[0], { x: 0, y: 0, act: 'idle', t: 0, face: 1, view: 1, inv: 0 }, time, dt, .25 + Math.sin(time * .7) * .5); const h = land ? 3.1 : 3; d = h / 2 / tan; ly = 1.15; lx = land ? h * cam.aspect * .26 : 0; }
  const shot = filmTick(dt); if (shot) { const q = shot.cut ? 1 : Math.min(1, dt * 8); camP.lerp(pv.set(shot.x, shot.y, shot.z), q); camL.lerp(pv.set(shot.lx, shot.ly, 0), q); }
  const k = Math.min(1, dt * 6); if (!shot) camL.x += (lx - camL.x) * k; if (!shot) camL.y += (ly - camL.y) * k; if (!shot) camP.set(camL.x, camP.y + (ly + .35 - camP.y) * k, camP.z + (d - camP.z) * k); cam.position.copy(camP); shake = Math.max(0, shake - dt); if (!calm) { cam.position.x += rnd(-1, 1) * shake * .3; cam.position.y += rnd(-1, 1) * shake * .3; } cam.lookAt(camL.x, camL.y, 0);
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t >= f.life) { kill(f.o); fx.splice(i, 1); } else f.up(f.o, f.t / f.life, dt, f); }
  cam.updateMatrixWorld(); for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; if (q.t > q.life) { q.e.remove(); pops.splice(i, 1); continue; } pv.set(q.x, q.y + q.t * .7, 0).project(cam); q.e.style.transform = `translate(${(pv.x + 1) / 2 * W}px,${(1 - pv.y) / 2 * H}px) translate(-50%,-50%) scale(${Math.min(1, .5 + q.t * 6)})`; q.e.style.opacity = Math.min(1, (q.life - q.t) * 4); }
}
let last = 0; const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!FIGHT.hold) frame(dt); R.render(scene, cam); if (snap && --snap === 0 && G) slash(); };
window.FIGHT = { hold: false, frame, get G() { return G; }, fire: () => { snap = 1; }, S, NET, begin, menu, onEvent };
$('load').remove(); menu(); requestAnimationFrame(loop); NET.init();
}
