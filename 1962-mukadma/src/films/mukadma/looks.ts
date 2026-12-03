// The light of "1962: मुक़दमा", one Look per place. The yours pile (PILES.md): a dark courtroom documentary. Deep
// shadow, warm tungsten pools on what matters, a cold blue for the mountains, India in blue and China in red on the
// maps, nothing saturated except the reds. No reference teardown yet (the three Shorts couldn't be downloaded here),
// so the grade is set by eye and the TRIM is 1 until their numbers exist.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { KEY_DIR, MOON_DIR } from './world';

export type EnvKind = 'night' | 'warm' | 'cool';
export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number, number]; // the key's shadow box: centre x, z, half size, and y of the centre
  sky: SkyLook;
  // the practicals, 0..1 (a shot's act can override after the look is set)
  docks: number; judge: number; mapLamp: number; chessLamp: number; ward: number; desk: number;
  snow: number; motes: number;
}

const NIGHT_SKY: SkyLook = { top: '#0a1230', horizon: '#2a3a6a', bottom: '#1a2240', clouds: 0.25, cloudCol: '#2a3460', stars: 1, moon: 1, bands: 0.2 };
const ROOM_SKY: SkyLook = { top: '#0b0807', horizon: '#0b0807', bottom: '#0b0807', clouds: 0, cloudCol: '#000000', stars: 0, moon: 0, bands: 0 };

const OFF = { docks: 0, judge: 0, mapLamp: 0, chessLamp: 0, ward: 0, desk: 0, snow: 0, motes: 0 };

/** the court: black panelling, only the spots (and a faint warm fill so the wood reads) */
export const COURT_L: Look = {
  ...OFF,
  hemiSky: '#3a2a22', hemiGround: '#0e0806', hemi: 0.22, envKind: 'warm', env: 0.12,
  key: 0.0, keyColor: '#ffe0b0', keyDir: KEY_DIR,
  fog: '#0b0706', fogDensity: 0.03, clear: '#0b0706', tint: [1, 0.96, 0.9],
  ink: 0.85, bloom: 0.55, bloomThreshold: 0.85,
  grade: { exposure: 1.05, lift: 0.035, gain: 1.0, sat: 0.95, contrast: 1.06, warm: 0.02, liftTint: [1.0, 0.9, 0.86] },
  shadow: [0, 0, 10, 0],
  sky: ROOM_SKY,
  docks: 1, judge: 0, motes: 1,
};
/** the ridge: moonlit snow, blue night, the title glowing warm over it */
export const RIDGE_L: Look = {
  ...OFF,
  hemiSky: '#6a7ad8', hemiGround: '#2a3050', hemi: 0.75, envKind: 'night', env: 0.8,
  key: 1.4, keyColor: '#b4c4ff', keyDir: MOON_DIR,
  fog: '#22305e', fogDensity: 0.012, clear: '#22305e', tint: [0.8, 0.84, 1.04],
  ink: 0.7, bloom: 0.6, bloomThreshold: 0.9,
  grade: { exposure: 1.0, lift: 0.06, gain: 0.95, sat: 1.05, contrast: 1.02, liftTint: [0.85, 0.88, 1.15] },
  shadow: [100, -6, 14, 2],
  sky: NIGHT_SKY,
  snow: 1,
};
/** the war room: a single lamp over the map table */
export const MAP_L: Look = {
  ...COURT_L,
  docks: 0, motes: 0, mapLamp: 1,
  hemi: 0.35, env: 0.18,
  fogDensity: 0.02,
  ink: 0.6,
  shadow: [200, 0, 8, 1],
};
export const CHESS_L: Look = { ...MAP_L, mapLamp: 0, chessLamp: 1, shadow: [300, 0, 3, 1], ink: 0.75 };
/** the Delhi ward: cold fluorescent white-green, a night sky outside the window */
export const WARD_L: Look = {
  ...OFF,
  hemiSky: '#c8dcd0', hemiGround: '#3a403a', hemi: 0.55, envKind: 'cool', env: 0.4,
  key: 0.35, keyColor: '#b4c4ff', keyDir: MOON_DIR,
  fog: '#141a24', fogDensity: 0.018, clear: '#141a24', tint: [0.95, 1, 0.98],
  ink: 0.8, bloom: 0.4, bloomThreshold: 0.95,
  grade: { exposure: 1.0, lift: 0.05, gain: 1.0, sat: 0.85, contrast: 1.04, liftTint: [0.9, 1.0, 1.0] },
  shadow: [400, -1, 6, 1],
  sky: NIGHT_SKY,
  ward: 1,
};
/** following the wire out into the night, towards the snow */
export const LINE_L: Look = { ...RIDGE_L, ward: 0.6, fogDensity: 0.01, shadow: [396, -60, 60, 2], snow: 0.6 };
export const FRONT_L: Look = { ...RIDGE_L, shadow: [394, -150, 10, 1], snow: 1 };
/** the valley section: cold dusk, the cut face lit from the front */
export const VALLEY_L: Look = {
  ...RIDGE_L,
  key: 1.6, keyDir: new THREE.Vector3(0.25, 0.7, 0.66).normalize(), keyColor: '#d8e0ff',
  hemi: 0.6, fogDensity: 0.008, snow: 0.35,
  shadow: [500, 0, 9, 2],
};
/** the desk: one warm lamp, deep brown dark */
export const DESK_L: Look = {
  ...COURT_L,
  docks: 0, motes: 0, desk: 1,
  hemi: 0.18, env: 0.15,
  shadow: [600, 0, 3, 1],
};

/** the film-wide trim: 1 until the reference is measured (STYLE.md) */
export const TRIM: Partial<Grade> = { exposure: 1, gamma: 1, lift: 1, contrast: 1, sat: 1 };

export function skyLight(renderer: THREE.WebGLRenderer) {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    night: env('#16204a', '#3a4880', '#1a1a2a', [[MOON_DIR, '#dfe6ff', 2.5, 3.0]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.8, 0.2), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 1.5]]),
    cool: env('#a8c0b8', '#dce8e0', '#3a4440', [[new THREE.Vector3(0, 1, 0), '#ffffff', 6, 2.5]]),
  };
}
