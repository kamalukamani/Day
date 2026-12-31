// Fighting rules only (no drawing): runs the same in the browser and in Node tests. 60 steps a second.
const IN = { L: 1, R: 2, B: 4, A: 8, S1: 16, S2: 32, S3: 64 };
const RULE = { hp: 1000, walk: .062, grav: .0078, wall: 4.2, apart: 5.6, time: 60 * 60, wins: 2, breakAt: 6, guard: 100, chainKeep: 65 };
const COMBO = [ // start = frame it lands, end = total length
  { start: 5, end: 17, dmg: 32, reach: 1.25, stun: 24, kx: .025 },
  { start: 5, end: 17, dmg: 32, reach: 1.25, stun: 24, kx: .025 },
  { start: 7, end: 21, dmg: 42, reach: 1.4, stun: 27, kx: .03 },
  { start: 9, end: 32, dmg: 74, reach: 1.45, stun: 36, kx: .13, ky: .07, big: 1 },
];
const CINE = 450; // length of the ultimate's intro film, in steps
const FIGHTERS = {
  normal: { style: 'สมดุล เล่นง่าย', skills: [
    { n: 'คลื่นซัด', d: 'คลื่นพุ่งไปตามพื้น', cd: 230, len: 34, pose: 'cast' },
    { n: 'บอลชายหาด', d: 'โยนบอลเด้ง โดนแล้วมึนนาน', cd: 390, len: 30, pose: 'throw' }],
    ult: { n: 'สึนามิถล่มหาด', d: 'เรียกคลื่นยักษ์กวาดทั้งฉาก', line: 'รับไปซะ!', len: 60 } },
  ink: { style: 'ไวและหลอกล่อ', skills: [
    { n: 'ตวัดหมึก', d: 'ฟันไกลด้วยพู่กันหมึก', cd: 270, len: 32, pose: 'slash' },
    { n: 'เงาหมึก', d: 'วาร์ปไปตีข้างหลัง', cd: 450, len: 40, pose: 'slash' }],
    ult: { n: 'หมึกม่วงดับสูญ', d: 'รวมดาวหมึกขาวกับม่วงเป็นลูกพลังยักษ์', line: "Nah I'd Weeb", len: 64 } },
  marshal: { style: 'หนักและอึด', skills: [
    { n: 'ปืนใหญ่', d: 'ยิงถล่มจุดที่ศัตรูยืน', cd: 410, len: 34, pose: 'up' },
    { n: 'กองทัพบุก', d: 'พุ่งชน ไม่ชะงักระหว่างพุ่ง', cd: 480, len: 38, pose: 'dash' }],
    ult: { n: 'กองเรือถล่มหาด', d: 'สั่งยิงถล่ม 5 นัดรวด', line: 'ทั้งกองทัพ ยิง!', len: 66 } },
  neon: { style: 'คุมระยะ เร่งจังหวะ', skills: [
    { n: 'คลื่นเสียง', d: 'กระแทกรอบตัว', cd: 300, len: 32, pose: 'burst' },
    { n: 'เลเซอร์เบส', d: 'ยิงลำแสงยาวทั้งฉาก', cd: 480, len: 54, pose: 'cast' }],
    ult: { n: 'ดรอปสุดท้าย', d: 'เบสกระแทก 4 จังหวะ แล้วตัวเองเร็วขึ้น', line: 'ดรอปเบส!', len: 62 } },
  chef: { style: 'สายไฟ ดุดันระยะประชิด', skills: [
    { n: 'ผัดไฟแดง', d: 'สะบัดกระทะพ่นไฟใส่ตรงหน้า', cd: 280, len: 34, pose: 'slash' },
    { n: 'กระทะบิน', d: 'ปากระทะ ตีทั้งขาไปและขากลับ', cd: 360, len: 28, pose: 'throw' }],
    ult: { n: 'ต้มยำจักรวาล', d: 'ปรุงหม้อยักษ์ แล้วส่งกุ้งเพลิงพุ่งชน', line: 'เสิร์ฟร้อนๆ!', len: 60 } },
  volt: { style: 'ไวที่สุด โฉบเข้าโฉบออก', skills: [
    { n: 'พุ่งอัสนี', d: 'แล่นทะลุศัตรูไปโผล่ข้างหลัง', cd: 360, len: 28, pose: 'dash' },
    { n: 'หอกอัสนี', d: 'ขว้างหอกสายฟ้าเร็วจัด', cd: 330, len: 28, pose: 'throw' }],
    ult: { n: 'มังกรพันอัสนี', d: 'เรียกมังกรพายุ แล้วโฉบฟันรอบทิศ', line: 'กะพริบตาก็จบแล้ว', len: 62 } },
  duo: { style: 'สองหัว กลางวันกับกลางคืน', skills: [
    { n: 'ดวงตะวัน', d: 'หัวกลางวันปล่อยลูกไฟลอยช้า', cd: 250, len: 32, pose: 'cast' },
    { n: 'เสี้ยวจันทร์', d: 'หัวกลางคืนฟันจันทร์รอบตัว', cd: 320, len: 30, pose: 'burst' }],
    ult: { n: 'สุริยุปราคา', d: 'จับดวงอาทิตย์ชนดวงจันทร์', line: 'กลางวันก็โดน กลางคืนก็โดน!', len: 66 } },
  maid: { style: 'ประชิดตัว จับแล้วจบ', skills: [
    { n: 'ถาดหมุน', d: 'ปาถาดเสิร์ฟพุ่งตรง', cd: 300, len: 28, pose: 'throw' },
    { n: 'กวาดเรียบ', d: 'เหวี่ยงไม้กวาดซัดกระเด็น', cd: 300, len: 32, pose: 'slash' }],
    ult: { n: 'โอมจงอร่อย!', d: 'ต้องอยู่ใกล้ถึงจะโดน กันไม่ได้ พลาดแล้วเปิดช่อง', line: 'รับออเดอร์ค่า~', len: 62 } },
  astral: { style: 'คุมระยะ ดึงเข้ามาแล้วปิดงาน', skills: [
    { n: 'หลุมดึงดารา', d: 'ดูดศัตรูตรงหน้าเข้ามาหาตัว กันไม่ได้', cd: 540, len: 34, pose: 'cast' },
    { n: 'ก้าวข้ามมิติ', d: 'วาร์ปไปโผล่ด้านหลังแล้วโจมตี', cd: 430, len: 38, pose: 'slash' }],
    ult: { n: 'สองโลกชนกัน', d: 'ลากโลกอีกใบมาชน ระเบิดระดับจักรวาล', line: 'โลกเดียวมันไม่พอ', len: 70 } },
};
if (typeof SKINS !== 'undefined') SKINS.astral = { n: 'จักรพรรดิคริสตัล', a: '#4dffa6', b: '#0b9e58', core: '#eafff3' }, SKINS.maid = { n: 'เมดพายุฝุ่น', a: '#8fe3ff', b: '#ff8fc4', core: '#ffffff' }, SKINS.volt = { n: 'นักล่าอัสนี', a: '#b6ff2e', b: '#21c46b', core: '#f6ffe0' }, SKINS.duo = { n: 'ทิวาราตรี', a: '#ffc93c', b: '#4a5cff', core: '#ffffff' }, SKINS.chef = { n: 'เชฟกระทะเพลิง', a: '#ffb02e', b: '#ff4a1a', core: '#fff3c4' };
const Core = (() => {
  const fighter = (skin, x, face) => ({ skin, x, y: 0, vx: 0, vy: 0, face, hp: RULE.hp, act: 'idle', t: 0, ci: 0, si: 0, stun: 0, chain: 0, ct: 0, gd: 100, cd: [0, 0], ult: 0, prev: 0, buf: 0, bt: 0, fast: 0, walk: 0, hits: 0, ht: 0 });
  const make = (a, b) => ({ f: 0, phase: 'intro', pt: 100, round: 1, time: RULE.time, w: [0, 0], win: -1, p: [fighter(a, -1.7, 1), fighter(b, 1.7, -1)], shots: [], ev: [], id: 1, cine: null });
  const E = (S, k, x, y, o = {}) => S.ev.push({ k, x: +x.toFixed(2), y: +y.toFixed(2), ...o });
  const clampX = x => Math.max(-RULE.wall, Math.min(RULE.wall, x));

  function hurt(S, vi, dmg, o = {}) {
    const v = S.p[vi], ai = 1 - vi, a = S.p[ai]; if (S.phase !== 'fight') return false;
    const d = Math.round(dmg), dir = o.dir || (v.x >= a.x ? 1 : -1);
    if (v.act === 'block' && dir === -v.face && !o.sure) { // guarded from the front: small damage, no stun, but the guard wears out
      const c = Math.max(1, Math.round(d * (o.u ? .5 : .15))); v.hp = Math.max(1, v.hp - c); v.gd -= d * (o.u ? .3 : .42); if (!o.u) a.ult = Math.min(100, a.ult + d * .03); v.ult = Math.min(100, v.ult + d * .03);
      if (v.gd <= 0) { v.gd = 45; v.act = 'stun'; v.t = 0; v.stun = 62; v.vx = dir * .08; E(S, 'gbreak', v.x, 1.2, { i: vi }); } else { v.vx = dir * .05; E(S, 'block', v.x, 1.15, { i: vi, d: c, f: v.face, u: o.u ? 1 : 0 }); }
      return true;
    }
    v.hp = Math.max(0, v.hp - d); a.hits++; a.ht = 75; if (!o.u) a.ult = Math.min(100, a.ult + d * .075); v.ult = Math.min(100, v.ult + d * .055);
    E(S, 'hit', v.x, v.y + 1.15, { d, i: vi, big: o.big ? 1 : 0, s: a.skin, u: o.u ? 1 : 0 });
    if (v.hp <= 0) { v.act = 'lose'; v.t = 0; v.vx = dir * .08; v.vy = .09; S.phase = 'ko'; S.pt = 150; S.win = ai; S.w[ai]++; a.buf = 0; E(S, 'ko', v.x, 1, { i: vi, s: a.skin, u: o.u ? 1 : 0 }); return true; }
    if (v.act === 'ult') return true; // an ultimate cannot be interrupted, but it still hurts
    v.chain += o.w || 1; v.ct = RULE.chainKeep;
    if (v.chain >= RULE.breakAt) { // spammed: break free and push the attacker away
      v.chain = 0; v.ct = 0; v.stun = 0; v.act = 'idle'; v.t = 0; v.vx = 0; a.vx = -dir * .16; a.act = 'stun'; a.t = 0; a.stun = 20; E(S, 'break', v.x, 1.2, { i: vi }); return true;
    }
    if (v.act === 'skill' && v.skin === 'marshal' && v.si === 1) return true; // armoured charge
    v.act = 'stun'; v.t = 0; v.stun = Math.max(v.act === 'stun' ? v.stun : 0, o.stun || 20); v.buf = 0; v.vx = dir * (o.kx || .02); if (o.ky) v.vy = o.ky; v.face = -dir; return true;
  }
  const near = (S, i, reach, back = .25, h = 1.25) => { const a = S.p[i], v = S.p[1 - i], dx = (v.x - a.x) * a.face; return dx > -back && dx < reach && Math.abs(v.y - a.y) < h; };
  const shot = (S, i, o) => S.shots.push({ id: S.id++, o: i, t: 0, ...o });

  function skillTick(S, i, at) { // at(n) is true on the step the move reaches frame n
    const a = S.p[i], v = S.p[1 - i], k = a.skin + a.si;
    if (k === 'normal0' && at(13)) { shot(S, i, { k: 'wave', x: a.x + a.face * .6, y: 0, vx: a.face * .115, vy: 0, life: 75 }); E(S, 'cast', a.x, 1, { i }); }
    else if (k === 'normal1' && at(12)) { const far = Math.min(4, Math.max(1.2, Math.abs(v.x - a.x))); shot(S, i, { k: 'ball', x: a.x + a.face * .4, y: 1.6, vx: a.face * far / 38, vy: .075, life: 120 }); E(S, 'throw', a.x, 1.6, { i }); }
    else if (k === 'ink0' && at(12)) { E(S, 'slash', a.x, 1.1, { i, f: a.face }); if (near(S, i, 2.7)) hurt(S, 1 - i, 110, { stun: 30, kx: .06, big: 1 }); }
    else if (k === 'ink1') { if (at(8)) { E(S, 'blink', a.x, 1, { i }); const side = a.x < v.x ? 1 : -1; let nx = v.x + side * .85; if (Math.abs(nx) > RULE.wall) nx = v.x - side * .85; a.x = nx; a.y = v.y; a.vy = 0; a.face = v.x >= a.x ? 1 : -1; E(S, 'blink', a.x, 1, { i }); } if (at(20) && near(S, i, 1.5)) hurt(S, 1 - i, 118, { stun: 34, kx: .07, big: 1 }); }
    else if (k === 'marshal0' && at(12)) { shot(S, i, { k: 'shell', x: clampX(v.x), y: 7, vx: 0, vy: 0, life: 60 }); E(S, 'order', a.x, 2, { i }); }
    else if (k === 'marshal1') { if (a.t > 7 && a.t < 30) { a.vx = a.face * .16; if (!a.did && near(S, i, 1.1, .5)) { a.did = 1; hurt(S, 1 - i, 66, { stun: 28, kx: .15, ky: .06, dir: a.face, big: 1 }); } } }
    else if (k === 'chef0') { for (const n of [10, 16]) if (at(n)) { if (n === 10) E(S, 'fire', a.x, 1.1, { i, f: a.face }); if (near(S, i, 2.35)) hurt(S, 1 - i, n === 10 ? 44 : 62, { stun: 28, kx: n === 10 ? .02 : .09, w: .6, big: 1 }); } }
    else if (k === 'chef1' && at(11)) { shot(S, i, { k: 'wok', x: a.x + a.face * .5, y: 1.15, vx: a.face * .15, vy: 0, life: 90 }); E(S, 'throw', a.x, 1.4, { i }); }
    else if (k === 'volt0' && at(7)) { const x0 = a.x, d = (v.x - a.x) * a.face, on = d > -.2 && d < 3.4 && Math.abs(v.y - a.y) < 1.4; if (on) { hurt(S, 1 - i, 58, { stun: 24, kx: .05, dir: a.face, big: 1 }); a.x = clampX(v.x + a.face * .95); } else a.x = clampX(a.x + a.face * 2.6); a.vx = 0; E(S, 'zap', x0, 1, { i, to: +a.x.toFixed(2) }); }
    else if (k === 'volt1' && at(10)) { shot(S, i, { k: 'spear', x: a.x + a.face * .6, y: 1.2, vx: a.face * .21, vy: 0, life: 50 }); E(S, 'throw', a.x, 1.4, { i }); }
    else if (k === 'duo0' && at(13)) { shot(S, i, { k: 'sun', x: a.x + a.face * .8, y: 1.15, vx: a.face * .115, vy: 0, life: 80 }); E(S, 'cast', a.x, 1, { i }); }
    else if (k === 'duo1' && at(11)) { E(S, 'moon', a.x, 1.1, { i }); if (Math.abs(v.x - a.x) < 2.2 && Math.abs(v.y - a.y) < 1.6) hurt(S, 1 - i, 122, { stun: 30, kx: .1, ky: .05, big: 1 }); }
    else if (k === 'maid0' && at(10)) { shot(S, i, { k: 'tray', x: a.x + a.face * .6, y: 1.15, vx: a.face * .16, vy: 0, life: 60 }); E(S, 'throw', a.x, 1.4, { i }); }
    else if (k === 'maid1' && at(12)) { E(S, 'sweep', a.x, .8, { i, f: a.face }); if (near(S, i, 2)) hurt(S, 1 - i, 112, { stun: 28, kx: .15, ky: .06, big: 1 }); }
    else if (k === 'astral0' && at(11)) { const d = (v.x - a.x) * a.face; E(S, 'pull', a.x + a.face * .8, 1.15, { i, to: +v.x.toFixed(2) }); if (d > 0 && d < 4.8 && v.act !== 'ult' && hurt(S, 1 - i, 34, { stun: 38, kx: Math.max(.01, (Math.abs(d) - .85) / 7.1), dir: -a.face, big: 1 }) && v.act === 'stun') v.face = -a.face; }
    else if (k === 'astral1') { if (at(8)) { E(S, 'warp', a.x, 1, { i }); const side = a.x < v.x ? 1 : -1; let nx = v.x + side * .85; if (Math.abs(nx) > RULE.wall) nx = v.x - side * .85; a.x = nx; a.y = 0; a.vy = 0; a.face = v.x >= a.x ? 1 : -1; E(S, 'warp', a.x, 1, { i }); } if (at(19) && near(S, i, 1.5)) hurt(S, 1 - i, 78, { stun: 32, kx: .07, big: 1 }); }
    else if (k === 'neon0' && at(11)) { E(S, 'boom', a.x, .9, { i }); if (Math.abs(v.x - a.x) < 2.1 && Math.abs(v.y - a.y) < 1.7) hurt(S, 1 - i, 108, { stun: 28, kx: .15, ky: .06, big: 1 }); }
    else if (k === 'neon1') { if (at(15)) E(S, 'beam', a.x, a.y + 1.1, { i, f: a.face }); for (const n of [17, 25, 33]) if (at(n) && near(S, i, 9, 0, .85)) hurt(S, 1 - i, 56, { stun: 20, kx: .05, dir: a.face, w: .5, big: n === 33 }); }
  }
  function ultTick(S, i, at) { // guarding halves it
    const a = S.p[i], v = S.p[1 - i], hit = (d, o) => hurt(S, 1 - i, d, { stun: 40, w: .1, u: 1, big: 1, ...o });
    if (a.skin === 'normal') { if (at(6)) { shot(S, i, { k: 'tsunami', x: a.x - a.face * 3, y: 0, vx: a.face * .2, vy: 0, life: 70 }); E(S, 'surge', a.x, .5); } }
    else if (a.skin === 'ink') { if (at(10)) { shot(S, i, { k: 'void', x: a.x + a.face * 1.1, y: 1.15, vx: a.face * .15, vy: 0, life: 70 }); E(S, 'voidgo', a.x + a.face, 1.15, { i }); } }
    else if (a.skin === 'chef') { if (at(8)) { shot(S, i, { k: 'feast', x: a.x - a.face * 2.6, y: 1.2, vx: a.face * .21, vy: 0, life: 70 }); E(S, 'surge', a.x, .5); } }
    else if (a.skin === 'maid') { [8, 16, 24, 32, 46].forEach((n, k) => { if (at(n)) { E(S, 'scrub', v.x, 1, { last: k === 4 ? 1 : 0 }); hit(k === 4 ? 170 : 42, k === 4 ? { kx: .17, ky: .13, sure: 1 } : { kx: 0, sure: 1 }); } }); }
    else if (a.skin === 'astral') { [6, 18, 32].forEach(n => { if (at(n)) { if (n === 6) E(S, 'worlds', v.x, 1.6); hit(34, { kx: 0 }); } }); if (at(48)) { E(S, 'bang', v.x, 1.2); hit(184, { kx: .17, ky: .14 }); } }
    else if (a.skin === 'volt') { [6, 11, 16, 21, 26, 31, 46].forEach((n, k) => { if (at(n)) { const x0 = a.x, s = k % 2 ? 1 : -1; let nx = v.x + s * 1.05; if (Math.abs(nx) > RULE.wall) nx = v.x - s * 1.05; a.x = nx; a.face = v.x >= a.x ? 1 : -1; E(S, 'zap', x0, 1, { i, to: +nx.toFixed(2) }); hit(k === 6 ? 104 : 30, k === 6 ? { kx: .16, ky: .12 } : { kx: 0 }); } }); }
    else if (a.skin === 'duo') { [10, 20, 30, 46].forEach((n, k) => { if (at(n)) { E(S, 'eclipse', v.x, 1.1, { last: k === 3 ? 1 : 0, n: k }); hit(k === 3 ? 146 : 45, k === 3 ? { kx: .15, ky: .12 } : { kx: 0 }); } }); }
    else if (a.skin === 'marshal') { [6, 14, 22, 30, 42].forEach((n, k) => { if (at(n)) { const x = clampX(v.x + [-.5, .5, -.3, .3, 0][k]); E(S, 'bomb', x, .4, { last: k === 4 ? 1 : 0 }); hit(k === 4 ? 96 : 44, k === 4 ? { kx: .15, ky: .12 } : { kx: .01 }); } }); }
    else [8, 18, 28, 42].forEach((n, k) => { if (at(n)) { E(S, 'drop', v.x, .9, { last: k === 3 ? 1 : 0 }); hit(k === 3 ? 114 : 52, k === 3 ? { kx: .16, ky: .12 } : { kx: .01, ky: .035 }); if (k === 3) a.fast = 240; } });
  }

  function act(S, i, inp) {
    const a = S.p[i], v = S.p[1 - i], live = S.phase === 'fight', press = inp & ~a.prev; a.prev = inp;
    for (const k of [IN.S1, IN.S2, IN.S3, IN.A]) if (press & k) { a.buf = k; a.bt = 11; }
    if (a.bt > 0 && --a.bt === 0) a.buf = 0;
    for (let k = 0; k < 2; k++) if (a.cd[k] > 0) a.cd[k]--;
    if (a.fast > 0) a.fast--; if (a.act !== 'block') a.gd = Math.min(RULE.guard, a.gd + .3);
    if (a.ct > 0 && --a.ct === 0) a.chain = 0; if (a.ht > 0 && --a.ht === 0) a.hits = 0;
    const rate = a.fast > 0 ? 1.3 : 1, ground = a.y <= 0, was = a.t; a.t += a.act === 'stun' ? 1 : rate; const at = n => was < n && a.t >= n;
    let move = 0;
    if (a.act === 'stun') { if (a.t >= a.stun) { a.act = 'idle'; a.t = 0; } }
    else if (a.act === 'grab') {
      if (a.t > 5 && a.t < 22) { a.vx = a.face * .1; if (live && !S.cine && near(S, i, 1.05, .3) && v.act !== 'ult' && v.act !== 'grab') { a.ult = 0; a.act = 'ult'; a.t = -CINE; a.vx = 0; v.act = 'stun'; v.t = 0; v.stun = 70; v.vx = 0; S.cine = { i, t: 0 }; E(S, 'ult', a.x, 1, { i }); return; } }
      if (a.t > 50) { a.act = 'idle'; a.t = 0; a.ult = Math.min(a.ult, 60); E(S, 'miss', a.x, 2.2, { i }); }
    } else if (a.act === 'ult') { ultTick(S, i, at); if (a.act === 'ult' && a.t >= FIGHTERS[a.skin].ult.len) { a.act = 'idle'; a.t = 0; } }
    else if (a.act === 'atk') {
      const c = COMBO[a.ci]; if (a.t < c.start) a.vx = a.face * .035;
      if (at(c.start)) { E(S, 'swing', a.x, a.y + 1.1, { i, c: a.ci, f: a.face }); if (near(S, i, c.reach)) hurt(S, 1 - i, c.dmg, { stun: c.stun, kx: c.kx, ky: c.ky, big: c.big }); }
      if (a.act === 'atk') { if (a.t > c.start + 3 && a.buf === IN.A && a.ci < 3) { a.ci++; a.t = 0; a.buf = 0; const dx = v.x - a.x; if (Math.abs(dx) > .1) a.face = dx > 0 ? 1 : -1; } else if (a.t >= c.end) { a.act = 'idle'; a.t = 0; } }
    } else if (a.act === 'skill') { skillTick(S, i, at); if (a.act === 'skill' && a.t >= FIGHTERS[a.skin].skills[a.si].len) { a.act = 'idle'; a.t = 0; a.vx = 0; } }
    if (live && a.buf === IN.S3 && a.ult >= 100 && !S.cine && ['idle', 'atk', 'block'].includes(a.act)) { // the film starts and everything else waits
      if (a.skin === 'maid') { a.buf = 0; a.act = 'grab'; a.t = 0; a.vx = 0; if (Math.abs(v.x - a.x) > .1) a.face = v.x > a.x ? 1 : -1; E(S, 'lunge', a.x, 1, { i }); return; } // close range only: the film starts if the catch lands
      a.buf = 0; a.ult = 0; a.act = 'ult'; a.t = -CINE; a.vx = 0; if (Math.abs(v.x - a.x) > .1) a.face = v.x > a.x ? 1 : -1; S.cine = { i, t: 0 }; E(S, 'ult', a.x, 1, { i }); return;
    }
    if (a.act === 'block' && (!(inp & IN.B) || a.buf || !live)) { a.act = 'idle'; a.t = 0; }
    if (a.act === 'idle') {
      if (live) {
        move = (inp & IN.R ? 1 : 0) - (inp & IN.L ? 1 : 0);
        if (ground && Math.abs(v.x - a.x) > .12) a.face = v.x > a.x ? 1 : -1;
        const b = a.buf, si = b === IN.S1 ? 0 : b === IN.S2 ? 1 : -1;
        if (si >= 0 && a.cd[si] <= 0) { a.act = 'skill'; a.si = si; a.t = 0; a.did = 0; a.cd[si] = FIGHTERS[a.skin].skills[si].cd; a.buf = 0; a.vx = 0; if (Math.abs(v.x - a.x) > .1) a.face = v.x > a.x ? 1 : -1; E(S, 'skill', a.x, a.y + 2.2, { i, s: si }); }
        else if (b === IN.A) { a.act = 'atk'; a.ci = 0; a.t = 0; a.buf = 0; }
        else if (inp & IN.B && ground) { a.act = 'block'; a.t = 0; a.vx = 0; }
      }
      if (a.act === 'idle') a.vx = move * RULE.walk * (a.fast > 0 ? 1.4 : 1);
    }
    a.walk = a.act === 'idle' && a.y <= 0 ? move * a.face : 0;
    a.x += a.vx; if (a.act !== 'idle') a.vx *= a.y > 0 ? .97 : .86;
    if (a.y > 0 || a.vy > 0) { a.y += a.vy; a.vy -= RULE.grav; if (a.y <= 0) { a.y = 0; a.vy = 0; E(S, 'land', a.x, 0); } }
    a.x = clampX(a.x);
  }

  function step(S, ia, ib) {
    S.f++; S.ev = [];
    const [a, b] = S.p;
    if (S.cine) { const c = S.cine, f = S.p[c.i]; a.prev = ia; b.prev = ib; f.t = ++c.t - CINE; if (c.t >= CINE) { S.cine = null; f.t = 0; } return S; }
    if (S.f % 2) { act(S, 0, ia); act(S, 1, ib); } else { act(S, 1, ib); act(S, 0, ia); } // take turns so neither side has priority
    const dx = b.x - a.x, thru = f => f.act === 'skill' && ['ink1', 'astral1'].includes(f.skin + f.si); // bodies do not overlap
    if (Math.abs(dx) < .62 && Math.abs(a.y - b.y) < 1.1 && !thru(a) && !thru(b)) { const p = (.62 - Math.abs(dx)) / 2, s = dx >= 0 ? 1 : -1; a.x = clampX(a.x - s * p); b.x = clampX(b.x + s * p); }
    const gap = Math.abs(b.x - a.x); if (gap > RULE.apart) { const p = (gap - RULE.apart) / 2, s = b.x > a.x ? 1 : -1; a.x += s * p; b.x -= s * p; } // stay on one screen
    for (const s of S.shots) {
      s.t++; const vi = 1 - s.o, v = S.p[vi];
      if (s.k === 'wave') { s.x += s.vx; if (!s.dead && Math.abs(s.x - v.x) < .6 && v.y < .95) { if (hurt(S, vi, 90, { stun: 30, kx: .11, ky: .05, dir: Math.sign(s.vx), big: 1 })) s.dead = 1; } if (Math.abs(s.x) > 5) s.dead = 1; }
      else if (s.k === 'spear' || s.k === 'sun' || s.k === 'tray') { s.x += s.vx; const sp = s.k === 'spear'; if (Math.abs(s.x - v.x) < (sp ? .55 : .75) && v.y < 1.6 && hurt(S, vi, sp ? 66 : s.k === 'tray' ? 76 : 112, { stun: sp ? 32 : 30, kx: sp ? .05 : .09, dir: Math.sign(s.vx), big: 1 })) s.dead = 1; if (Math.abs(s.x) > 5.5) s.dead = 1; }
      else if (s.k === 'wok') { const o = S.p[s.o]; if (s.t < 24) s.x += s.vx; else { const to = o.x - s.x; s.x += Math.sign(to) * .17; if (Math.abs(to) < .4) s.dead = 1; } const leg = s.t < 24 ? 1 : 2; if (s.hit !== leg && Math.abs(s.x - v.x) < .6 && v.y < 1.4) { s.hit = leg; hurt(S, vi, leg === 1 ? 46 : 40, { stun: 26, kx: .035, dir: leg === 1 ? Math.sign(s.vx) : Math.sign(o.x - s.x) || 1, w: .7 }); } }
      else if (s.k === 'ball') { s.x += s.vx; s.y += s.vy; s.vy -= .0055; if (s.y < .3) { s.y = .3; s.vy = .085; s.vx *= .8; } if (Math.abs(s.x) > 4.6) s.vx *= -1; if (Math.abs(s.x - v.x) < .55 && s.y > v.y - .1 && s.y < v.y + 2.1 && hurt(S, vi, 84, { stun: 58, kx: .03, big: 1 })) s.dead = 1; }
      else if (['tsunami', 'void', 'feast'].includes(s.k)) { s.x += s.vx; if (!s.did && (v.x - s.x) * Math.sign(s.vx) < (s.k === 'void' ? .9 : .7)) { s.did = 1; hurt(S, vi, s.k === 'void' ? 285 : s.k === 'feast' ? 278 : 268, { stun: 44, kx: .17, ky: .12, dir: Math.sign(s.vx), big: 1, w: .1, u: 1 }); } if (Math.abs(s.x) > 9) s.dead = 1; }
      else if (s.k === 'shell') { if (s.t > 20) s.y = Math.max(0, 7 - (s.t - 20) * .36); if (s.y <= 0) { s.dead = 1; E(S, 'blast', s.x, .4); if (Math.abs(s.x - v.x) < 1.05 && v.y < 1.5) hurt(S, vi, 76, { stun: 34, kx: .09, ky: .09, dir: v.x >= s.x ? 1 : -1, big: 1 }); } }
      if (s.t > s.life) s.dead = 1;
    }
    S.shots = S.shots.filter(s => !s.dead);
    if (S.phase === 'intro') { if (--S.pt <= 0) { S.phase = 'fight'; E(S, 'go', 0, 1); } }
    else if (S.phase === 'fight') { if (--S.time <= 0) { S.phase = 'ko'; S.pt = 150; S.win = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1; if (S.win >= 0) S.w[S.win]++; E(S, 'time', 0, 1); } }
    else if (S.phase === 'ko') {
      if (S.pt === 95 && S.win >= 0) { const w = S.p[S.win]; w.act = 'win'; w.t = 0; w.vx = 0; }
      if (--S.pt <= 0) {
        if (S.w[0] >= RULE.wins || S.w[1] >= RULE.wins) { S.phase = 'over'; E(S, 'over', 0, 1); }
        else { S.round++; S.time = RULE.time; S.phase = 'intro'; S.pt = 100; S.win = -1; S.shots = []; S.p = [fighter(a.skin, -1.7, 1), fighter(b.skin, 1.7, -1)]; S.p[0].ult = a.ult; S.p[1].ult = b.ult; E(S, 'round', 0, 1); }
      }
    }
    return S;
  }

  // computer opponent: level 0 easy, 1 normal, 2 hard
  function bot(S, i, m, lv, R = Math.random) {
    if (S.phase !== 'fight' || S.cine) return 0; const a = S.p[i], v = S.p[1 - i], dx = v.x - a.x, d = Math.abs(dx), to = dx > 0 ? IN.R : IN.L, off = dx > 0 ? IN.L : IN.R;
    m.tap = (m.tap || 0) + 1; if (m.wait > 0) { m.wait--; return (m.hold || 0) | (m.mash > 0 && m.mash-- && m.tap % 6 < 2 ? IN.A : 0); }
    m.wait = [16, 9, 5][lv] + Math.floor(R() * [16, 8, 4][lv]); m.hold = 0; m.mash = 0;
    if (a.ult >= 100 && (a.skin !== 'maid' || d < 1.9) && R() < [.1, .35, .6][lv]) return IN.S3;
    const danger = S.shots.some(s => s.o !== i && Math.abs(s.x - a.x) < 1.7), ready = k => a.cd[k] <= 0, go = [.35, .6, .85][lv], S_ = [IN.S1, IN.S2, IN.S3], n = a.skin;
    if (danger && R() < [.25, .6, .9][lv]) { m.wait = 20; m.hold = IN.B; return IN.B; }
    if (d < 1.9 && ['atk', 'skill'].includes(v.act) && a.gd > 25 && R() < [.12, .4, .7][lv]) { m.wait = 12; m.hold = IN.B; return IN.B; }
    if (v.act === 'block' && d < 1.4 && R() < .35) { m.hold = off; return off; }
    const use = k => { m.wait = 8; return S_[k]; };
    if (R() < go * .5) {
      if (n === 'normal') { if (ready(1) && d > 1.5) return use(1); if (ready(0) && d > 1.2) return use(0); }
      if (n === 'ink') { if (ready(1) && d > 1.8) return use(1); if (ready(0) && d < 2.6) return use(0); }
      if (n === 'marshal') { if (ready(1) && d < 3) return use(1); if (ready(0)) return use(0); }
      if (n === 'astral') { if (ready(0) && d > 1.3 && d < 4.5) return use(0); if (ready(1) && d > 1.2) return use(1); }
      if (n === 'maid') { if (ready(1) && d < 1.8) return use(1); if (ready(0) && d > 1.2) return use(0); }
      if (n === 'volt') { if (ready(0) && d < 3.2) return use(0); if (ready(1) && d > 1.2) return use(1); }
      if (n === 'duo') { if (ready(1) && d < 1.9) return use(1); if (ready(0) && d > 1) return use(0); }
      if (n === 'chef') { if (ready(0) && d < 2.1) return use(0); if (ready(1) && d > 1 && d < 3.8) return use(1); }
      if (n === 'neon') { if (ready(0) && d < 1.7) return use(0); if (ready(1) && d > 1.4 && v.y < .5) return use(1); }
    }
    if (d < 1.3) { if (R() < go) { m.mash = [10, 24, 34][lv]; m.wait = m.mash; return IN.A; } m.hold = R() < .5 ? off : 0; return m.hold; }
    if (R() < [.55, .8, .92][lv]) { m.hold = to; return to; }
    return 0;
  }
  return { make, step, bot };
})();
if (typeof module !== 'undefined') module.exports = { CINE, Core, RULE, IN, FIGHTERS, COMBO };
