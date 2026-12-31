{
const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const fmt = n => { if (n < 1e4) return Math.floor(n).toLocaleString('en'); const u = ['K', 'M', 'B', 'T', 'aa', 'ab', 'ac', 'ad', 'ae', 'af', 'ag', 'ah']; let i = -1; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; } return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + u[i]; };

/* ---------- save ---------- */
const KEY = 'beach-power-v1';
const S = { stage: 1, best: 1, gold: 0, gem: 0, lv: { atk: 0, hp: 0, crit: 0, cdmg: 0, spd: 0 }, skins: ['normal'], skin: 'normal', mute: false, inv: { glove: [0, 0, 0, 0, 0], neck: [0, 0, 0, 0, 0], cape: [0, 0, 0, 0, 0], boots: [0, 0, 0, 0, 0] }, gear: { glove: -1, neck: -1, cape: -1, boots: -1 }, name: '', pid: '', pts: 0, won: {} };
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) Object.assign(S, o, { lv: Object.assign(S.lv, o.lv), inv: Object.assign(S.inv, o.inv), gear: Object.assign(S.gear, o.gear) }); S.best = Math.max(S.best, S.stage); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const bonus = slot => S.gear[slot] >= 0 ? GEAR[slot].v[S.gear[slot]] : 0;
const stat = k => { const v = BAL.up[k].val(S.lv[k]), sk = SKINS[S.skin];
  return k === 'atk' ? v * (1 + sk.atk + bonus('glove')) : k === 'hp' ? v * (1 + bonus('cape')) : k === 'crit' ? Math.min(1, v + sk.crit + bonus('neck')) : k === 'spd' ? v * (1 + bonus('boots')) : v; };
const dpsOf = o => o.atk * (1 + o.crit * (o.cdmg - 1)) * o.spd, power = o => Math.round(dpsOf(o) * 2 + o.hp * .6);
const mine = () => ({ atk: stat('atk'), hp: stat('hp'), crit: stat('crit'), cdmg: stat('cdmg'), spd: stat('spd') });
const maxHp = () => stat('hp') * (B.duel ? BAL.duelHp : 1);

/* ---------- sound ---------- */
let AC;
const snd = (f, f2, d, type = 'sine', v = .12, noise) => {
  if (!AC || S.mute) return; const t = AC.currentTime, g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(AC.destination);
  if (noise) { const b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const s = AC.createBufferSource(), q = AC.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f2, t + d); s.buffer = b; s.connect(q); q.connect(g); s.start(); return; }
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(g); o.start(); o.stop(t + d);
};
addEventListener('pointerdown', () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (AC && AC.state === 'suspended') AC.resume(); });

/* ---------- scene ---------- */
const stageEl = $('stage'), R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
R.outputEncoding = THREE.sRGBEncoding; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); stageEl.prepend(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 120), world = buildWorld(scene);
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(.6, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const shadow = s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * .8), new THREE.MeshBasicMaterial({ map: blobTex, color: '#20101a', transparent: true, opacity: .5, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .075; m.renderOrder = 1; scene.add(m); return m; };

const HP0 = V(-.92, .03, .3), MP0 = V(.98, .03, -.1);
const heroes = {}; let hero, J; const heroSh = shadow(1.3), monSh = shadow(2);
function setSkin(k) { if (hero) scene.remove(hero); hero = heroes[k] || (heroes[k] = buildHero(k)); J = hero.userData.J; wearGear(hero, S.gear); scene.add(hero); }
const COL = () => SKINS[S.skin];

/* ---------- particles ---------- */
const fx = [];
function sprite(color, size, add = true) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.scale.setScalar(size); scene.add(s); return s; }
function puff(p, color, size, life, vel, add = true, grow = 0, g = 0) { if (fx.length > 260) return; const s = sprite(color, size, add); s.position.copy(p); fx.push({ o: s, t: 0, life, vel: vel || V(0, 0, 0), size, grow, g }); }
function burst(p, color, n, sp, size = .16, add = true) { for (let i = 0; i < n; i++) puff(p, color, rnd(.5, 1.2) * size, rnd(.25, .6), V(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).multiplyScalar(sp), add, 0, -4); }
const ringG = new THREE.RingGeometry(.82, 1, 48);
function ring(p, color, size, life, flat) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.position.copy(p); if (flat) m.rotation.x = -Math.PI / 2; else m.quaternion.copy(cam.quaternion); scene.add(m); fx.push({ o: m, t: 0, life, vel: V(0, 0, 0), ring: size }); }
const coinM = new THREE.MeshBasicMaterial({ color: '#ffc629' }), coinG = new THREE.CylinderGeometry(.075, .075, .02, 14); coinG.rotateX(Math.PI / 2);
function coins(p, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(coinG, coinM); m.position.copy(p); scene.add(m); fx.push({ o: m, t: 0, life: rnd(.7, 1), vel: V(rnd(-1.4, 1.4), rnd(2, 4), rnd(-.6, 1)), g: -9, coin: 1 }); } }
function tickFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const u = f.t / f.life;
    if (u >= 1) { scene.remove(f.o); if (!f.coin) f.o.material.dispose(); fx.splice(i, 1); continue; }
    f.vel.y += (f.g || 0) * dt; f.o.position.addScaledVector(f.vel, dt);
    if (f.coin) { f.o.rotation.y += dt * 14; if (f.o.position.y < .1) { f.o.position.y = .1; f.vel.y *= -.4; } }
    else if (f.ring) { f.o.scale.setScalar(.1 + f.ring * (1 - (1 - u) ** 3)); f.o.material.opacity = 1 - u; }
    else { f.o.scale.setScalar(f.size * (1 + f.grow * u)); f.o.material.opacity = 1 - u; }
  }
}
/* floating numbers */
const pops = []; const pv = V(0, 0, 0);
function pop(txt, p, cls) { let e = pops.length > 26 ? pops.shift().e : document.createElement('b'); e.className = 'pop ' + cls; e.textContent = txt; $('pops').append(e); pops.push({ e, p: p.clone().add(V(rnd(-.3, .3), rnd(0, .3), 0)), t: 0 }); }
function tickPops(dt) { for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; if (q.t > .85) { q.e.remove(); pops.splice(i, 1); continue; } pv.copy(q.p); pv.y += q.t * .9; pv.project(cam); const s = q.t < .1 ? .6 + q.t * 7 : 1.3 - Math.min(.3, (q.t - .1) * 2); q.e.style.transform = `translate(${(pv.x + 1) / 2 * W}px,${(1 - pv.y) / 2 * H}px) translate(-50%,-50%) scale(${s})`; q.e.style.opacity = q.t > .55 ? (.85 - q.t) / .3 : 1; } }

