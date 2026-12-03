// The sets of "1962: मुक़दमा" (the trial). Seven places in one scene, 100 m apart along x so the fog hides each from
// the next: the court, the snow ridge, the war map, the chessboard, the hospital room (with the phone wire to the
// front), the valley cross-section, and the desk with the file and the safe.
// No real person is drawn anywhere: the accused are empty docks with name plates, the witness is a silhouette.
// Units are metres, y up; every place faces +z (the camera mostly looks towards -z).
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { Motes, Snow } from '../../engine/fx2';
import { noise1, rng } from '../../engine/util';

const R = rng(1962);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- places
export const COURT = V(0, 0, 0);
export const RIDGE = V(100, 0, 0);
export const MAP = V(200, 0, 0);
export const CHESS = V(300, 0, 0);
export const WARD = V(400, 0, 0);
export const VALLEY = V(500, 0, 0);
export const DESK = V(600, 0, 0);

/** the three docks' centres (floor level), left to right: Nehru, Menon, the generals */
export const DOCKS = [-2.9, 0, 2.9].map((x) => COURT.clone().add(V(x, 0, 0)));
export const KNOT = COURT.clone().add(V(0, 3.1, 2.2));
export const BENCH = COURT.clone().add(V(0, 0, -5.6));
export const SILHOUETTE = RIDGE.clone().add(V(0.6, 0, -6));
/** the map's border line runs along z = 0 of the map; India is +z (towards the camera), China -z */
export const MAP_TOP = 1.0; // the table's height
export const PHONE = WARD.clone().add(V(1.15, 0.86, 0.1));
export const FRONT = WARD.clone().add(V(-6, 0, -150)); // where the wire ends: a snow post at the front
export const RADIO = VALLEY.clone().add(V(1.1, 0, 4.2));
export const FILE = DESK.clone().add(V(-0.35, 0.9, 0.2));
export const SAFE = DESK.clone().add(V(1.6, 0, -0.6));

export const MOON_DIR = V(-0.4, 0.6, -0.7).normalize();
export const KEY_DIR = V(0.3, 0.9, 0.35).normalize();

export const INK = '#120d0c';
export const INDIA = '#2f6fd6';
export const CHINA = '#d63a2f';

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z);
}
const std = (color: string, roughness = 0.7, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** In-world text: a plane with the text drawn on a canvas, sized in metres. Mukta 800 for Hindi and English. */
export function label(
  text: string,
  o: { h?: number; color?: string; bg?: string; stroke?: string; font?: string; pad?: number; emissive?: number; lines?: string[] } = {},
) {
  const lines = o.lines ?? [text];
  const px = 160;
  const font = `800 ${px}px ${o.font ?? 'Mukta'}`;
  const meas = document.createElement('canvas').getContext('2d')!;
  meas.font = font;
  const wpx = Math.ceil(Math.max(...lines.map((l) => meas.measureText(l).width))) + 2 * (o.pad ?? 60);
  const hpx = Math.ceil(px * 1.35 * lines.length) + 2 * (o.pad ?? 30);
  const tex = canvasTexture(wpx, hpx, (c) => {
    if (o.bg) {
      c.fillStyle = o.bg;
      c.fillRect(0, 0, wpx, hpx);
    }
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = hpx / 2 + (i - (lines.length - 1) / 2) * px * 1.35 + px * 0.06;
      if (o.stroke) {
        c.lineWidth = 14;
        c.strokeStyle = o.stroke;
        c.lineJoin = 'round';
        c.strokeText(l, wpx / 2, y);
      }
      c.fillStyle = o.color ?? '#ffffff';
      c.fillText(l, wpx / 2, y);
    });
  });
  const h = o.h ?? 0.3;
  const w = (h * wpx) / hpx;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: !o.bg,
    alphaTest: o.bg ? 0 : 0.02,
    roughness: 0.8,
    emissive: '#ffffff',
    emissiveMap: tex,
    emissiveIntensity: o.emissive ?? 0,
    depthWrite: true,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.w = w;
  if (!o.bg) {
    // round 3: the ink pass drew the whole transparent plane as a rectangle around every label; only the letters now
    m.userData.normalMaterial = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D map; varying vec2 vUv;
        void main(){ if (texture2D(map, vUv).a < 0.1) discard; gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0); }`,
      side: THREE.DoubleSide,
    });
  }
  return m;
}

/** a soft visible light cone under a spotlight (additive, no depth write: it never hides what's inside it) */
function cone(h: number, r: number, color: string) {
  const g = new THREE.CylinderGeometry(0.05, r, h, 40, 1, true);
  g.translate(0, -h / 2, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uI: { value: 0 }, uH: { value: h } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; uniform float uH; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float k = 1. + vY/uH; float rim = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(uColor * uI * 0.16 * rim * (0.35 + 0.65*k*k), 1.); }`,
  });
  const o = new THREE.Mesh(g, m);
  o.layers.set(1); // no ink, no shadow
  return o;
}

/** a flag on a pole: a little cartoon pennant for the map */
function flag(color: string) {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), std('#2a2522', 0.6), g, 0, 0.21, 0);
  pole.castShadow = true;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(0.2, -0.065);
  sh.lineTo(0, -0.13);
  sh.closePath();
  mesh(new THREE.ShapeGeometry(sh), std(color, 0.5, 0, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }), g, 0.012, 0.42, 0);
  return g;
}

/** height of the map's relief at (x, z) in the map's own coordinates: the Himalaya to the north (-z), plains south */
export function mapH(x: number, z: number) {
  const north = THREE.MathUtils.smoothstep(-z, -1.8, 2.5); // 0 on the plains, 1 in the mountains
  const ridges = Math.abs(noise1(x * 0.9 + z * 0.3, 3)) * 0.5 + Math.abs(noise1(x * 2.1 - z * 1.3, 4)) * 0.25 + noise1(x * 4.3 + z * 3.1, 5) * 0.06;
  return 0.02 + north * (0.12 + ridges * 0.55) + (1 - north) * 0.01 * noise1(x * 3 + z * 2, 6);
}

