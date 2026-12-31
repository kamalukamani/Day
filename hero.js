// Builds the playable character: real face mesh from the photo + sculpted head, hair and body
const lin = (r, g, b) => new THREE.Color(r / 255, g / 255, b / 255).convertSRGBToLinear();
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), gradientMap: toonRamp, ...o });

function outlineMat(w) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { w: { value: w } },
    vertexShader: 'uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*w;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'void main(){gl_FragColor=vec4(.03,.03,.04,1.);}'
  });
}

function shortsTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(77);
  x.fillStyle = '#1c49b8'; x.fillRect(0, 0, 256, 256);
  const cols = ['#ef4fa0', '#35c3e8', '#ffb52e', '#f4f1ff', '#7a3fd0'];
  for (let i = 0; i < 46; i++) {
    x.save(); x.translate(r() * 256, r() * 256); x.rotate(r() * 6.3); x.fillStyle = cols[i % 5];
    const s = 10 + r() * 14;
    for (let k = 0; k < 5; k++) { x.rotate(1.2566); x.beginPath(); x.ellipse(0, -s * .6, s * .28, s * .6, 0, 0, 7); x.fill(); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const SK = { cy: .17, cz: -.40, rx: .455, top: .60, bot: .47, rz: .60 }; // skull ellipsoid, face height = 1

function buildHead(face, ink, style) {
  const short = style === 'marshal', neon = style === 'neon';
  const g = new THREE.Group();
  const tex = new THREE.Texture(); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = face.img;
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(face.v, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(face.uv.map((v, i) => i % 2 ? 1 - v : v), 2));
  fg.setIndex(face.tri); fg.computeVertexNormals();
  const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); fm.userData.noOutline = true; g.add(fm);

  // skull: continues every edge point of the face around to the back
  const n = face.oval.length, R = 14, pos = [], col = [], idx = [], skin = lin(...face.skin);
  for (let j = 0; j <= R; j++) for (let i = 0; i < n; i++) {
    const k = face.oval[i] * 3, p = [face.v[k], face.v[k + 1], face.v[k + 2]], t = j / R;
    const a = Math.atan2(p[1] - .05, p[0]), z0 = Math.asin(Math.max(-.9, Math.min(.9, (p[2] - SK.cz) / SK.rz)));
    const f = z0 + (-Math.PI / 2 - z0) * t, cf = Math.cos(f);
    const q = [Math.cos(a) * SK.rx * cf, SK.cy + Math.sin(a) * (a > 0 ? SK.top : SK.bot) * cf, SK.cz + Math.sin(f) * SK.rz];
    const m = THREE.MathUtils.smoothstep(t, 0, .4);
    pos.push(...p.map((v, d) => v + (q[d] - v) * m));
    const c = lin(...face.ovalColor[i]).lerp(skin, THREE.MathUtils.smoothstep(t, 0, .3));
    if (!ink) c.multiplyScalar(1 - .35 * t);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  g.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  // ears
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), new THREE.MeshBasicMaterial({ color: skin.clone().multiplyScalar(ink ? 1 : .8) }));
    e.scale.set(.32, 1.15, .72); e.position.set(s * .455, .06, -.33); e.rotation.set(-.15, s * -.45, s * -.1); g.add(e);
    const i = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), new THREE.MeshBasicMaterial({ color: skin.clone().multiplyScalar(ink ? .72 : .5) }));
    i.scale.set(.3, 1.1, .7); i.position.set(s * .482, .065, -.305); i.rotation.copy(e.rotation); i.userData.noOutline = true; g.add(i);
  }

  // hair: a cap plus hundreds of bent tufts
  const r = rng(ink ? 991 : 4242), hp = [], hc = [], hi = [];
  const dark = ink ? lin(214, 216, 222) : neon ? lin(214, 30, 130) : lin(10, 8, 9), tip = ink ? lin(255, 255, 255) : neon ? lin(120, 240, 255) : lin(44, 34, 33);
  const tuft = (b, d, len, w, bend) => {
    d.normalize(); const S = 5, L = 6, u = new THREE.Vector3(0, 0, 1).cross(d); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize();
    const base = hp.length / 3, v = d.clone().cross(u);
    for (let j = 0; j <= L; j++) {
      const t = j / L, rad = w * Math.pow(1 - t, .7) * (t < .2 ? .8 + t : 1), c = b.clone().addScaledVector(d, len * t).addScaledVector(bend, len * t * t);
      for (let s = 0; s < S; s++) {
        const a = s / S * Math.PI * 2, p = c.clone().addScaledVector(u, Math.cos(a) * rad).addScaledVector(v, Math.sin(a) * rad * .55);
        hp.push(p.x, p.y, p.z); const k = dark.clone().lerp(tip, t * (s % 2 ? .9 : .35)); hc.push(k.r, k.g, k.b);
      }
    }
    for (let j = 0; j < L; j++) for (let s = 0; s < S; s++) {
      const a = base + j * S + s, b2 = base + j * S + (s + 1) % S; hi.push(a, b2, a + S, b2, b2 + S, a + S);
    }
  };
  const N = ink ? 210 : short ? 900 : 420, up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) / N * 1.55, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y));
    const d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    if (d.z > .25 && y < .60) continue;
    if (d.z > -.1 && y < .16) continue;
    if (d.z > -.45 && y < -.02) continue;
    if (y < -.38) continue;
    const b = new THREE.Vector3(d.x * SK.rx * .97, SK.cy + d.y * (d.y > 0 ? SK.top : SK.bot) * .95, SK.cz + d.z * SK.rz * .95);
    const low = y < .15, e = d.clone().multiplyScalar(low ? .45 : .9).add(new THREE.Vector3((r() - .5) * .7 + .12, low ? -.75 : .55 + r() * .3, (r() - .5) * .5));
    if (short) tuft(b, d.clone().add(new THREE.Vector3(.25, .1, .5)), .09 + r() * .04, .045, new THREE.Vector3(0, -.03, .03));
    else tuft(b, e, (low ? .2 : ink ? .36 : .27) + r() * .13, (ink ? .075 : .06) + r() * .025, new THREE.Vector3((r() - .5) * .5 + .1, low ? -.2 : -.15 + r() * .2, d.z > .3 ? .25 : -.1));
  }
  // fringe over the hairline, swept to one side
  for (let row = 0; row < 3; row++) {
    const F = short ? 26 : ink ? 11 : 17;
    for (let i = 0; i < F; i++) {
      const t = (i + r() * .8) / F * 2 - 1, x = t * .41, y = .60 + row * .075 - t * t * (.22 - row * .03) + (r() - .5) * .05;
      const z = SK.cz + SK.rz * Math.sqrt(Math.max(.04, 1 - (x / SK.rx) ** 2 * .8 - ((y - SK.cy) / (SK.top + .02)) ** 2)) + .01;
      if (short) tuft(new THREE.Vector3(x, y, z), new THREE.Vector3(.2 + t * .3, .15, .8), .09 + r() * .04, .04, new THREE.Vector3(.02, -.1, 0));
      else tuft(new THREE.Vector3(x, y, z), new THREE.Vector3(.3 + t * .4 + (r() - .5) * .7, .12 + row * .3 + (r() - .5) * .4, .7), .20 + r() * .13 + row * .03, .05 + r() * .025, new THREE.Vector3(.12 + (r() - .5) * .3, -.8 + row * .28, -.22));
    }
  }
  if (!short) for (const s of [-1, 1]) for (let i = 0; i < 9; i++)
    tuft(new THREE.Vector3(s * (.425 + r() * .02), .38 - i * .025, -.02 - i * .035), new THREE.Vector3(s * .3, -1, .15 + r() * .2), .2 + r() * .08, .05, new THREE.Vector3(-s * .12, -.1, 0));
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
  hg.setIndex(hi); hg.computeVertexNormals();
  g.add(new THREE.Mesh(hg, ink ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 })));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.MeshBasicMaterial({ color: dark }));
  cap.scale.set(SK.rx * 1.02, SK.top * 1.02, SK.rz * 1.0); cap.position.set(0, SK.cy + .05, SK.cz - .02); cap.rotation.x = -.42; cap.userData.noOutline = true; g.add(cap);
  if (neon) { // headphones
    const hb = new THREE.Mesh(new THREE.TorusGeometry(.60, .05, 10, 40, Math.PI), toon('#22e0ff')); hb.position.set(0, .16, -.34); hb.scale.y = 1.28; g.add(hb);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .14, 24), toon('#1b1430')), d = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .16, 24), new THREE.MeshBasicMaterial({ color: '#22e0ff' })); for (const m of [c, d]) { m.rotation.z = Math.PI / 2; m.position.set(s * .56, .08, -.33); g.add(m); } }
  }
  return g;
}

