// Beach stage and sea monsters
const ZONES = [
  { n: 'หาดร่มฟ้า', sky: ['#1f7fe0', '#bfe9ff'], sea: '#14a3c7', sand: '#f3d79c', sun: '#fff7d6', lit: 1 },
  { n: 'อ่าวตะวันรอน', sky: ['#5b2a86', '#ff9a56'], sea: '#c8506a', sand: '#e8a878', sun: '#ffe08a', lit: .95 },
  { n: 'ทะเลเรืองแสง', sky: ['#071138', '#1e5a8c'], sea: '#0fb5a6', sand: '#7f86b8', sun: '#e6f1ff', lit: .82 },
  { n: 'เกาะลาวา', sky: ['#2a0a12', '#d8401f'], sea: '#ff5a1f', sand: '#6d4a4a', sun: '#ffd0a0', lit: .88 },
  { n: 'ขั้วทะเลน้ำแข็ง', sky: ['#2c6fae', '#e9fbff'], sea: '#6fd0ee', sand: '#c3dcf0', sun: '#ffffff', lit: .86 },
];
const KINDS = [
  { id: 'crab', n: 'ปูคีมยักษ์', c: '#e8452c', b: '#ffcf9e', y: 0 },
  { id: 'jelly', n: 'แมงกะพรุนพิษ', c: '#c65bf0', b: '#ffd6ff', y: .75 },
  { id: 'puffer', n: 'ปักเป้าหนาม', c: '#f2b01e', b: '#fff3cf', y: .7 },
  { id: 'eel', n: 'ปลาไหลคลั่ง', c: '#19a974', b: '#d8ffc2', y: 0 },
  { id: 'octo', n: 'หมึกจอมบีบ', c: '#ef4f8b', b: '#ffd0e0', y: 0 },
];
const BOSS = { crab: 'ราชาปูเหล็ก', jelly: 'ราชินีแมงกะพรุน', puffer: 'จอมปักเป้าระเบิด', eel: 'พญามังกรทะเล', octo: 'คราเคนก้นสมุทร' };

