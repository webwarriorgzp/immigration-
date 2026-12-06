import * as THREE from './three.js';

// ---------- renderer ----------
const W = 1080, H = 1920;
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
R.setPixelRatio(1); R.setSize(W, H, false);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
R.outputColorSpace = THREE.SRGBColorSpace;

// ---------- utils ----------
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); }
function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a * 57.3 + b * 113.1);
  return lerp(lerp(h(i, j), h(i + 1, j), ux), lerp(h(i, j + 1), h(i + 1, j + 1), ux), uy);
}
function fbm(x, y) { let v = 0, a = .5, f = 1; for (let o = 0; o < 4; o++) { v += a * noise2(x * f, y * f); a *= .5; f *= 2.03; } return v; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, flatShading: true, ...o });
function mesh(geo, m, parent, x = 0, y = 0, z = 0, cast = true) {
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = true; if (parent) parent.add(me); return me;
}
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.canvas = c; return t; }
const glowTex = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,240,200,.8)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const smokeTex = canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 14; i++) { const x = 64 + (hash(i) - .5) * 50, y = 64 + (hash(i + 9) - .5) * 50, rr = 25 + hash(i + 3) * 30; const r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); } });
const dotTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
function sprite(tex, color, size, parent, additive = true, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive }));
  s.scale.set(size, size, 1); if (parent) parent.add(s); return s;
}

// ---------- environment ----------
function makeScene(o) {
  const s = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(o.top) }, hor: { value: new THREE.Color(o.hor) }, sunDir: { value: (o.sunDir || V(0, .1, -1)).clone().normalize() }, sunCol: { value: new THREE.Color(o.sunGlow ?? o.hor) }, glow: { value: o.glow ?? .6 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,hor,sunCol,sunDir; uniform float glow; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+.08,0.,1.); vec3 c = mix(hor, top, pow(h,.7)); float d = max(dot(vP, sunDir),0.); c += sunCol*(pow(d,40.)*1.2+pow(d,6.)*.35)*glow; gl_FragColor = vec4(c,1.); }'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); s.add(sky);
  s.fog = new THREE.Fog(o.fog ?? o.hor, o.fogNear ?? 30, o.fogFar ?? 400);
  const hemi = new THREE.HemisphereLight(o.skyLight ?? o.top, o.groundLight ?? 0x404650, o.hemi ?? 1.1); s.add(hemi);
  let sun = null;
  if (o.sun !== 0) {
    sun = new THREE.DirectionalLight(o.sunColor ?? 0xffffff, o.sun ?? 2.5);
    const d = (o.sunDir || V(0, .3, -1)).clone().normalize().multiplyScalar(60); sun.position.copy(d);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -25; sc.right = 25; sc.top = 25; sc.bottom = -25; sc.near = 1; sc.far = 200; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
    s.add(sun); s.add(sun.target);
  }
  if (o.stars) {
    const n = 1500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = hash(i) * TAU, b = hash(i + .5) * .9 + .08; p[i * 3] = Math.cos(a) * Math.cos(b) * 800; p[i * 3 + 1] = Math.sin(b) * 800; p[i * 3 + 2] = Math.sin(a) * Math.cos(b) * 800; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    s.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, fog: false, map: dotTex, transparent: true, depthWrite: false })));
  }
  return { scene: s, sun, hemi, sky };
}
function terrain(scene, o = {}) {
  const size = o.size ?? 220, seg = o.seg ?? 120, amp = o.amp ?? 3, sc = o.scale ?? .05, seed = o.seed ?? 0;
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c1 = new THREE.Color(o.color ?? 0xf2f6ff), c2 = new THREE.Color(o.color2 ?? 0xb9c6dc), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let y = (fbm(x * sc + seed, z * sc - seed) - .5) * 2 * amp;
    if (o.shape) y += o.shape(x, z);
    p.setY(i, y); c.copy(c1).lerp(c2, clamp(noise2(x * .3 + seed, z * .3) * .8)); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = mesh(g, mat(0xffffff, { vertexColors: true, roughness: .95 }), scene, o.x ?? 0, o.y ?? 0, o.z ?? 0, false);
  m.userData.h = (x, z) => { let y = (fbm(x * sc + seed, z * sc - seed) - .5) * 2 * amp; if (o.shape) y += o.shape(x, z); return y + (o.y ?? 0); };
  return m;
}
function peak(scene, x, z, h, r, seed = 0, o = {}) {
  const g = new THREE.ConeGeometry(r, h, 10, 7); const p = g.attributes.position;
  const col = new Float32Array(p.count * 3), snow = new THREE.Color(o.snow ?? 0xf4f7ff), rock = new THREE.Color(o.rock ?? 0x5a6478), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i); const k = (vy + h / 2) / h;
    const n = fbm(vx * .08 + seed, vz * .08 + vy * .05 - seed);
    const sx = 1 + (n - .5) * .7 * (1 - k * .5);
    if (o.flat && k >= o.flat - .001) { p.setXYZ(i, vx, o.flat * h - h / 2, vz); } else p.setXYZ(i, vx * sx + (noise2(vy * .1, seed) - .5) * r * .25 * (o.flat ? (1 - k) : 1), vy + (n - .5) * h * .08 * (o.flat ? (1 - k) : 1), vz * sx);
    const sn = k > (o.line ?? .45) - (n - .5) * .5 ? 1 : 0; c.copy(rock).lerp(snow, sn); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const sink = o.topY !== undefined ? o.flat * h - o.topY : (o.sink ?? 2);
  return mesh(g, mat(0xffffff, { vertexColors: true }), scene, x, h / 2 - sink, z, o.cast ?? false);
}
function range(scene, cx, cz, count, dist, spread, hmin, hmax, seed = 1, o = {}) {
  for (let i = 0; i < count; i++) {
    const a = (i / count - .5) * spread + (hash(i + seed) - .5) * .15; const d = dist * (1 + (hash(i * 3 + seed) - .5) * .5);
    const h = lerp(hmin, hmax, hash(i * 7 + seed)); peak(scene, cx + Math.sin(a) * d, cz - Math.cos(a) * d, h, h * lerp(.7, 1.1, hash(i + 4 + seed)), i + seed, o);
  }
}
function snowfall(scene, o = {}) {
  const n = o.n ?? 2500, box = o.box ?? [30, 18, 30], c = o.center ?? V(0, 6, 0);
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: o.color ?? 0xffffff, size: o.size ?? .07, map: dotTex, transparent: true, depthWrite: false, opacity: o.opacity ?? .9 }));
  pts.frustumCulled = false; scene.add(pts);
  const wind = o.wind ?? V(1.2, 0, 0), fall = o.fall ?? 1.4;
  return t => {
    for (let i = 0; i < n; i++) {
      const sx = hash(i), sy = hash(i + .31), sz = hash(i + .77), sp = .6 + hash(i + .13) * .8;
      let y = (sy * box[1] - t * fall * sp) % box[1]; if (y < 0) y += box[1];
      let x = (sx * box[0] + t * wind.x * sp + Math.sin(t * 1.3 + i) * .3) % box[0]; if (x < 0) x += box[0];
      let z = (sz * box[2] + t * wind.z * sp) % box[2]; if (z < 0) z += box[2];
      p[i * 3] = c.x + x - box[0] / 2; p[i * 3 + 1] = c.y + y - box[1] / 2; p[i * 3 + 2] = c.z + z - box[2] / 2;
    }
    g.attributes.position.needsUpdate = true;
  };
}