function buildHero(kind) {
  const ink = kind === 'ink', mar = kind === 'marshal', neon = kind === 'neon', long = ink || mar || neon, face = FACES[ink ? 'b' : mar ? 'c' : 'a'], H = new THREE.Group(), J = {};
  const skinC = '#' + face.skin.map((v, i) => Math.min(255, Math.round(v * (ink ? 1 : [.93, .86, .82][i]))).toString(16).padStart(2, '0')).join('');
  const skin = toon(ink ? '#ffffff' : skinC), shirt = toon(ink ? '#17171b' : mar ? '#20232f' : neon ? '#34235f' : '#f6f3ea'), trim = toon(ink ? '#17171b' : mar ? '#0c0d12' : neon ? '#22e0ff' : '#1f6fe5'), sleeve = mar || neon ? shirt : skin;
  const pants = long ? toon(ink ? '#24242b' : mar ? '#2b2f3d' : '#1b1430') : toon('#ffffff', { map: shortsTexture() });
  const M = (geo, mat, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const G = (par, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const limb = (r1, r2, len, mat, par) => { // hangs down from its joint
    const pts = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector2(r1 * Math.cos(i / 8 * Math.PI / 2), 0).setY(0));
    const p = [new THREE.Vector2(.001, r1 * .9), new THREE.Vector2(r1 * .7, r1 * .65), new THREE.Vector2(r1, 0), new THREE.Vector2(r1 * 1.06, -len * .28), new THREE.Vector2((r1 + r2) / 2, -len * .62), new THREE.Vector2(r2, -len), new THREE.Vector2(r2 * .7, -len - r2 * .65), new THREE.Vector2(.001, -len - r2 * .9)].reverse();
    return M(new THREE.LatheGeometry(new THREE.SplineCurve(p).getPoints(20), 16), mat, par);
  };
  J.hips = G(H, 0, .92, 0); J.spine = G(J.hips, 0, .05, 0);
  // torso
  const tp = [[.001, -.12], [.17, -.11], [.185, 0], [.178, .14], [.205, .32], [.222, .44], [.19, .55], [.10, .615], [.001, .63]].map(a => new THREE.Vector2(a[0], a[1]));
  const torso = M(new THREE.LatheGeometry(new THREE.SplineCurve(tp).getPoints(30), 24), shirt, J.spine); torso.scale.set(1.12, 1, .74);
  if (!long) { // shirt stripe
    const b = M(new THREE.CylinderGeometry(.221, .212, .07, 24, 1, true), trim, J.spine, 0, .36, 0); b.scale.set(1.14, 1, .76); b.userData.noOutline = true;
  }
  J.neck = G(J.spine, 0, .57, 0);
  M(new THREE.CylinderGeometry(.08, .1, .25, 18), toon(ink ? '#e4e4e8' : skinC).clone(), J.neck, 0, .075, 0).material.color.multiplyScalar(ink ? 1 : .72);
  J.head = G(J.neck, 0, .12, .015);
  const head = buildHead(face, ink, kind); head.scale.setScalar(.43); head.position.set(0, .20, .145); J.head.add(head); J.headMesh = head;
  for (const [s, n] of [[-1, 'R'], [1, 'L']]) {
    const sh = J['sh' + n] = G(J.spine, s * .235, .462, 0);
    limb(.078, .056, .27, sleeve, sh);
    const sl = limb(.088, .09, .12, shirt, sh); sl.scale.set(1, 1, 1);
    const el = J['el' + n] = G(sh, 0, -.28, 0); limb(.058, .04, .24, sleeve, el);
    const ha = J['ha' + n] = G(el, 0, -.27, 0);
    const palm = M(new THREE.SphereGeometry(.055, 14, 10), skin, ha, 0, -.035, 0); palm.scale.set(.95, 1.05, .5);
    for (let f = 0; f < 4; f++) { const q = M(new THREE.CapsuleGeometry(.0145, .065 - Math.abs(f - 1.4) * .008, 3, 8), skin, ha, (f - 1.5) * .028, -.108, .004); q.rotation.z = (f - 1.5) * .13; }
    const th = M(new THREE.CapsuleGeometry(.016, .045, 3, 8), skin, ha, -s * .056, -.045, .012); th.rotation.z = -s * .8;
    const hp = J['hp' + n] = G(J.hips, s * .105, -.02, 0);
    limb(.10, .068, .40, skin, hp);
    const pant = M(new THREE.CylinderGeometry(.118, long ? .1 : .135, long ? .42 : .33, 18, 3, false), pants, hp, 0, long ? -.18 : -.13, 0);
    const kn = J['kn' + n] = G(hp, 0, -.42, 0); limb(.069, .045, .38, long ? pants : skin, kn); if (long) kn.children[0].scale.set(1.25, 1, 1.25);
    const ft = G(kn, 0, -.43, .045), foot = M(new THREE.SphereGeometry(.07, 14, 10), neon ? toon('#ff5cc8') : long ? toon('#17171b') : skin, ft, 0, 0, .02); foot.scale.set(.8, .55, 1.65);
    const sole = M(new THREE.BoxGeometry(.12, .025, .25), trim, ft, 0, -.043, .02);
  }
  const wb = M(new THREE.SphereGeometry(.2, 20, 12), pants, J.hips, 0, 0, 0); wb.scale.set(1.12, .62, .78);
  // point on the chest (dir 1) or back (dir -1)
  const prof = y => { const p = [[0, .185], [.14, .178], [.32, .205], [.44, .222], [.55, .19], [.62, .10]]; for (let i = 1; i < p.length; i++) if (y <= p[i][0]) { const [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, (y - a[0]) / (b[0] - a[0])); } return .1; };
  const chest = (x, y, d = 1, o = .012) => { const r = prof(y), k = Math.min(.97, Math.abs(x) / (r * 1.12)); return new THREE.Vector3(x, y, d * (.74 * r * Math.sqrt(1 - k * k) + o)); };
  if (mar) {
    const gold = toon('#f0b02c'), red = toon('#d8301f'), silver = toon('#dfe6ee');
    const c1 = M(new THREE.CylinderGeometry(.108, .122, .075, 24, 1, true), red, J.spine, 0, .60, 0), c2 = M(new THREE.CylinderGeometry(.104, .11, .045, 24, 1, true), gold, J.spine, 0, .655, 0); c1.material.side = c2.material.side = THREE.DoubleSide;
    for (const [n, s] of [['R', -1], ['L', 1]]) {
      const e = new THREE.Group(); e.position.set(s * .27, .555, 0); e.rotation.z = -s * .22; J.spine.add(e);
      const b = M(new THREE.CylinderGeometry(.115, .115, .035, 24), gold, e); b.scale.z = .95; const st = M(new THREE.BoxGeometry(.16, .025, .09), gold, e, -s * .11, .012, 0);
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; if (Math.cos(a) * s < -.35) continue; M(new THREE.CapsuleGeometry(.013, .075, 2, 6), i % 2 ? gold : toon('#c9861a'), e, Math.cos(a) * .105, -.055, Math.sin(a) * .10); }
    }
    for (const [w, mat, o] of [[.075, toon('#1f4f86'), .010], [.035, red, .016]]) for (const d of [1, -1]) { // sash
      const p = [], ix = []; for (let i = 0; i <= 24; i++) { const t = i / 24, x = -.185 + t * .37, y = .53 - t * .52; for (const q of [-1, 1]) { const v = chest(x + q * w * .7, y + q * w * .7, d, o); p.push(v.x, v.y, v.z); } if (i < 24) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = mat.clone(); m.side = THREE.DoubleSide; M(g, m, J.spine);
    }
    const star = (x, y, R, mat, n) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? R * .45 : R; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } const v = chest(x, y, 1, .014), m = M(new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false }), mat, J.spine, v.x, v.y, v.z); m.rotation.y = x * 2.5; const g = M(new THREE.SphereGeometry(R * .34, 10, 8), mat === gold ? silver : gold, J.spine, v.x, v.y, v.z + .012); };
    star(.115, .41, .042, silver, 8); star(.125, .30, .042, gold, 5);
    for (let i = 0; i < 4; i++) { const v = chest(0.012, .52 - i * .045, 1, .012); M(new THREE.SphereGeometry(.013, 10, 8), gold, J.spine, v.x, v.y, v.z); }
    const belt = M(new THREE.CylinderGeometry(.19, .19, .05, 24, 1, true), gold, J.spine, 0, -.02, 0); belt.scale.set(1.14, 1, .78);
    for (const n of ['R', 'L']) M(new THREE.CylinderGeometry(.052, .05, .05, 16), gold, J['el' + n], 0, -.215, 0);
  }
  if (neon) {
    const cy = new THREE.MeshBasicMaterial({ color: '#22e0ff' }), pk = new THREE.MeshBasicMaterial({ color: '#ff5cc8' });
    const hood = M(new THREE.TorusGeometry(.125, .05, 12, 28), shirt, J.spine, 0, .575, -.035); hood.rotation.x = Math.PI / 2 - .35;
    for (let i = 0; i < 14; i++) { const v = chest(0, .53 - i * .038, 1, .004); M(new THREE.BoxGeometry(.018, .03, .012), cy, J.spine, v.x, v.y, v.z); }
    const bars = [.05, .11, .08, .14, .06]; for (const s of [-1, 1]) bars.forEach((h, i) => { const v = chest(s * (.05 + i * .026), .32 + h / 2, 1, .004); const m = M(new THREE.BoxGeometry(.016, h, .012), i % 2 ? cy : pk, J.spine, v.x, v.y, v.z); m.rotation.y = v.x * 2.5; });
    for (const n of ['R', 'L']) { M(new THREE.CylinderGeometry(.05, .048, .035, 16), pk, J['el' + n], 0, -.22, 0); M(new THREE.CylinderGeometry(.062, .062, .025, 16), cy, J['kn' + n], 0, -.36, 0); }
  }
  H.userData.chest = chest;
  if (ink) {
    const list = []; H.traverse(o => { if (o.isMesh && !o.userData.noOutline) list.push(o); });
    const mt = outlineMat(.009);
    for (const m of list) { const o = new THREE.Mesh(m.geometry, mt); m.add(o); }
  }
  H.userData.J = J; return H;
}