/* ---------- battle ---------- */
const B = { mode: 'fight', hp: stat('hp'), en: 0, idx: 0, cd: .6, arm: 0, punch: 0, shake: 0, dodge: 0, dcd: 0, tapT: 0, ult: 0, wait: 0, hurt: 0, dead: 0, look: 0 };
let mon = null; const shots = [];
const cleanMon = () => { if (mon) { scene.remove(mon.o.g); mon.o.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); mon = null; } };
function spawn() {
  cleanMon(); const s = S.stage, boss = BAL.isBoss(s), zone = Math.floor((s - 1) / 10);
  const kind = boss ? KINDS[zone % 5] : KINDS[(s - 1 + B.idx) % Math.min(5, 2 + Math.floor(s / 3))];
  const o = buildMonster(kind, boss ? 0 : (Math.floor((s - 1) / 5) * .137) % 1, boss), sz = boss ? 1.5 : .92 + Math.min(.2, B.idx * .04);
  o.g.scale.setScalar(sz); o.g.rotation.y = -.75; o.g.position.set(5.5, 0, MP0.z - (boss ? .5 : 0)); scene.add(o.g);
  mon = { o, boss, sz, name: boss ? BOSS[kind.id] : kind.n, hp: BAL.mobHp(s), max: BAL.mobHp(s), atk: BAL.mobAtk(s), cd: BAL.mobEvery(s) * .8, n: 0, wind: 0, lunge: 0, flash: 0, die: 0, in: 0, col: kind.c, t: rnd(0, 9) };
  $('mname').textContent = mon.name; $('mbar').classList.toggle('boss', boss);
  if (boss) { banner('บอสด่าน ' + s, mon.name); snd(120, 50, .9, 'sawtooth', .14); }
  hud();
}
function startStage() { B.duel = null; document.body.classList.remove('duel'); B.idx = 0; B.hp = stat('hp'); B.dead = 0; B.mode = 'fight'; world.zone(Math.floor((S.stage - 1) / 10)); $('over').hidden = true; spawn(); save(); }
const monPos = () => mon.ghost ? mon.o.g.position.clone().add(V(0, 1.35, .15)) : mon.o.g.position.clone().add(V(0, (mon.o.fly ? .55 : .7) * mon.sz + mon.o.fly * .35, .2));
const handPos = n => J['ha' + n].getWorldPosition(V(0, 0, 0));
function roll(mult) { const c = Math.random() < stat('crit'); return { d: stat('atk') * mult * (c ? stat('cdmg') : 1) * rnd(.92, 1.08), c }; }
function fire(mult, small) {
  if (!mon || mon.die || mon.in < 1) return; const c = COL(); B.arm ^= 1; const n = B.arm ? 'R' : 'L'; B.punch = 1; B.side = n;
  const o = new THREE.Group(), sz = small ? .3 : .5; o.position.copy(handPos(n)); scene.add(o);
  const mk = (col, s, add) => { const p = sprite(col, s, add); scene.remove(p); o.add(p); }; mk(c.b, sz * 1.7, !c.ink); mk(c.a, sz, !c.ink); mk(c.core, sz * .5, !c.ink);
  shots.push({ o, from: o.position.clone(), t: 0, d: .2, mult, small, bow: rnd(-.35, .45) });
  puff(o.position, c.a, .5, .15, null, !c.ink, 1); snd(small ? 900 : 620, 240, .12, 'triangle', .07);
}
function hit(r, p, big) {
  if (!mon || mon.die) return; mon.hp -= r.d; mon.flash = 1; const c = COL();
  pop(fmt(Math.max(1, r.d)) + (r.c ? '!' : ''), p, r.c ? 'crit' : big ? 'big' : '');
  burst(p, r.c ? '#ffd23c' : c.a, r.c ? 9 : 5, 2.4, .2, !c.ink); if (r.c) { ring(p, '#ffd23c', .8, .3); B.shake = Math.max(B.shake, .08); snd(300, 90, .16, 'square', .07); } else snd(1200, 200, .07, 'sine', .05, 1);
  if (mon.hp <= 0) kill(); hud();
}
function kill() {
  mon.hp = 0; mon.die = .001; if (B.duel) return winDuel(); const g = BAL.mobGold(S.stage), p = monPos(); S.gold += g; pop('+' + fmt(g), p.clone().add(V(0, .5, 0)), 'gold'); coins(p, mon.boss ? 22 : 7);
  burst(p, mon.col, mon.boss ? 40 : 16, 3.4, .32, false); ring(p, '#ffffff', mon.boss ? 3 : 1.5, .45); B.shake = mon.boss ? .35 : .12; snd(700, 60, .4, 'sine', .16, 1); setTimeout(() => snd(1300, 1900, .12, 'sine', .07), 120);
  B.hp = Math.min(stat('hp'), B.hp + stat('hp') * .12); if (mon.boss || Math.random() < BAL.drop) drop(p); save();
}
function afterKill() {
  if (B.duel) return endDuel();
  B.idx++;
  if (B.idx < BAL.count(S.stage)) return spawn();
  const s = S.stage;
  if (BAL.isBoss(s)) { const g = BAL.gems(s); S.gem += g; banner('ผ่านด่าน ' + s, 'ได้เพชร +' + g, 1); [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => snd(f, f, .25, 'triangle', .1), i * 110)); }
  S.stage++; if (S.stage > S.best || !NET.sent) { NET.sent = 1; S.best = Math.max(S.best, S.stage); NET.push(); } startStage();
}
function strike(heavy) {
  if (B.dodge > 0) { pop('หลบ!', hero.position.clone().add(V(0, 2.1, 0)), 'miss'); B.en = Math.min(100, B.en + 10); return; }
  const d = mon.atk * (heavy ? 2 : 1) * rnd(.9, 1.1); B.hp -= d; B.hurt = 1; B.shake = Math.max(B.shake, heavy ? .22 : .1); B.en = Math.min(100, B.en + 8);
  const p = hero.position.clone().add(V(.1, 1.3, .3)); pop('-' + fmt(Math.max(1, d)), p, 'hurt'); burst(p, '#ff4a4a', 8, 2.4, .2); snd(220, 60, .22, 'square', .1);
  if (B.hp <= 0 && B.duel) { B.hp = 0; B.mode = 'dead'; B.dead = .001; banner('แพ้ดวล', B.duel.name + ' ชนะ'); snd(400, 50, .9, 'sawtooth', .1); setTimeout(endDuel, 1700); }
  else if (B.hp <= 0) { B.hp = 0; B.mode = 'dead'; B.dead = .001; const g = Math.ceil(BAL.mobGold(S.stage) * BAL.loseShare * (1 - mon.hp / mon.max)); S.gold += g; $('ovt').textContent = 'ล้มที่ด่าน ' + S.stage; $('ovg').textContent = 'ได้เหรียญปลอบใจ +' + fmt(g) + ' อัปเกรดแล้วกลับไปลุยใหม่'; setTimeout(() => { if (B.mode === 'dead') $('over').hidden = false; }, 700); snd(400, 50, .9, 'sawtooth', .1); save(); }
  hud();
}
/* ultimate beam */
const beam = new THREE.Group(); beam.visible = false; scene.add(beam);
const beamL = [.34, .22, .11].map((r, i) => { const g = new THREE.CylinderGeometry(r, r * .8, 1, 20, 1, true); g.translate(0, .5, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: [.35, .65, 1][i], depthWrite: false, side: THREE.DoubleSide })); beam.add(m); return m; });
const orb = [1.5, .95, .5].map(s => { const o = sprite('#fff', s); o.visible = false; o.userData.s = s; return o; });
function ult() {
  if (B.mode !== 'fight' || B.en < 100 || B.ult || !mon || mon.die || mon.in < 1) return; B.en = 0; B.ult = .001; B.uh = 0;
  const c = COL(); [c.b, c.a, c.core].forEach((k, i) => { for (const m of [beamL[i].material, orb[i].material]) { m.color.set(k); m.blending = c.ink ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; } });
  $('say').hidden = false; $('say').textContent = c.say; snd(90, 900, .8, 'sawtooth', .08); hud();
}
function tickUlt(dt) {
  if (!B.ult) return; B.ult += dt; const t = B.ult, c = COL(), hands = handPos('L').add(handPos('R')).multiplyScalar(.5), ch = Math.min(1, t / .75);
  orb.forEach(o => { o.visible = t < 1.9; o.position.copy(hands); o.scale.setScalar(o.userData.s * ch * (1 + Math.sin(t * 40) * .08) * (t > .8 ? .8 : 1)); });
  if (t < .75) { if (Math.random() < .7) { const a = rnd(0, 6.3), q = hands.clone().add(V(Math.cos(a), Math.sin(a), rnd(-.4, .4)).multiplyScalar(1.1)); puff(q, c.a, .16, .35, hands.clone().sub(q).multiplyScalar(2.6), !c.ink); } }
  else if (t < 1.8 && mon) {
    const to = monPos(), d = to.clone().sub(hands); beam.visible = true; beam.position.copy(hands); beam.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); const w = Math.min(1, (t - .75) * 8) * Math.min(1, (1.8 - t) * 6);
    beam.scale.set(w * (1 + Math.sin(t * 60) * .12), d.length() * Math.min(1, (t - .75) * 9) + .3, w); B.shake = Math.max(B.shake, .1);
    if (t > .85 + B.uh * .15 && B.uh < 6) { B.uh++; hit(roll(2.2), to, 1); ring(to, c.ink ? '#111118' : c.a, 1.3, .3); snd(180, 60, .18, 'sawtooth', .1); }
    if (!mon || mon.die) B.ult = Math.max(B.ult, 1.7);
  } else beam.visible = false;
  if (t > 1.95) { B.ult = 0; beam.visible = false; orb.forEach(o => o.visible = false); $('say').hidden = true; B.cd = .25; }
}
function dodge() { if (B.mode !== 'fight' || B.dcd > 0) return; B.dodge = .55; B.dcd = 1.7; snd(300, 900, .14, 'sine', .08); for (let i = 0; i < 5; i++) puff(hero.position.clone().add(V(rnd(-.2, .2), .15, .2)), '#ffffff', .35, .4, V(rnd(.3, 1), .5, 0), false, 1); }