function buildMonster(kind, tint, boss) {
  const G = new THREE.Group(), parts = [], K = kind.id;
  const base = new THREE.Color(kind.c); if (tint) base.offsetHSL(tint, 0, boss ? -.08 : 0); else if (boss) base.offsetHSL(0, 0, -.08);
  const main = toon('#fff'); main.color.copy(base).convertSRGBToLinear();
  const dark = toon('#fff'); dark.color.copy(main.color).multiplyScalar(.45);
  const belly = toon(kind.b), white = toon('#ffffff'), black = toon('#16121c'), glow = new THREE.MeshBasicMaterial({ color: boss ? '#fff04a' : '#ffffff' });
  const M = (geo, mat, x = 0, y = 0, z = 0, par = G) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const S = (r, a = 22, b = 16) => new THREE.SphereGeometry(r, a, b);
  const eyes = (x, y, z, r, par = G) => [-1, 1].forEach(s => {
    M(S(r), boss ? glow : white, s * x, y, z, par); M(S(r * .55), black, s * x * .94, y - r * .05, z + r * .62, par);
    const br = M(new THREE.CapsuleGeometry(r * .24, r * 1.7, 3, 8), dark, s * x, y + r * .95, z + r * .45, par); br.rotation.z = Math.PI / 2 + s * .5;
  });
  const teeth = (n, w, y, z, h, par = G) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, c = M(new THREE.ConeGeometry(w / n * .8, h, 6), white, t * w, y + t * t * h * .4, z - t * t * .1, par); c.rotation.x = Math.PI; } };
  if (K === 'crab') {
    const b = M(S(.55), main, 0, .55, 0); b.scale.set(1.25, .72, .9);
    const u = M(S(.5), belly, 0, .47, .08); u.scale.set(1.15, .6, .9);
    [-1, 1].forEach(s => { M(new THREE.CylinderGeometry(.045, .06, .3, 8), main, s * .22, 1.0, .25); });
    eyes(.22, 1.18, .27, .14);
    const mo = M(S(.2), black, 0, .5, .47); mo.scale.set(1.3, .55, .4); teeth(5, .2, .56, .56, .12);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) { const l = new THREE.Group(); l.position.set(s * .5, .4, .2 - i * .25); G.add(l); const a = M(new THREE.CapsuleGeometry(.05, .34, 3, 8), dark, s * .18, .02, 0, l); a.rotation.z = s * -1.1; const c = M(new THREE.ConeGeometry(.055, .42, 8), dark, s * .38, -.17, 0, l); c.rotation.z = Math.PI + s * .2; parts.push(['leg', l, i * 2 + s]); }
      const c = new THREE.Group(); c.position.set(s * .62, .65, .3); G.add(c);
      const a = M(new THREE.CapsuleGeometry(.08, .3, 3, 10), main, s * .14, .08, .1, c); a.rotation.z = s * -.9;
      const p = M(S(.24), main, s * .34, .3, .2, c); p.scale.set(.85, 1.1, .7);
      const t1 = M(new THREE.ConeGeometry(.12, .4, 10), main, s * .24, .6, .2, c); t1.rotation.z = s * -.25; const t2 = M(new THREE.ConeGeometry(.09, .34, 10), belly, s * .48, .56, .2, c); t2.rotation.z = s * .25;
      parts.push(['claw', c, s]);
    }
  } else if (K === 'jelly') {
    const d = M(new THREE.SphereGeometry(.62, 28, 16, 0, 6.3, 0, 1.75), main, 0, .75, 0); d.scale.y = .95; main.transparent = true; main.opacity = .88;
    M(S(.36), belly, 0, .78, 0); parts.push(['bell', d]);
    for (let i = 0; i < 12; i++) M(S(.1, 10, 8), belly, Math.cos(i * .5236) * .58, .66, Math.sin(i * .5236) * .58);
    eyes(.21, .84, .52, .13); const mo = M(S(.11), black, 0, .6, .58); mo.scale.set(1.3, .7, .4);
    for (let i = 0; i < 8; i++) { let p = new THREE.Group(); p.position.set(Math.cos(i * .785) * .34, .6, Math.sin(i * .785) * .34); G.add(p); for (let j = 0; j < 6; j++) { M(S(.075 - j * .008, 10, 8), i % 2 ? belly : dark, 0, -.06, 0, p); const q = new THREE.Group(); q.position.y = -.13; p.add(q); parts.push(['ten', p, i + j * .6, .22]); p = q; } }
  } else if (K === 'puffer') {
    M(S(.62, 28, 20), main, 0, .6, 0); const b = M(S(.6), belly, 0, .5, .06); b.scale.set(.96, .85, .98);
    for (let i = 0; i < 60; i++) { const y = 1 - (i + .5) / 30, a = i * 2.4, q = Math.sqrt(1 - y * y), v = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); if (v.z > .72 && Math.abs(v.y) < .65) continue; const c = M(new THREE.ConeGeometry(.055, .24, 6), y < -.2 ? white : dark, v.x * .7, .6 + v.y * .7, v.z * .7); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); }
    eyes(.27, .82, .48, .16); const mo = M(S(.2), black, 0, .45, .54); mo.scale.set(1.35, .7, .5); teeth(4, .16, .55, .66, .13);
    for (const s of [-1, 1]) { const f = M(new THREE.ConeGeometry(.22, .4, 4), dark, s * .74, .6, 0); f.scale.z = .25; f.rotation.z = s * 1.9; parts.push(['fin', f, s]); }
    const t = M(new THREE.ConeGeometry(.3, .45, 4), dark, 0, .6, -.75); t.scale.x = .2; t.rotation.x = 1.5;
  } else if (K === 'eel') {
    for (let i = 0; i < 15; i++) { const m = M(S(.29 - i * .006, 18, 14), i % 2 ? main : dark, 0, 0, 0); const sp = M(new THREE.ConeGeometry(.08, .3, 6), belly, 0, .3, -.12, m); sp.rotation.x = -.5; parts.push(['seg', m, i]); }
    const h = new THREE.Group(); G.add(h); parts.push(['eelhead', h]);
    const a = M(S(.36), main, 0, 0, .1, h); a.scale.set(1, .85, 1.2); const j = M(S(.28), belly, 0, -.2, .2, h); j.scale.set(.95, .45, 1.2);
    eyes(.21, .17, .33, .12, h); const mo = M(S(.2), black, 0, -.08, .38, h); mo.scale.set(1.1, .5, .75); teeth(6, .2, -.03, .5, .16, h);
    for (const s of [-1, 1]) { const f = M(new THREE.ConeGeometry(.16, .5, 4), belly, s * .36, .12, -.15, h); f.scale.z = .3; f.rotation.set(-.6, 0, -s * 1.0); }
  } else {
    const b = M(S(.5, 26, 20), main, 0, .95, -.05); b.scale.set(1, 1.25, 1); M(S(.42), main, 0, .55, 0);
    for (let i = 0; i < 9; i++) M(S(.05 + i % 3 * .025, 10, 8), dark, Math.sin(i * 2.1) * .36, 1.2 + Math.cos(i * 1.7) * .25, -.05 + Math.sqrt(Math.max(0, .13 - (Math.sin(i * 2.1) * .36) ** 2 + .05)));
    eyes(.22, .82, .4, .15); const mo = M(S(.14), black, 0, .52, .4); mo.scale.set(1.3, .7, .5); teeth(4, .13, .59, .47, .1);
    for (let i = 0; i < 8; i++) { const a = i * .785 + .39; let p = new THREE.Group(); p.position.set(Math.cos(a) * .3, .38, Math.sin(a) * .3); p.rotation.set(0, -a, -1.2); G.add(p); p = (() => { const q = new THREE.Group(); p.add(q); return q; })(); for (let j = 0; j < 8; j++) { M(S(.12 - j * .011, 12, 8), j % 2 ? main : belly, 0, .08, 0, p); const q = new THREE.Group(); q.position.y = .13; p.add(q); parts.push(['arm8', p, i * 1.3 + j * .5]); p = q; } }
  }
  if (boss) {
    const host = K === 'eel' ? parts.find(p => p[0] === 'eelhead')[1] : G, y = { crab: .9, jelly: 1.3, puffer: 1.2, eel: .3, octo: 1.5 }[K], gold = toon('#ffc928');
    const cr = new THREE.Group(); cr.position.set(0, y, K === 'eel' ? 0 : -.05); host.add(cr); const R = K === 'eel' ? .2 : .27;
    M(new THREE.CylinderGeometry(R, R * .9, .12, 20), gold, 0, 0, 0, cr);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .52; M(new THREE.ConeGeometry(.075, .24, 6), gold, Math.cos(a) * R * .85, .16, Math.sin(a) * R * .85, cr); M(S(.035, 8, 6), toon('#ff2f5b'), Math.cos(a) * R, 0, Math.sin(a) * R, cr); }
  }
  const mats = new Set(); G.traverse(o => { if (o.isMesh) mats.add(o.material); });
  const wrap = new THREE.Group(); wrap.add(G);
  return {
    g: wrap, body: G, mats: [...mats].filter(m => m.emissive), fly: kind.y,
    anim(t, atk) {
      for (const p of parts) {
        const [k, o, i, w] = p;
        if (k === 'leg') o.rotation.z = Math.sin(t * 9 + i * 1.3) * .16;
        else if (k === 'claw') { o.rotation.x = Math.sin(t * 2.5 + i) * .15 - atk * 1.1; o.rotation.z = i * (Math.sin(t * 2) * .1 - atk * .4); }
        else if (k === 'bell') { const s = Math.sin(t * 3); o.scale.set(1 + s * .06, .95 - s * .08, 1 + s * .06); }
        else if (k === 'ten') { o.rotation.x = Math.sin(t * 2.6 + i) * w; o.rotation.z = Math.cos(t * 2.1 + i) * w; }
        else if (k === 'fin') o.rotation.y = i * Math.sin(t * 12) * .5;
        else if (k === 'arm8') { o.rotation.z = .16 + Math.sin(t * 2.4 + i) * .16; o.rotation.x = Math.cos(t * 1.8 + i) * .1; }
        else if (k === 'seg') { const u = i / 14; o.position.set(Math.sin(t * 2 + u * 5) * .28 * (1 - u * .3), 1.45 - u * 1.75, Math.cos(u * 4.6) * .38 - .3 + atk * (1 - u) * .8); }
        else if (k === 'eelhead') o.position.set(Math.sin(t * 2 + .1) * .28, 1.55, .22 + atk * .9), o.rotation.x = atk * .35;
      }
    }
  };
}

