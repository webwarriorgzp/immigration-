// "1962: मुक़दमा" (the trial): who lost the 1962 war? Three accused, one witness (Brig. J.P. Dalvi, "Himalayan
// Blunder"), and the viewer as judge. Ten scenes, one per paragraph of script.txt, about 3 minutes.
// The machinery (Shot, join, the camera helpers, frame()'s motion blur and dissolves, the grade) is the kit's starter;
// the places are world.ts, the light looks.ts. Nobody real is drawn: docks, plates, maps, objects, a silhouette.
//
// Times: every shot starts and ends on a word (s(i) / e(i), the i-th word of words.json, which holds one entry per
// word of script.txt in order). A new take keeps the indices (words.py is matched to the script), so the film moves
// with it. The table of indices is printed by `python3 scripts/wordlist.py`.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Sky } from '../../engine/sky';
import { clamp01, easeFlight, easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, easeSnap, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import {
  BENCH, buildWorld, CHESS, COURT, DESK, DOCKS, FILE, FRONT, KNOT, label, MAP, MAP_TOP, mapH, PHONE, RADIO, RIDGE, SAFE, SILHOUETTE, VALLEY, WARD, World,
} from './world';
import { CHESS_L, COURT_L, DESK_L, EnvKind, FRONT_L, LINE_L, Look, MAP_L, RIDGE_L, skyLight, TRIM, VALLEY_L, WARD_L } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 12 / 30; // a dissolve: 12 frames (a slower, documentary pace than mill's 9; to be matched to the reference)
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  lookAt?: (t: number) => Look; // a look that changes over the shot (the wire flight: ward -> night -> snow)
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  hand?: number;
  focus?: (t: number) => number;
  part?: (t: number) => Shot;
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null;
}