function tickMon(dt) {
  if (!mon) return; const m = mon, g = m.o.g; m.t += dt; m.in = Math.min(1, m.in + dt * 1.7);
  if (m.die) { m.die += dt; const k = Math.min(1, m.die / .45); g.scale.setScalar(m.sz * (1 - k)); g.rotation.y += dt * 12; g.position.y += dt * 1.2; monSh.material.opacity = .5 * (1 - k); if (m.die > .75 && !(B.ult && B.ult < 1.7)) afterKill(); return; }
  const e = 1 - (1 - m.in) ** 3, bx = MP0.x + (m.boss ? .22 : 0); m.lunge = Math.max(0, m.lunge - dt * 3); const L = Math.sin(Math.min(1, m.lunge) * Math.PI);
  g.position.x = 5.5 + (bx - 5.5) * e - L * (m.boss ? .55 : .8); g.position.y = m.o.fly * .5 + Math.sin(m.t * 2.2) * (m.o.fly ? .1 : .015); g.scale.setScalar(m.sz * (1 + m.wind * .1 - m.flash * .04)); m.o.body.rotation.x = -m.wind * .25 + L * .3; m.o.body.position.x = m.flash * .06;
  m.flash = Math.max(0, m.flash - dt * 7); const red = m.wind > 0 ? (.25 + .25 * Math.sin(m.t * 26)) : 0; m.o.mats.forEach(q => q.emissive.setRGB(m.flash * .8 + red, m.flash * .8, m.flash * .8)); m.o.anim(m.t, L);
  monSh.position.set(g.position.x, .075, g.position.z); monSh.material.opacity = .5; monSh.scale.setScalar(m.sz);
  if (B.mode !== 'fight' || m.in < 1) return;
  if (m.wind > 0) { m.wind += dt / (m.heavy ? .8 : .5); if (m.wind >= 1) { m.wind = 0; m.lunge = 1; m.pend = .16; } }
  else if (m.pend) { m.pend -= dt; if (m.pend <= 0) { m.pend = 0; strike(m.heavy); } }
  else if (!(B.ult > .75) && (m.cd -= dt) <= 0) { m.n++; m.heavy = m.n % 3 === 0; m.wind = .01; m.cd = m.every || BAL.mobEvery(S.stage); if (m.heavy) snd(500, 700, .3, 'square', .05); }
  $('warn').hidden = !(m.wind > 0 && m.heavy);
}
/* ---------- hero pose ---------- */
let T = 0; const cur = {}; const ease = (k, v, dt, s = 16) => cur[k] = (cur[k] ?? v) + (v - (cur[k] ?? v)) * Math.min(1, dt * s);
function tickHero(dt) {
  T += dt; B.punch = Math.max(0, B.punch - dt * Math.max(4.5, stat('spd') * 1.7)); B.hurt = Math.max(0, B.hurt - dt * 4); const view = B.mode === 'view', br = Math.sin(T * 2.6), charging = B.ult && B.ult < .75, blast = B.ult >= .75;
  const P = { yaw: view ? viewYaw : 1.0, spX: .06, spY: 0, hdY: view ? 0 : -.5, hdX: 0, hipY: .90 + br * .008, x: HP0.x, lean: 0 };
  const A = { R: [-.95, -.12, -1.35], L: [-1.15, .12, -1.2] }, legs = { R: [.28, .30], L: [-.42, .42] };
  if (view) { A.R = [.05 + br * .02, -.16, -.22]; A.L = [.05 - br * .02, .16, -.22]; legs.R = [0, .03]; legs.L = [0, .03]; P.spX = 0; P.hipY = .92 + br * .004; }
  else if (charging) { A.R = [-2.75, .12, -.45]; A.L = [-2.75, -.12, -.45]; P.spX = -.18; P.hdX = -.08; }
  else if (blast) { A.R = [-1.55, .22, -.05]; A.L = [-1.55, -.22, -.05]; P.spX = .22; P.yaw = 1.2; P.hdY = -.6; P.x -= .06; }
  else if (B.punch > 0) { const o = B.side || 'R', k = B.punch; A[o] = [-1.6, o === 'R' ? .1 : -.1, -.05]; P.spY = (o === 'R' ? .35 : -.3) * k; P.hdY -= P.spY; P.spX = .14; }
  if (hero.userData.cape) hero.userData.cape.rotation.x = view ? .03 : .22 + Math.sin(T * 5) * .07 + B.punch * .15;
  if (B.dodge > 0) { P.x -= .42; P.hipY -= .22; P.spX = -.25; legs.R = [-.5, 1.1]; legs.L = [-.9, 1.2]; }
  if (B.hurt > 0) { P.spX -= .25 * B.hurt; P.x -= .1 * B.hurt; }
  if (B.mode === 'dead') { B.dead += dt; P.lean = -1.45; P.hipY = .2; A.R = [-.3, -.9, -.2]; A.L = [-.3, .9, -.2]; legs.R = [-.1, .2]; legs.L = [-.25, .3]; }
  hero.rotation.y = view ? P.yaw : ease('yaw', P.yaw, dt); if (view) cur.yaw = P.yaw;
  hero.position.set(ease('x', view ? 0 : P.x, dt, 14), HP0.y, view ? 0 : HP0.z); J.hips.position.y = ease('hy', P.hipY, dt, 14); J.hips.rotation.x = ease('ln', P.lean, dt, 7);
  J.spine.rotation.x = ease('sx', P.spX, dt); J.spine.rotation.y = ease('sy', P.spY, dt); J.head.rotation.y = ease('hdy', P.hdY, dt, 12); J.head.rotation.x = ease('hdx', P.hdX, dt);
  for (const n of ['R', 'L']) { J['sh' + n].rotation.x = ease('a' + n, A[n][0], dt, 24); J['sh' + n].rotation.z = ease('b' + n, A[n][1], dt, 24); J['el' + n].rotation.x = ease('c' + n, A[n][2], dt, 24); J['ha' + n].rotation.x = ease('h' + n, (B.punch > 0 && B.side === n) || blast ? -1.1 : 0, dt, 20); J['hp' + n].rotation.x = ease('d' + n, legs[n][0], dt, 14); J['kn' + n].rotation.x = ease('e' + n, legs[n][1], dt, 14); }
  heroSh.position.set(hero.position.x, .075, hero.position.z);
}
/* ---------- camera ---------- */
let W = 1, H = 1, viewYaw = .35, zoom = 1; const camP = V(0, 1.7, 8), camL = V(0, 1.1, 0), wp = V(0, 0, 0), wl = V(0, 0, 0);
function size() { W = stageEl.clientWidth; H = stageEl.clientHeight; R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(size); ro.observe(stageEl);
function tickCam(dt) {
  const tan = Math.tan(cam.fov * Math.PI / 360), a = W / H;
  if (B.mode === 'view') { const face = zoom > 1.6, d = Math.max(2.5 / tan / 2, 1.5 / tan / 2 / a) / zoom; wl.set(0, face ? 1.78 : 1.12, 0); wp.set(0, face ? 1.8 : 1.3, d); }
  else { const boss = mon && mon.boss, w = boss ? 4.4 : 3.75, h = boss ? 3.5 : 3.0, d = Math.max(h / 2 / tan, w / 2 / tan / a); wl.set(boss ? .18 : .05, boss ? 1.5 : 1.36, 0); wp.set(wl.x - .15, wl.y + .3, d); }
  const k = Math.min(1, dt * 5); camP.lerp(wp, k); camL.lerp(wl, k); cam.position.copy(camP); B.shake = Math.max(0, B.shake - dt * .8);
  if (!calm) { cam.position.x += rnd(-1, 1) * B.shake * .25; cam.position.y += rnd(-1, 1) * B.shake * .25; } cam.lookAt(camL);
}
/* ---------- hud ---------- */
const IC = {
  atk: '<path d="M13 2 4 14h6l-1 8 10-13h-7z"/>', hp: '<path d="M12 21C3 14 2 9.500 4.200 6.400 6.500 3.300 10.500 4 12 7c1.500-3 5.500-3.700 7.800-.6C22 9.500 21 14 12 21z"/>',
  crit: '<path d="M12 1.500 14.500 9.500 22.500 12 14.500 14.500 12 22.500 9.500 14.500 1.500 12 9.500 9.500z"/>', cdmg: '<path d="m12 1 2.600 5.700 5.900-2.200-2.200 5.900L24 13l-5.700 2.600 2.200 5.900-5.900-2.200L12 24l-2.600-4.700-5.900 2.200 2.200-5.900L0 13l5.700-2.600-2.200-5.900 5.900 2.200z"/>', spd: '<path d="M3 5l8 7-8 7zM12 5l9 7-9 7z"/>' };
const UP = [['atk', 'พลังโจมตี', v => fmt(v)], ['hp', 'พลังชีวิต', v => fmt(v)], ['crit', 'คริ', v => Math.round(v * 100) + '%'], ['cdmg', 'แรงคริ', v => Math.round(v * 100) + '%'], ['spd', 'ความเร็วตี', v => v.toFixed(2) + '/วิ']];
$('ups').innerHTML = UP.map(([k, n]) => `<button id="u-${k}" class="u ${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg><span>${n}</span><b></b><i></i></button>`).join('');
const upEl = UP.map(([k]) => { const e = $('u-' + k); return [e, e.querySelector('b'), e.querySelector('i')]; });
function hud() {
  $('gold').textContent = fmt(S.gold); $('gem').textContent = S.gem; $('st').textContent = 'ด่าน ' + S.stage; $('zn').textContent = ZONES[Math.floor((S.stage - 1) / 10) % 5].n;
  if (B.duel) { $('st').textContent = 'ดวล'; $('zn').textContent = 'พลังรบ ' + fmt(B.duel.pow); }
  const c = BAL.count(S.stage), k = (S.stage - 1) % 10; $('dots').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < k ? 'd' : i === k ? 'n' : ''}"></i>`).join(''); $('wave').textContent = B.duel ? '' : BAL.isBoss(S.stage) ? 'บอส' : `ตัวที่ ${Math.min(B.idx + 1, c)}/${c}`;
  if (mon) { $('mfill').style.width = Math.max(0, mon.hp / mon.max * 100) + '%'; $('mhp').textContent = fmt(Math.max(0, mon.hp)); }
  $('hfill').style.width = Math.min(100, B.hp / maxHp() * 100) + '%'; $('hhp').textContent = fmt(B.hp) + ' / ' + fmt(maxHp());
  $('ult').style.setProperty('--p', B.en + '%'); $('ult').classList.toggle('ready', B.en >= 100);
  UP.forEach(([k, , f], i) => { const [e, b, t] = upEl[i], mx = BAL.up[k].max && S.lv[k] >= BAL.up[k].max, c = BAL.cost(k, S.lv[k]); b.textContent = f(stat(k)); t.textContent = mx ? 'สูงสุด' : fmt(c); e.classList.toggle('can', !mx && S.gold >= c); e.setAttribute('aria-disabled', mx || S.gold < c); });
}
function buy(k) { const u = BAL.up[k], c = BAL.cost(k, S.lv[k]); if (S.gold < c || (u.max && S.lv[k] >= u.max)) return false; const o = stat('hp'); S.gold -= c; S.lv[k]++; if (k === 'hp' && B.mode !== 'dead') B.hp += (stat('hp') - o) * (B.duel ? BAL.duelHp : 1); snd(700, 1300, .12, 'triangle', .08); const e = $('u-' + k); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); hud(); save(); return true; }
UP.forEach(([k]) => { const e = $('u-' + k); let h, r; const stop = () => { clearTimeout(h); clearInterval(r); }; e.addEventListener('pointerdown', () => { buy(k); h = setTimeout(() => r = setInterval(() => buy(k) || stop(), 80), 380); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => e.addEventListener(n, stop)); e.addEventListener('click', v => { if (v.detail === 0) buy(k); }); e.addEventListener('contextmenu', v => v.preventDefault()); });
let bt; function banner(a, b, good) { const e = $('ban'); e.innerHTML = ''; const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; e.append(x, y); e.className = good ? 'show good' : 'show'; clearTimeout(bt); bt = setTimeout(() => e.className = '', 1900); }
/* ---------- skins / model viewer ---------- */
let sel = S.skin, slot = 'glove';
const pct = v => '+' + Math.round(v * 100) + '%';
const perk = k => { const s = SKINS[k], o = []; if (s.atk) o.push('โจมตี ' + pct(s.atk)); if (s.crit) o.push('คริ ' + pct(s.crit)); return o.join(' ') || 'ไม่มีโบนัส'; };
const FACE_OF = { normal: 'a', ink: 'b', marshal: 'c', neon: 'a' };
function skinUI() {
  $('skins').innerHTML = Object.keys(SKINS).map(k => `<button id="s-${k}" class="${sel === k ? 'on' : ''}"><img alt="" class="${k}" src="${FACES[FACE_OF[k]].img}"><span><b>${SKINS[k].n}</b>${perk(k)}<em>${S.skins.includes(k) ? (S.skin === k ? 'ใช้อยู่' : 'มีแล้ว') : SKINS[k].cost + ' เพชร'}</em></span></button>`).join('');
  Object.keys(SKINS).forEach(k => $('s-' + k).onclick = () => { sel = k; setSkin(k); skinUI(); });
  const own = S.skins.includes(sel), c = SKINS[sel].cost, b = $('use'); b.textContent = own ? (S.skin === sel ? 'ใช้อยู่ กลับไปลุย' : 'ใช้สกินนี้') : S.gem >= c ? `ปลดล็อก ${c} เพชร` : `ต้องมี ${c} เพชร (มี ${S.gem})`; b.disabled = !own && S.gem < c;
}
/* ---------- equipment ---------- */
const GI = { glove: '<path d="M7 3h10l-1.500 9 1 9h-9l1-9z"/>', neck: '<path d="M3 3c0 8 4 12 7.500 13.200L9 19l3 4 3-4-1.500-2.800C17 15 21 11 21 3h-2.600c0 6-3 10-6.400 10.600C8.600 13 5.600 9 5.600 3z"/>', cape: '<path d="M8 2h8l5 19c-3 2-5-1-9 1-4-2-6 1-9-1z"/>', boots: '<path d="M6 3h7v10l7 4v4H6zM5 5 1 3l1 4zM5 10 1 9l1 4z"/>' };
const icon = (g, r) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:${r < 0 ? '#6f8fd0' : RARE[r][1]}">${GI[g]}</svg>`;
function gearUI() {
  $('slots').innerHTML = Object.keys(GEAR).map(g => `<button id="g-${g}" class="${slot === g ? 'on' : ''}">${icon(g, S.gear[g])}<span>${GEAR[g].n}</span></button>`).join('');
  const G = GEAR[slot], n = S.inv[slot];
  $('items').innerHTML = RARE.map((r, i) => `<button id="i-${i}" class="${S.gear[slot] === i ? 'on' : ''}" ${n[i] ? '' : 'disabled'}>${icon(slot, n[i] ? i : -1)}<span>${r[0]}</span><b>${pct(G.v[i])}</b><i>x${n[i]}</i></button>`).join('');
  const m = [0, 1, 2, 3].find(i => n[i] >= 3), any = n.some(x => x);
  $('ginfo').textContent = !any ? `ยังไม่มี${G.n} หาได้จากบอสทุกตัว และมอนสเตอร์มีโอกาสดรอป ${BAL.drop * 100}%` : `${G.n}เพิ่ม${G.what} แตะเพื่อสวมหรือถอด รวม 3 ชิ้นเหมือนกันได้ระดับสูงขึ้น`;
  $('merge').disabled = m === undefined; $('merge').textContent = m === undefined ? 'รวมร่าง (ต้องมีซ้ำ 3 ชิ้น)' : `รวม ${RARE[m][0]} 3 ชิ้น เป็น ${RARE[m + 1][0]}`;
  Object.keys(GEAR).forEach(g => $('g-' + g).onclick = () => { slot = g; gearUI(); });
  RARE.forEach((_, i) => $('i-' + i).onclick = () => { if (!S.inv[slot][i]) return; S.gear[slot] = S.gear[slot] === i ? -1 : i; dressed(); snd(500, 900, .12, 'triangle', .08); });
  $('merge').onclick = () => { if (m === undefined) return; n[m] -= 3; n[m + 1]++; if (S.gear[slot] === m || S.gear[slot] < m) S.gear[slot] = m + 1; else if (S.gear[slot] >= 0 && !n[S.gear[slot]]) S.gear[slot] = m + 1; dressed(); ring(V(0, 1.1, 0), RARE[m + 1][1], 1.6, .6); [523, 784, 1046].forEach((f, i) => setTimeout(() => snd(f, f, .2, 'triangle', .1), i * 90)); };
}
function dressed() { wearGear(hero, S.gear); gearUI(); hud(); save(); NET.push(); }
function drop(p) { const ks = Object.keys(GEAR), g = ks[Math.floor(Math.random() * 4)], r = BAL.rarity(S.stage); S.inv[g][r]++; const auto = S.gear[g] < r; if (auto) { S.gear[g] = r; wearGear(hero, S.gear); } pop('ได้' + GEAR[g].n, p.clone().add(V(0, .9, 0)), 'miss'); toast(`ได้${GEAR[g].n} ระดับ${RARE[r][0]}${auto ? ' สวมให้แล้ว' : ''}`, RARE[r][1]); snd(880, 1760, .25, 'triangle', .1); }
let tt; function toast(t, c) { const e = $('toast'); e.textContent = t; e.style.borderColor = c || '#fff'; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 2600); }
function setTab(t) { $('sheet').dataset.tab = t === 'gear' ? 'gear' : 'skin'; $('tskin').setAttribute('aria-pressed', t !== 'gear'); $('tgear').setAttribute('aria-pressed', t === 'gear'); if (t === 'gear') { if (sel !== S.skin) { sel = S.skin; setSkin(sel); } gearUI(); } else skinUI(); }