function buildWorld(scene) {
  const W = { t: 0 }, sky = document.createElement('canvas'); sky.width = 8; sky.height = 256;
  const st = new THREE.CanvasTexture(sky); st.encoding = THREE.sRGBEncoding;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 24), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false, depthWrite: false })); scene.add(dome);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshBasicMaterial({ fog: false })); sun.position.set(4, 7.5, -45); scene.add(sun);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(6.4, 48), new THREE.MeshBasicMaterial({ fog: false, transparent: true, opacity: .28 })); halo.position.set(4, 7.5, -45.2); scene.add(halo);
  const sandM = new THREE.MeshLambertMaterial(), sg = new THREE.PlaneGeometry(60, 24, 90, 40); sg.rotateX(-Math.PI / 2);
  const sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i); sp.setY(i, Math.sin(x * 1.1 + z) * .035 + Math.sin(x * .5 - z * 1.7) * .04 - Math.max(0, -z - 3) * .06); } sg.computeVertexNormals();
  scene.add(new THREE.Mesh(sg, sandM));
  const seaM = new THREE.MeshLambertMaterial({ transparent: true, opacity: .94 }), wg = new THREE.PlaneGeometry(110, 50, 70, 40); wg.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(wg, seaM); sea.position.set(0, -.12, -30); scene.add(sea);
  const foam = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(60, .22 + i * .05, 80, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75 - i * .2 })); m.geometry.rotateX(-Math.PI / 2); const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + Math.sin(p.getX(k) * .7 + i * 2) * .3); scene.add(m); return m; });
  // the blue umbrellas from the photo
  const umb = (x, z, s, tilt) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.z = tilt; scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.7, 8), toon('#e9e2d2')); pole.position.y = 1.35; g.add(pole);
    const cg = new THREE.ConeGeometry(1.6, .62, 14, 1, true), c = new THREE.Mesh(cg, new THREE.MeshToonMaterial({ color: new THREE.Color('#1b57e0').convertSRGBToLinear(), gradientMap: toonRamp, side: THREE.DoubleSide, flatShading: true })); c.position.y = 2.6; g.add(c);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.7, 4), toon('#10204d')); r.position.set(Math.sin(a) * .8, 2.62, Math.cos(a) * .8); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a) * 1.6, .62, -Math.cos(a) * 1.6).normalize()); g.add(r); }
  };
  umb(-1.75, -2.3, 1.2, .08); umb(-6.2, -4, 1.1, -.06); umb(5.6, -4.4, 1.05, -.1); umb(8.6, -3.4, 1.1, .08);
  const palm = (x, z, s, l) => {
    const g = new THREE.Group(); g.position.set(x, -.1, z); g.scale.setScalar(s); scene.add(g); let px = 0, py = 0;
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.13 - i * .005, .17 - i * .005, .42, 9), toon(i % 2 ? '#8a5a35' : '#a06c42')); px += l * i * .012; py += .36; m.position.set(px, py - .18, 0); m.rotation.z = -l * i * .035; g.add(m); }
    for (let i = 0; i < 9; i++) { const f = new THREE.Group(); f.position.set(px, py, 0); f.rotation.y = i * .698; g.add(f); for (let j = 0; j < 6; j++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), toon(j % 2 ? '#1c9a55' : '#148046')); m.scale.set(1, .12, .7 - j * .07); m.position.set(.2 + j * .3, .22 + j * .1 - j * j * .065, 0); m.rotation.z = .3 - j * .22; f.add(m); } W.fr = W.fr || []; W.fr.push(f); }
  };
  palm(-4.9, -5.2, 1.25, 1); palm(4.1, -6, 1.3, -1); palm(9.5, -6, 1.4, -1); palm(-9, -5, 1.4, 1);
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9b28a', .72), dir = new THREE.DirectionalLight('#ffffff', .6); dir.position.set(-3, 6, 6); scene.add(hemi, dir);
  scene.fog = new THREE.Fog('#fff', 14, 55);
  W.zone = i => {
    const z = ZONES[i % ZONES.length], x = sky.getContext('2d'), g = x.createLinearGradient(0, 40, 0, 136); g.addColorStop(0, z.sky[0]); g.addColorStop(1, z.sky[1]); x.fillStyle = g; x.fillRect(0, 0, 8, 256); st.needsUpdate = true;
    const L = c => new THREE.Color(c).convertSRGBToLinear();
    sandM.color.copy(L(z.sand)); seaM.color.copy(L(z.sea)); seaM.emissive = L(z.sea).multiplyScalar(.28); sun.material.color.copy(L(z.sun)); halo.material.color.copy(L(z.sun)); scene.fog.color.copy(L(z.sky[1])); hemi.intensity = .72 * z.lit; dir.intensity = .6 * z.lit;
  };
  W.tick = dt => {
    W.t += dt; const t = W.t, p = wg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .5 + t * 1.2) * .12 + Math.sin(p.getZ(i) * .8 + t * 1.7) * .1); p.needsUpdate = true; wg.computeVertexNormals();
    foam.forEach((m, i) => { m.position.set(0, .0 - i * .03, -4.4 - i * .55 + Math.sin(t * .8 + i) * .35); });
    W.fr.forEach((f, i) => f.rotation.z = Math.sin(t * 1.3 + i) * .05);
  };
  return W;
}