// ---------- characters ----------
const SKIN = 0x9a6a48;
function soldier(scene, o = {}) {
  const coat = mat(o.coat ?? 0x3f4a26), pants = mat(o.pants ?? 0x343c22), skin = mat(o.skin ?? SKIN, { roughness: .7 }), dark = mat(0x1c1a17), belt = mat(0x3a2a1a);
  const root = grp(scene, ...(o.pos || [0, 0, 0])); root.rotation.y = o.ry ?? 0; if (o.scale) root.scale.setScalar(o.scale);
  const hips = grp(root, 0, .95, 0); const P = { root, hips };
  for (const s of [1, -1]) {
    const th = grp(hips, s * .11, 0, 0); mesh(new THREE.CylinderGeometry(.08, .066, .46, 7), pants, th, 0, -.23, 0);
    const kn = grp(th, 0, -.46, 0); mesh(new THREE.CylinderGeometry(.066, .056, .44, 7), pants, kn, 0, -.22, 0);
    mesh(new THREE.BoxGeometry(.13, .11, .26), dark, kn, 0, -.45, .04);
    P[s > 0 ? 'thL' : 'thR'] = th; P[s > 0 ? 'knL' : 'knR'] = kn;
  }
  const torso = grp(hips, 0, 0, 0); P.torso = torso;
  mesh(new THREE.CylinderGeometry(.23, .27, .64, 9), coat, torso, 0, .34, 0);
  mesh(new THREE.CylinderGeometry(.262, .262, .07, 9), belt, torso, 0, .08, 0);
  const skirt = grp(torso, 0, .06, 0); P.skirt = skirt;
  const sk = mesh(new THREE.CylinderGeometry(.27, .34, .56, 9, 1, true), coat, skirt, 0, -.28, 0); sk.material = coat.clone(); sk.material.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(.07, .08, .1, 7), skin, torso, 0, .7, 0);
  const head = grp(torso, 0, .74, 0); P.head = head;
  mesh(new THREE.SphereGeometry(.125, 14, 12), skin, head, 0, .13, 0).scale.set(1, 1.12, 1.02);
  mesh(new THREE.BoxGeometry(.035, .05, .05), skin, head, 0, .11, .125);
  const eyeW = mat(0xf2ece0, { flatShading: false }), eyeB = mat(0x111111, { flatShading: false });
  P.eyes = [];
  for (const s of [1, -1]) {
    const e = mesh(new THREE.SphereGeometry(.022, 10, 8), eyeW, head, s * .045, .155, .105, false); e.scale.set(1.1, .8, .6);
    const pu = mesh(new THREE.SphereGeometry(.012, 8, 6), eyeB, head, s * .045, .155, .121, false); P.eyes.push(pu);
    mesh(new THREE.BoxGeometry(.05, .012, .02), dark, head, s * .047, .19, .115, false).rotation.z = s * -.15 * (o.angry ? -1.5 : 1);
  }
  mesh(new THREE.BoxGeometry(.06, .01, .01), mat(0x5a2a22), head, 0, .065, .118, false);
  if (o.moustache) { const mo = mesh(new THREE.BoxGeometry(.11, .025, .03), dark, head, 0, .085, .12, false); mo.rotation.x = .2; }
  if (o.cap === 'peaked') {
    mesh(new THREE.CylinderGeometry(.15, .13, .085, 12), mat(0x45502a), head, 0, .27, -.005);
    mesh(new THREE.CylinderGeometry(.132, .132, .03, 12), mat(0x9a1b1b), head, 0, .235, 0);
    const br = mesh(new THREE.CylinderGeometry(.09, .09, .012, 12, 1, false, -PI / 2, PI), dark, head, 0, .225, .06); br.rotation.x = .25;
    mesh(new THREE.BoxGeometry(.03, .03, .01), mat(0xd8b040, { metalness: .6, roughness: .3 }), head, 0, .27, .14, false);
  } else if (o.cap === 'fur') {
    mesh(new THREE.CylinderGeometry(.15, .145, .14, 10), mat(0x6a5236), head, 0, .27, 0);
    for (const s of [1, -1]) mesh(new THREE.BoxGeometry(.04, .13, .12), mat(0x6a5236), head, s * .135, .17, 0);
    mesh(new THREE.CylinderGeometry(.13, .13, .05, 10), mat(0x5a6a3a), head, 0, .35, 0);
    mesh(new THREE.OctahedronGeometry(.025), mat(0xcc1111, { emissive: 0x330000 }), head, 0, .3, .15, false);
  } else if (o.cap === 'helmet') {
    mesh(new THREE.SphereGeometry(.16, 12, 8, 0, TAU, 0, PI / 2), mat(0x3d4628), head, 0, .17, 0);
  } else {
    mesh(new THREE.SphereGeometry(.14, 12, 8, 0, TAU, 0, PI / 2), mat(o.capColor ?? 0x3b4424), head, 0, .175, 0).scale.set(1, 1.05, 1);
    mesh(new THREE.CylinderGeometry(.142, .142, .045, 12), mat(o.capColor ?? 0x3b4424), head, 0, .19, 0);
  }
  for (const s of [1, -1]) {
    const sh = grp(torso, s * .29, .6, 0); mesh(new THREE.CylinderGeometry(.065, .058, .32, 7), coat, sh, 0, -.15, 0);
    const el = grp(sh, 0, -.31, 0); mesh(new THREE.CylinderGeometry(.058, .05, .28, 7), coat, el, 0, -.14, 0);
    mesh(new THREE.SphereGeometry(.05, 8, 6), skin, el, 0, -.3, 0);
    P[s > 0 ? 'shL' : 'shR'] = sh; P[s > 0 ? 'elL' : 'elR'] = el;
  }
  if (o.rifle !== false) {
    const rf = grp(null); const wood = mat(0x5a3a20), metal = mat(0x2a2a2a, { metalness: .5, roughness: .4 });
    mesh(new THREE.BoxGeometry(.05, .09, .45), wood, rf, 0, 0, -.1); mesh(new THREE.CylinderGeometry(.014, .014, .6, 6), metal, rf, 0, .02, .4).rotation.x = PI / 2;
    mesh(new THREE.BoxGeometry(.045, .12, .07), wood, rf, 0, -.08, -.33);
    P.rifle = rf;
    if (o.rifle === 'hands') { torso.add(rf); rf.position.set(-.1, .5, .32); }
    else { torso.add(rf); rf.position.set(0, .35, -.3); rf.rotation.set(.0, 0, .9); rf.rotation.order = 'ZXY'; rf.rotation.x = -PI / 2 + .2; }
  }
  if (o.binoculars) { const b = grp(head, 0, .15, .17); for (const s of [1, -1]) mesh(new THREE.CylinderGeometry(.025, .03, .12, 8), mat(0x161616), b, s * .035, 0, 0).rotation.x = PI / 2; P.bino = b; b.visible = false; }
  P.pose = q => pose(P, q);
  return P;
}
function pose(P, q) {
  const g = k => q[k] ?? 0;
  P.thL.rotation.x = g('thL'); P.thR.rotation.x = g('thR'); P.knL.rotation.x = g('knL'); P.knR.rotation.x = g('knR');
  P.shL.rotation.set(g('shL'), 0, g('shLz')); P.shR.rotation.set(g('shR'), 0, g('shRz'));
  P.elL.rotation.x = g('elL'); P.elR.rotation.x = g('elR');
  P.torso.rotation.set(g('tx'), g('ty'), g('tz')); P.head.rotation.set(g('hx'), g('hy'), 0);
  P.hips.position.y = .95 + g('hy0'); P.skirt.rotation.x = g('skirt'); P.skirt.rotation.z = g('skirtz');
}
const POSE = {
  idle: (t, k = 0) => ({ tx: .02 + Math.sin(t * 1.7 + k) * .01, shL: .05, shR: .05, shLz: -.08, shRz: .08, elL: -.15, elR: -.15, hy0: Math.sin(t * 1.7 + k) * .005, skirt: Math.sin(t * 5 + k) * .04 }),
  walk: (ph, a = 1) => ({ thL: -Math.sin(ph) * .5 * a, thR: Math.sin(ph) * .5 * a, knL: (Math.max(0, Math.cos(ph)) * .8 + .05) * a, knR: (Math.max(0, -Math.cos(ph)) * .8 + .05) * a, shL: Math.sin(ph) * .4 * a, shR: -Math.sin(ph) * .4 * a, shLz: -.06, shRz: .06, elL: -.3, elR: -.3, tx: .06, hy0: -Math.abs(Math.cos(ph)) * .04 * a, skirt: Math.sin(ph * 2) * .06 }),
  run: (ph) => ({ thL: -Math.sin(ph) * .95, thR: Math.sin(ph) * .95, knL: Math.max(0, Math.cos(ph)) * 1.5 + .2, knR: Math.max(0, -Math.cos(ph)) * 1.5 + .2, shL: Math.sin(ph) * .9, shR: -Math.sin(ph) * .9, shLz: -.1, shRz: .1, elL: -1.5, elR: -1.5, tx: .35, hy0: -.06 - Math.abs(Math.cos(ph)) * .05, skirt: .3 + Math.sin(ph * 2) * .1 }),
  point: (t) => ({ shR: -2.45 + Math.sin(t * 1.3) * .03, shRz: .15, elR: -.05, shL: .25, shLz: -.5, elL: -1.6, tx: -.08, hx: -.15, skirt: Math.sin(t * 6) * .08 + .05, skirtz: Math.sin(t * 4.3) * .05 }),
  aim: (t) => ({ thL: -.5, knL: .5, thR: .3, knR: .9, hy0: -.12, shR: -1.45, shRz: .25, elR: -.25, shL: -1.35, shLz: -.45, elL: -.35, tx: .15, hx: -.05 }),
  crouch: (t) => ({ thL: -1.3, knL: 1.9, thR: -.3, knR: 2.2, hy0: -.42, tx: .5, shL: -.9, shR: -.9, shLz: -.2, shRz: .2, elL: -1.2, elR: -1.2, hx: -.3 }),
  work: (ph) => ({ thL: -.6 - Math.sin(ph) * .2, knL: .9, thR: -.2 + Math.sin(ph) * .2, knR: .7, hy0: -.2, tx: .75, shL: -1.0 + Math.sin(ph) * .2, shR: -1.0 - Math.sin(ph) * .2, shLz: -.2, shRz: .2, elL: -.3, elR: -.3, hx: -.6 }),
  push: (t, k = 0) => ({ thL: -.4, knL: .3, thR: .35, knR: .2, tx: .25 + Math.sin(t * 6 + k) * .08, shL: -1.5 + Math.sin(t * 6 + k) * .15, shR: -1.5 + Math.sin(t * 6 + k + .5) * .15, shLz: -.15, shRz: .15, elL: -.2, elR: -.2, hx: -.1, skirt: .1 }),
  bino: (t) => ({ shL: -1.25, shLz: -.55, elL: -1.95, shR: -1.25, shRz: .55, elR: -1.95, hx: -.05, tx: -.02, skirt: Math.sin(t * 6) * .07 + .05, skirtz: Math.sin(t * 4) * .05 }),
  shake: (t) => ({ shR: -.85, shRz: .1, elR: -.55 + Math.sin(t * 14) * .12, shL: .05, shLz: -.08, elL: -.15, tx: .05 }),
  ears: (t) => ({ thL: -1.3, knL: 1.9, thR: -.3, knR: 2.2, hy0: -.42, tx: .45, shL: -2.5, shR: -2.5, shLz: -.6, shRz: .6, elL: -2.3, elR: -2.3, hx: .2 }),
  trudge: (ph) => ({ ...POSE.walk(ph, .6), tx: .3, hx: .45, shL: .1 + Math.sin(ph) * .15, shR: .1 - Math.sin(ph) * .15, elL: -.1, elR: -.1 }),
  salute: (t) => ({ shR: -1.6, shRz: 1.2, elR: -2.3, shL: .02, shLz: -.05, elL: -.05, hx: -.05 }),
  flag: (t) => ({ shR: -2.9, shRz: .1, elR: -.1, shL: -.4, shLz: -.3, elL: -1.0, hx: -.3, tx: -.1, skirt: Math.sin(t * 6) * .1 + .1 })
};