// Visible equipment, coloured by rarity. gear = {glove, neck, cape, boots} with rarity 0-4 or -1
function wearGear(H, gear) {
  const J = H.userData.J; (H.userData.gear || []).forEach(o => { o.parent.remove(o); o.traverse(m => m.geometry && m.geometry.dispose()); }); const list = H.userData.gear = []; H.userData.cape = null;
  const add = (par, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); list.push(m); return m; };
  const col = r => toon(RARE[r][1]), gem = r => new THREE.MeshBasicMaterial({ color: r > 2 ? '#ffffff' : '#bff4ff' });
  for (const n of ['R', 'L']) {
    if (gear.glove >= 0) { const m = col(gear.glove), e = J['el' + n]; add(e, new THREE.CylinderGeometry(.071, .058, .15, 18), m, 0, -.13, 0); add(e, new THREE.TorusGeometry(.07, .012, 8, 22), toon('#fff3cf'), 0, -.06, 0).rotation.x = Math.PI / 2; add(e, new THREE.OctahedronGeometry(.028), gem(gear.glove), 0, -.13, .068); if (gear.glove > 1) for (let i = 0; i < 3; i++) add(e, new THREE.ConeGeometry(.018, .07, 6), m, (n === 'R' ? -1 : 1) * .075, -.09 - i * .04, 0).rotation.z = (n === 'R' ? 1 : -1) * 1.1; }
    if (gear.boots >= 0) { const m = col(gear.boots), k = J['kn' + n], s = n === 'R' ? -1 : 1; add(k, new THREE.CylinderGeometry(.076, .072, .09, 18), m, 0, -.31, 0); for (let i = 0; i < 2 + (gear.boots > 1); i++) { const w = add(k, new THREE.ConeGeometry(.03, .16 - i * .03, 6), toon('#ffffff'), s * .10, -.28 - i * .03, -.04 - i * .02); w.scale.z = .4; w.rotation.set(-.7, 0, -s * (.6 + i * .3)); } }
  }
  if (gear.neck >= 0) { const m = col(gear.neck), t = add(J.spine, new THREE.TorusGeometry(.135, .013, 8, 36), m, 0, .535, .02); t.rotation.x = Math.PI / 2 + .45; t.scale.y = .92; const p = H.userData.chest(0, .435, 1, .02); add(J.spine, new THREE.OctahedronGeometry(.042), m, p.x, p.y, p.z); add(J.spine, new THREE.OctahedronGeometry(.024), gem(gear.neck), p.x, p.y, p.z + .028); }
  if (gear.cape >= 0) {
    const g = new THREE.PlaneGeometry(1, .98, 14, 12), p = g.attributes.position; g.translate(0, -.49, 0);
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = -p.getY(i) / .98; p.setXYZ(i, u * (.23 + v * .13), p.getY(i), -.03 + u * u * (.07 - v * .02) - v * .10 + Math.cos(u * 9) * .02 * v); } g.computeVertexNormals();
    const m = col(gear.cape); m.side = THREE.DoubleSide; H.userData.cape = add(J.spine, g, m, 0, .56, -.13); for (const s of [-1, 1]) add(J.spine, new THREE.SphereGeometry(.03, 12, 8), toon('#ffd23c'), s * .17, .565, .07);
  }
}
