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
  const chef = style === 'chef', short = style === 'marshal' || chef || style === 'duo' || style === 'maid', volt = style === 'volt', neon = style === 'neon' || volt;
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
  const dark = ink ? lin(214, 216, 222) : volt ? lin(14, 26, 44) : neon ? lin(214, 30, 130) : lin(10, 8, 9), tip = ink ? lin(255, 255, 255) : volt ? lin(182, 255, 46) : neon ? lin(120, 240, 255) : lin(44, 34, 33);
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
  if (chef) { // tall chef's hat
    const h = new THREE.Group(), w = toon('#ffffff'); h.position.set(0, .655, -.40); h.rotation.x = -.16; g.add(h);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.50, .475, .34, 32), w); b.position.y = .06; h.add(b); const r2 = new THREE.Mesh(new THREE.CylinderGeometry(.505, .495, .07, 32), toon('#d8301f')); r2.position.y = -.07; h.add(r2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, p = new THREE.Mesh(new THREE.SphereGeometry(.27, 16, 12), w); p.position.set(Math.cos(a) * .36, .40, Math.sin(a) * .36); h.add(p); } const t = new THREE.Mesh(new THREE.SphereGeometry(.42, 20, 14), w); t.position.y = .47; h.add(t);
  }
  if (style === 'maid') { // frilled headband
    const w = toon('#ffffff'), b = new THREE.Mesh(new THREE.TorusGeometry(.53, .04, 8, 40, Math.PI), w); b.scale.y = 1.16; b.position.set(0, .16, -.28); g.add(b);
    for (let i = 0; i < 11; i++) { const a = .55 + i * .204, p = new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 8), w); p.scale.z = .55; p.position.set(Math.cos(a) * .56, .16 + Math.sin(a) * .56 * 1.18, -.27); g.add(p); }
  }
  if (volt) { // goggles pushed up on the forehead
    const st = new THREE.Mesh(new THREE.TorusGeometry(.5, .035, 8, 40), toon('#15151c')); st.scale.set(1, 1.2, 1); st.rotation.x = Math.PI / 2 - .32; st.position.set(0, .50, -.36); g.add(st);
    for (const s of [-1, 1]) { const r2 = new THREE.Mesh(new THREE.TorusGeometry(.115, .035, 10, 26), toon('#2c3038')), l = new THREE.Mesh(new THREE.SphereGeometry(.11, 18, 12), new THREE.MeshBasicMaterial({ color: '#c8ff4a' })); for (const m of [r2, l]) { m.position.set(s * .15, .69, .20); m.rotation.set(-.35, s * .3, 0); g.add(m); } l.scale.z = .4; }
  }
  if (neon && !volt) { // headphones
    const hb = new THREE.Mesh(new THREE.TorusGeometry(.60, .05, 10, 40, Math.PI), toon('#22e0ff')); hb.position.set(0, .16, -.34); hb.scale.y = 1.28; g.add(hb);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .14, 24), toon('#1b1430')), d = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .16, 24), new THREE.MeshBasicMaterial({ color: '#22e0ff' })); for (const m of [c, d]) { m.rotation.z = Math.PI / 2; m.position.set(s * .56, .08, -.33); g.add(m); } }
  }
  return g;
}

function checkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#23232c'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 16, j * 16, 16, 16);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5); return t;
}
// a wok with a handle, shared by the chef's back and his thrown one
function buildWok() {
  const g = new THREE.Group(), iron = toon('#3a3a46', { side: THREE.DoubleSide }), b = new THREE.Mesh(new THREE.SphereGeometry(.3, 28, 12, 0, 6.2832, Math.PI * .62, Math.PI * .38), iron), r = new THREE.Mesh(new THREE.TorusGeometry(.28, .016, 8, 36), toon('#8a8a98'));
  b.position.y = .11; r.rotation.x = Math.PI / 2; const h = new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, .3, 10), toon('#8a5228')); h.rotation.z = Math.PI / 2 - .2; h.position.set(.42, .03, 0); g.add(b, r, h); return g;
}
function buildHero(kind) {
  const ink = kind === 'ink', mar = kind === 'marshal', neon = kind === 'neon', chef = kind === 'chef', volt = kind === 'volt', duo = kind === 'duo', maid = kind === 'maid', astral = kind === 'astral', long = ink || mar || neon || chef || volt || duo || maid || astral, face = FACES[ink ? 'b' : mar ? 'c' : chef || maid ? 'd' : volt ? 'e' : duo ? 'f' : 'a'], H = new THREE.Group(), J = {};
  const skinC = '#' + face.skin.map((v, i) => Math.min(255, Math.round(v * (ink ? 1 : [.93, .86, .82][i]))).toString(16).padStart(2, '0')).join('');
  const skin = toon(ink ? '#ffffff' : skinC), shirt = toon(ink ? '#17171b' : mar ? '#20232f' : neon ? '#34235f' : chef ? '#fbfaf4' : astral ? '#1b1e2e' : maid ? '#262633' : volt ? '#24343a' : duo ? '#fff1c9' : '#f6f3ea'), trim = toon(ink ? '#17171b' : mar ? '#0c0d12' : neon ? '#22e0ff' : chef ? '#20202a' : astral ? '#1dff8a' : maid ? '#16161e' : volt ? '#b6ff2e' : duo ? '#f0b02c' : '#1f6fe5'), sleeve = mar || neon || volt || duo || maid || astral ? shirt : skin;
  const pants = long ? chef ? toon('#ffffff', { map: checkTexture() }) : toon(ink ? '#24242b' : mar ? '#2b2f3d' : astral ? '#10121d' : volt ? '#15191f' : duo ? '#f3dfa6' : '#1b1430') : toon('#ffffff', { map: shortsTexture() });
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
  if (chef) {
    const red = toon('#d8301f'), dark = toon('#2a2a36'), gold = toon('#f0b02c'), k = M(new THREE.TorusGeometry(.115, .038, 10, 28), red, J.spine, 0, .585, .01); k.rotation.x = Math.PI / 2 - .2; const kn = M(new THREE.ConeGeometry(.05, .13, 8), red, J.spine, 0, .49, .175); kn.rotation.x = .1;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const v = chest(s * .06, .43 - i * .085, 1, .006); M(new THREE.SphereGeometry(.015, 10, 8), dark, J.spine, v.x, v.y, v.z); }
    const ap = M(new THREE.CylinderGeometry(.215, .27, .46, 28, 1, true, -1.35, 2.7), red, J.hips, 0, -.17, .012); ap.material = red.clone(); ap.material.side = THREE.DoubleSide; ap.scale.set(1.12, 1, .84); const be = M(new THREE.CylinderGeometry(.205, .205, .05, 28, 1, true), dark, J.hips, 0, .06, 0); be.scale.set(1.13, 1, .82); M(new THREE.BoxGeometry(.13, .1, .012), gold, J.hips, 0, -.16, .222);
    const w = buildWok(); w.position.set(.02, .28, -.17); w.rotation.set(-Math.PI / 2, 0, 0); w.rotation.order = 'YXZ'; w.scale.setScalar(.95); J.spine.add(w);
    for (const n of ['R', 'L']) { M(new THREE.CylinderGeometry(.074, .072, .05, 18), shirt, J['el' + n], 0, -.02, 0); J['sh' + n].scale.set(1.2, 1.04, 1.2); } torso.scale.set(1.24, 1, .84);
  }
  if (astral) { // crystal emperor: faceted black crystal armour with glowing cracks, floating wings and crown
    const facet = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }, em = new THREE.MeshBasicMaterial({ color: '#1dff8a' }), hot = new THREE.MeshBasicMaterial({ color: '#c9ffe2' });
    const crack = seed => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(seed); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); for (const [col, w] of [['#0a7a45', 9], ['#1dff8a', 4], ['#d8ffe9', 1.6]]) { const q = rng(seed); x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; for (let k = 0; k < 7; k++) { let a = q() * 256, b = q() * 256, d = q() * 6.3; x.beginPath(); x.moveTo(a, b); for (let n = 0; n < 5; n++) { d += (q() - .5) * 1.7; const l = 16 + q() * 30; a += Math.cos(d) * l; b += Math.sin(d) * l; x.lineTo(a, b); } x.stroke(); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const plate = new THREE.MeshStandardMaterial({ color: new THREE.Color('#1c202c').convertSRGBToLinear(), roughness: .28, metalness: .35, emissive: '#ffffff', emissiveMap: crack(1234), emissiveIntensity: 1 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color('#2c3244').convertSRGBToLinear(), roughness: .22, metalness: .4 }); H.userData.pulse = plate;
    const shard = (w, h, par, x, y, z, m = dark) => { const a = M(facet(new THREE.ConeGeometry(w, h, 5)), m, par, x, y, z), b = new THREE.Mesh(facet(new THREE.ConeGeometry(w, h * .3, 5)), m); b.rotation.x = Math.PI; b.position.y = -h * .65; a.add(b); return a; };
    torso.material = plate; const br = M(facet(new THREE.IcosahedronGeometry(.235, 1)), plate, J.spine, 0, .40, .012); br.scale.set(1.12, .78, .86); const ab = M(facet(new THREE.IcosahedronGeometry(.19, 1)), dark, J.spine, 0, .13, .008); ab.scale.set(1.1, .8, .86);
    const core = M(facet(new THREE.OctahedronGeometry(.058)), hot, J.spine, 0, .40, .208); core.scale.set(1, 1.6, .7); const cr = M(new THREE.TorusGeometry(.085, .011, 6, 6), em, J.spine, 0, .40, .20); cr.scale.y = 1.35;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = shard(.035, .17 + (i % 2) * .05, J.spine, Math.sin(a) * .125, .66, Math.cos(a) * .115, i % 2 ? plate : dark); c.rotation.set(Math.cos(a) * .35, 0, -Math.sin(a) * .35); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = shard(.075, .36 + (i % 2) * .1, J.hips, Math.sin(a) * .215, -.17, Math.cos(a) * .165, i % 2 ? plate : dark); c.rotation.set(Math.PI - Math.cos(a) * .22, 0, Math.sin(a) * .22); }
    const be = M(facet(new THREE.CylinderGeometry(.215, .215, .07, 9, 1, true)), dark, J.hips, 0, .04, 0); be.scale.set(1.1, 1, .8); M(facet(new THREE.OctahedronGeometry(.045)), em, J.hips, 0, .04, .18);
    for (const [n, s] of [['R', -1], ['L', 1]]) {
      const pd = M(facet(new THREE.IcosahedronGeometry(.145, 1)), plate, J['sh' + n], s * .035, .035, 0); pd.scale.set(1, .85, 1.05);
      [[.10, .46, .55, 0], [.075, .36, 1.05, .09], [.075, .34, 1.0, -.09], [.055, .28, 1.5, .02]].forEach(([w, h, a, z], i) => { const c = shard(w, h, J['sh' + n], s * (.07 + i * .018), .15 - i * .028, z, i === 0 ? plate : dark); c.rotation.z = -s * a; c.rotation.x = z * 2; }); const g1 = shard(.03, .2, J['sh' + n], s * .14, .13, .10, em); g1.rotation.z = -s * .8;
      M(facet(new THREE.CylinderGeometry(.088, .072, .17, 6)), plate, J['sh' + n], 0, -.17, 0); M(facet(new THREE.CylinderGeometry(.086, .06, .2, 6)), plate, J['el' + n], 0, -.14, 0); const ec = shard(.045, .2, J['el' + n], s * .03, .0, -.07); ec.rotation.x = -1.9; const fa = shard(.03, .22, J['el' + n], s * .075, -.10, 0, em); fa.rotation.z = -s * .35;
      M(facet(new THREE.IcosahedronGeometry(.056, 1)), dark, J['ha' + n], 0, -.045, 0).scale.set(1.05, 1.1, .75);
      M(facet(new THREE.CylinderGeometry(.128, .10, .30, 7)), plate, J['hp' + n], 0, -.2, 0); const kc = M(facet(new THREE.OctahedronGeometry(.095)), dark, J['kn' + n], 0, .01, .055); kc.scale.set(.95, 1.25, .75); M(facet(new THREE.OctahedronGeometry(.032)), em, J['kn' + n], 0, .01, .125); M(facet(new THREE.CylinderGeometry(.095, .072, .30, 7)), plate, J['kn' + n], 0, -.21, 0); const sp = shard(.045, .26, J['kn' + n], 0, -.12, .085); sp.rotation.x = .12; M(facet(new THREE.IcosahedronGeometry(.09, 1)), dark, J['kn' + n], 0, -.42, .07).scale.set(.95, .6, 1.6);
    }
    const wings = H.userData.wings = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const w = G(J.spine, s * .10, .44, -.24), c = shard(.062 - i * .004, .74 - i * .07, w, 0, .52, 0, i % 2 ? plate : dark); c.scale.z = .4; const e = shard(.018, .5 - i * .05, w, 0, .5, .03, em); e.scale.z = .5; w.userData = { s, i }; w.rotation.z = -s * (.5 + i * .3); wings.push(w); }
    const crown = H.userData.crown = G(J.head, 0, .74, .0); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = shard(.032, i % 3 ? .17 : .28, crown, Math.sin(a) * .20, i % 3 ? 0 : .04, Math.cos(a) * .20, i % 3 ? em : dark); c.rotation.set(Math.cos(a) * .2, 0, -Math.sin(a) * .2); } crown.visible = false;
  }
  if (maid) { // classic long dress: covered from collar to ankle
    const w = toon('#ffffff', { side: THREE.DoubleSide }), dk = toon('#262633', { side: THREE.DoubleSide }), rb = toon('#3f8fe0');
    const sk = M(new THREE.LatheGeometry([[.19, .06], [.225, -.03], [.28, -.2], [.335, -.42], [.385, -.70]].map(a => new THREE.Vector2(a[0], a[1])), 36), dk, J.hips); sk.scale.set(1.1, 1, .92);
    const hem = M(new THREE.TorusGeometry(.385, .02, 8, 48), w, J.hips, 0, -.69, 0); hem.rotation.x = Math.PI / 2; hem.scale.set(1.1, .92, 1);
    const ap = M(new THREE.CylinderGeometry(.215, .372, .58, 26, 1, true, -.85, 1.7), w, J.hips, 0, -.26, .012); ap.scale.set(1.1, 1, .94); for (let i = 0; i < 9; i++) { const a = -.8 + i * .2; M(new THREE.SphereGeometry(.04, 10, 8), w, J.hips, Math.sin(a) * .41, -.55, Math.cos(a) * .352); }
    const bib = []; for (let i = 0; i < 7; i++) { const v = chest(0, .42 - i * .055, 1, .012); const b = M(new THREE.BoxGeometry(.17, .06, .012), w, J.spine, v.x, v.y, v.z); bib.push(b); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const v = chest(s * (.10 + i * .012), .16 + i * .065, 1, .014); M(new THREE.SphereGeometry(.03, 10, 8), w, J.spine, v.x, v.y, v.z); }
    const co = M(new THREE.TorusGeometry(.105, .028, 8, 26), w, J.spine, 0, .60, .005); co.rotation.x = Math.PI / 2 - .15; for (const s of [-1, 1]) { const b = M(new THREE.ConeGeometry(.035, .08, 8), rb, J.spine, s * .042, .515, .165); b.rotation.z = s * 1.57; const k = M(new THREE.ConeGeometry(.09, .2, 8), w, J.hips, s * .11, .06, -.2); k.rotation.z = s * 1.4; } M(new THREE.SphereGeometry(.02, 10, 8), rb, J.spine, 0, .515, .172);
    for (const n of ['R', 'L']) M(new THREE.CylinderGeometry(.056, .053, .05, 16), w, J['el' + n], 0, -.22, 0);
  }
  if (volt) {
    const lime = new THREE.MeshBasicMaterial({ color: '#b6ff2e' }), sc = toon('#ff5a2e', { side: THREE.DoubleSide }), t = M(new THREE.TorusGeometry(.125, .05, 12, 28), sc, J.spine, 0, .59, .0); t.rotation.x = Math.PI / 2 - .2;
    const tail = G(J.spine, 0, .56, -.13); H.userData.cape = tail; for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(.15, 1, 2, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i); p.setXYZ(i, p.getX(i) * (1 - v * .45) + s * (.06 + v * .12), -v * .95, -v * .35 + Math.sin(v * 9 + s) * .05); } g.computeVertexNormals(); M(g, sc, tail); }
    const b = new THREE.Shape(); [[.03, .11], [-.055, -.01], [-.005, -.01], [-.03, -.11], [.055, .025], [.005, .025]].forEach(([x, y], i) => b[i ? 'lineTo' : 'moveTo'](x, y)); const v = chest(0, .33, 1, .012), bm = M(new THREE.ExtrudeGeometry(b, { depth: .01, bevelEnabled: false }), lime, J.spine, v.x, v.y, v.z); bm.scale.setScalar(1.25);
    for (const n of ['R', 'L']) { M(new THREE.CylinderGeometry(.06, .052, .16, 16), toon('#11151a'), J['el' + n], 0, -.18, 0); for (const y of [-.11, -.25]) M(new THREE.CylinderGeometry(.062, .062, .014, 16), lime, J['el' + n], 0, y, 0); M(new THREE.CylinderGeometry(.064, .064, .02, 16), lime, J['kn' + n], 0, -.34, 0); const sp = M(new THREE.ConeGeometry(.035, .2, 6), toon('#5f7078'), J['sh' + n], (n === 'R' ? -1 : 1) * .09, .05, 0); sp.rotation.z = (n === 'R' ? 1 : -1) * .9; }
    const be = M(new THREE.CylinderGeometry(.19, .19, .04, 24, 1, true), lime, J.spine, 0, -.03, 0); be.scale.set(1.14, 1, .78);
  }
  if (duo) { // one body, two heads: day on his right, night on his left
    const night = toon('#1d2553'), nightP = toon('#131a40'), day = shirt, moonSkin = toon('#' + FACES.g.skin.map(v => Math.round(v * .95).toString(16).padStart(2, '0')).join('')); moonSkin.color.multiply(new THREE.Color('#c9d4ff'));
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1d2553'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff1c9'; x.fillRect(256, 0, 256, 256); x.fillStyle = '#ffffff'; for (let i = 0; i < 46; i++) { x.beginPath(); x.arc((i * 83) % 250, (i * 47) % 250, 1 + i % 3, 0, 7); x.fill(); } x.fillStyle = '#f0b02c'; x.fillRect(0, 0, 5, 256); x.fillRect(507, 0, 5, 256); x.fillRect(253, 0, 6, 256); const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; torso.material = toon('#ffffff', { map: tx });
    for (const j of ['shL', 'hpL']) J[j].traverse(m => { if (m.isMesh) m.material = m.material === shirt ? night : m.material === pants ? nightP : m.material === skin ? moonSkin : m.material; });
    const gold = toon('#f0b02c'), silver = toon('#dfe6ff'), a = chest(-.09, .40, 1, .02), b = chest(.09, .40, 1, .02); M(new THREE.SphereGeometry(.032, 16, 12), gold, J.spine, a.x, a.y, a.z); for (let i = 0; i < 8; i++) { const q = i * .785, r2 = M(new THREE.ConeGeometry(.012, .035, 5), gold, J.spine, a.x + Math.sin(q) * .052, a.y + Math.cos(q) * .052, a.z); r2.rotation.z = -q; } const mo = M(new THREE.TorusGeometry(.036, .014, 8, 20, 3.9), silver, J.spine, b.x, b.y, b.z); mo.rotation.z = 1.2; const be = M(new THREE.CylinderGeometry(.19, .19, .05, 24, 1, true), gold, J.spine, 0, -.02, 0); be.scale.set(1.14, 1, .78);
    head.scale.setScalar(.375); head.position.set(-.205, .15, .13); head.rotation.set(0, -.1, .2); const h2 = buildHead(FACES.g, false, kind); h2.scale.setScalar(.375); h2.position.set(.205, .15, .13); h2.rotation.set(0, .1, -.2); for (const k of [0, 1]) h2.children[k].material.color.set('#c3d0ff'); J.head.add(h2);
    const nk = J.neck.children[0]; nk.position.set(-.075, .06, 0); nk.rotation.z = .38; const n2 = M(nk.geometry, moonSkin.clone(), J.neck, .075, .06, 0); n2.material.color.multiplyScalar(.75); n2.rotation.z = -.38;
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