/* ---------- online: ranking + duels against other players' characters ---------- */
const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
const clean = (id, d) => ({ id, name: String(d.name || 'ไร้ชื่อ').slice(0, 14), best: Math.floor(num(d.best, 1, 9999)), pts: Math.floor(num(d.pts, 0, 1e6)), skin: Object.hasOwn(SKINS, d.skin) ? d.skin : 'normal', atk: num(d.atk, 1, 1e60), hp: num(d.hp, 1, 1e60), crit: num(d.crit, 0, 1), cdmg: num(d.cdmg, 1, 1e4), spd: num(d.spd, .1, 50), gear: Object.fromEntries(Object.keys(GEAR).map(g => [g, Math.floor(num(d.gear && d.gear[g], -1, 4))])) });
const NET = { on: false, rows: [], state: 'load', busy: false, dirty: false, timer: 0, poll: 0,
  init() {
    if (!/^[a-f0-9]{32}$/.test(S.key || '')) { S.key = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); save(); }
    NET.load().then(() => NET.push());
  },
  async load() {
    const slow = setTimeout(() => { if (NET.state === 'load') { NET.state = 'slow'; rankUI(); } }, 5000);
    try { const q = await fetch('api/ranks'); if (!q.ok) throw 0; const j = await q.json(); NET.rows = j.rows.map(d => clean(d.id, d.data || {})); NET.on = true; NET.state = 'ok'; }
    catch (e) { NET.state = 'off'; }
    clearTimeout(slow); rankUI();
  },
  watch() { clearInterval(NET.poll); NET.load(); NET.poll = setInterval(() => rankOpen ? NET.load() : clearInterval(NET.poll), 15000); },
  push(now) { if (!S.name || (!NET.on && !now)) return; NET.dirty = true; if (NET.busy || (NET.timer && !now)) return; clearTimeout(NET.timer); NET.timer = setTimeout(NET.flush, now ? 0 : 4000); },
  async flush() {
    NET.timer = 0; if (NET.busy || !NET.dirty) return; NET.busy = true; NET.dirty = false; let again = 0;
    try {
      const q = await fetch('api/ranks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: S.key, data: { name: S.name, best: S.best, pts: S.pts, skin: S.skin, gear: S.gear, ...mine() } }) });
      if (q.ok) { S.pid = (await q.json()).id; save(); if (rankOpen) await NET.load(); } else if (q.status === 429) again = 1; else NET.state = 'off';
    } catch (e) { NET.state = 'off'; }
    NET.busy = false; if (again) { NET.dirty = true; clearTimeout(NET.timer); NET.timer = setTimeout(NET.flush, 30000); } else if (NET.dirty) NET.push(); rankUI();
  } };
