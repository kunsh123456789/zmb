// SECTOR 9: drowned neon district. Wet asphalt, brutalist towers, giant graphic signage.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, addBounds, ringSpawns } from './common.js';
import * as T from '../textures.js';

export function buildCity(renderer) {
  T.reseed(465);
  const B = new MapBuilder();
  const HALF = 30;

  const at = T.asphaltTex();
  const groundMat = new THREE.MeshStandardMaterial({ map: at.albedo, roughnessMap: at.rough, roughness: 1, metalness: 0.0, envMapIntensity: 1.3 });
  addGround(B, 180, groundMat);

  // road decals
  const decal = (tex, x, z, w, d, rot = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.01, z); m.receiveShadow = true; B.add(m);
  };
  const zebra = T.decalTex('zebra');
  decal(zebra, 0, 12, 8, 4); decal(zebra, 0, -14, 8, 4);
  decal(T.decalTex('arrow'), -7, 0, 2.2, 4.2); decal(T.decalTex('arrow'), 7, 0, 2.2, 4.2, Math.PI);
  decal(T.decalTex('number'), 0, 2, 8, 8);
  // lane lines
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4, emissive: 0x253000, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let z = -26; z < 26; z += 5) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.5), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(0, 0.012, z); B.add(l);
  }

  // ---------- buildings ring ----------
  const concrete = T.concreteTex('#6f7074');
  const facades = [T.facadeTex(['#ffd9a0', '#9fd6ff']), T.facadeTex(['#c8ff00', '#ffffff'], 0.25), T.facadeTex(['#ff2fd0', '#9fd6ff'], 0.3)];
  const facadeMats = facades.map((f) => new THREE.MeshStandardMaterial({ map: f.albedo, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.6, metalness: 0.2 }));
  const concMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.85, metalness: 0 });
  const building = (x, z, w, d, h, fi) => {
    const mat = facadeMats[fi % facadeMats.length];
    B.box(x, 0, z, w, h, d, mat, { uvScale: [16, 48], pcolor: '#2e2f33', cast: true });
  };
  // north / south / east / west rows
  let fi = 0;
  for (let x = -40; x < 42; x += 14) building(x + 6, -HALF - 9, 13, 14, 18 + Math.random() * 30, fi++);
  for (let x = -40; x < 42; x += 14) building(x + 6, HALF + 9, 13, 14, 16 + Math.random() * 26, fi++);
  for (let z = -26; z < 28; z += 14) building(-HALF - 9, z + 6, 14, 13, 18 + Math.random() * 30, fi++);
  for (let z = -26; z < 28; z += 14) building(HALF + 9, z + 6, 14, 13, 16 + Math.random() * 28, fi++);

  // sidewalks / curbs
  const curbMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#55575c'), roughness: 0.6 });
  for (const s of [-1, 1]) {
    B.box(0, 0, s * (HALF + 1), 70, 0.18, 2.4, curbMat, { collide: false, proxy: false, cast: false });
    B.box(s * (HALF + 1), 0, 0, 2.4, 0.18, 70, curbMat, { collide: false, proxy: false, cast: false });
  }

  // ---------- giant signage ----------
  const emiSign = (tex, x, y, z, w, h, rotY, intensity, pc) => {
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: intensity, roughness: 0.4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY; B.add(m);
    // proxy as thin box
    const sw = Math.abs(Math.sin(rotY)) > 0.5;
    const hw = sw ? 0.1 : w / 2, hd = sw ? w / 2 : 0.1;
    B.proxies.push({ min: [x - hw, y - h / 2, z - hd], max: [x + hw, y + h / 2, z + hd], color: new THREE.Color(pc), emissive: intensity * 0.8, refl: 0 });
    return m;
  };
  const north = -HALF - 1.95, south = HALF + 1.95;
  emiSign(T.signTex(['ESCAPE//'], { bg: '#c8ff00', fg: '#0b0b0c' }), -12, 12, north, 16, 8, 0, 1.6, '#c8ff00');
  emiSign(T.posterTex('cobalt'), 8, 14, north, 7, 14, 0, 1.8, '#2a2cff');
  emiSign(T.posterTex('white'), 20, 9, north, 6, 12, 0, 1.2, '#dddddd');
  emiSign(T.posterTex('escape'), -6, 9, south, 7, 14, Math.PI, 1.4, '#c8ff00');
  emiSign(T.signTex(['NULL', 'ZONE'], { bg: '#0b0b0c', fg: '#ff2fd0' }), 12, 13, south, 12, 10, Math.PI, 2.2, '#ff2fd0');
  emiSign(T.signTex(['465'], { bg: '#ecece6', fg: '#2a2cff', deco: false }), -HALF - 1.95, 10, -6, 12, 7, Math.PI / 2, 1.4, '#cccccc');
  emiSign(T.posterTex('black'), HALF + 1.95, 11, 8, 6, 12, -Math.PI / 2, 1.6, '#c8ff00');
  emiSign(T.signTex(['DO NOT', 'RETURN'], { bg: '#2a2cff', fg: '#ecece6' }), HALF + 1.95, 8, -14, 12, 7, -Math.PI / 2, 1.6, '#2a2cff');

  // ---------- overpass ----------
  const bridgeMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.8 });
  B.box(0, 7, -4, 64, 1.4, 7, bridgeMat, { collide: false, uvScale: 6 });
  B.box(0, 8.4, -0.65, 64, 1, 0.3, bridgeMat, { collide: false, proxy: false });
  B.box(0, 8.4, -7.35, 64, 1, 0.3, bridgeMat, { collide: false, proxy: false });
  for (const px of [-14, 14]) B.box(px, 0, -4, 1.6, 7, 4, bridgeMat, { uvScale: 4 });
  B.glow(0, 6.95, -0.6, 60, 0.08, 0.08, '#c8ff00', 2.2, { proxy: false });
  // hazard band on pillars
  const hz = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4 });
  for (const px of [-14, 14]) B.box(px, 1.2, -4, 1.65, 0.5, 4.05, hz, { collide: false, proxy: false });

  // ---------- vehicles ----------
  const carColors = [0xe8e8e2, 0x16161a, 0x2a2cff, 0x8b8d90];
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0.1, clearcoat: 1 });
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2) });
  const car = (x, z, rot, ci) => {
    const body = new THREE.MeshPhysicalMaterial({ color: carColors[ci % 4], roughness: 0.3, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1 });
    const sw = Math.abs(Math.sin(rot)) > 0.5;
    B.box(x, 0.3, z, sw ? 1.9 : 4.4, 0.85, sw ? 4.4 : 1.9, body, { radius: 0.2, pcolor: '#' + new THREE.Color(carColors[ci % 4]).getHexString() });
    B.colliders[B.colliders.length - 1].minY = 0;
    B.box(x, 1.1, z, sw ? 1.7 : 2.4, 0.6, sw ? 2.4 : 1.7, glass, { radius: 0.15, collide: false, proxy: false });
    const tx = sw ? 0 : 2.21, tz = sw ? 2.21 : 0;
    const s = Math.sin(rot) > 0.5 || Math.cos(rot) < -0.5 ? -1 : 1;
    B.box(x - tx * s, 0.75, z - tz * s, sw ? 1.5 : 0.04, 0.12, sw ? 0.04 : 1.5, tail, { collide: false, proxy: false, cast: false });
    const wm = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
    for (const [wx, wz] of [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12), wm);
      wh.rotation.x = Math.PI / 2;
      if (sw) { wh.position.set(x + wz, 0.34, z + wx); wh.rotation.set(0, 0, Math.PI / 2); } else wh.position.set(x + wx, 0.34, z + wz);
      B.add(wh);
    }
  };
  car(-8, 8, 0, 0); car(9, -11, Math.PI / 2, 1); car(-19, -12, Math.PI / 2, 2); car(18, 14, 0.0, 3); car(4, 20, 0, 1); car(-21, 18, Math.PI / 2, 0);
  // bus
  const busMat = new THREE.MeshPhysicalMaterial({ map: T.signTex(['SECTOR 9 TRANSIT'], { bg: '#ecece6', fg: '#2a2cff', w: 2048, h: 512 }), roughness: 0.35, metalness: 0.4, clearcoat: 0.8 });
  B.box(17, 0.4, -2, 3, 3, 11, busMat, { radius: 0.3, pcolor: '#dddddd' });

  // jersey barriers
  const jMat = new THREE.MeshStandardMaterial({ map: T.crateTex('white'), roughness: 0.7 });
  for (const [x, z, r] of [[-3, -18, 0], [0, -18, 0], [-24, 2, Math.PI / 2], [-24, 5, Math.PI / 2], [6, 7, 0.0], [24, -20, 0], [-10, -24, 0]]) {
    B.box(x, 0, z, 2.6, 1, 0.7, jMat, { rot: r });
  }
  // dumpsters & crates
  const dumpMat = new THREE.MeshStandardMaterial({ color: 0x1d4a2a, roughness: 0.5, metalness: 0.5 });
  B.box(-26, 0, -22, 3, 1.6, 1.8, dumpMat, {});
  B.box(26, 0, 24, 1.8, 1.6, 3, dumpMat, {});
  const cr = new THREE.MeshStandardMaterial({ map: T.crateTex('lime'), roughness: 0.5 });
  B.box(-14, 0, 16, 1.4, 1.4, 1.4, cr, {}); B.box(-12.6, 0, 16.3, 1.2, 1.2, 1.2, cr, {});

  // ---------- streetlights + neon ----------
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.4, metalness: 0.8 });
  for (const [x, z] of [[-11, -11], [11, 11], [-11, 21], [22, -9]]) {
    B.box(x, 0, z, 0.25, 7.5, 0.25, poleMat, {});
    B.box(x + 0.9, 7.3, z, 2, 0.25, 0.5, poleMat, { collide: false, proxy: false });
    B.glow(x + 1.5, 7.22, z, 0.8, 0.06, 0.35, '#dfeaff', 10, { proxy: false });
    B.pointLight(0xcfe0ff, 110, 22, x + 1.5, 7, z, { shadow: x === -11 && z === -11 });
  }
  B.pointLight(0xff2fd0, 70, 20, 12, 9, south - 2, { rtScale: 1.3 });
  B.pointLight(0xc8ff00, 70, 20, -12, 9, north + 2, { rtScale: 1.3 });
  B.pointLight(0x2a2cff, 60, 18, 8, 12, north + 2, {});
  const flicker = B.pointLight(0xff9a3a, 40, 14, -HALF + 2, 4, 14, {});

  addBounds(B, HALF);

  const sky = { top: '#0c0d1c', horizon: '#3a2c52', bottom: '#0d0d14' };
  B.add(skyDome(sky.top, sky.horizon, sky.bottom));
  const sun = addSun(B, 0x8a8fd8, 0.4, new THREE.Vector3(0.3, -1, 0.5).normalize(), 40);
  const env = buildEnv(renderer, sky.top, sky.horizon, '#08080c', [
    { x: -12, y: 10, z: -30, w: 16, h: 8, color: '#c8ff00', i: 2 },
    { x: 12, y: 12, z: 30, w: 12, h: 10, color: '#ff2fd0', i: 2 },
    { x: 30, y: 10, z: -10, w: 2, h: 12, color: '#2a2cff', i: 2.5 },
    { x: 0, y: 30, z: 0, w: 30, h: 1, color: '#9fb0ff', i: 0.3 },
  ]);

  B.update((dt, t) => {
    flicker.intensity = Math.random() > 0.93 ? 2 : 40;
  });

  return {
    id: 'city',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 6),
    playerYaw: 0,
    spawns: ringSpawns(B, 28, 14),
    fog: { color: 0x1d1b2e, density: 0.03 },
    sun,
    sunDir: new THREE.Vector3(0.3, -1, 0.5).normalize(),
    sky,
    ambient: new THREE.Color(0x14121e),
    groundAlbedo: new THREE.Color(0x1f2023),
    wetGround: 1.0, wetOther: 0.2,
    env, envIntensity: 0.6,
    rain: true, dust: false,
    grade: { exposure: 1.45, sat: 1.15, lift: [0.01, 0.0, 0.03] },
    ambience: 'city',
    menuCam: { pos: new THREE.Vector3(9, 1.8, 19), target: new THREE.Vector3(-4, 7, -24) },
    setRT(on) { groundMat.envMapIntensity = on ? 0.3 : 1.3; },
  };
}