// ---------------------------------------------------------------- joins (the starter's, unchanged)
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k);
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, db.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`mukadma: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

// ---------------------------------------------------------------- camera helpers
function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}
function shake(c: Cam, t: number, t0: number, amp: number, decay = 5) {
  const a = t >= t0 ? amp * Math.exp(-(t - t0) * decay) : 0;
  c.pos.x += noise1(t * 26, 1) * a;
  c.pos.y += noise1(t * 26, 2) * a * 0.7;
  c.tgt.x += noise1(t * 22, 3) * a * 1.3;
  c.tgt.y += noise1(t * 22, 4) * a;
  return c;
}
/** a push from p0 to p1 aiming from g0 to g1 over [a, b], with a gimbal drift */
function push(a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, g0: THREE.Vector3, g1: THREE.Vector3, f0 = 45, f1 = f0, ease = easeInOutSine) {
  return (t: number): Cam => {
    const k = ease(remap(t, a, b));
    return { pos: drift(p0.clone().lerp(p1, k), t), tgt: g0.clone().lerp(g1, k), fov: lerp(f0, f1, k) };
  };
}

// ---------------------------------------------------------------- the words
const WORDS = words as Word[];
const N_WORDS = 431;
if (WORDS.length !== N_WORDS) throw new Error(`mukadma: words.json has ${WORDS.length} words, the shots are written for ${N_WORDS} (one per script word)`);
/** the start and the end of the i-th word */
const s = (i: number) => WORDS[i].s;
const e = (i: number) => WORDS[i].e;
/** each scene's first word (paragraphs of script.txt) */
const P = [0, 33, 69, 119, 167, 222, 260, 305, 344, 394];
const END = WORDS[WORDS.length - 1].e + 1.2; // the last line, then the four choices hold a beat
export const DURATION = END;

// ---------------------------------------------------------------- spots used by several shots
const DOCK_EYE = (i: number) => DOCKS[i].clone().add(V(0, 1.2, 0));
const ab = (a: number, b: number, t: number) => smoothstep(a, b, t);

function shots(): Shot[] {
  const S: Shot[] = [];

  // ===================================================== SCENE 1: the hook (0 .. 13.5 s)
  S.push({
    id: '1a hook: 1962, 32 days, the dark court',
    a: 0, b: s(13), look: COURT_L, hand: 0.5,
    cam: push(0, s(13), COURT.clone().add(V(0.4, 1.1, 7.5)), COURT.clone().add(V(0.1, 1.4, 4.6)), COURT.clone().add(V(0, 2.6, -2)), COURT.clone().add(V(0, 2.4, -2.4)), 50, 46),
    act: (t, f) => {
      f.docks([0.0, 0.0, 0.0], [0, 0, 0], false); // round 9: the unlit "मेनन" plate peeked out under the captions for 6 s
      f.court.judge = 0.35;
      f.showText('hook1962', ab(0.1, 0.5, t) * (1 - ab(s(9) - 0.3, s(9), t)), COURT.clone().add(V(0, 3.0, -2.2)), easeOutBack(ab(0, 0.6, t)));
      f.showText('hook32', ab(s(3) - 0.2, s(3) + 0.2, t) * (1 - ab(s(9) - 0.3, s(9), t)), COURT.clone().add(V(0, 2.1, -2.2)), easeOutBack(ab(s(3) - 0.2, s(3) + 0.4, t)));
      f.showText('lost', ab(s(9) - 0.1, s(9) + 0.3, t), COURT.clone().add(V(0, 2.6, -2.2)), 1);
    },
  });
  const cam1b = push(s(13), s(27), COURT.clone().add(V(-3.2, 4.2, 4.2)), COURT.clone().add(V(-1.0, 3.4, 5.6)), COURT.clone().add(V(0, 1.2, -0.5)), COURT.clone().add(V(0, 1.6, -0.5)), 48, 50);
  // round 4: "60 साल बाद भी" hangs in the world 6 m in front of where the lens is on "60", a little above its line
  const c14 = cam1b(s(14));
  const YEARS_AT = c14.pos.clone().add(c14.tgt.clone().sub(c14.pos).normalize().multiplyScalar(6)).add(V(0.4, 0.9, 0));
  S.push({
    id: '1b who is responsible: over the docks',
    a: s(13), b: s(27), look: COURT_L, hand: 0.6,
    cam: cam1b,
    act: (t, f) => {
      f.docks([0.3, 0.3, 0.3]); // round 4: 0.12 left the hook's second shot near black
      f.court.judge = 0.6;
      f.showText('years', ab(s(14) - 0.15, s(14) + 0.25, t) * (1 - ab(s(24) - 0.5, s(24) - 0.2, t)), YEARS_AT, 0.85 * easeOutBack(ab(s(14) - 0.15, s(14) + 0.45, t)));
      f.showText('who', ab(s(24) - 0.2, s(24) + 0.3, t), COURT.clone().add(V(0, 3.6, -1.5)), easeOutBack(ab(s(24) - 0.2, s(24) + 0.5, t)));
    },
  });
  S.push({
    id: '1c three accused: the docks light one by one',
    a: s(27), b: s(33), look: COURT_L, hand: 0.4,
    cam: push(s(27), s(33) + 0.5, COURT.clone().add(V(0, 4.6, 15.5)), COURT.clone().add(V(0, 4.0, 13.5)), COURT.clone().add(V(0, 1.4, 0)), COURT.clone().add(V(0, 1.3, 0)), 46, 44), // round 1: at 7 m only one dock fit the 9x16 frame
    act: (t, f) => {
      f.docks([ab(s(28), s(28) + 0.12, t), ab(s(29), s(29) + 0.12, t), ab(s(30), s(30) + 0.12, t)]);
      f.court.judge = 0.3;
    },
  });
  joinAt(S, '1b', s(27), 1.1);

  // ===================================================== SCENE 2: the witness (14.2 .. 29.0 s)
  S.push({
    id: '2a the witness: across the snow to the lone figure',
    a: s(33), b: s(54), look: RIDGE_L, dissolve: true, hand: 0.5,
    cam: push(s(33), s(54), RIDGE.clone().add(V(-6, 1.4, 14)), RIDGE.clone().add(V(-2.2, 2.4, 4.5)), SILHOUETTE.clone().add(V(0, 2.5, 0)), SILHOUETTE.clone().add(V(0, 3.4, 0)), 40, 38),
  });
  S.push({
    id: '2b Brig. J.P. Dalvi: low on the crest',
    a: s(54), b: s(63), look: RIDGE_L, hand: 0.4,
    cam: push(s(54), s(63), SILHOUETTE.clone().add(V(-2.6, 2.4, 3.6)), SILHOUETTE.clone().add(V(-2.0, 2.6, 2.9)), SILHOUETTE.clone().add(V(0, 4.0, 0)), SILHOUETTE.clone().add(V(0, 4.45, 0)), 42, 40), // round 7: tilts up as it pushes, the name stayed put and left the top
    act: (t, f) => f.showText('dalvi', ab(s(54), s(54) + 0.4, t), SILHOUETTE.clone().add(V(-0.3, 4.8, 0.6)), easeOutBack(ab(s(54), s(54) + 0.6, t))),
  });
  S.push({
    id: '2c the book: tilt up to its name',
    a: s(63), b: s(69), look: RIDGE_L, hand: 0.4,
    cam: push(s(63) - 0.6, s(69), SILHOUETTE.clone().add(V(-1.6, 2.2, 6.5)), SILHOUETTE.clone().add(V(-0.8, 3.0, 11)), SILHOUETTE.clone().add(V(0, 4.5, -2)), RIDGE.clone().add(V(0, 8.8, -14)), 42, 52),
    act: (t, f) => {
      f.title(ab(s(63) - 0.2, s(63) + 0.4, t), ab(s(66) - 0.2, s(66) + 0.4, t));
    },
  });
  joinAt(S, '2b', s(63), 1.2);

  // ===================================================== SCENE 3: accused 1, Nehru: the forward policy (29.8 .. 51.3 s)
  S.push({
    id: '3a accused 1: Nehru (the first dock)',
    a: s(69), b: s(73), look: COURT_L, dissolve: true, hand: 0.4, aperture: 2,
    cam: push(s(69), s(73), DOCK_EYE(0).add(V(0.6, 0.3, 4.2)), DOCK_EYE(0).add(V(0.2, -0.1, 2.6)), DOCKS[0].clone().add(V(0, 0.95, 0.6)), DOCKS[0].clone().add(V(0, 0.9, 0.65)), 40, 34),
    act: (t, f) => f.docks([1, 0.05, 0.05], [1, 0, 0]),
  });
  const MAPC = MAP.clone().add(V(0, MAP_TOP, 0));
  S.push({
    id: '3b the forward policy: blue posts advance',
    a: s(73), b: s(88), look: MAP_L, dissolve: true, hand: 0.4,
    cam: push(s(73), s(88), MAPC.clone().add(V(0, 7.5, 9.5)), MAPC.clone().add(V(0.5, 5.0, 7.0)), MAPC.clone().add(V(0, 0, 0.8)), MAPC.clone().add(V(0, 0, 0.2)), 46, 44),
    act: (t, f) => {
      f.mapLabels({ india: 1, china: ab(s(73), s(74), t), forward: ab(s(75), s(75) + 0.4, t) });
      f.blueFlags(t, s(83), s(87));
    },
  });
  S.push({
    id: '3c Delhi trusted China would not answer: the red crowd',
    a: s(88), b: s(104), look: MAP_L, hand: 0.5,
    cam: push(s(88), s(104), MAPC.clone().add(V(-4.8, 2.0, 4.0)), MAPC.clone().add(V(-3.2, 1.6, 3.0)), MAPC.clone().add(V(-0.5, 0.3, -0.6)), MAPC.clone().add(V(0.3, 0.3, -0.8)), 40, 40),
    act: (t, f) => {
      f.mapLabels({ india: 1, china: 1 });
      f.blueFlags(t, s(83), s(87));
      f.redFlags(ab(s(93), s(103), t));
    },
  });
  S.push({
    id: '3d too small to hold, fine on a map: down to the posts, then top-down',
    a: s(104), b: s(119), look: MAP_L, hand: 0.5, aperture: 1.5,
    cam: (t) => {
      const k = easeInOutCubic(remap(t, s(112), s(118)));
      const near = { pos: MAPC.clone().add(V(-1.1, 0.42, 1.6)), tgt: MAPC.clone().add(V(-1.6, 0.35, -0.4)) };
      const top = { pos: MAPC.clone().add(V(0, 9.5, 0.6)), tgt: MAPC.clone().add(V(0, 0, 0.2)) };
      const dolly = easeInOutSine(remap(t, s(104), s(112)));
      return { pos: drift(near.pos.clone().add(V(dolly * 0.8, 0, 0)).lerp(top.pos, k), t), tgt: near.tgt.clone().add(V(dolly * 0.8, 0, 0)).lerp(top.tgt, k), fov: lerp(34, 50, k) };
    },
    act: (t, f) => {
      f.mapLabels({ india: 1, china: 1 });
      f.blueFlags(t, s(83), s(87));
      f.redFlags(1);
    },
  });
  joinAt(S, '3c', s(104), 1.2);

  // ===================================================== SCENE 4: accused 2, Menon: the board moved from above (52.1 .. 71.6 s)
  S.push({
    id: '4a accused 2: Menon (the second dock)',
    a: s(119), b: s(123), look: COURT_L, dissolve: true, hand: 0.4, aperture: 2,
    cam: push(s(119), s(123), DOCK_EYE(1).add(V(-0.5, 0.3, 4.2)), DOCK_EYE(1).add(V(-0.1, -0.1, 2.6)), DOCKS[1].clone().add(V(0, 0.95, 0.6)), DOCKS[1].clone().add(V(0, 0.9, 0.65)), 40, 34),
    act: (t, f) => f.docks([0.05, 1, 0.05], [0, 1, 0]),
  });
  const BOARD = CHESS.clone().add(V(0, 1.06, 0));
  S.push({
    id: '4b open conflict: the board, the hand comes down',
    a: s(123), b: s(134), look: CHESS_L, dissolve: true, hand: 0.5, aperture: 1.2,
    cam: (t) => {
      const k = easeInOutSine(remap(t, s(123), s(134)));
      const ang = lerp(-0.5, -0.1, k);
      return { pos: drift(BOARD.clone().add(V(Math.sin(ang) * 3.4, lerp(2.4, 1.8, k), Math.cos(ang) * 3.4)), t), tgt: BOARD.clone().add(V(0, 0.2, 0)), fov: 42 };
    },
    act: (t, f) => f.hand(t, [{ t0: s(131), piece: -1 }]),
  });
  S.push({
    id: '4c the experienced set aside, favourites forward',
    a: s(134), b: s(148), look: CHESS_L, hand: 0.6, aperture: 1.6,
    cam: push(s(134), s(148), BOARD.clone().add(V(1.6, 0.9, 2.2)), BOARD.clone().add(V(0.9, 0.7, 1.8)), BOARD.clone().add(V(-0.3, 0.2, -0.3)), BOARD.clone().add(V(-0.2, 0.15, -0.2)), 40, 38),
    act: (t, f) => f.hand(t, [{ t0: s(131), piece: -1 }, { t0: s(136), piece: 0 }, { t0: s(140) + 0.4, piece: 1 }, { t0: s(144), piece: 3 }]),
  });
  S.push({
    id: '4d the budget elsewhere, the old rifles: low across the pawns',
    a: s(148), b: s(167), look: CHESS_L, hand: 0.5, aperture: 2.2,
    cam: push(s(148), s(167), BOARD.clone().add(V(-1.5, 0.95, 2.5)), BOARD.clone().add(V(-0.9, 0.72, 2.05)), BOARD.clone().add(V(0.2, 0.1, 0.4)), BOARD.clone().add(V(0.4, 0.1, 0.1)), 36, 32),
    act: (t, f) => f.hand(t, [{ t0: s(131), piece: -1 }, { t0: s(136), piece: 0 }, { t0: s(140) + 0.4, piece: 1 }, { t0: s(144), piece: 3 }, { t0: s(152), piece: 2 }]),
  });
  joinAt(S, '4c', s(148), 1.1);

  // ===================================================== SCENE 5: accused 3, the generals: the bed and the wire (72.3 .. 93.2 s)
  S.push({
    id: '5a accused 3: the generals (the third dock), orbit',
    a: s(167), b: s(187), look: COURT_L, dissolve: true, hand: 0.5, aperture: 1.5,
    cam: (t) => {
      const k = easeInOutSine(remap(t, s(167), s(187)));
      const ang = lerp(0.55, -0.25, k);
      const r = lerp(4.2, 3.0, k);
      return { pos: drift(DOCKS[2].clone().add(V(Math.sin(ang) * r, 1.9, Math.cos(ang) * r)), t), tgt: DOCKS[2].clone().add(V(0, 1.0, 0.3)), fov: 40 };
    },
    act: (t, f) => {
      f.docks([0.05, 0.05, 1], [0, 0, 1]);
      f.showText('notready', ab(s(179) - 0.1, s(179) + 0.3, t) * (1 - ab(s(185), s(186), t)), DOCKS[2].clone().add(V(0, 2.9, -0.4)), easeOutBack(ab(s(179) - 0.1, s(179) + 0.5, t)));
    },
  });
  const BED = WARD.clone().add(V(-0.2, 0.8, -0.9));
  S.push({
    id: '5b a commander with no mountain experience: the empty ward',
    a: s(187), b: s(207), look: WARD_L, dissolve: true, hand: 0.4,
    cam: push(s(187), s(207), WARD.clone().add(V(2.6, 1.7, 3.4)), WARD.clone().add(V(1.9, 1.35, 2.2)), BED.clone().add(V(0.4, 0, 0)), BED.clone().add(V(0.7, 0, 0.3)), 44, 42),
  });
  S.push({
    id: '5c ill, back in Delhi, orders from the bed: the phone rings',
    a: s(207), b: s(214), look: WARD_L, hand: 0.6, aperture: 2,
    cam: push(s(207), s(214), PHONE.clone().add(V(0.9, 0.45, 1.1)), PHONE.clone().add(V(0.45, 0.3, 0.6)), PHONE.clone().add(V(0, 0.08, 0)), PHONE.clone().add(V(-0.05, 0.06, -0.05)), 40, 36),
    act: (t, f) => f.ring(t, s(211), s(214)),
  });
  // the flight: along the wire, out of the window, over the poles to the snow front
  const flightA = s(214);
  const flightB = s(221) + 0.6;
  S.push({
    id: '5d the wire: out of the window, all the way to the front',
    a: s(214), b: s(222), look: WARD_L, hand: 0.3, shutterMax: 0.5,
    cam: (t) => {
      const curve = (globalThis as { __wire?: THREE.CatmullRomCurve3 }).__wire!;
      const u = easeFlight(remap(t, flightA, flightB));
      const uu = Math.min(0.985, 0.002 + u * 0.983);
      const p = curve.getPointAt(uu);
      const q = curve.getPointAt(Math.min(1, uu + 0.025));
      const side = lerp(0.35, 1.4, smoothstep(0, 0.15, u));
      const up = lerp(0.25, 1.1, smoothstep(0, 0.15, u));
      const pos = p.clone().add(V(side, up, 0.4 + 0.6 * smoothstep(0, 0.15, u)));
      return { pos, tgt: q.clone().lerp(FRONT.clone().add(V(0, 0.8, 0)), smoothstep(0.75, 1, u)), fov: lerp(46, 40, u) };
    },
    lookAt: (t) => {
      const k = smoothstep(flightA + 0.6, flightB - 0.8, t);
      return blendObj(blendObj(WARD_L, LINE_L, clamp01(k * 2)), FRONT_L, clamp01(k * 2 - 1)) as Look;
    },
    act: (t, f) => f.ring(t, s(211), s(214)),
  });

  // ===================================================== SCENE 6: the witness speaks: Namka Chu (93.9 .. 109.2 s)
  S.push({
    id: '6a the valley in section: ours low by the river, theirs above',
    a: s(222), b: s(242), look: VALLEY_L, dissolve: true, hand: 0.4,
    cam: push(s(222), s(242), VALLEY.clone().add(V(0, 3.0, 13.5)), VALLEY.clone().add(V(0.2, 2.7, 11.2)), VALLEY.clone().add(V(0, 2.4, -2)), VALLEY.clone().add(V(0, 2.3, -2)), 48, 48), // round 3: framed so the floor sits above the captions
    act: (t, f) => f.valley(ab(s(234), s(238), t), ab(s(240), s(241) + 0.3, t)),
  });
  S.push({
    id: '6b again and again, "this post cannot be held": the radio',
    a: s(242), b: s(258), look: VALLEY_L, hand: 0.6, aperture: 1.4,
    cam: push(s(242), s(258), RADIO.clone().add(V(1.6, 0.9, 2.6)), RADIO.clone().add(V(1.0, 0.75, 1.9)), RADIO.clone().add(V(-0.6, 0.6, -2)), RADIO.clone().add(V(-0.3, 0.45, -1)), 42, 40),
    act: (t, f) => f.valley(1, 1),
  });
  S.push({
    id: '6c "aage badho": the order, snap in',
    a: s(258), b: s(260), look: VALLEY_L, hand: 0.8, shutterMax: 0.4,
    cam: (t) => {
      const k = easeSnap(remap(t, s(258) - 0.05, s(258) + 0.25));
      return shake({ pos: RADIO.clone().add(V(0.5, 0.9, 3.4)), tgt: RADIO.clone().add(V(-0.1, 0.9, 0)), fov: lerp(52, 40, k) }, t, s(258), 0.03); // round 1: fov 30 at 2.4 m cropped the order
    },
    act: (t, f) => {
      f.valley(1, 1);
      f.order(t, s(258));
    },
  });

  // ===================================================== SCENE 7: that morning: 20 October (110.0 .. 127.4 s)
  S.push({
    id: '7a 20 October 1962: the red comes over the line',
    a: s(260), b: s(269), look: MAP_L, dissolve: true, hand: 0.5,
    cam: (t) => shake(push(s(260), s(269), MAPC.clone().add(V(0, 8.5, 6.5)), MAPC.clone().add(V(0, 7.2, 5.6)), MAPC.clone().add(V(0, 0, -0.6)), MAPC.clone().add(V(0, 0, -0.2)), 46, 46)(t), t, s(266), 0.06, 3),
    act: (t, f) => {
      f.mapLabels({ india: 1, china: 1, oct: ab(s(260), s(260) + 0.4, t) });
      f.blueFlags(t, -10, -9);
      f.redFlags(1);
      f.spread(lerp(-4.5, -0.6, easeOutCubic(remap(t, s(266), s(268) + 0.4))), 1);
    },
  });
  S.push({
    id: '7b the brigade breaks within hours: Namka Chu',
    a: s(269), b: s(284), look: MAP_L, hand: 0.6, aperture: 1.2,
    cam: push(s(269), s(284), MAPC.clone().add(V(-1.4, 1.7, 2.6)), MAPC.clone().add(V(-2.4, 1.3, 2.2)), MAPC.clone().add(V(-3.2, 0.3, 0.3)), MAPC.clone().add(V(-3.4, 0.3, 0.5)), 40, 38),
    act: (t, f) => {
      f.mapLabels({ india: 1, china: 1, namka: ab(s(269), s(270), t) });
      f.blueFlags(t, -10, -9, ab(s(276), s(277) + 0.3, t));
      f.redFlags(1);
      f.spread(lerp(-0.6, 1.0, easeInOutSine(remap(t, s(272), s(282)))), 1);
    },
  });
  S.push({
    id: '7c to the edge of the Assam plains, then it stops',
    a: s(284), b: s(305), look: MAP_L, hand: 0.4,
    cam: push(s(284), s(305), MAPC.clone().add(V(0.6, 5.0, 7.6)), MAPC.clone().add(V(0.2, 8.4, 7.2)), MAPC.clone().add(V(0.4, 0, 1.2)), MAPC.clone().add(V(0, 0, 0.8)), 44, 48),
    act: (t, f) => {
      f.mapLabels({ india: 1, china: 1, assam: ab(s(288), s(288) + 0.4, t), stop: ab(s(300), s(300) + 0.4, t) });
      f.blueFlags(t, -10, -9, 1);
      f.redFlags(1);
      const k = easeOutCubic(remap(t, s(284), s(296)));
      f.spread(lerp(1.0, 3.0, k), 1, ab(s(297), s(297) + 0.5, t));
    },
  });
  joinAt(S, '7b', s(284), 1.3, 1.5);

  // ===================================================== SCENE 8: who gave the verdict? (128.2 .. 144.8 s)
  S.push({
    id: '8a after the war: two docks go dark (resignations)',
    a: s(305), b: s(319), look: COURT_L, dissolve: true, hand: 0.4,
    cam: push(s(305), s(319), COURT.clone().add(V(2.6, 3.4, 11.5)), COURT.clone().add(V(2.0, 3.0, 9.8)), COURT.clone().add(V(0.8, 1.2, 0)), COURT.clone().add(V(1.4, 1.1, 0)), 44, 42),
    act: (t, f) => {
      f.docks([0.15, 1 - ab(s(317), s(317) + 0.15, t) * 0.92, 1 - ab(s(317) + 0.25, s(317) + 0.4, t) * 0.92]);
      f.showText('resigned', ab(s(317), s(317) + 0.4, t), COURT.clone().add(V(1.45, 2.85, -0.2)), easeOutBack(ab(s(317), s(317) + 0.6, t)));
    },
  });
  const FC = FILE.clone();
  S.push({
    id: '8b a report: the Henderson Brooks file',
    a: s(319), b: s(332), look: DESK_L, dissolve: true, hand: 0.4, aperture: 2.5,
    cam: push(s(319), s(332), FC.clone().add(V(0.9, 1.2, 1.6)), FC.clone().add(V(0.45, 1.1, 1.1)), FC.clone().add(V(0, 0, -0.05)), FC.clone().add(V(0, 0, -0.1)), 40, 38), // round 5: the cover's name ran out of frame
    act: (t, f) => f.desk(t, 1e9, 1e9),
  });
  S.push({
    id: '8c never made public: stamped, locked away',
    a: s(332), b: s(344), look: DESK_L, hand: 0.5, aperture: 1.2,
    cam: (t) => {
      const k = easeInOutCubic(remap(t, s(340) - 0.3, s(341) + 0.2)); // round 5: the stamp held 0.8 s, now about 1.6 s
      const a1 = { pos: FC.clone().add(V(0.15, 1.75, 1.15)), tgt: FC.clone().add(V(0, 0, 0.08)) }; // round 5: the whole stamp in frame
      const a2 = { pos: SAFE.clone().add(V(-0.9, 1.4, 2.2)), tgt: SAFE.clone().add(V(-0.1, 0.65, 0.2)) };
      const c = { pos: drift(a1.pos.clone().lerp(a2.pos, k), t), tgt: a1.tgt.clone().lerp(a2.tgt, k), fov: lerp(40, 42, k) };
      return shake(c, t, s(335) + 0.25, 0.012, 8);
    },
    act: (t, f) => f.desk(t, s(335), s(340)),
  });
  joinAt(S, '8b', s(332), 1.0);

  // ===================================================== SCENE 9: the real culprit: the knot (145.6 .. 163.8 s)
  S.push({
    id: '9a Dalvi verdict: no one man (the court, all three lit)',
    a: s(344), b: s(358), look: COURT_L, dissolve: true, hand: 0.4,
    cam: push(s(344), s(358), COURT.clone().add(V(0, 4.8, 15.5)), COURT.clone().add(V(0, 4.2, 13.0)), COURT.clone().add(V(0, 1.6, 0)), COURT.clone().add(V(0, 1.8, 0)), 48, 46),
    act: (t, f) => {
      f.docks([1, 1, 1]);
      f.court.judge = 0.6;
      f.threads(0, 0, 0, 0);
    },
  });
  S.push({
    id: '9b the leaders, the minister, the generals: a thread from each',
    a: s(358), b: s(382), look: COURT_L, hand: 0.5,
    cam: push(s(358), s(382), COURT.clone().add(V(-3.6, 2.2, 5.6)), COURT.clone().add(V(2.4, 2.6, 6.0)), COURT.clone().add(V(-1.2, 1.9, 0.6)), COURT.clone().add(V(0.8, 2.3, 1.0)), 44, 44),
    act: (t, f) => {
      f.docks([1, 1, 1], [ab(s(358), s(358) + 0.3, t) * (1 - ab(s(367), s(367) + 0.3, t)), ab(s(367), s(367) + 0.3, t) * (1 - ab(s(373), s(373) + 0.3, t)), ab(s(373), s(373) + 0.3, t)]);
      f.court.judge = 0.6;
      f.threads(ab(s(358), s(366), t), ab(s(367), s(372), t), ab(s(374), s(381), t), 0);
    },
  });
  S.push({
    id: '9c the whole system: the knot',
    a: s(382), b: s(394), look: COURT_L, hand: 0.4,
    cam: push(s(382), s(394), KNOT.clone().add(V(0.8, 0.0, 3.4)), KNOT.clone().add(V(0.3, -0.1, 2.0)), KNOT.clone().add(V(0, -0.2, 0)), KNOT.clone(), 44, 40),
    act: (t, f) => {
      f.docks([1, 1, 1]);
      f.court.judge = 0.6;
      f.threads(1, 1, 1, ab(s(388), s(390), t));
      f.showText('system', ab(s(390), s(390) + 0.4, t), KNOT.clone().add(V(0, 0.4, 0.35)), easeOutBack(ab(s(390), s(390) + 0.6, t)));
    },
  });
  joinAt(S, '9b', s(382), 1.1);

  // ===================================================== SCENE 10: your verdict (164.6 .. end)
  S.push({
    id: '10a other historians: the empty court, the judge chair lit',
    a: s(394), b: s(415), look: COURT_L, dissolve: true, hand: 0.4,
    cam: push(s(394), s(415), COURT.clone().add(V(-1.2, 1.5, 8.5)), COURT.clone().add(V(0, 2.3, 3.6)), BENCH.clone().add(V(0, 2.2, 0)), BENCH.clone().add(V(0, 2.6, -1)), 46, 46),
    act: (t, f) => {
      f.docks([0.25, 0.25, 0.25]);
      f.court.judge = 1;
      // round 8: the knot loosens and the threads draw back on "दूसरी तरफ़ कई इतिहासकार कहते हैं"; they used to hang across
      // the frame for the whole other view, and the shot is meant to be the empty court
      const k = ab(s(394), s(400), t), u = 1 - k;
      f.threads(u, u, u, 1 - ab(s(394), s(397), t), 0.35 + 0.65 * u);
    },
  });
  S.push({
    id: '10b now the verdict is yours: four choices',
    a: s(415), b: END, look: COURT_L, hand: 0.3,
    cam: push(s(415), s(425), COURT.clone().add(V(0, 2.4, 3.6)), COURT.clone().add(V(0, 2.5, 4.4)), COURT.clone().add(V(0, 2.5, -2.4)), COURT.clone().add(V(0, 2.45, -2.4)), 46, 50),
    act: (t, f) => {
      f.docks([0.2, 0.2, 0.2]);
      f.court.judge = 1;
      f.threads(0, 0, 0, 0); // round 1: the knot sat in front of the lens and hid the choices
      f.options([s(420), s(421), s(422), s(424)], t, s(426));
    },
  });
  joinAt(S, '10a', s(415), 1.0);
  return S;
}

function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y)) o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ---------------------------------------------------------------- the film
export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  court = { judge: 0 };
  private texts: Record<string, THREE.Mesh> = {};
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.env = skyLight(this.core.renderer);
    const sc = this.scene;
    sc.fog = this.fog;
    sc.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 160;
    this.world = buildWorld(sc);
    (globalThis as { __wire?: unknown }).__wire = this.world.wire.userData.curve;
    // floating words (in the world, lit by it): the hook's numbers, the questions, the verdicts
    const T: [string, string, number, string, string[]?][] = [
      ['hook1962', '1962', 1.8, '#fff2dc'], // round 9: 1.3 left the first frame mostly black
      ['hook32', '32 दिन', 0.7, '#ffcf8a'],
      ['lost', 'युद्ध हार गया', 0.72, '#ffb4a4'], // round 9: to sit with the bigger 1962
      ['who', 'ज़िम्मेदार कौन?', 0.6, '#fff2dc'],
      ['years', '60 साल बाद भी', 0.55, '#ffcf8a'], // round 4: 6-10 s of the hook had nothing to read
      ['dalvi', 'ब्रिगेडियर जे.पी. दलवी', 0.72, '#fff2dc', ['ब्रिगेडियर', 'जे.पी. दलवी']], // round 4: two lines, it was cut off
      ['notready', 'सेना तैयार नहीं', 0.4, '#ffd2c8'],
      ['resigned', 'इस्तीफ़ा', 0.45, '#ffd2c8'],
      ['system', 'पूरी व्यवस्था', 0.4, '#fff2dc', ['पूरी', 'व्यवस्था']], // round 5: two lines, it ran off the frame
    ];
    for (const [k, txt, h, c, lines] of T) {
      const m = label(txt, { h, color: c, stroke: '#120c0a', emissive: 0.9, lines });
      (m.material as THREE.MeshStandardMaterial).transparent = true;
      m.castShadow = false;
      m.visible = false;
      m.layers.set(1);
      sc.add(m);
      this.texts[k] = m;
    }
    this.shots = shots();
    this.core.collect(sc);
  }

  // ---------------- what the shots move
  /** the dock spots (0..1 each); plate glow per dock */
  docks(k: [number, number, number], glow: [number, number, number] = [0, 0, 0], plates = true) {
    const w = this.world;
    k.forEach((v, i) => {
      w.plates[i].visible = plates;
      w.spots[i].intensity = 90 * v;
      (w.cones[i].material as THREE.ShaderMaterial).uniforms.uI.value = v;
      w.plates[i].emissiveIntensity = 0.05 + 0.5 * glow[i];
    });
  }
  showText(key: string, a: number, p: THREE.Vector3, sc = 1) {
    const m = this.texts[key];
    if (a <= 0.001) return;
    m.visible = true;
    m.position.copy(p);
    m.quaternion.copy(this.core.camera.quaternion); // always facing the lens
    m.scale.setScalar(Math.max(0.001, sc));
    (m.material as THREE.MeshStandardMaterial).opacity = clamp01(a);
  }
  title(a: number, b: number) {
    const [t1, t2] = this.world.title;
    (t1.material as THREE.MeshStandardMaterial).opacity = a;
    (t2.material as THREE.MeshStandardMaterial).opacity = b;
    t1.scale.setScalar(lerp(0.9, 1, easeOutCubic(a)));
    t2.scale.setScalar(lerp(0.9, 1, easeOutCubic(b)));
  }
  mapLabels(on: Record<string, number>) {
    for (const [k, v] of Object.entries(on)) {
      const m = this.world.mapLabels[k];
      m.visible = v > 0.01;
      m.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(v))));
    }
  }
  /** blue posts: hidden before a0, then each walks from its start to the line between a0 and a1; `fall` topples them */
  blueFlags(t: number, a0: number, a1: number, fall = 0) {
    const L = this.world.blueFlags;
    L.forEach((f, i) => {
      const t0 = lerp(a0, a1, i / (L.length - 1));
      const k = easeOutCubic(remap(t, t0, t0 + 0.7));
      f.visible = t >= t0;
      const p = (f.userData.from as THREE.Vector3).clone().lerp(f.userData.to as THREE.Vector3, k);
      f.position.set(p.x, MAP_TOP + mapH(p.x, p.z), p.z);
      const fk = clamp01(fall * 1.6 - (i % 4) * 0.15);
      f.rotation.z = (i % 2 ? 1 : -1) * fk * 1.45;
      f.scale.setScalar(1.25 * (1 - 0.3 * fk));
    });
  }
  redFlags(k: number) {
    for (const f of this.world.redFlags) {
      const a = clamp01((k - (f.userData.k as number) * 0.85) / 0.15);
      f.visible = a > 0;
      const p = f.userData.at as THREE.Vector3;
      f.position.set(p.x, MAP_TOP + mapH(p.x, p.z) + (1 - easeOutBack(a)) * 0.3, p.z);
      f.scale.setScalar(1.25 * Math.max(0.001, easeOutBack(a)));
    }
  }
  spread(front: number, i: number, stop = 0) {
    const u = this.world.spread.uniforms;
    u.uFront.value = front;
    u.uI.value = i * (1 - 0.25 * stop);
  }
  /** the hand: each move comes down over a piece, takes it up and off the board (pieces 0..2 = the white knight,
   *  bishop, rook; 3 = it pushes the pawns forward); piece -1 only hovers */
  hand(t: number, moves: { t0: number; piece: number }[]) {
    const w = this.world;
    const H = w.hand;
    const rest = CHESS.clone().add(V(0.4, 4.5, -0.6));
    let pos = CHESS.clone().add(V(0, 7, 0));
    for (const p of w.pieces) {
      p.position.copy(p.userData.home as THREE.Vector3);
      p.visible = true;
    }
    for (const p of w.pawnsUp) p.position.copy(p.userData.home as THREE.Vector3);
    for (const m of moves) {
      if (t < m.t0) break;
      const u = t - m.t0;
      if (m.piece < 0) {
        pos = rest.clone().lerp(CHESS.clone().add(V(0.2, 2.2, -0.2)), easeOutCubic(clamp01(u / 0.9)));
        continue;
      }
      if (m.piece === 3) {
        // a sweep across the pawns: they slide back to fill the gaps on the back rank (favourites forward)
        const k = easeInOutCubic(clamp01(u / 1.4));
        const x = lerp(-1.3, 1.3, k);
        pos = CHESS.clone().add(V(x, 1.28 + 0.15 * Math.sin(k * Math.PI), 0.9));
        for (const p of w.pawnsUp) {
          const hk = smoothstep(-0.2, 0.2, x - (p.userData.home as THREE.Vector3).x);
          p.position.copy((p.userData.home as THREE.Vector3).clone().lerp(p.userData.to as THREE.Vector3, hk));
        }
        continue;
      }
      const piece = w.pieces[m.piece];
      const home = (piece.userData.home as THREE.Vector3).clone().add(CHESS);
      const over = home.clone().add(V(0, 0.9, 0));
      const away = CHESS.clone().add(V(-2.6 + m.piece * 0.3, 3.5, -1.5));
      let hp: THREE.Vector3;
      let carry = 0;
      if (u < 0.6) hp = pos.clone().lerp(over, easeInOutCubic(u / 0.6));
      else if (u < 0.9) hp = over.clone().lerp(home.clone().add(V(0, 0.62, 0)), easeInOutCubic((u - 0.6) / 0.3));
      else if (u < 1.2) {
        hp = home.clone().add(V(0, 0.62 + (u - 0.9) * 1.2, 0));
        carry = 1;
      } else {
        hp = home.clone().add(V(0, 0.98, 0)).lerp(away, easeInOutCubic(clamp01((u - 1.2) / 0.8)));
        carry = 1;
      }
      pos = hp;
      if (carry) piece.position.copy(hp.clone().sub(CHESS).add(V(0, -0.62, 0)));
      if (u > 2.0) piece.visible = false;
    }
    H.position.copy(pos);
    H.rotation.set(0.12 * Math.sin(t * 1.3), 0, 0.05 * Math.sin(t * 0.9));
  }
  ring(t: number, a: number, b: number) {
    const h = this.world.handset;
    const on = t > a && t < b + 0.4 ? 1 : 0;
    h.position.y = 0.15 + on * Math.abs(Math.sin(t * 60)) * 0.012;
    h.rotation.z = on * Math.sin(t * 47) * 0.05;
  }
  valley(blue: number, red: number) {
    const { blue: B, red: R, labels: L } = this.world.valleyMarks;
    // round 6: the river's name is there from the start; "भारतीय सैनिक" comes with the blue pins, "चीनी सेना" with the red
    [1, smoothstep(0, 0.4, blue), smoothstep(0, 0.25, red)].forEach((a, i) => {
      L[i].visible = a > 0.01;
      L[i].scale.setScalar(Math.max(0.001, 0.85 + 0.15 * a));
      const m = L[i].material as THREE.Material;
      m.transparent = true;
      m.opacity = a;
    });
    B.forEach((p, i) => {
      const a = clamp01(blue * B.length - i);
      p.visible = a > 0;
      p.scale.setScalar(Math.max(0.001, easeOutBack(a)));
    });
    R.forEach((p, i) => {
      const a = clamp01(red * R.length - i * 0.9); // round 3: the old form showed pin 0 at red = 0
      p.visible = a > 0;
      p.scale.setScalar(Math.max(0.001, easeOutBack(a)));
    });
  }
  order(t: number, t0: number) {
    const w = this.world;
    const m = w.order.material as THREE.MeshStandardMaterial;
    const a = smoothstep(t0 - 0.05, t0 + 0.15, t);
    m.opacity = a;
    w.order.scale.setScalar(Math.max(0.001, easeOutBack(clamp01((t - t0 + 0.05) / 0.35))));
    w.order.quaternion.copy(this.core.camera.quaternion);
    w.rings.forEach((r, i) => {
      const u = (t - t0 - i * 0.25) / 1.1;
      const mm = r.material as THREE.MeshBasicMaterial;
      mm.opacity = u > 0 && u < 1 ? (1 - u) * 0.8 : 0;
      r.scale.setScalar(0.3 + Math.max(0, u) * 1.6);
      r.quaternion.copy(this.core.camera.quaternion);
    });
  }
  desk(t: number, stampAt: number, lockAt: number) {
    const w = this.world;
    // the stamp: hovering, then down on the file, then up and gone
    const up = FILE.clone().add(V(0, 1.2, 0.15));
    const down = FILE.clone().add(V(0, 0.03, 0.15));
    let k = 0;
    if (t > stampAt - 0.35 && t < stampAt) k = easeInOutCubic((t - stampAt + 0.35) / 0.35);
    else if (t >= stampAt && t < stampAt + 0.25) k = 1;
    else if (t >= stampAt + 0.25) k = 1 - easeInOutCubic(clamp01((t - stampAt - 0.25) / 0.4));
    w.stamp.position.copy(up.lerp(down, k));
    w.stamp.visible = t < stampAt + 0.8;
    w.stampMark.visible = t >= stampAt;
    w.stampMark.scale.setScalar(t >= stampAt ? lerp(1.15, 1, easeOutCubic(clamp01((t - stampAt) / 0.15))) : 1);
    // the file slides into the safe, the door swings shut, the dial spins
    const fk = easeInOutCubic(clamp01((t - lockAt) / 0.9));
    const fileHome = FILE.clone().sub(DESK);
    const inSafe = SAFE.clone().sub(DESK).add(V(0, 0.64, 0));
    const lift = Math.sin(fk * Math.PI) * 0.35;
    w.file.position.copy(fileHome.clone().lerp(inSafe, fk).add(V(0, lift, 0)));
    w.file.rotation.y = fk * 0.15;
    const dk = easeInOutCubic(clamp01((t - lockAt - 0.8) / 0.6));
    w.safeDoor.rotation.y = lerp(-1.9, 0, dk);
    w.safeDial.rotation.y = smoothstep(lockAt + 1.4, lockAt + 2.6, t) * 9;
  }
  threads(a: number, b: number, c: number, knot: number, dim = 1) {
    const w = this.world;
    [a, b, c].forEach((k, i) => {
      const g = w.threads[i].geometry as THREE.TubeGeometry;
      const total = g.index ? g.index.count : 0;
      const segs = 120;
      const per = total / segs;
      g.setDrawRange(0, Math.floor(Math.floor(segs * clamp01(k)) * per));
      (w.threads[i].material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 * dim + 0.2 * knot;
    });
    w.knot.scale.setScalar(Math.max(0.001, easeOutBack(knot)));
    w.knot.rotation.y = knot * 2.5;
  }
  options(times: number[], t: number, pulseAt: number) {
    this.world.options.forEach((g, i) => {
      const a = clamp01((t - times[i] + 0.1) / 0.35);
      g.visible = a > 0;
      g.scale.setScalar(Math.max(0.001, easeOutBack(a)) * (1 + 0.04 * Math.max(0, Math.sin((t - pulseAt) * 6)) * (t > pulseAt ? 1 : 0)));
    });
  }

  // ---------------- the frame
  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const sh = S[i];
      const inD = sh.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < sh.a - inD || t >= sh.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < sh.a + inD) w = remap(t, sh.a - inD, sh.a + inD);
      if (outD > 0 && t > sh.b - outD) w = Math.min(w, 1 - remap(t, sh.b - outD, sh.b + outD));
      if (w > 0.001) out.push([sh, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const sc = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    sc.environment = this.env[look.envKind];
    sc.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half, cy] = look.shadow;
    this.key.target.position.set(cx, cy, cz);
    this.key.position.set(cx, cy, cz).addScaledVector(look.keyDir, 70);
    const shc = this.key.shadow.camera;
    if (shc.right !== half) {
      shc.left = shc.bottom = -half;
      shc.right = shc.top = half;
      shc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    const w = this.world;
    // practicals from the look; a shot's act sets them after this
    this.docks([look.docks, look.docks, look.docks]);
    w.judgeSpot.intensity = 0;
    (w.judgeCone.material as THREE.ShaderMaterial).uniforms.uI.value = 0;
    w.mapLamp.intensity = 22 * look.mapLamp; // round 1: 140 blew the map out to white
    w.chessLamp.intensity = 9 * look.chessLamp; // round 1: 70 blew the board out
    w.wardLight.intensity = 6 * look.ward; // round 2: 16 blew out the phone and the pillow
    w.lampLight.intensity = 6 * look.desk; // round 5: 9 blew out the file's left half
    w.safeLight.intensity = 2.2 * look.desk;
    w.snow.points.visible = look.snow > 0;
    w.snow.mat.uniforms.uAmount.value = look.snow;
    w.snow.mat.uniforms.uCenter.value.copy(cam.pos).lerp(cam.tgt, 0.3);
    w.snow.mat.uniforms.uScale.value = this.core.H * 0.9;
    w.motes.points.visible = look.motes > 0;
    w.motes.mat.uniforms.uI.value = look.motes * 2.5;
    w.motes.mat.uniforms.uScale.value = this.core.H * 0.9;
    for (const m of Object.values(this.texts)) m.visible = false;
    for (const g of w.options) g.visible = false;
    this.court.judge = 0;
  }

  private applyCourt() {
    const w = this.world;
    w.judgeSpot.intensity = 70 * this.court.judge;
    (w.judgeCone.material as THREE.ShaderMaterial).uniforms.uI.value = this.court.judge;
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.setLook(p.look, cam);
    p.act?.(t, this);
    this.applyCourt();
    this.sky.mat.uniforms.uTime.value = t;
    this.world.snow.mat.uniforms.uTime.value = t;
    this.world.motes.mat.uniforms.uTime.value = t;
    this.scene.updateMatrixWorld();
    const look = p.look;
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(look.clear),
      ink: look.ink,
      inkFar: 60,
      bloom: look.bloom,
      bloomThreshold: look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }
  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.lookAt ? x.lookAt(t) : x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b.look, m.k) as Look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let k = 0; k < n; k++) this.renderShot(shot, n > 1 ? t + ((k + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const sh = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...(sh.lookAt ? sh.lookAt(t) : sh.look).grade, ...(sh.grade ? sh.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}