export interface World {
  spots: THREE.SpotLight[]; // over the three docks
  cones: THREE.Mesh[];
  plates: THREE.MeshStandardMaterial[]; // the docks' name plates (their glow)
  judgeSpot: THREE.SpotLight;
  judgeCone: THREE.Mesh;
  threads: THREE.Mesh[]; // scene 9: one from each dock to the knot (drawn on with drawRange)
  knot: THREE.Mesh;
  options: THREE.Group[]; // scene 10: the four choices
  title: THREE.Mesh[]; // scene 2: the book's name, English and Hindi
  blueFlags: THREE.Group[];
  redFlags: THREE.Group[];
  spread: THREE.ShaderMaterial; // scene 7: the red tide on the map (uFront in map z, uI)
  mapLabels: Record<string, THREE.Mesh>;
  hand: THREE.Group; // scene 4: the hand from above
  pieces: THREE.Object3D[]; // the white officers it takes: knight, bishop, rook
  pawnsUp: THREE.Object3D[]; // the pawns it puts forward
  wire: THREE.Mesh; // scene 5: the phone line, drawn along (drawRange)
  handset: THREE.Object3D;
  valleyMarks: { blue: THREE.Object3D[]; red: THREE.Object3D[]; labels: THREE.Mesh[] };
  rings: THREE.Mesh[]; // scene 6: the radio's sound rings
  order: THREE.Mesh; // "आगे बढ़ो" over the radio
  stamp: THREE.Group;
  stampMark: THREE.Mesh;
  file: THREE.Group;
  safeDoor: THREE.Group;
  safeDial: THREE.Mesh;
  snow: Snow;
  motes: Motes;
  lampLight: THREE.PointLight; // the desk lamp (scene 8)
  safeLight: THREE.PointLight; // round 5: a low warm fill on the safe (it sat in black)
  wardLight: THREE.PointLight;
  mapLamp: THREE.SpotLight;
  chessLamp: THREE.SpotLight;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const darkWood = paint('wood', { base: '#4a2a1c', seed: 21, grime: 0.15 });
  const midWood = paint('wood', { base: '#6e4128', seed: 22, grime: 0.1 });

  // =========================================================== 1. THE COURT (scenes 1, 9, 10)
  const court = new THREE.Group();
  court.position.copy(COURT);
  root.add(court);
  const floorG = new THREE.PlaneGeometry(30, 30);
  planeUVs(floorG, 30, 30);
  floorG.rotateX(-Math.PI / 2);
  mesh(floorG, paint('wood', { base: '#3a2216', seed: 23, grime: 0, rotate: true }), court, 0, 0, 0, false);
  // panelled back wall and sides, very dark: only the spots light this room
  const panel = paint('wood', { base: '#2e1a12', seed: 24, grime: 0.2 });
  box(22, 9, 0.4, panel, court, 0, 4.5, -8.2);
  box(0.4, 9, 20, panel, court, -9, 4.5, 0);
  box(0.4, 9, 20, panel, court, 9, 4.5, 0);
  for (let x = -8; x <= 8; x += 2) box(0.18, 9, 0.2, darkWood, court, x, 4.5, -7.95); // pilasters
  // a big emblem disc high on the back wall: a plain wheel, no state seal
  const wheel = canvasTexture(512, 512, (c) => {
    c.strokeStyle = '#b08a4a';
    c.lineWidth = 18;
    c.beginPath();
    c.arc(256, 256, 220, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 8;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      c.beginPath();
      c.moveTo(256 + Math.cos(a) * 40, 256 + Math.sin(a) * 40);
      c.lineTo(256 + Math.cos(a) * 210, 256 + Math.sin(a) * 210);
      c.stroke();
    }
    c.beginPath();
    c.arc(256, 256, 40, 0, Math.PI * 2);
    c.stroke();
  });
  mesh(new THREE.PlaneGeometry(2.6, 2.6), std('#ffffff', 0.5, 0.3, { map: wheel, transparent: true, alphaTest: 0.1 }), court, 0, 6.4, -7.95, false);