// ---------- props ----------
function wire(parent, len, o = {}) {
  const r = o.r ?? .28, turns = len / (o.pitch ?? .22), pts = [], N = Math.ceil(turns * 14);
  for (let i = 0; i <= N; i++) { const k = i / N, a = k * turns * TAU; pts.push(V(k * len + Math.sin(a) * .04, r + Math.sin(a) * r + (o.lift ?? 0), Math.cos(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts); const segs = N * 2;
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, o.th ?? .011, 5), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: .7, roughness: .35 }));
  tube.castShadow = true; parent.add(tube);
  const nb = Math.floor(N / 3), bg = new THREE.CylinderGeometry(.004, .004, o.barb ?? .07, 4);
  const barbs = new THREE.InstancedMesh(bg, tube.material, nb); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < nb; i++) { const p = curve.getPoint(i / nb); e.set(hash(i) * PI, hash(i + 1) * PI, hash(i + 2) * PI); q.setFromEuler(e); m4.compose(p, q, V(1, 1, 1)); barbs.setMatrixAt(i, m4); }
  parent.add(barbs);
  const total = tube.geometry.index.count;
  return { tube, barbs, curve, set(k) { tube.geometry.setDrawRange(0, Math.floor(total * clamp(k) / 6) * 6); barbs.count = Math.floor(nb * clamp(k)); } };
}
function posts(parent, x0, x1, n, h = 1.2) { const m = mat(0x4a3b2a); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, i / (n - 1)); mesh(new THREE.CylinderGeometry(.04, .05, h, 6), m, parent, x, h / 2 - .1, 0).rotation.z = (hash(i) - .5) * .15; } }
function prayerFlags(parent, a, b, n, sag = .5) {
  const cols = [0x2a5bd7, 0xf4f4f4, 0xd8302a, 0x2e9a4a, 0xf2c230]; const flags = [];
  const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20; const p = a.clone().lerp(b, k); p.y -= Math.sin(k * PI) * sag; pts.push(p); }
  parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x333333 })));
  for (let i = 0; i < n; i++) {
    const k = (i + .5) / n; const p = a.clone().lerp(b, k); p.y -= Math.sin(k * PI) * sag;
    const g = new THREE.PlaneGeometry(.32, .4, 4, 4); g.translate(0, -.2, 0);
    const m = new THREE.MeshStandardMaterial({ color: cols[i % 5], side: THREE.DoubleSide, roughness: .9 });
    const f = new THREE.Mesh(g, m); f.position.copy(p); f.lookAt(p.clone().add(V(-(b.z - a.z), 0, b.x - a.x))); f.castShadow = true; parent.add(f);
    flags.push({ f, base: g.attributes.position.array.slice(), i });
  }
  return t => { for (const { f, base, i } of flags) { const pa = f.geometry.attributes.position; for (let v = 0; v < pa.count; v++) { const x = base[v * 3], y = base[v * 3 + 1]; const d = -y / .4; pa.setZ(v, Math.sin(t * 9 + i * 1.3 + x * 9 + y * 5) * .07 * d + d * .12); } pa.needsUpdate = true; f.geometry.computeVertexNormals(); } };
}
function flagCloth(parent, kind, w = 1.5, h = 1) {
  const tex = canvasTex(300, 200, (g, W, H) => {
    if (kind === 'in') { g.fillStyle = '#ff9933'; g.fillRect(0, 0, W, H / 3); g.fillStyle = '#fff'; g.fillRect(0, H / 3, W, H / 3); g.fillStyle = '#138808'; g.fillRect(0, 2 * H / 3, W, H / 3); g.strokeStyle = '#000080'; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H / 2, 28, 0, TAU); g.stroke(); for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.cos(i / 24 * TAU) * 28, H / 2 + Math.sin(i / 24 * TAU) * 28); g.lineWidth = 1.5; g.stroke(); } }
    else { g.fillStyle = '#de2910'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffde00'; const star = (x, y, r, rot = 0) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * PI / 5 - PI / 2, rr = i % 2 ? r * .4 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }; star(50, 50, 30); [[100, 20], [120, 40], [120, 70], [100, 90]].forEach(([x, y], i) => star(x, y, 10, i)); }
  });
  const g = new THREE.PlaneGeometry(w, h, 12, 6); g.translate(w / 2, -h / 2, 0);
  const f = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .8 })); f.castShadow = true; parent.add(f);
  const base = g.attributes.position.array.slice();
  return { f, update(t) { const pa = g.attributes.position; for (let v = 0; v < pa.count; v++) { const x = base[v * 3], y = base[v * 3 + 1], k = x / w; pa.setZ(v, Math.sin(t * 7 - x * 4 + y * 1.5) * .12 * k); pa.setY(v, y + Math.sin(t * 5 - x * 3) * .04 * k); } pa.needsUpdate = true; g.computeVertexNormals(); } };
}
function pole(parent, x, z, h, kind) { mesh(new THREE.CylinderGeometry(.03, .04, h, 6), mat(0x888888, { metalness: .6, roughness: .4 }), parent, x, h / 2, z); const fl = flagCloth(parent, kind); fl.f.position.set(x, h - .05, z); return fl; }
function muzzle(parent, pos, size = 1, color = 0xffc070) {
  const g = grp(parent, pos.x, pos.y, pos.z); const s = sprite(glowTex, color, size, g); const l = new THREE.PointLight(color, 0, 12 * size, 1.6); g.add(l);
  return (on, k = 1) => { s.visible = on; s.material.rotation = k * 3; s.scale.setScalar(size * (.7 + k * .6)); l.intensity = on ? 30 * size * k : 0; };
}
function tracers(parent, from, to, n, rate, color = 0xffa040, spread = 1.5, seed = 0) {
  const ms = []; const dir = to.clone().sub(from); const len = dir.length(); dir.normalize();
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1.6), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); parent.add(m); ms.push(m); }
  return t => ms.forEach((m, i) => {
    const k = ((t * rate + hash(i + seed) * 3) % 1); const off = V((hash(i * 2 + seed) - .5) * spread, (hash(i * 3 + seed) - .5) * spread, (hash(i * 5 + seed) - .5) * spread * .3);
    const p = from.clone().addScaledVector(dir, k * len).add(off.multiplyScalar(k)); m.position.copy(p); m.lookAt(p.clone().add(dir)); m.visible = k < .97;
  });
}
function boom(parent, pos, scale = 1, seed = 0) {
  const g = grp(parent, pos.x, pos.y, pos.z);
  const core = sprite(glowTex, 0xffaa55, 1, g); const l = new THREE.PointLight(0xff8833, 0, 30 * scale, 1.5); l.position.y = 1; g.add(l);
  const smokes = []; for (let i = 0; i < 9; i++) { const s = sprite(smokeTex, 0x3a3532, 1, g, false, .8); smokes.push(s); }
  const debris = []; for (let i = 0; i < 14; i++) { const d = mesh(new THREE.BoxGeometry(.08, .08, .08), mat(0xdde4f0), g); debris.push(d); }
  return lt => {
    const on = lt >= 0; g.visible = on; if (!on) return;
    const k = clamp(lt / .35); core.scale.setScalar(scale * (1 + k * 5)); core.material.opacity = 1 - clamp(lt / .5); core.position.y = scale * .8;
    l.intensity = 120 * scale * Math.max(0, 1 - lt / .6);
    smokes.forEach((s, i) => { const a = hash(i + seed) * TAU, r = hash(i + 3 + seed); const kk = easeOut(lt / 2.5); s.position.set(Math.cos(a) * r * 1.5 * scale * kk, (.5 + kk * (2 + r * 2)) * scale, Math.sin(a) * r * 1.5 * scale * kk); s.scale.setScalar(scale * (1 + kk * 4)); s.material.opacity = .55 * (1 - clamp((lt - 1) / 2.5)); });
    debris.forEach((d, i) => { const a = hash(i * 7 + seed) * TAU, v = 3 + hash(i + 1 + seed) * 5, up = 4 + hash(i + 2 + seed) * 6; d.position.set(Math.cos(a) * v * lt * scale, Math.max(0, up * lt - 9.8 * lt * lt) * scale, Math.sin(a) * v * lt * scale); d.rotation.set(lt * 9 + i, lt * 7, 0); });
  };
}
function smokeDrift(parent, n, center, spread, color = 0x2b2826, seed = 0, opacity = .6) {
  const ss = []; for (let i = 0; i < n; i++) ss.push(sprite(smokeTex, color, 4, parent, false, opacity));
  return t => ss.forEach((s, i) => { const k = ((t * .12 + hash(i + seed)) % 1); s.position.set(center.x + (hash(i * 3 + seed) - .5) * spread + k * 4, center.y + k * 3 + hash(i + 5) * 2, center.z + (hash(i * 7 + seed) - .5) * spread); s.scale.setScalar(3 + k * 5); s.material.opacity = opacity * Math.sin(k * PI); });
}
function bunker(parent, x, z, r = 1.6) { const m = mat(0x6d6a66); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 1.4 - PI * .2; const st = mesh(new THREE.DodecahedronGeometry(.32 + hash(i) * .15), m, parent, x + Math.cos(a) * r, .2 + (i % 2) * .35, z + Math.sin(a) * r); st.rotation.set(hash(i) * 3, hash(i + 1) * 3, 0); } }
function cannon(parent) {
  const g = grp(parent); const gm = mat(0x3f4a2c), dk = mat(0x222222);
  mesh(new THREE.BoxGeometry(.9, .35, 1.6), gm, g, 0, .6, .2);
  for (const s of [1, -1]) { const w = mesh(new THREE.CylinderGeometry(.5, .5, .15, 14), dk, g, s * .6, .5, 0); w.rotation.z = PI / 2; }
  const trail = mesh(new THREE.BoxGeometry(.2, .15, 2.4), gm, g, 0, .25, 1.6); trail.rotation.x = -.12;
  mesh(new THREE.BoxGeometry(1.4, .9, .06), gm, g, 0, 1.05, -.3);
  const bp = grp(g, 0, .9, 0); bp.rotation.x = .38; const barrel = grp(bp);
  mesh(new THREE.CylinderGeometry(.09, .13, 2.8, 10), gm, barrel, 0, 0, -1.3).rotation.x = PI / 2;
  mesh(new THREE.CylinderGeometry(.13, .13, .3, 10), dk, barrel, 0, 0, -2.75).rotation.x = PI / 2;
  const tip = grp(barrel, 0, 0, -3.0);
  return { g, barrel, tip };
}