let rt = 'best', rankOpen = false; const RT = { best: ['ด่านสูงสุด', r => r.best, v => 'ด่าน ' + v], pow: ['พลังรบ', r => power(r), fmt], pts: ['แต้มดวล', r => r.pts, v => v + ' แต้ม'] };
const today = () => new Date().toDateString();
function rankUI() {
  if (!rankOpen) return; const [, f, g] = RT[rt], L = $('rlist'); L.textContent = '';
  Object.keys(RT).forEach(k => $('r-' + k).setAttribute('aria-pressed', k === rt));
  $('rmsg').textContent = !S.name ? 'ตั้งชื่อก่อน แล้วคะแนนจะขึ้นอันดับเอง' : NET.state === 'load' ? 'กำลังเชื่อมต่อ…' : NET.state === 'slow' ? 'เซิร์ฟเวอร์กำลังตื่น รอสักครู่' : NET.state === 'off' ? 'เชื่อมต่อเซิร์ฟเวอร์อันดับไม่ได้ ยังเล่นด่านต่อได้ตามปกติ' : NET.rows.length ? 'ชนะดวลคนละครั้งต่อวันได้ 1 แต้ม' : 'ยังไม่มีใครในอันดับ เป็นคนแรกเลย';
  const rows = NET.rows.slice().sort((a, b) => f(b) - f(a) || b.best - a.best).slice(0, 100);
  rows.forEach((r, i) => {
    const e = document.createElement('div'), me = r.id === S.pid; e.className = 'rk' + (me ? ' me' : '') + (i < 3 ? ' t' + i : '');
    const n = document.createElement('b'); n.textContent = i + 1; const im = document.createElement('img'); im.alt = ''; im.className = r.skin; im.src = FACES[FACE_OF[r.skin]].img;
    const t = document.createElement('span'), nm = document.createElement('strong'); nm.textContent = r.name; t.append(nm, g(f(r))); e.append(n, im, t);
    if (!me) { const b = document.createElement('button'), w = S.won[r.id] === today(); b.textContent = w ? 'ชนะแล้ว' : 'ท้าดวล'; b.className = w ? 'w' : ''; b.onclick = () => duel(r); e.append(b); } else { const y = document.createElement('em'); y.textContent = 'คุณ'; e.append(y); }
    L.append(e);
  });
}
function showRank() { if (B.ult || B.duel) return; rankOpen = true; B.pause = true; $('rank').hidden = false; $('nick').value = S.name; rankUI(); NET.watch(); }
function hideRank() { rankOpen = false; B.pause = false; $('rank').hidden = true; }
$('rk').onclick = showRank; $('rclose').onclick = hideRank; Object.keys(RT).forEach(k => $('r-' + k).onclick = () => { rt = k; rankUI(); });
$('nform').onsubmit = e => { e.preventDefault(); const v = $('nick').value.trim().slice(0, 14); if (!v) return; S.name = v; save(); NET.push(true); $('nick').blur(); rankUI(); };