  // the judge's bench and chair
  box(6.4, 1.5, 1.3, midWood, court, 0, 0.75 + 0.6, -5.6);
  box(7.0, 0.6, 2.2, darkWood, court, 0, 0.3, -5.9); // the dais
  box(6.6, 0.08, 1.45, darkWood, court, 0, 2.14, -5.6);
  const chair = new THREE.Group();
  chair.position.set(0, 0.6, -6.7);
  court.add(chair);
  box(1.1, 2.6, 0.18, paint('burlap', { base: '#6a1e1e', seed: 25, grime: 0 }), chair, 0, 1.6, -0.25);
  box(1.2, 0.14, 1.0, darkWood, chair, 0, 0.75, 0.2);
  box(1.3, 0.2, 0.3, darkWood, chair, 0, 2.95, -0.25);
  // gavel
  const gavel = new THREE.Group();
  gavel.position.set(1.6, 2.22, -5.4);
  court.add(gavel);
  const gm = std('#5a3018', 0.5);
  const head = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 16), gm, gavel, 0, 0.07, 0);
  head.rotation.z = Math.PI / 2;
  const hdl = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8), gm, gavel, 0, 0.07, 0.2);
  hdl.rotation.x = Math.PI / 2;

  const judgeSpot = new THREE.SpotLight('#ffe2b0', 0, 14, 0.32, 0.6, 1.4);
  judgeSpot.position.set(0, 8.5, -4.2);
  judgeSpot.target.position.set(0, 1.8, -6.6);
  court.add(judgeSpot, judgeSpot.target);
  const judgeCone = cone(6.8, 1.9, '#ffe2b0');
  judgeCone.position.set(0, 8.5, -4.2);
  judgeCone.lookAt(court.localToWorld(V(0, 1.8, -6.6)));
  judgeCone.rotateX(-Math.PI / 2);
  court.add(judgeCone);

  // the three docks: a waist-high wooden pen with a rail, a name plate on the front
  const spots: THREE.SpotLight[] = [];
  const cones: THREE.Mesh[] = [];
  const plates: THREE.MeshStandardMaterial[] = [];
  const names = ['नेहरू', 'मेनन', 'जनरल्स'];
  const nums = ['आरोपी 1', 'आरोपी 2', 'आरोपी 3'];
  DOCKS.forEach((p, i) => {
    const d = new THREE.Group();
    d.position.copy(p).sub(COURT);
    court.add(d);
    const W = 1.7, D = 1.3, H = 1.15;
    box(W, 0.18, D, darkWood, d, 0, 0.09, 0); // floor step
    box(W, H, 0.09, midWood, d, 0, H / 2 + 0.18, D / 2); // front
    box(0.09, H, D, midWood, d, -W / 2, H / 2 + 0.18, 0);
    box(0.09, H, D, midWood, d, W / 2, H / 2 + 0.18, 0);
    box(W, H * 0.6, 0.09, midWood, d, 0, H * 0.3 + 0.18, -D / 2);
    box(W + 0.12, 0.08, 0.14, darkWood, d, 0, H + 0.22, D / 2); // rails
    box(0.14, 0.08, D, darkWood, d, -W / 2, H + 0.22, 0);
    box(0.14, 0.08, D, darkWood, d, W / 2, H + 0.22, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.12, H + 0.5, 0.12, darkWood, d, (sx * W) / 2, (H + 0.5) / 2 + 0.18, (sz * D) / 2);
    // the name plate: brass with black letters, and a small number tag over it
    const pl = label(names[i], { h: 0.3, color: '#1a120c', bg: '#c9a35a', pad: 40 });
    pl.position.set(0, 0.86, D / 2 + 0.05);
    d.add(pl);
    plates.push(pl.material as THREE.MeshStandardMaterial);
    const tag = label(nums[i], { h: 0.14, color: '#e9dcc0' });
    tag.position.set(0, 1.12, D / 2 + 0.051);
    d.add(tag);
    // the spot, high above
    const s = new THREE.SpotLight('#ffe7c2', 0, 16, 0.26, 0.55, 1.3);
    s.position.copy(p).add(V(0, 9, 1.2));
    s.target.position.copy(p).add(V(0, 0.8, 0));
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    root.add(s, s.target);
    spots.push(s);
    const c = cone(8.4, 1.25, '#ffe7c2');
    c.position.copy(s.position);
    c.lookAt(s.target.position);
    c.rotateX(-Math.PI / 2);
    root.add(c);
    cones.push(c);
  });

  // scene 9's threads: from inside each dock up to one knot in front
  const threads: THREE.Mesh[] = DOCKS.map((p, i) => {
    const a = p.clone().add(V(0, 1.4, 0));
    const c1 = p.clone().lerp(KNOT, 0.45).add(V(0, 1.4 + (i === 1 ? 0.7 : 0.2), 0.3));
    const curve = new THREE.CatmullRomCurve3([a, c1, KNOT.clone().add(V((i - 1) * 0.05, 0, 0))]);
    const g = new THREE.TubeGeometry(curve, 120, 0.035, 8, false);
    const m = mesh(g, std(['#e8a33a', '#d8d2c4', '#c23a2e'][i], 0.6, 0, { emissive: ['#e8a33a', '#d8d2c4', '#c23a2e'][i], emissiveIntensity: 0.25 }), root, 0, 0, 0, false);
    g.setDrawRange(0, 0);
    return m;
  });
  const knot = mesh(new THREE.TorusKnotGeometry(0.2, 0.05, 160, 12, 2, 3), std('#c9a35a', 0.5, 0.1, { emissive: '#c9a35a', emissiveIntensity: 0.3 }), root, KNOT.x, KNOT.y, KNOT.z, false);
  knot.scale.setScalar(0.001);

  // scene 10's four choices: cards hanging in the air before the bench
  const opts = [
    ['A', 'नेहरू'],
    ['B', 'मेनन'],
    ['C', 'जनरल'],
    ['D', 'पूरा सिस्टम'],
  ];
  const options = opts.map(([k, t], i) => {
    const g = new THREE.Group();
    // round 2: the text keeps its own proportions (a forced width stretched it and pushed "सिस्टम" off the card);
    // a fixed dark backing gives the four cards one size
    const card = label(`${k}   ${t}`, { h: 0.36, color: '#fff6e6', pad: 20, emissive: 0.85 }); // round 1: unlit cards read as black
    const w = 2.6;
    card.scale.setScalar(Math.min(1, (w - 0.3) / (card.userData.w as number)));
    card.position.z = 0.008;
    g.add(card);
    const back = box(w, 0.44, 0.01, std('#1b1412', 0.9), g, 0, 0, 0);
    back.castShadow = false;
    const edge = box(w + 0.06, 0.5, 0.02, std('#c9a35a', 0.4, 0.4), g, 0, 0, -0.012);
    edge.castShadow = false;
    g.position.copy(COURT).add(V(0, 3.85 - i * 0.58, -2.4)); // round 2: up, so card D clears the dock's posts
    g.visible = false;
    root.add(g);
    return g;
  });

  // =========================================================== 2. THE RIDGE (scene 2)
  const ridge = new THREE.Group();
  ridge.position.copy(RIDGE);
  root.add(ridge);
  const snowMat = std('#eef3fb', 0.85, 0, { flatShading: false });
  const rg = new THREE.PlaneGeometry(80, 80, 160, 160);
  rg.rotateX(-Math.PI / 2);
  {
    const pos = rg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      // a ridge line along x at z = -6 rising to the silhouette, falling away both sides
      const ridgeLine = Math.exp(-Math.pow((z + 6) / 5, 2)) * (2.4 + 0.6 * noise1(x * 0.2, 7));
      const far = THREE.MathUtils.smoothstep(-z, 12, 40) * (8 + 10 * Math.abs(noise1(x * 0.06, 8)));
      pos.setY(i, ridgeLine + far + 0.25 * noise1(x * 0.5 + z * 0.4, 9) - 0.02 * z);
    }
    rg.computeVertexNormals();
  }
  mesh(rg, snowMat, ridge, 0, 0, 0, false);
  // far peaks: cones of snow and rock
  const rock = std('#5a6478', 0.9, 0, { flatShading: true });
  const snowCap = std('#f4f7ff', 0.8, 0, { flatShading: true });
  for (let i = 0; i < 9; i++) {
    const x = -50 + i * 12 + R() * 6, z = -60 - R() * 30, h = 18 + R() * 22;
    const pk = new THREE.Group();
    pk.position.set(x, 0, z);
    ridge.add(pk);
    mesh(new THREE.ConeGeometry(h * 0.7, h, 6 + Math.floor(R() * 3)), rock, pk, 0, h / 2, 0, false).rotation.y = R() * 3;
    mesh(new THREE.ConeGeometry(h * 0.33, h * 0.48, 6), snowCap, pk, 0, h * 0.76 + 0.01, 0, false).rotation.y = R() * 3;
  }
  // the lone figure: a flat silhouette of a soldier in a greatcoat and a peaked cap, standing on the crest
  const silTex = canvasTexture(256, 512, (c) => {
    c.fillStyle = '#0c0d14';
    c.beginPath();
    c.ellipse(128, 86, 30, 34, 0, 0, Math.PI * 2); // head
    c.fill();
    c.fillRect(88, 52, 80, 14); // cap peak
    c.beginPath();
    c.moveTo(98, 118);
    c.lineTo(158, 118);
    c.lineTo(190, 200);
    c.lineTo(196, 400);
    c.lineTo(160, 404);
    c.lineTo(156, 500);
    c.lineTo(132, 500);
    c.lineTo(128, 410);
    c.lineTo(124, 500);
    c.lineTo(100, 500);
    c.lineTo(96, 404);
    c.lineTo(60, 400);
    c.lineTo(66, 200);
    c.closePath();
    c.fill();
    c.fillRect(186, 140, 8, 270); // a rifle slung, barrel up
  });
  const sil = mesh(new THREE.PlaneGeometry(0.9, 1.8), new THREE.MeshBasicMaterial({ map: silTex, transparent: true, alphaTest: 0.5 }), root, SILHOUETTE.x, 0, SILHOUETTE.z, false);
  sil.position.y = 2.95 + 0.9;
  // the book's name, high over the ridge
  // round 4: two lines (on one line it ran off both sides of the portrait frame)
  const t1 = label('HIMALAYAN BLUNDER', { h: 2.6, color: '#fff4e0', stroke: '#1a1210', emissive: 1.2, lines: ['HIMALAYAN', 'BLUNDER'] });
  t1.position.copy(RIDGE).add(V(0, 10.6, -14));
  const t2 = label('हिमालय की भूल', { h: 1.0, color: '#ffd28a', stroke: '#1a1210', emissive: 1.0 });
  t2.position.copy(RIDGE).add(V(0, 8.55, -14));
  for (const t of [t1, t2]) {
    (t.material as THREE.MeshStandardMaterial).opacity = 0;
    (t.material as THREE.MeshStandardMaterial).transparent = true;
    t.castShadow = false;
    root.add(t);
  }

  // =========================================================== 3. THE MAP (scenes 3, 7)
  const map = new THREE.Group();
  map.position.copy(MAP);
  root.add(map);
  box(16, 0.2, 14, paint('wood', { base: '#2a1a12', seed: 26, grime: 0 }), map, 0, MAP_TOP - 0.1, 0); // the table
  box(30, 0.1, 30, std('#14100e', 0.95), map, 0, 0, 0);
  const mg = new THREE.PlaneGeometry(12, 10, 220, 180);
  mg.rotateX(-Math.PI / 2);
  {
    const pos = mg.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const lo = new THREE.Color('#8a9a5a'), mid = new THREE.Color('#8a6e4a'), hi = new THREE.Color('#f2f2ee'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = mapH(x, z);
      pos.setY(i, h);
      if (h < 0.18) c.copy(lo).lerp(mid, h / 0.18);
      else c.copy(mid).lerp(hi, THREE.MathUtils.smoothstep(h, 0.3, 0.5));
      col.set([c.r, c.g, c.b], i * 3);
    }
    mg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mg.computeVertexNormals();
  }
  mesh(mg, std('#ffffff', 0.85, 0, { vertexColors: true }), map, 0, MAP_TOP, 0, false);
  // the plains' rivers (the Brahmaputra across the south), drawn as a thin blue ribbon
  {
    const pts = [];
    for (let x = -6; x <= 6; x += 0.25) pts.push(V(x, MAP_TOP + 0.03, 3.3 + 0.35 * Math.sin(x * 0.8)));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, 0.035, 6, false), std('#4a7ab8', 0.3), map, 0, 0, 0, false);
  }
  // the disputed border: a dashed line over the ridges at z = 0
  for (let x = -5.8; x < 5.8; x += 0.3) {
    const y = mapH(x + 0.1, 0) + MAP_TOP + 0.02;
    const d = box(0.17, 0.025, 0.05, std('#f0e6d0', 0.5, 0, { emissive: '#f0e6d0', emissiveIntensity: 0.4 }), map, x + 0.1, y, 0);
    d.castShadow = false;
  }
  // the red tide (scene 7): a skin over the relief, coloured where z < uFront
  const spreadG = mg.clone();
  const spread = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uFront: { value: -6 }, uI: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uFront; uniform float uI; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float edge = uFront + 0.35*(n(vP.xz*1.7)-0.5) + 0.15*(n(vP.xz*5.)-0.5);
        float a = smoothstep(edge+0.04, edge-0.04, vP.z);
        float rim = smoothstep(0.18, 0.0, abs(vP.z-edge));
        if (a < 0.01 && rim < 0.01) discard;
        vec3 c = mix(vec3(0.84,0.16,0.12), vec3(1.0,0.55,0.35), rim*0.8);
        gl_FragColor = vec4(c, uI*max(a*0.62, rim*0.9));
      }`,
  });
  const sp = mesh(spreadG, spread, map, 0, MAP_TOP + 0.012, 0, false);
  sp.layers.set(1);
  sp.renderOrder = 5;
  // flags: blue posts pushed forward to the line (scene 3), a red crowd behind it
  const blueFlags: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const f = flag(INDIA);
    const x = -4.6 + i * 1.15 + (R() - 0.5) * 0.3;
    f.userData.from = V(x, 0, 2.2 + R() * 0.6);
    f.userData.to = V(x + (R() - 0.5) * 0.2, 0, 0.35 + R() * 0.25);
    f.visible = false;
    map.add(f);
    blueFlags.push(f);
  }
  const redFlags: THREE.Group[] = [];
  for (let i = 0; i < 46; i++) {
    const f = flag(CHINA);
    const bx = blueFlags[i % 9].userData.to.x as number;
    f.userData.at = V(bx + (R() - 0.5) * 1.0, 0, -0.45 - R() * 2.2);
    f.userData.k = R();
    f.visible = false;
    map.add(f);
    redFlags.push(f);
  }
  for (const f of [...blueFlags, ...redFlags]) f.scale.setScalar(1.25);
  const mapLabels: Record<string, THREE.Mesh> = {};
  const ml = (k: string, text: string, x: number, z: number, h = 0.32, color = '#fff6e6', lift = 0.35, emissive = 0.6) => {
    const m = label(text, { h, color, stroke: '#140e0c', emissive });
    m.rotation.x = -Math.PI / 2.6;
    m.position.set(x, MAP_TOP + mapH(x, z) + lift, z);
    m.visible = false;
    map.add(m);
    mapLabels[k] = m;
  };
  ml('india', 'भारत', -0.85, 2.3, 0.55); // round 6: off the centre line, where it sat on the captions
  ml('china', 'चीन', 0.5, -3.8, 0.8); // round 6: it read as a speck
  ml('assam', 'असम के मैदान', 0.7, 2.95, 0.5); // round 3: clear of the captions and the right edge
  ml('forward', 'फ़ॉरवर्ड पॉलिसी · 1961', 0, 1.5, 0.42, '#bcd4ff');
  // round 3: the dates float above the flag tops, twice the size (from 9-11 m up they were unreadable, and the red flags covered them)
  ml('oct', '20 अक्टूबर 1962', 0, -1.2, 0.8, '#ffd2c8', 1.7);
  ml('stop', 'युद्धविराम · 21 नवंबर', 0, 2.2, 0.72, '#fff0e0', 1.5, 0.15);
  ml('namka', 'नामका चू', -3.4, 0.6, 0.32, '#ffe2b0');
  const mapLamp = new THREE.SpotLight('#ffe6c0', 0, 20, 0.62, 0.7, 1.2);
  mapLamp.position.copy(MAP).add(V(0, 9, 3));
  mapLamp.target.position.copy(MAP).add(V(0, MAP_TOP, 0));
  mapLamp.castShadow = true;
  mapLamp.shadow.mapSize.set(2048, 2048);
  root.add(mapLamp, mapLamp.target);

  // =========================================================== 4. THE CHESSBOARD (scene 4)
  const chess = new THREE.Group();
  chess.position.copy(CHESS);
  root.add(chess);
  box(30, 0.1, 30, std('#120e0c', 0.95), chess, 0, 0, 0);
  box(3.4, 0.08, 3.4, darkWood, chess, 0, 0.96, 0); // table top
  box(0.2, 0.92, 0.2, darkWood, chess, 0, 0.46, 0);
  const sq = 0.36;
  const boardTex = canvasTexture(512, 512, (c) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      c.fillStyle = (i + j) % 2 ? '#3b2618' : '#e6d4ae';
      c.fillRect(i * 64, j * 64, 64, 64);
    }
  });
  box(sq * 8 + 0.16, 0.06, sq * 8 + 0.16, std('#2a160c', 0.6), chess, 0, 1.03, 0);
  const bg = new THREE.PlaneGeometry(sq * 8, sq * 8);
  bg.rotateX(-Math.PI / 2);
  mesh(bg, std('#ffffff', 0.45, 0, { map: boardTex }), chess, 0, 1.061, 0, false);
  const ivory = std('#efe6d2', 0.35), ebony = std('#231a16', 0.35);
  const sqPos = (file: number, rank: number) => V((file - 3.5) * sq, 1.062, (3.5 - rank) * sq); // rank 0 = near (white)
  const lathe = (pts: [number, number][], m: THREE.Material) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const o = new THREE.Mesh(g, m);
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  };
  const pawnP: [number, number][] = [[0, 0], [0.11, 0], [0.11, 0.03], [0.07, 0.06], [0.045, 0.16], [0.07, 0.18], [0.05, 0.2], [0.065, 0.24], [0.06, 0.28], [0.03, 0.31], [0, 0.315]];
  const tallP: [number, number][] = [[0, 0], [0.13, 0], [0.13, 0.035], [0.08, 0.07], [0.05, 0.3], [0.09, 0.33], [0.06, 0.36], [0.08, 0.44], [0.04, 0.5], [0, 0.52]];
  const rookP: [number, number][] = [[0, 0], [0.12, 0], [0.12, 0.035], [0.08, 0.07], [0.07, 0.28], [0.1, 0.3], [0.1, 0.38], [0, 0.38]];
  const piece = (kind: string, m: THREE.Material) => {
    const g = new THREE.Group();
    if (kind === 'p') g.add(lathe(pawnP, m));
    else if (kind === 'r') g.add(lathe(rookP, m));
    else if (kind === 'n') {
      g.add(lathe(rookP.slice(0, 5), m));
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.18), m);
      h.position.set(0, 0.36, 0.02);
      h.rotation.x = -0.35;
      h.castShadow = true;
      g.add(h);
    } else {
      g.add(lathe(tallP, m));
      const top = new THREE.Mesh(kind === 'k' ? new THREE.BoxGeometry(0.03, 0.12, 0.03) : new THREE.SphereGeometry(kind === 'q' ? 0.05 : 0.035, 12, 8), m);
      top.position.y = 0.56;
      top.castShadow = true;
      g.add(top);
    }
    g.scale.setScalar(kind === 'p' ? 0.85 : 1);
    return g;
  };
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const pieces: THREE.Object3D[] = [];
  const pawnsUp: THREE.Object3D[] = [];
  back.forEach((k, f) => {
    const w = piece(k, ivory);
    w.position.copy(sqPos(f, 0));
    chess.add(w);
    if (f === 1 || f === 2 || f === 7) {
      w.userData.home = w.position.clone();
      pieces.push(w);
    }
    const b = piece(k, ebony);
    b.position.copy(sqPos(f, 7));
    b.rotation.y = Math.PI;
    chess.add(b);
    const wp = piece('p', ivory);
    wp.position.copy(sqPos(f, 1));
    chess.add(wp);
    if (f === 1 || f === 2 || f === 7) {
      wp.userData.home = wp.position.clone();
      wp.userData.to = sqPos(f, 0);
      pawnsUp.push(wp);
    }
    const bp = piece('p', ebony);
    bp.position.copy(sqPos(f, 6));
    chess.add(bp);
  });
  // the hand from above: a cartoon sleeve, a mitten-ish hand with a thumb and two fingers
  const hand = new THREE.Group();
  const skin = std('#d9a77c', 0.6), sleeve = std('#e8e2d6', 0.7);
  const arm = mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.2, 16), sleeve, hand, 0, 1.75, 0);
  arm.castShadow = true;
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16), std('#2a2a3a', 0.6), hand, 0, 0.2, 0);
  mesh(new THREE.SphereGeometry(0.14, 16, 12), skin, hand, 0, 0.02, 0).scale.set(1, 0.8, 0.7);
  for (const [x, z] of [[-0.06, 0.07], [0.06, 0.07], [0.12, -0.03]] as [number, number][]) mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), skin, hand, x, -0.12, z);
  hand.position.copy(CHESS).add(V(0, 6, 0));
  root.add(hand);
  const chessLamp = new THREE.SpotLight('#ffe6c0', 0, 12, 0.5, 0.6, 1.2);
  chessLamp.position.copy(CHESS).add(V(0.6, 5.5, 1.2));
  chessLamp.target.position.copy(CHESS).add(V(0, 1, 0));
  chessLamp.castShadow = true;
  chessLamp.shadow.mapSize.set(2048, 2048);
  root.add(chessLamp, chessLamp.target);

  // =========================================================== 5. THE WARD AND THE WIRE (scene 5)
  const ward = new THREE.Group();
  ward.position.copy(WARD);
  root.add(ward);
  const tile = paint('tiles', { base: '#9aa69a', seed: 27, grime: 0.1 });
  const wfG = new THREE.PlaneGeometry(8, 8);
  planeUVs(wfG, 8, 8);
  wfG.rotateX(-Math.PI / 2);
  mesh(wfG, tile, ward, 0, 0, 0, false);
  const wall = paint('plaster', { base: '#b8c8b4', seed: 28, grime: 0.3 });
  box(8, 3.4, 0.2, wall, ward, 0, 1.7, -2.2); // back wall, with a gap where the wire leaves (a window)
  box(0.2, 3.4, 8, wall, ward, 4, 1.7, 1.8);
  // the bed: white iron frame, mattress, pillow, a grey blanket
  const iron = std('#e6e6e2', 0.4, 0.3);
  box(1.0, 0.1, 2.0, iron, ward, -0.2, 0.5, -0.9);
  for (const [x, z] of [[-0.68, -1.88], [0.28, -1.88], [-0.68, 0.08], [0.28, 0.08]] as [number, number][]) box(0.05, 1.0, 0.05, iron, ward, x, 0.5, z);
  box(1.0, 0.7, 0.05, iron, ward, -0.2, 0.75, -1.9);
  box(0.95, 0.16, 1.95, std('#f2f0ea', 0.9), ward, -0.2, 0.63, -0.9);
  box(0.6, 0.12, 0.35, std('#ffffff', 0.9), ward, -0.2, 0.77, -1.6);
  box(0.98, 0.1, 1.2, paint('burlap', { base: '#7a8290', seed: 29, grime: 0 }), ward, -0.2, 0.74, -0.45);
  // the side table and the black telephone
  box(0.55, 0.7, 0.5, midWood, ward, 1.15, 0.35, 0.1);
  const phone = new THREE.Group();
  phone.position.copy(PHONE).sub(WARD);
  ward.add(phone);
  const bake = std('#141414', 0.25, 0.1);
  box(0.26, 0.11, 0.22, bake, phone, 0, 0.055, 0);
  const dial = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), std('#e0d8c8', 0.4), phone, 0, 0.1, 0.06);
  dial.rotation.x = 0.4;
  const handset = new THREE.Group();
  handset.position.set(0, 0.15, -0.03);
  phone.add(handset);
  box(0.3, 0.04, 0.05, bake, handset, 0, 0, 0);
  for (const sx of [-1, 1]) mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.05, 12), bake, handset, sx * 0.14, -0.02, 0);
  // the IV stand, a window in the back wall
  box(0.03, 1.9, 0.03, iron, ward, -1.2, 0.95, -1.4);
  box(0.16, 0.24, 0.06, std('#dfe8f0', 0.2, 0, { transparent: true, opacity: 0.8 }), ward, -1.2, 1.8, -1.4);
  // the wire: from the phone, down the wall, out the window, then over telegraph poles to the snow front
  const wirePts = [PHONE.clone().add(V(-0.1, 0.03, -0.1)), PHONE.clone().add(V(-0.1, -0.2, -0.6)), WARD.clone().add(V(1.6, 0.9, -2.1)), WARD.clone().add(V(1.6, 1.6, -2.4))];
  const poles: THREE.Vector3[] = [];
  for (let i = 1; i <= 14; i++) {
    const z = -2.4 - i * 10.5;
    const x = 1.6 - i * 0.55 + Math.sin(i * 0.9) * 0.8;
    poles.push(WARD.clone().add(V(x, 0, z)));
  }
  poles.forEach((p, i) => {
    const prev = i === 0 ? wirePts[wirePts.length - 1] : poles[i - 1].clone().setY(4.2);
    wirePts.push(prev.clone().lerp(p.clone().setY(4.2), 0.5).add(V(0, -0.5, 0)));
    wirePts.push(p.clone().setY(4.2));
    const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8), std('#3a2a1e', 0.8), root, p.x, 2.2, p.z);
    pole.castShadow = true;
    box(0.9, 0.08, 0.08, std('#3a2a1e', 0.8), root, p.x, 4.15, p.z);
  });
  wirePts.push(FRONT.clone().add(V(0.3, 1.2, 1.5)), FRONT.clone().add(V(0.2, 0.6, 0.4)));
  const wireCurve = new THREE.CatmullRomCurve3(wirePts, false, 'centripetal');
  const wireG = new THREE.TubeGeometry(wireCurve, 1600, 0.012, 5, false);
  const wire = mesh(wireG, std('#0a0a0a', 0.5), root, 0, 0, 0, false);
  wire.userData.curve = wireCurve;
  // the ground outside: from the city's dusty plain to snow at the front
  const og = new THREE.PlaneGeometry(60, 180, 60, 180);
  og.rotateX(-Math.PI / 2);
  {
    const pos = og.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const dust = new THREE.Color('#6a5a44'), snow = new THREE.Color('#e8eef8'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); // z from +90 (near) to -90 (far)
      const k = THREE.MathUtils.smoothstep(-z, 10, 70);
      pos.setY(i, -0.02 + k * (2.5 * Math.abs(noise1(x * 0.1 + z * 0.05, 10)) + 0.4 * noise1(x * 0.4, 11)) + Math.max(0, Math.abs(x) - 14) * 0.6 * k);
      c.copy(dust).lerp(snow, k);
      col.set([c.r, c.g, c.b], i * 3);
    }
    og.setAttribute('color', new THREE.BufferAttribute(col, 3));
    og.computeVertexNormals();
  }
  mesh(og, std('#ffffff', 0.9, 0, { vertexColors: true }), root, WARD.x - 4, 0, WARD.z - 2.6 - 88, false);
  // the front: a sandbagged post in the snow with a field telephone on a crate
  const front = new THREE.Group();
  front.position.copy(FRONT);
  root.add(front);
  const bag = paint('burlap', { base: '#9a8a64', seed: 30, grime: 0 });
  for (let i = 0; i < 9; i++) {
    const a = -1.2 + i * 0.3;
    const b = mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 8), bag, front, Math.sin(a) * 1.8, 0.18 + (i % 2) * 0.3, Math.cos(a) * 1.8 - 1.6);
    b.rotation.z = Math.PI / 2;
    b.rotation.y = a;
  }
  box(0.5, 0.4, 0.4, midWood, front, 0.2, 0.2, 0.4);
  box(0.22, 0.14, 0.16, std('#3a4a32', 0.6), front, 0.2, 0.47, 0.4);
  const wardLight = new THREE.PointLight('#e8f4ff', 0, 9, 1.6);
  wardLight.position.copy(WARD).add(V(0, 3.1, -0.4));
  root.add(wardLight);

  // =========================================================== 6. THE VALLEY CROSS-SECTION (scene 6)
  const valley = new THREE.Group();
  valley.position.copy(VALLEY);
  root.add(valley);
  box(40, 0.1, 40, std('#0e1014', 0.95), valley, 0, -0.06, 0);
  // the section: a valley profile extruded 5 m deep, river at the bottom, ridges both sides
  const prof = new THREE.Shape();
  // round 3: narrow and tall for the portrait frame (at 11 m wide the ridges, and the red pins on them, were off screen)
  const X0 = -2.6, X1 = 2.6;
  const ph = (x: number) => 0.5 + Math.pow(Math.abs(x) / 2.6, 1.5) * 6.0 + 0.15 * noise1(x * 2.2, 12);
  prof.moveTo(X0, 0);
  for (let x = X0; x <= X1 + 1e-6; x += 0.1) prof.lineTo(x, ph(x));
  prof.lineTo(X1, 0);
  prof.closePath();
  const strata = canvasTexture(512, 512, (c) => {
    const bands = ['#6a4e36', '#7a5a3e', '#5e4430', '#836648', '#4e3a2a'];
    for (let y = 0; y < 512; y += 22) {
      c.fillStyle = bands[(y / 22) % bands.length];
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + 6 * Math.sin(x * 0.03 + y));
      c.lineTo(512, y + 26);
      c.lineTo(0, y + 26);
      c.fill();
    }
    for (let i = 0; i < 160; i++) {
      c.fillStyle = 'rgba(30,20,14,0.35)';
      c.beginPath();
      c.arc((i * 97) % 512, (i * 61) % 512, 2 + (i % 5), 0, Math.PI * 2);
      c.fill();
    }
  }, [0.14, 0.14]);
  const vg = new THREE.ExtrudeGeometry(prof, { depth: 5, bevelEnabled: false, curveSegments: 4 });
  vg.translate(0, 0, -5);
  const vm = mesh(vg, [std('#ffffff', 0.9, 0, { map: strata }), std('#e6ecf4', 0.85)], valley, 0, 0, 0);
  vm.castShadow = true;
  // a snow skin on top: the side material (index 1) of the extrusion is the top surface; caps take the strata
  // the river: a strip at the bottom of the valley
  box(0.5, 0.06, 5.02, std('#3a78c8', 0.2, 0, { emissive: '#1a4a8a', emissiveIntensity: 0.4 }), valley, 0, ph(0) + 0.03, -2.5);
  const blue: THREE.Object3D[] = [];
  const red: THREE.Object3D[] = [];
  const pin = (color: string) => {
    const g = new THREE.Group();
    mesh(new THREE.ConeGeometry(0.11, 0.3, 12), std(color, 0.4, 0, { emissive: color, emissiveIntensity: 0.35 }), g, 0, 0.15, 0).rotation.x = Math.PI;
    mesh(new THREE.SphereGeometry(0.13, 16, 12), std(color, 0.4, 0, { emissive: color, emissiveIntensity: 0.35 }), g, 0, 0.36, 0);
    return g;
  };
  for (let i = 0; i < 6; i++) {
    const x = -0.36 + (i % 3) * 0.28 + (i > 2 ? 0.14 : 0);
    const p = pin(INDIA);
    p.position.set(x, ph(x) + 0.02, 0.15 - (i > 2 ? 0.5 : 0) + 0.01);
    p.visible = false;
    valley.add(p);
    blue.push(p);
  }
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (1.75 + (i % 4) * 0.22);
    const p = pin(CHINA);
    p.position.set(x, ph(x) + 0.02, 0.15 - Math.floor(i / 4) * 0.45);
    p.visible = false;
    valley.add(p);
    red.push(p);
  }
  const vLabels: THREE.Mesh[] = [];
  for (const [t, x, y, c, h] of [['नामका चू', 0, 1.45, '#bcd8ff', 0.36], ['भारतीय सैनिक · नीचे', 0, 2.15, '#bcd4ff', 0.42], ['चीनी सेना · ऊपर', 0, 5.3, '#ffc4bc', 0.42]] as [string, number, number, string, number][]) {
    const l = label(t, { h, color: c, stroke: '#120c0a', emissive: 0.6 });
    l.position.set(x, y, 0.3);
    l.castShadow = false;
    valley.add(l);
    vLabels.push(l); // round 6: shown with their pins, not before (the film's valley() fades them)
  }
  // the radio in front, and its rings
  const radio = new THREE.Group();
  radio.position.copy(RADIO).sub(VALLEY);
  valley.add(radio);
  box(1.1, 0.75, 0.5, paint('stone', { base: '#5a5446', seed: 31, grime: 0 }), radio, 0, 0.375 - 0.6, -0.1); // a rock it sits on
  box(0.62, 0.42, 0.32, std('#4a5a3a', 0.55), radio, 0, 0.21, 0);
  box(0.5, 0.18, 0.02, std('#1a1a16', 0.4), radio, 0, 0.28, 0.165);
  for (const x of [-0.17, 0, 0.17]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12), std('#c8c0a8', 0.4), radio, x, 0.1, 0.17).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 6), std('#222', 0.4, 0.5), radio, 0.25, 1.02, 0);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.02, 8, 64),
      new THREE.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: 0, depthWrite: false }),
    );
    r.position.copy(RADIO).add(V(0, 0.3, 0.2));
    r.layers.set(1);
    root.add(r);
    rings.push(r);
  }
  const order = label('"आगे बढ़ो"', { h: 0.36, color: '#ffe6b8', stroke: '#140c08', emissive: 1.1 });
  order.position.copy(RADIO).add(V(-0.1, 1.05, 0.3));
  (order.material as THREE.MeshStandardMaterial).transparent = true;
  (order.material as THREE.MeshStandardMaterial).opacity = 0;
  order.castShadow = false;
  root.add(order);

  // =========================================================== 7. THE DESK, THE FILE, THE SAFE (scene 8)
  const desk = new THREE.Group();
  desk.position.copy(DESK);
  root.add(desk);
  box(30, 0.1, 30, std('#100c0a', 0.95), desk, 0, 0, 0);
  box(2.6, 0.08, 1.4, midWood, desk, -0.3, 0.86, 0.1);
  for (const [x, z] of [[-1.5, -0.5], [0.9, -0.5], [-1.5, 0.7], [0.9, 0.7]] as [number, number][]) box(0.08, 0.82, 0.08, darkWood, desk, x, 0.41, z);
  box(6, 4, 0.2, paint('plaster', { base: '#5a4a3e', seed: 32, grime: 0.4 }), desk, 0, 2, -1.6);
  // the file: a manila folder with a typed label
  const file = new THREE.Group();
  file.position.copy(FILE).sub(DESK);
  desk.add(file);
  box(0.62, 0.025, 0.85, std('#d8b878', 0.8), file, 0, 0.0125, 0);
  box(0.2, 0.025, 0.06, std('#d8b878', 0.8), file, -0.18, 0.0125, -0.45);
  const fl = label('HENDERSON BROOKS', { h: 0.07, color: '#1a1410', font: 'Inter', lines: ['HENDERSON BROOKS', 'REPORT · 1963'] });
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0.027, -0.18);
  fl.scale.multiplyScalar(2.2);
  fl.castShadow = false;
  file.add(fl);
  const markTex = canvasTexture(512, 200, (c) => {
    c.strokeStyle = '#c0201a';
    c.fillStyle = '#c0201a';
    c.lineWidth = 14;
    c.strokeRect(14, 14, 484, 172);
    // round 5: fitted to the box (at 110px "TOP SECRET" ran past both ends of it)
    let px = 110;
    c.font = `900 ${px}px Inter`;
    while (c.measureText('TOP SECRET').width > 430 && px > 40) c.font = `900 ${--px}px Inter`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('TOP SECRET', 256, 104);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 400; i++) {
      c.fillStyle = `rgba(0,0,0,${0.3 + ((i * 37) % 10) / 20})`;
      c.fillRect((i * 131) % 512, (i * 71) % 200, 3 + (i % 4), 2 + (i % 3));
    }
  });
  const stampMark = mesh(new THREE.PlaneGeometry(0.42, 0.164), new THREE.MeshStandardMaterial({ map: markTex, transparent: true, alphaTest: 0.05, roughness: 0.9 }), file, 0, 0.028, 0.15, false);
  stampMark.rotation.x = -Math.PI / 2;
  stampMark.rotation.z = 0.12;
  stampMark.visible = false;
  // the rubber stamp
  const stamp = new THREE.Group();
  box(0.5, 0.05, 0.2, std('#3a2a20', 0.6), stamp, 0, 0.05, 0);
  box(0.5, 0.025, 0.2, std('#8a1a14', 0.8), stamp, 0, 0.0125, 0);
  mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 12), std('#5a3a24', 0.5), stamp, 0, 0.18, 0);
  mesh(new THREE.SphereGeometry(0.07, 16, 12), std('#5a3a24', 0.5), stamp, 0, 0.32, 0);
  stamp.position.copy(FILE).add(V(0, 1.2, 0.15));
  stamp.rotation.y = -0.12;
  root.add(stamp);
  // the safe: a steel box, an open door on a hinge at its right edge, a dial
  const safe = new THREE.Group();
  safe.position.copy(SAFE).sub(DESK);
  desk.add(safe);
  const steel = std('#3c4248', 0.45, 0.6);
  box(1.0, 1.3, 0.08, steel, safe, 0, 0.65, -0.46);
  box(0.08, 1.3, 1.0, steel, safe, -0.46, 0.65, 0);
  box(0.08, 1.3, 1.0, steel, safe, 0.46, 0.65, 0);
  box(1.0, 0.08, 1.0, steel, safe, 0, 0.04, 0);
  box(1.0, 0.08, 1.0, steel, safe, 0, 1.26, 0);
  box(0.84, 0.03, 0.84, steel, safe, 0, 0.62, 0); // the shelf the file lands on
  const safeDoor = new THREE.Group();
  safeDoor.position.set(0.5, 0.65, 0.5);
  safe.add(safeDoor);
  box(1.0, 1.3, 0.1, std('#4a5058', 0.4, 0.6), safeDoor, -0.5, 0, 0.05);
  const safeDial = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 32), std('#c8c0a0', 0.3, 0.7), safeDoor, -0.5, 0.15, 0.12);
  safeDial.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), std('#c8c0a0', 0.3, 0.7), safeDoor, -0.5, -0.15, 0.13).rotation.z = Math.PI / 2;
  safeDoor.rotation.y = -1.9; // open
  const lampLight = new THREE.PointLight('#ffcf8a', 0, 7, 1.7);
  lampLight.position.copy(DESK).add(V(-1.1, 1.75, 0.3));
  root.add(lampLight);
  const safeLight = new THREE.PointLight('#ffc888', 0, 4, 1.6);
  safeLight.position.copy(SAFE).add(V(-0.7, 1.7, 1.3));
  root.add(safeLight);
  // the desk lamp: a green banker's shade
  box(0.1, 0.5, 0.1, std('#b08a3a', 0.4, 0.6), desk, -1.1, 1.15, 0.0);
  const shade = mesh(new THREE.CylinderGeometry(0.1, 0.28, 0.18, 24, 1, true), std('#1e5a3a', 0.4, 0.2, { side: THREE.DoubleSide }), desk, -1.1, 1.45, 0.1);
  shade.rotation.x = 0.35;

  // particles: snow (scenes 2, 5, 7), dust in the court's beams
  const snow = new Snow(5000, 7);
  scene.add(snow.points);
  const motes = new Motes(1600, 8, COURT.clone().add(V(-5, 0.5, -3)), COURT.clone().add(V(5, 7, 3)));
  scene.add(motes.points);

  return {
    spots, cones, plates, judgeSpot, judgeCone, threads, knot, options, title: [t1, t2], blueFlags, redFlags, spread, mapLabels,
    hand, pieces, pawnsUp, wire, handset, valleyMarks: { blue, red, labels: vLabels }, rings, order, stamp, stampMark, file, safeDoor, safeDial,
    snow, motes, lampLight, safeLight, wardLight, mapLamp, chessLamp,
  };
}