// ---------- map ----------
function mapTexture(draw) { return canvasTex(1024, 1400, draw); }
function drawMap(g, W, H, o = {}) {
  g.fillStyle = '#d9c59a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(120,90,50,${hash(i) * .06})`; g.beginPath(); g.arc(hash(i + 1) * W, hash(i + 2) * H, hash(i + 3) * 60, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(90,60,30,.5)'; g.lineWidth = 3; g.strokeRect(30, 30, W - 60, H - 60);
  for (let i = 0; i < 70; i++) { const x = 80 + hash(i * 5) * (W - 160), y = 120 + hash(i * 9) * (H - 240), s = 20 + hash(i) * 26; g.fillStyle = 'rgba(110,80,50,.55)'; g.beginPath(); g.moveTo(x - s, y + s * .6); g.lineTo(x, y - s * .6); g.lineTo(x + s, y + s * .6); g.fill(); g.fillStyle = 'rgba(250,245,235,.8)'; g.beginPath(); g.moveTo(x - s * .3, y - s * .15); g.lineTo(x, y - s * .6); g.lineTo(x + s * .3, y - s * .15); g.fill(); }
  g.strokeStyle = 'rgba(60,110,170,.6)'; g.lineWidth = 6; g.beginPath(); g.moveTo(140, H - 80); g.bezierCurveTo(300, 1000, 200, 800, 380, 700); g.stroke();
  g.setLineDash([26, 16]); g.strokeStyle = '#a3201a'; g.lineWidth = 9; g.beginPath(); g.moveTo(40, 660); g.bezierCurveTo(300, 560, 600, 760, 1000, 600); g.stroke(); g.setLineDash([]);
  g.textAlign = 'center'; g.fillStyle = '#3b2a18'; g.font = '700 74px Tiro'; g.fillText('तिब्बत (चीन)', W / 2, 300); g.fillText('सिक्किम (भारत)', W / 2, 1060);
  const mark = (x, y, label, k = 0) => { g.fillStyle = '#a3201a'; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.fill(); if (k > 0) { g.strokeStyle = `rgba(200,30,20,${1 - k})`; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 18 + k * 70, 0, TAU); g.stroke(); } g.fillStyle = '#1e140a'; g.font = '700 58px Tiro'; g.fillText(label, x, y + 80); };
  mark(420, 640, 'नाथू ला', o.pulseA ?? 0); mark(700, 680, 'चो ला', o.pulseB ?? 0);
  if (o.arrow) {
    const k = clamp(o.arrow); const x0 = 700, y0 = 640, x1 = 700, y1 = 380; const y = lerp(y0, y1, k);
    g.strokeStyle = '#c0281c'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y); g.stroke();
    if (k > .05) { g.fillStyle = '#c0281c'; g.beginPath(); g.moveTo(x1, y - 60); g.lineTo(x1 - 50, y + 10); g.lineTo(x1 + 50, y + 10); g.fill(); }
  }
  if (o.date) { g.fillStyle = `rgba(40,25,10,${o.date})`; g.font = '700 70px Tiro'; g.fillText('1 अक्टूबर 1967', W / 2, 1250); }
}
function lamp(parent, x, z) {
  const g = grp(parent, x, 0, z); mesh(new THREE.CylinderGeometry(.18, .22, .08, 12), mat(0x6a4a20, { metalness: .6, roughness: .3 }), g, 0, .04, 0);
  mesh(new THREE.CylinderGeometry(.03, .03, .35, 8), mat(0x6a4a20, { metalness: .6, roughness: .3 }), g, 0, .2, 0);
  const glass = mesh(new THREE.SphereGeometry(.14, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa040, emissiveIntensity: 2, transparent: true, opacity: .8 }), g, 0, .48, 0, false);
  const l = new THREE.PointLight(0xffa850, 8, 12, 1.5); l.position.set(0, .5, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); g.add(l);
  const s = sprite(glowTex, 0xffb060, 1.4, g); s.position.y = .48;
  return t => { const f = .85 + noise1(t * 9) * .25 + noise1(t * 23) * .1; l.intensity = 9 * f; glass.material.emissiveIntensity = 2 * f; s.scale.setScalar(1.2 + f * .4); };
}
function candle(parent, x, z, h = .3) {
  const g = grp(parent, x, 0, z); mesh(new THREE.CylinderGeometry(.04, .045, h, 10), mat(0xf0e6d0, { flatShading: false }), g, 0, h / 2, 0);
  const fl = sprite(glowTex, 0xffa040, .22, g); fl.position.y = h + .06; const l = new THREE.PointLight(0xff9a40, 2, 6, 1.6); l.position.y = h + .1; g.add(l);
  return t => { const f = .8 + noise1(t * 11 + x * 9) * .35; l.intensity = 2.5 * f; fl.scale.set(.14 * f, .26 * f, 1); };
}
function tortoise(parent) {
  const g = grp(parent); const shellM = mat(0x5f6b34), skin = mat(0x8a9a5a, { roughness: .7 });
  const sh = mesh(new THREE.SphereGeometry(1, 9, 6, 0, TAU, 0, PI / 2), shellM, g, 0, .35, 0); sh.scale.set(1.2, .85, 1.4);
  const plates = mat(0x4a5428); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; const p = mesh(new THREE.CylinderGeometry(.25, .28, .05, 6), plates, g, Math.cos(a) * .7, .95 - .1, Math.sin(a) * .8); p.lookAt(V(0, 3, 0)); }
  mesh(new THREE.CylinderGeometry(.3, .3, .06, 6), plates, g, 0, 1.2, 0);
  mesh(new THREE.TorusGeometry(1.25, .08, 5, 18), mat(0x3e4520), g, 0, .37, 0).rotation.x = PI / 2;
  mesh(new THREE.SphereGeometry(1.15, 10, 4), skin, g, 0, .32, 0).scale.set(1.05, .22, 1.25);
  for (const [x, z] of [[.8, .9], [-.8, .9], [.8, -.9], [-.8, -.9]]) mesh(new THREE.CylinderGeometry(.22, .25, .45, 8), skin, g, x, .15, z);
  const neck = grp(g, 0, .5, 1.25); mesh(new THREE.CylinderGeometry(.2, .26, .6, 10), skin, neck, 0, .2, .1).rotation.x = .9;
  const head = grp(neck, 0, .45, .4); mesh(new THREE.SphereGeometry(.38, 14, 12), skin, head).scale.set(1, .9, 1.1);
  const eyeW = mat(0xffffff, { flatShading: false }), eyeB = mat(0x111111, { flatShading: false }); const lids = [];
  for (const s of [1, -1]) { mesh(new THREE.SphereGeometry(.1, 12, 10), eyeW, head, s * .17, .12, .3, false); mesh(new THREE.SphereGeometry(.05, 10, 8), eyeB, head, s * .17, .12, .39, false); const lid = mesh(new THREE.SphereGeometry(.11, 12, 6, 0, TAU, 0, PI / 2), skin, head, s * .17, .12, .3, false); lid.rotation.x = -.3; lids.push(lid); }
  const sm = mesh(new THREE.TorusGeometry(.13, .022, 6, 14, PI), mat(0x2a2a1a), head, 0, -.08, .37, false); sm.rotation.z = PI;
  const cap = grp(head, 0, .3, 0); mesh(new THREE.CylinderGeometry(.33, .36, .26, 16), mat(0x1a1a22), cap, 0, .1, 0);
  mesh(new THREE.CylinderGeometry(.362, .362, .05, 16), mat(0xc8a03a, { metalness: .7, roughness: .3 }), cap, 0, .02, 0);
  const br = mesh(new THREE.CylinderGeometry(.26, .26, .03, 16, 1, false, -PI / 2, PI), mat(0x101014), cap, 0, -.02, .2); br.rotation.x = .2;
  mesh(new THREE.CircleGeometry(.07, 12), mat(0xe8c050, { metalness: .8, roughness: .2, side: THREE.DoubleSide }), cap, 0, .12, .345, false);
  return { g, head, neck, lids };
}

// ---------- shots ----------
const shots = [];
const S = (fn) => shots.push(fn);

function camAnim(cam, p0, p1, l0, l1, k, shake = 0, t = 0) {
  const e = ease(k); cam.position.copy(p0).lerp(p1, e); const look = l0.clone().lerp(l1, e);
  if (shake) { cam.position.x += (noise1(t * 13) - .5) * shake; cam.position.y += (noise1(t * 11 + 5) - .5) * shake; }
  cam.lookAt(look);
}
const newCam = (fov = 38) => new THREE.PerspectiveCamera(fov, W / H, .05, 2000);