function ghostObj(r) {
  const H2 = buildHero(r.skin), J2 = H2.userData.J, w = new THREE.Group(); w.add(H2); wearGear(H2, r.gear); const mats = new Set(); H2.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial) mats.add(o.material); });
  J2.hpR.rotation.x = .28; J2.knR.rotation.x = .3; J2.hpL.rotation.x = -.42; J2.knL.rotation.x = .42; J2.hips.position.y = .9; J2.head.rotation.y = .4;
  return { g: w, body: H2, mats: [...mats], fly: 0, anim(t, atk) { const s = Math.sin(t * 2.6) * .05; J2.shR.rotation.set(-.95 - atk * .7 + s, 0, -.12); J2.elR.rotation.x = -1.35 * (1 - atk); J2.shL.rotation.set(-1.15 - s, 0, .12); J2.elL.rotation.x = -1.2; if (H2.userData.cape) H2.userData.cape.rotation.x = .22 + Math.sin(t * 5) * .07; } };
}
function duel(r) {
  hideRank(); cleanMon(); shots.splice(0).forEach(s => scene.remove(s.o)); B.duel = { ...r, pow: power(r) }; document.body.classList.add('duel'); B.mode = 'fight'; $('over').hidden = true; B.hp = maxHp(); B.en = 0; B.cd = .8;
  const o = ghostObj(r); o.g.rotation.y = -1; o.g.position.set(5.5, 0, MP0.z); scene.add(o.g); const every = 1.5, hp = r.hp * BAL.duelHp;
  mon = { o, ghost: 1, boss: false, sz: 1, name: r.name, hp, max: hp, atk: dpsOf(r) * every * .8, every, cd: 1.2, n: 0, wind: 0, lunge: 0, flash: 0, die: 0, in: 0, col: SKINS[r.skin].b, t: 0 };
  $('mname').textContent = r.name; $('mbar').classList.add('boss'); banner('ดวล!', (S.name || 'คุณ') + ' ปะทะ ' + r.name); snd(200, 800, .5, 'sawtooth', .08); hud();
}
function winDuel() {
  const p = monPos(), g = BAL.mobGold(Math.min(S.best, 9999)) * 3, first = S.won[B.duel.id] !== today(); S.gold += g; if (first) { S.pts++; S.won[B.duel.id] = today(); Object.keys(S.won).forEach(k => { if (S.won[k] !== today()) delete S.won[k]; }); }
  coins(p, 18); burst(p, mon.col, 30, 3.4, .3); ring(p, '#ffffff', 2.4, .5); banner('ชนะดวล', '+' + fmt(g) + ' เหรียญ' + (first ? ' +1 แต้ม' : ''), 1); [660, 880, 1100].forEach((f, i) => setTimeout(() => snd(f, f, .25, 'triangle', .1), i * 110)); save(); NET.push(true);
}
function endDuel() { if (B.duel) startStage(); }
function openView(tab) { if (B.ult || B.mode === 'dead' && B.duel) return; setTab(tab); if (B.duel) { B.duel = null; document.body.classList.remove('duel'); } $('over').hidden = true; B.mode = 'view'; sel = S.skin; zoom = 1; viewYaw = .35; if (mon) mon.o.g.visible = false; monSh.visible = false; shots.splice(0).forEach(s => scene.remove(s.o)); document.body.classList.add('view'); $('warn').hidden = true; skinUI(); }
function closeView() { setSkin(S.skin); document.body.classList.remove('view'); monSh.visible = true; startStage(); }
$('me').onclick = () => openView('skin'); $('bag').onclick = () => openView('gear'); $('tskin').onclick = () => setTab('skin'); $('tgear').onclick = () => setTab('gear'); $('back').onclick = closeView;
$('use').onclick = () => { if (!S.skins.includes(sel)) { const c = SKINS[sel].cost; if (S.gem < c) return; S.gem -= c; S.skins.push(sel); S.skin = sel; save(); hud(); skinUI(); NET.push(); [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => snd(f, f, .2, 'triangle', .1), i * 90)); for (let i = 0; i < 3; i++) ring(V(0, .3 + i * .7, 0), SKINS[sel].a, 1.6, .6 + i * .15); return; } S.skin = sel; save(); NET.push(); closeView(); };
$('zoom').onclick = () => { zoom = zoom > 1.6 ? 1 : 2.3; $('zoom').textContent = zoom > 1.6 ? 'ดูเต็มตัว' : 'ซูมใบหน้า'; };
/* ---------- input ---------- */
let drag = null; const cv = R.domElement;
cv.addEventListener('pointerdown', e => { if (B.mode === 'view') { drag = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (x) {} return; } if (B.mode === 'fight' && !B.ult && B.tapT <= 0) { B.tapT = .2; fire(.35, 1); } });
cv.addEventListener('pointermove', e => { if (drag !== null && B.mode === 'view') { viewYaw += (e.clientX - drag) * .011; drag = e.clientX; } });
['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => drag = null));
$('ult').onclick = ult; $('dodge').onclick = dodge; $('again').onclick = startStage;
const mute = () => $('mute').setAttribute('aria-pressed', S.mute); $('mute').onclick = () => { S.mute = !S.mute; mute(); save(); }; mute();
addEventListener('keydown', e => { if (B.pause || e.target.tagName === 'INPUT') return; if (e.repeat || e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; const k = e.key.toLowerCase(); if (k === ' ') { e.preventDefault(); if (B.mode === 'fight' && B.tapT <= 0 && !B.ult) { B.tapT = .2; fire(.35, 1); } } if (k === 'e') ult(); if (k === 'shift' || k === 'd') dodge(); });
/* ---------- loop ---------- */
function step(dt) {
  world.tick(dt); tickHero(dt); hero.updateMatrixWorld(true);
  if (B.mode !== 'view') {
    B.dodge = Math.max(0, B.dodge - dt); B.dcd = Math.max(0, B.dcd - dt); B.tapT -= dt; $('dodge').style.setProperty('--p', (1 - B.dcd / 1.7) * 100 + '%');
    tickMon(dt); tickUlt(dt);
    if (B.mode === 'fight' && !B.ult && mon && !mon.die && mon.in >= 1 && (B.cd -= dt) <= 0) { fire(1); B.cd = 1 / stat('spd'); }
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt / s.d; if (!mon) { scene.remove(s.o); shots.splice(i, 1); continue; } const to = monPos(); s.o.position.lerpVectors(s.from, to, Math.min(1, s.t)); s.o.position.y += Math.sin(Math.min(1, s.t) * Math.PI) * s.bow; const c = COL(); puff(s.o.position, c.b, s.small ? .2 : .34, .2, null, !c.ink); if (s.t >= 1) { scene.remove(s.o); shots.splice(i, 1); B.en = Math.min(100, B.en + (s.small ? 2 : 5)); hit(roll(s.mult), to); } }
    if (B.ult && hero) { pv.copy(hero.position).add(V(.15, 2.75, 0)).project(cam); $('say').style.transform = `translate(${Math.max(8, (pv.x + 1) / 2 * W - 60)}px,${Math.max(110, (1 - pv.y) / 2 * H)}px)`; }
  }
  tickFx(dt); tickPops(dt); tickCam(dt);
}
let last = 0; function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!B.pause) step(dt); R.render(scene, cam); }
setSkin(S.skin); size(); startStage(); $('load').remove(); requestAnimationFrame(loop); NET.init();
window.GAME = { S, B, step, spawn, startStage, hud, openView, setSkin, NET, duel, drop, showRank, get mon() { return mon; }, ult, set yaw(v) { viewYaw = v; } };
}