// 1 barbed wire at dawn
S(() => {
  const E = makeScene({ top: 0x22345e, hor: 0xf4a46c, sunDir: V(.3, .07, -1), sunColor: 0xffb47a, sun: 3.2, sunGlow: 0xffc890, glow: 1, fog: 0xd8a088, fogNear: 20, fogFar: 260, hemi: .7 });
  const s = E.scene; terrain(s, { amp: 1.2 }); range(s, 0, -60, 9, 150, 2.2, 40, 80, 3);
  const wg = grp(s, -6, 0, 0); const w = wire(wg, 14, { r: .35 }); posts(s, -6, 8, 6);
  const snow = snowfall(s, { n: 1500, box: [12, 8, 10], center: V(0, 2, 0), wind: V(2.5, 0, 0), fall: .6, size: .03 });
  const cam = newCam(34);
  return { scene: s, cam, update(t, d) { w.set(1); snow(t); camAnim(cam, V(-1.6, .75, 1.3), V(1.0, .62, 1.0), V(-.2, .55, 0), V(1.8, .6, -.4), t / d); } };
});
// 2 altitude reveal: climb up a peak to a tiny outpost
S(() => {
  const E = makeScene({ top: 0x5e7fb0, hor: 0xe8d6c0, sunDir: V(-.5, .35, -1), sunColor: 0xfff0dd, sun: 2.8, fogNear: 40, fogFar: 500, hemi: .9 });
  const s = E.scene; terrain(s, { amp: 2, y: -40, size: 600, seg: 80 });
  peak(s, 0, 0, 60, 30, 2, { flat: .94, topY: 18.6, line: .3, cast: true }); range(s, 0, 0, 14, 160, TAU, 40, 90, 8, { sink: 40 });
  const top = grp(s, 0, 18.6, 0); bunker(top, 0, 0, 1.4); const flags = prayerFlags(top, V(-2, 1.6, .5), V(2, 1.4, -.4), 10, .3);
  const a = soldier(top, { pos: [.3, 0, .8], ry: .4 }); const b = soldier(top, { pos: [-.8, 0, -.2], ry: 2.2 });
  E.sun.target.position.set(0, 18, 0); E.sun.position.set(-30, 50, -40);
  const cam = newCam(42);
  return { scene: s, cam, update(t, d) { a.pose(POSE.idle(t)); b.pose(POSE.idle(t, 2)); flags(t); const k = t / d; camAnim(cam, V(34, 2, 44), V(7, 21.2, 9), V(0, 8, 0), V(0, 19.4, 0), k); } };
});
// 3 night: gunfire at the wire
S(() => {
  const E = makeScene({ top: 0x03060f, hor: 0x16203a, stars: true, sunDir: V(.4, .5, -1), sunColor: 0x6a80c0, sun: .6, fog: 0x0a1020, fogNear: 10, fogFar: 120, hemi: .35, skyLight: 0x3040a0, glow: .2 });
  const s = E.scene; terrain(s, { amp: 1.5, shape: (x, z) => Math.max(0, -z - 10) * .35 });
  range(s, 0, -40, 8, 120, 2, 30, 50, 5, { snow: 0x9aa6c8 });
  const wg = grp(s, -5, 0, 2); wire(wg, 10).set(1); posts(s, -5, 5, 5);
  bunker(s, 2, -14, 1.8); const m1 = muzzle(s, V(2, 1.1, -13), 1.4), m2 = muzzle(s, V(3.3, 1, -13.5), 1.2);
  const tr = tracers(s, V(2.5, 1.2, -13), V(-1, .8, 6), 10, 3.2, 0xffb050, 2.5);
  const so = soldier(s, { pos: [-.6, 0, 3], ry: PI - .3 });
  const puffs = [boom(s, V(-2, 0, 1), .35, 1), boom(s, V(1.5, 0, -1), .3, 2), boom(s, V(-.4, 0, -3), .35, 3)];
  const snow = snowfall(s, { n: 1200, box: [16, 10, 16], center: V(0, 3, 0), size: .04, opacity: .6 });
  const cam = newCam(40);
  return { scene: s, cam, fill: .45, update(t, d) {
    const firing = t > .9; const f1 = firing && Math.sin(t * 60) > .2, f2 = firing && Math.sin(t * 47 + 1) > .3;
    m1(f1, hash(Math.floor(t * 30))); m2(f2, hash(Math.floor(t * 30) + 7)); tr(firing ? t : -10);
    so.pose(firing ? POSE.crouch(t) : POSE.aim(t)); so.hips.position.y += firing ? 0 : 0;
    puffs.forEach((p, i) => p(t - 1.3 - i * .55)); snow(t);
    camAnim(cam, V(-2.5, 1.4, 6.5), V(-1.5, 1.1, 5.2), V(1, .8, -6), V(1.5, 1, -8), t / d, firing ? .08 : 0, t);
  } };
});
// 4 wide pass at sunrise with prayer flags
S(() => {
  const E = makeScene({ top: 0x2c4a86, hor: 0xffc08a, sunDir: V(-.6, .12, -1), sunColor: 0xffc890, sun: 3, sunGlow: 0xffd0a0, glow: 1, fogNear: 30, fogFar: 450, hemi: .8 });
  const s = E.scene; terrain(s, { amp: 2.5, size: 400, seg: 120, shape: (x, z) => Math.pow(Math.abs(x) * .09, 2) });
  for (let i = 0; i < 6; i++) { peak(s, -32 - hash(i) * 30, -30 - i * 28, 50 + hash(i + 2) * 40, 30, i); peak(s, 32 + hash(i + 5) * 30, -30 - i * 28, 50 + hash(i + 7) * 40, 30, i + 9); }
  range(s, 0, -40, 9, 260, 1.4, 70, 110, 11);
  const flags = prayerFlags(s, V(-6, 4, 2), V(5, 3.5, -1), 16, .8);
  mesh(new THREE.CylinderGeometry(.06, .07, 4.5, 6), mat(0x5a4a3a), s, -6, 2, 2); mesh(new THREE.CylinderGeometry(.06, .07, 4, 6), mat(0x5a4a3a), s, 5, 1.8, -1);
  const a = soldier(s, { pos: [-.5, 0, -14], ry: PI }), b = soldier(s, { pos: [.6, 0, -15.5], ry: PI });
  const snow = snowfall(s, { n: 1500, box: [24, 12, 24], center: V(0, 4, -4), size: .04, wind: V(1.5, 0, -.5) });
  const cam = newCam(44);
  return { scene: s, cam, update(t, d) { flags(t); snow(t); a.root.position.z = -14 - t * .9; b.root.position.z = -15.5 - t * .9; a.pose(POSE.walk(t * 5.2)); b.pose(POSE.walk(t * 5.2 + 1.7)); camAnim(cam, V(-3, 2.2, 9), V(2, 6, 6), V(0, 3, -10), V(0, 3.5, -30), t / d); } };
});
// 5 map: Nathu La
function mapShot(o) {
  return () => {
    const E = makeScene({ top: 0x0c0806, hor: 0x1c130c, sun: 0, fog: 0x0c0806, fogNear: 10, fogFar: 40, hemi: .15, glow: 0 });
    const s = E.scene; const table = mesh(new THREE.BoxGeometry(8, .3, 6), mat(0x5a3a22, { flatShading: false, roughness: .7 }), s, 0, -.15, 0);
    for (let i = 0; i < 10; i++) mesh(new THREE.BoxGeometry(8, .005, .02), mat(0x3a2412), s, 0, .002, -3 + i * .6, false);
    const tex = mapTexture((g, W, H) => drawMap(g, W, H, {}));
    const map = mesh(new THREE.PlaneGeometry(2.6, 3.55, 1, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }), s, 0, .01, 0, false); map.rotation.x = -PI / 2; map.rotation.z = .06;
    const lt = lamp(s, 1.9, -1.2);
    const comp = grp(s, -1.6, 0, 1.2); mesh(new THREE.CylinderGeometry(.22, .22, .05, 20), mat(0xb08a3a, { metalness: .8, roughness: .3 }), comp, 0, .025, 0); mesh(new THREE.CylinderGeometry(.19, .19, .055, 20), mat(0xf0ead8), comp, 0, .03, 0); const nd = mesh(new THREE.BoxGeometry(.02, .01, .3), mat(0xaa2222), comp, 0, .06, 0);
    const cup = mesh(new THREE.CylinderGeometry(.14, .12, .25, 14), mat(0xe8e0d0, { flatShading: false }), s, -1.8, .125, -1.4);
    const dust = snowfall(s, { n: 300, box: [5, 3, 5], center: V(0, 1.5, 0), fall: .05, wind: V(.1, 0, .05), size: .012, color: 0xffd8a0, opacity: .5 });
    const cam = newCam(40);
    return { scene: s, cam, fill: .25, update(t, d) {
      lt(t); dust(t); nd.rotation.y = Math.sin(t * 2) * .3;
      const k = t / d; const c = tex.userData.canvas.getContext('2d');
      drawMap(c, 1024, 1400, o.state(t, d)); tex.needsUpdate = true;
      o.cam(cam, t, d, k);
    } };
  };
}
S(mapShot({ state: (t) => ({ pulseA: (t * .8) % 1 }), cam: (cam, t, d, k) => camAnim(cam, V(.3, 3.6, 2.2), V(-.35, 1.5, .55), V(0, 0, 0), V(-.35, 0, .2), k) }));
// 6 1962 sepia blizzard
S(() => {
  const E = makeScene({ top: 0x7a7a7a, hor: 0xbcbcbc, sunDir: V(.2, .6, -1), sun: 1.2, fog: 0xb0b0b0, fogNear: 4, fogFar: 45, hemi: 1 });
  const s = E.scene; terrain(s, { amp: 1.2 });
  const men = []; for (let i = 0; i < 6; i++) men.push(soldier(s, { pos: [(hash(i) - .5) * 3, 0, -i * 2.2], ry: PI + (hash(i + 3) - .5) * .3, cap: 'helmet' }));
  const snow = snowfall(s, { n: 4000, box: [20, 12, 24], center: V(0, 4, -4), wind: V(6, 0, 1), fall: 2.5, size: .06 });
  const cam = newCam(40);
  return { scene: s, cam, filter: 'sepia(1) contrast(1.1) brightness(.95)', update(t, d) { men.forEach((m, i) => { m.root.position.z = -i * 2.2 - 1 - t * .55; m.pose(POSE.trudge(t * 3.6 + i * 1.1)); }); snow(t); camAnim(cam, V(1.5, 1.6, 4), V(.5, 1.9, 2.4), V(0, 1.1, -4), V(0, 1.2, -8), t / d); } };
});
// 7 general points at the ridge (low angle)
S(() => {
  const E = makeScene({ top: 0x3d5a8c, hor: 0xd8c4b0, sunDir: V(.8, .35, -.6), sunColor: 0xfff0d8, sun: 3, fogNear: 30, fogFar: 300, hemi: .8 });
  const s = E.scene; terrain(s, { amp: 1 }); range(s, 0, -50, 8, 100, 1.6, 40, 70, 21);
  const g = soldier(s, { pos: [0, 0, 0], ry: -.5, cap: 'peaked', moustache: true, rifle: false, coat: 0x4a5530 });
  const tr = soldier(s, { pos: [1.4, 0, -1.4], ry: -.3, coat: 0x3f4a26 });
  const snow = snowfall(s, { n: 2000, box: [14, 8, 14], center: V(0, 3, 0), wind: V(5, 0, -1), fall: 1, size: .04 });
  const cam = newCam(36);
  return { scene: s, cam, update(t, d) { g.pose(POSE.point(t)); g.head.rotation.y = .1; tr.pose(POSE.salute(t)); snow(t); camAnim(cam, V(1.8, .35, 2.4), V(.7, .45, 2.8), V(-.4, 1.9, -1), V(-.9, 2.0, -2), t / d); } };
});
// 8 general close-up, turns to camera, sunset
S(() => {
  const E = makeScene({ top: 0x2c2450, hor: 0xff8e48, sunDir: V(-1, .12, -.4), sunColor: 0xffa060, sun: 3.5, sunGlow: 0xffb070, glow: 1, fog: 0xc07a60, fogNear: 30, fogFar: 300, hemi: .5 });
  const s = E.scene; terrain(s, { amp: 1 }); range(s, 0, -40, 10, 120, 2.4, 40, 80, 31);
  const g = soldier(s, { pos: [0, 0, 0], ry: 0, cap: 'peaked', moustache: true, rifle: false, coat: 0x4a5530, angry: true });
  const snow = snowfall(s, { n: 800, box: [6, 4, 6], center: V(0, 1.8, 0), wind: V(3, 0, 0), fall: .8, size: .015 });
  const cam = newCam(34);
  return { scene: s, cam, update(t, d) { const k = ease((t - .3) / 1.1); g.pose({ ...POSE.idle(t), hy: lerp(-1.0, 0, k), hx: lerp(-.05, .05, k) }); g.eyes.forEach(e => e.position.x += 0); snow(t); camAnim(cam, V(1.1, 1.55, 2.6), V(.55, 1.65, 1.9), V(0, 1.55, 0), V(0, 1.7, 0), t / d); } };
});
// 9 laying the wire
S(() => {
  const E = makeScene({ top: 0x6e88b0, hor: 0xd6dde6, sunDir: V(.6, .5, -.5), sun: 2.4, fogNear: 25, fogFar: 260, hemi: 1 });
  const s = E.scene; terrain(s, { amp: .8 }); range(s, 0, -50, 9, 110, 2, 35, 60, 41);
  const wg = grp(s, -6, 0, 0); const w = wire(wg, 12); posts(s, -6, 6, 6);
  const men = [0, 1, 2].map(i => soldier(s, { pos: [0, 0, .7 + i * .2], ry: -PI / 2 + .3 }));
  const flags = prayerFlags(s, V(-8, 2.5, -4), V(2, 2.2, -6), 12, .5);
  const snow = snowfall(s, { n: 1500, box: [18, 8, 14], center: V(0, 3, 0), wind: V(2, 0, 0), size: .035 });
  const cam = newCam(38);
  return { scene: s, cam, update(t, d) { const k = .15 + t / d * .55; w.set(k); const head = -6 + k * 12; men.forEach((m, i) => { m.root.position.x = head + .3 - i * 1.6; m.pose(POSE.work(t * 6 + i)); }); flags(t); snow(t); camAnim(cam, V(-4, 2.4, 7), V(1.5, 2.4, 6.5), V(-2, .6, 0), V(2.5, .7, 0), t / d); } };
});
// 10 standoff / shoving at the wire
S(() => {
  const E = makeScene({ top: 0x6e88b0, hor: 0xd6dde6, sunDir: V(-.6, .5, -.5), sun: 2.4, fogNear: 25, fogFar: 260, hemi: 1 });
  const s = E.scene; terrain(s, { amp: .8 }); range(s, 0, -50, 9, 110, 2, 35, 60, 51);
  const wg = grp(s, -5, 0, 0); wire(wg, 10, { r: .22 }).set(1); posts(s, -5, 5, 5, 1);
  const ind = [0, 1, 2].map(i => soldier(s, { pos: [-1.2 + i * 1.1, 0, .75], ry: PI }));
  const chn = [0, 1, 2].map(i => soldier(s, { pos: [-1.0 + i * 1.1, 0, -.75], ry: 0, cap: 'fur', coat: 0x6f6c46, pants: 0x55533a }));
  const cam = newCam(36);
  return { scene: s, cam, update(t, d) { ind.forEach((m, i) => { m.pose(POSE.push(t, i)); m.root.position.z = .72 + Math.sin(t * 6 + i) * .05; }); chn.forEach((m, i) => { m.pose(POSE.push(t, i + 2)); m.root.position.z = -.72 - Math.sin(t * 6 + i + 2) * .05; }); camAnim(cam, V(6.5, 2.1, 3.8), V(5.6, 1.9, -2.6), V(0, 1.1, 0), V(0, 1.1, 0), t / d, .05, t); } };
});
// 11 night: machine guns open up
S(() => {
  const E = makeScene({ top: 0x03060f, hor: 0x1a2038, stars: true, sunDir: V(.2, .5, -1), sunColor: 0x5a70b0, sun: .5, fog: 0x0a1020, fogNear: 15, fogFar: 200, hemi: .3, glow: .2 });
  const s = E.scene; terrain(s, { amp: 2, shape: (x, z) => Math.max(0, -z - 6) * .6 });
  range(s, 0, -60, 9, 140, 2, 40, 70, 61, { snow: 0x8090b0 });
  const guns = [V(-6, 9, -20), V(0, 11, -24), V(7, 9.5, -19)]; const ms = guns.map(p => muzzle(s, p, 1.6));
  const trs = guns.map((p, i) => tracers(s, p, V((i - 1) * 3, .5, 4), 8, 2.6, 0xff9a3a, 4, i * 9));
  const booms = [boom(s, V(-3, 0, 0), .8, 11), boom(s, V(2, 0, -2), .9, 12), boom(s, V(0, 0, 3), .7, 13)];
  const wg = grp(s, -6, 0, 1); wire(wg, 12).set(1);
  const men = [0, 1, 2].map(i => soldier(s, { pos: [-3 + i * 3, 0, 2], ry: PI }));
  const cam = newCam(44);
  return { scene: s, cam, fill: .45, update(t, d) { ms.forEach((m, i) => m(Math.sin(t * 50 + i * 2) > 0, hash(Math.floor(t * 30) + i))); trs.forEach(tr => tr(t)); booms.forEach((b, i) => b(t - .5 - i * .7)); men.forEach((m, i) => m.pose(POSE.crouch(t))); camAnim(cam, V(0, 3, 12), V(0, 2.4, 9), V(0, 3, -10), V(0, 4, -14), t / d, .12, t); } };
});
// 12 frightened face lit by fire
S(() => {
  const E = makeScene({ top: 0x050508, hor: 0x2a0e08, sun: 0, fog: 0x1a0805, fogNear: 2, fogFar: 25, hemi: .12, glow: 0 });
  const s = E.scene; terrain(s, { amp: .5 });
  const so = soldier(s, { pos: [0, 0, 0], ry: 0, angry: true }); const fire = new THREE.PointLight(0xff5a20, 8, 10, 1.4); fire.position.set(1.2, 1.2, 1.5); s.add(fire);
  const rim = new THREE.PointLight(0x5070ff, 1.5, 8); rim.position.set(-1.5, 2.5, -1.5); s.add(rim);
  const sm = smokeDrift(s, 10, V(-1.5, 1, .5), 3, 0x3a2a24, 3, .5);
  const cam = newCam(34);
  return { scene: s, cam, fill: .35, update(t, d) { fire.intensity = 6 + noise1(t * 14) * 6 + (Math.sin(t * 40) > .7 ? 4 : 0); const k = ease((t - .4) / .6); so.pose({ ...POSE.idle(t), hx: lerp(.15, -.35, k), hy: lerp(.4, -.1, k), tx: lerp(.05, -.08, k) }); sm(t); camAnim(cam, V(1.3, 1.45, 2.5), V(.9, 1.5, 1.9), V(0, 1.4, 0), V(0, 1.5, 0), t / d, .03, t); } };
});
// 13 silhouettes running, one falls
S(() => {
  const E = makeScene({ top: 0x0a0505, hor: 0xd8541c, sun: 0, fog: 0x7a2a10, fogNear: 6, fogFar: 40, hemi: .15, glow: 0 });
  const s = E.scene; terrain(s, { amp: .4, color: 0x553024, color2: 0x331a14 });
  const glow = new THREE.PointLight(0xff6a20, 60, 40, 1.2); glow.position.set(0, 3, -8); s.add(glow);
  const men = [0, 1, 2, 3].map(i => soldier(s, { pos: [-6 - i * 1.6, 0, (hash(i) - .5) * 1.5], ry: PI / 2, coat: 0x111111, pants: 0x0c0c0c, skin: 0x1a1210 }));
  const sm = smokeDrift(s, 14, V(0, 0, -2), 10, 0x1a0e0a, 7, .7);
  const em = snowfall(s, { n: 500, box: [16, 6, 6], center: V(0, 2, -1), fall: -1, wind: V(.5, 0, 0), size: .05, color: 0xffa040 });
  const cam = newCam(38);
  return { scene: s, cam, fill: .15, update(t, d) {
    men.forEach((m, i) => { const x = -6 - i * 1.6 + t * 5.5; m.root.position.x = x; if (i === 1 && t > 1.0) { const k = clamp((t - 1.0) / .5); m.root.rotation.z = -k * 1.45; m.root.position.y = 0; m.root.position.x = -6 - 1.6 + 1.0 * 5.5 + easeOut(k) * 1.2; m.pose(POSE.run(1.0 * 13)); } else m.pose(POSE.run(t * 13 + i)); });
    glow.intensity = 50 + noise1(t * 8) * 30; sm(t); em(t); camAnim(cam, V(-4, 1.2, 6), V(1, 1.3, 6), V(-3, 1, 0), V(2, 1.1, 0), t / d);
  } };
});
// 14 general with binoculars on the heights, flare in sky
S(() => {
  const E = makeScene({ top: 0x050a18, hor: 0x1c2846, stars: true, sunDir: V(.3, .6, -1), sunColor: 0x7088c8, sun: .7, fog: 0x0e1628, fogNear: 30, fogFar: 300, hemi: .35, glow: .2 });
  const s = E.scene; terrain(s, { amp: 2, y: -30, size: 500, seg: 80 });
  peak(s, 0, 0, 40, 18, 4, { flat: .92, topY: 9.8, line: .2, cast: true }); range(s, 0, 0, 12, 120, TAU, 30, 60, 71, { sink: 30 });
  const top = grp(s, 0, 9.8, 0);
  const g = soldier(top, { pos: [0, 0, 0], ry: PI * .9, cap: 'peaked', moustache: true, rifle: false, binoculars: true, coat: 0x4a5530 });
  g.bino.visible = true;
  const fl = grp(s, -12, 30, -40); const fs = sprite(glowTex, 0xe8ffd8, 4, fl); const fLight = new THREE.PointLight(0xe0ffd0, 0, 200, 1); fl.add(fLight);
  const posts2 = [V(-14, -22, -50), V(-6, -24, -58), V(8, -22, -48)]; const ms = posts2.map(p => muzzle(s, p, 3, 0xff8a40));
  const cam = newCam(40);
  return { scene: s, cam, fill: .5, update(t, d) { g.pose(POSE.bino(t)); const k = t / d; fl.position.y = 30 - t * 2; fLight.intensity = 400 * (.8 + noise1(t * 6) * .3); fs.scale.setScalar(4 + noise1(t * 7) * 1.5); ms.forEach((m, i) => m(Math.sin(t * 30 + i * 3) > .6, 1)); camAnim(cam, V(1.2, 11.0, 2.4), V(2.6, 12.6, 4.8), V(0, 10.9, 0), V(-.3, 10.2, -3), k); } };
});
// 15 artillery fires back
S(() => {
  const E = makeScene({ top: 0x050a18, hor: 0x1a2440, stars: true, sunDir: V(.4, .5, -1), sunColor: 0x6a80c0, sun: .6, fog: 0x0e1628, fogNear: 20, fogFar: 260, hemi: .35, glow: .2 });
  const s = E.scene; terrain(s, { amp: .8 }); range(s, 0, -80, 10, 160, 1.6, 50, 80, 81, { snow: 0x8a98bc });
  const c = cannon(s); c.g.rotation.y = .25; const mz = muzzle(c.tip, V(0, 0, -.3), 3.5, 0xffc070);
  const crew = [soldier(s, { pos: [1.4, 0, 1.4], ry: PI - .4 }), soldier(s, { pos: [-1.3, 0, 1.6], ry: PI + .5 })];
  const sm = []; for (let i = 0; i < 12; i++) sm.push(sprite(smokeTex, 0x6a6a72, 2, s, false, 0));
  const far = [boom(s, V(-8, 4, -45), 4, 21), boom(s, V(5, 5, -50), 4, 22)];
  const fires = [.35, 2.05];
  const cam = newCam(40);
  return { scene: s, cam, fill: 1.1, update(t, d) {
    let rec = 0, flash = 0; fires.forEach(f => { const lt = t - f; if (lt >= 0) { rec = Math.max(rec, Math.exp(-lt * 6) * .5); flash = Math.max(flash, lt < .12 ? 1 : 0); } });
    c.barrel.position.z = rec; mz(flash > 0, 1);
    const tip = new THREE.Vector3(); c.tip.getWorldPosition(tip);
    sm.forEach((s2, i) => { const f = fires[i % 2]; const lt = t - f - (i / 6) * .1; if (lt < 0) { s2.material.opacity = 0; return; } const a = hash(i) * TAU; s2.position.set(tip.x + Math.cos(a) * lt * 1.5, tip.y + lt * .8 + hash(i + 2), tip.z - lt * 2 + Math.sin(a) * lt); s2.scale.setScalar(2 + lt * 3); s2.material.opacity = .7 * Math.max(0, 1 - lt / 2.2); });
    crew.forEach(m => m.pose(POSE.ears(t))); far.forEach((b, i) => b(t - fires[i] - .9));
    document.getElementById('flash').style.opacity = flash ? .25 : 0;
    camAnim(cam, V(7.2, 1.5, 1.2), V(7.6, 2.3, 3.8), V(-.2, 1.4, -.6), V(-.5, 1.8, -1.4), t / d, rec * .6, t);
  } };
});
// 16 map: Cho La, red arrow north
S(mapShot({ state: (t, d) => ({ pulseB: (t * .8) % 1, arrow: ease((t - .6) / 2.2), date: ease(t / .8) }), cam: (cam, t, d, k) => camAnim(cam, V(.6, 1.6, 1.3), V(.35, 2.6, 1.6), V(.45, 0, .1), V(.3, 0, -.1), k) }));
// 17 memorial
S(() => {
  const E = makeScene({ top: 0x1a1e3c, hor: 0x8a6a86, sunDir: V(-.6, .08, -1), sunColor: 0xffa080, sun: 1.6, sunGlow: 0xffa090, glow: .8, fog: 0x5a4a66, fogNear: 10, fogFar: 160, hemi: .6 });
  const s = E.scene; terrain(s, { amp: .6 }); range(s, 0, -50, 9, 110, 2, 35, 60, 91, { snow: 0xd0c8e0 });
  const m = grp(s, 0, 0, 0); const wood = mat(0x4a301a), metal = mat(0x2a2a2a, { metalness: .5, roughness: .4 });
  mesh(new THREE.CylinderGeometry(.016, .016, .7, 6), metal, m, 0, .35, 0); mesh(new THREE.BoxGeometry(.06, .5, .1), wood, m, 0, .9, 0); mesh(new THREE.BoxGeometry(.07, .2, .14), wood, m, 0, 1.18, .02);
  const hel = mesh(new THREE.SphereGeometry(.17, 14, 8, 0, TAU, 0, PI / 2), mat(0x3d4628), m, 0, 1.25, 0); mesh(new THREE.CylinderGeometry(.2, .2, .02, 14), mat(0x3d4628), m, 0, 1.25, 0);
  const wr = mesh(new THREE.TorusGeometry(.35, .07, 6, 22), mat(0xf08a1a), m, 0, .07, 0); wr.rotation.x = PI / 2;
  const cs = [candle(s, .5, .4, .22), candle(s, -.45, .5, .28), candle(s, .3, .75, .18), candle(s, -.2, .8, .2)];
  const snow = snowfall(s, { n: 1500, box: [8, 6, 8], center: V(0, 2, 0), fall: .6, wind: V(.3, 0, 0), size: .025 });
  const cam = newCam(34);
  return { scene: s, cam, fill: .6, update(t, d) { cs.forEach(c => c(t)); snow(t); camAnim(cam, V(.5, .4, 3.2), V(.15, .7, 2.1), V(0, .8, 0), V(0, .85, 0), t / d); } };
});
// 18 ledgers by candlelight
S(() => {
  const E = makeScene({ top: 0x060404, hor: 0x120c08, sun: 0, fog: 0x060404, fogNear: 4, fogFar: 20, hemi: .08, glow: 0 });
  const s = E.scene; mesh(new THREE.BoxGeometry(6, .2, 4), mat(0x4a2e18, { flatShading: false, roughness: .6 }), s, 0, -.1, 0);
  const book = (x, z, col, ry) => { const b = grp(s, x, 0, z); b.rotation.y = ry; mesh(new THREE.BoxGeometry(.9, .14, 1.2), mat(0xe8dcc0), b, 0, .08, 0); mesh(new THREE.BoxGeometry(.94, .02, 1.24), mat(col), b, 0, .005, 0); const cv = grp(b, -.47, .16, 0); mesh(new THREE.BoxGeometry(.94, .02, 1.24), mat(col), cv, .47, 0, 0); return cv; };
  const c1 = book(-.55, .1, 0x6a1a1a, .15), c2 = book(.6, -.1, 0x1a3a2a, -.12);
  const pt = canvasTex(256, 320, (g, W, H) => { g.fillStyle = '#efe4c8'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(80,50,30,.5)'; for (let y = 30; y < H; y += 22) { g.beginPath(); g.moveTo(20, y); g.lineTo(W - 20, y); g.stroke(); } g.fillStyle = '#3a2410'; g.font = '700 30px Tiro'; for (let i = 0; i < 9; i++) g.fillText(['?', '???', '340?', '?', '400?', '??', '300?', '?', '?'][i], 30 + hash(i) * 80, 52 + i * 30); });
  const page = mesh(new THREE.PlaneGeometry(.86, 1.16), new THREE.MeshStandardMaterial({ map: pt }), s, .6, .17, -.1, false); page.rotation.x = -PI / 2; page.rotation.z = .12;
  const cl = candle(s, 0, -.9, .35); const ink = mesh(new THREE.CylinderGeometry(.08, .1, .14, 10), mat(0x101418, { metalness: .3 }), s, -1.2, .07, -.7);
  const cam = newCam(36);
  return { scene: s, cam, fill: .2, update(t, d) { cl(t); c1.rotation.z = ease((t - .2) / 1.4) * 2.95; camAnim(cam, V(-1.6, 1.4, 1.8), V(-.4, 1.15, 1.25), V(0, .1, 0), V(.4, .1, -.1), t / d); } };
});
// 19 soldier with the tricolour on the peak at sunrise
S(() => {
  const E = makeScene({ top: 0x2a3a78, hor: 0xffb070, sunDir: V(.2, .1, -1), sunColor: 0xffc080, sun: 3.4, sunGlow: 0xffd090, glow: 1.2, fog: 0xe0a080, fogNear: 30, fogFar: 400, hemi: .7 });
  const s = E.scene; terrain(s, { amp: 2, y: -30, size: 500, seg: 80 });
  peak(s, 0, 0, 40, 16, 7, { flat: .92, topY: 9.9, line: .25, cast: true }); range(s, 0, -40, 12, 150, 2.2, 40, 70, 101, { sink: 30 });
  const top = grp(s, 0, 9.9, 0); const so = soldier(top, { pos: [0, 0, 0], ry: PI * .15 });
  const fl = pole(top, -.6, -.3, 3.2, 'in');
  const snow = snowfall(s, { n: 800, box: [8, 6, 8], center: V(0, 11, 0), fall: .4, wind: V(1.5, 0, 0), size: .025, color: 0xffe8c8 });
  const cam = newCam(40);
  return { scene: s, cam, update(t, d) { fl.update(t); so.pose(POSE.salute(t)); snow(t); camAnim(cam, V(2.2, 10.6, 3.2), V(3.5, 9.4, 6.5), V(0, 11.4, 0), V(-.3, 12, 0), t / d); } };
});
// 20 Nathu La today
function today() {
  const E = makeScene({ top: 0x2f6ec8, hor: 0xd4e8ff, sunDir: V(.5, .7, .3), sun: 3, fogNear: 40, fogFar: 400, hemi: 1.1 });
  const s = E.scene; terrain(s, { amp: 1 }); range(s, 0, -50, 11, 120, 2.2, 40, 75, 111);
  const gate = grp(s, 0, 0, -4); const red = mat(0xa8322a), yel = mat(0xe0b040), wh = mat(0xeeeeee);
  for (const x of [-3, 3]) { mesh(new THREE.BoxGeometry(.8, 4, .8), wh, gate, x, 2, 0); mesh(new THREE.BoxGeometry(1, .3, 1), red, gate, x, 4.1, 0); }
  mesh(new THREE.BoxGeometry(7.2, .6, .9), red, gate, 0, 4.2, 0); const roof = mesh(new THREE.BoxGeometry(7.8, .25, 1.6), yel, gate, 0, 4.65, 0); roof.rotation.x = .05;
  mesh(new THREE.BoxGeometry(5.2, .1, .1), mat(0x333333), gate, 0, 1.1, 0);
  const flags = prayerFlags(s, V(-7, 3.5, -2), V(-3.4, 4.6, -4), 10, .4); const flags2 = prayerFlags(s, V(3.4, 4.6, -4), V(7, 3.2, -2), 10, .4);
  const f1 = pole(s, -4.5, -1, 4, 'in'), f2 = pole(s, 4.5, -7, 4, 'cn');
  return { E, s, flags, flags2, f1, f2, gate };
}
S(() => {
  const T = today(), s = T.s;
  const truck = grp(s, -14, 0, 1.5); const tc = mat(0xd9a020), tk = mat(0x2a2a2a); mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), tc, truck, 1.6, .95, 0); mesh(new THREE.BoxGeometry(3, 1.6, 1.8), mat(0x3a6a3a), truck, -.8, 1.1, 0); for (const x of [1.6, -.2, -1.6]) for (const z of [.85, -.85]) { const w = mesh(new THREE.CylinderGeometry(.35, .35, .25, 12), tk, truck, x, .35, z); w.rotation.x = PI / 2; }
  const g1 = soldier(s, { pos: [-1.8, 0, -2.8], ry: .2 }), g2 = soldier(s, { pos: [1.8, 0, -5.2], ry: PI - .2, cap: 'fur', coat: 0x5a6a3a, pants: 0x4a5530 });
  const cam = newCam(42);
  return { scene: s, cam, update(t, d) { T.flags(t); T.flags2(t); T.f1.update(t); T.f2.update(t + 1); truck.position.x = -14 + t * 4; g1.pose(POSE.idle(t)); g2.pose(POSE.idle(t, 1)); camAnim(cam, V(-2, 9, 14), V(0, 3, 8), V(0, 2, -4), V(0, 2.3, -4), t / d); } };
});
// 21 handshake
S(() => {
  const T = today(), s = T.s;
  const a = soldier(s, { pos: [-.42, 0, -1.4], ry: PI / 2, rifle: false }), b = soldier(s, { pos: [.42, 0, -1.4], ry: -PI / 2, cap: 'fur', coat: 0x5a6a3a, pants: 0x4a5530, rifle: false });
  const cam = newCam(34);
  return { scene: s, cam, update(t, d) { T.flags(t); T.flags2(t); T.f1.update(t); T.f2.update(t + 1); a.pose({ ...POSE.shake(t), hy: .0 }); b.pose(POSE.shake(t + .02)); camAnim(cam, V(-2.2, 1.4, 1.6), V(1.6, 1.5, 1.8), V(0, 1.25, -1.4), V(0, 1.3, -1.4), t / d); } };
});
// 22 Old Moss sign-off
S(() => {
  const E = makeScene({ top: 0x3a2a40, hor: 0xf0b060, sunDir: V(.5, .4, 1), sunColor: 0xffe0b0, sun: 2.4, sunGlow: 0xffd090, glow: .4, fogNear: 10, fogFar: 80, hemi: .8 });
  const s = E.scene; terrain(s, { amp: .3, color: 0x7a9a50, color2: 0x5a7a38 });
  const tt = tortoise(s); tt.g.rotation.y = -.25;
  const bok = []; for (let i = 0; i < 16; i++) { const b = sprite(glowTex, 0xffd080, .8 + hash(i) * 1.2, s, true, .35); b.position.set((hash(i) - .5) * 14, 1 + hash(i + 1) * 5, -6 - hash(i + 2) * 6); bok.push(b); }
  const cam = newCam(34);
  return { scene: s, cam, update(t, d) { tt.neck.rotation.x = Math.sin(t * 3) * .1 - .05; tt.head.rotation.x = Math.max(0, Math.sin(t * 4.5)) * .25; tt.head.rotation.y = Math.sin(t * .8) * .15; const bl = (t % 2.2) < .12 ? 1 : 0; tt.lids.forEach(l => l.scale.y = bl ? 1 : .15); tt.lids.forEach(l => l.rotation.x = bl ? .6 : -1.2); bok.forEach((b, i) => b.position.y += Math.sin(t + i) * .002); camAnim(cam, V(2.4, 2.2, 9), V(1.4, 1.9, 7), V(0, 1.2, .6), V(0, 1.3, .8), t / d); } };
});

// ---------- timeline ----------
let cfg, cuts = [], cache = {};
async function init() {
  cfg = await (await fetch('shots.json')).json();
  let t = 0; cfg.shots.forEach(sh => { cuts.push(t); t += sh.dur; }); cuts.push(t);
  await document.fonts.load('60px Tiro'); await document.fonts.load('700 116px Tiro');
  document.querySelector('#title .t').textContent = cfg.title.text; document.querySelector('#title .s').textContent = cfg.title.sub;
  window.total = t; window.ready = true;
}
function shotIndex(t) { for (let i = 0; i < cuts.length - 1; i++) if (t < cuts[i + 1]) return i; return cuts.length - 2; }
window.renderAt = (t) => {
  const i = shotIndex(t); const lt = t - cuts[i], d = cuts[i + 1] - cuts[i];
  for (const k of Object.keys(cache)) if (+k < i - 0) { delete cache[k]; }
  if (!cache[i]) { const sh0 = shots[i](); const f = new THREE.DirectionalLight(0xfff4e8, sh0.fill ?? .9); sh0.cam.add(f); f.target.position.set(0, -.2, -1); sh0.cam.add(f.target); sh0.scene.add(sh0.cam); cache[i] = sh0; }
  const sh = cache[i]; document.getElementById('flash').style.opacity = 0; sh.update(lt, d);
  document.getElementById('c').style.filter = sh.filter || 'none';
  const cap = cfg.shots[i].caption || ''; const sp = document.querySelector('#cap span'); sp.textContent = cap; sp.style.display = cap ? 'inline-block' : 'none';
  sp.style.opacity = clamp(lt / .2);
  const tf = cfg.title.from; document.getElementById('title').style.opacity = clamp((t - tf) / .6);
  if (t >= tf) sp.style.display = 'none';
  R.render(sh.scene, sh.cam); return i;
};
init();
