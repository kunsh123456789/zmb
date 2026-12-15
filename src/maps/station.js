// DECK 03: orbital hangar. A cathedral-sized bay: polished white floor, a catwalk ring, a high bridge,
// docked shuttles and a freighter, a cargo mezzanine and a control tower, and a wall of windows to space.
import * as THREE from 'three';
import { MapBuilder, buildEnv } from './builder.js';
import { addGround, addSun, ringSpawns } from './common.js';
import { makeKit } from './kit.js';
import * as T from '../textures.js';

export function buildStation(renderer) {
  T.reseed(772);
  const B = new MapBuilder();
  const HALF = 56;
  const H = 22;
  const K = makeKit(B);

  const ft = T.stationFloorTex();
  const floorMat = new THREE.MeshStandardMaterial({ map: ft.albedo, roughnessMap: ft.rough, roughness: 1, metalness: 0.1, envMapIntensity: 1.1 });
  addGround(B, HALF * 2 + 2, floorMat);

  // ---------- walls ----------
  const wallMats = [1, 2, 3].map((n) => new THREE.MeshStandardMaterial({ map: T.stationWallTex(n), roughness: 0.5, metalness: 0.1 }));
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.4, metalness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b2d32, roughness: 0.45, metalness: 0.75 });
  const W = 1.2;
  const panels = Math.round((HALF * 2) / 14);
  const pw = (HALF * 2) / panels;
  for (let i = 0; i < panels; i++) {
    const x = -HALF + pw / 2 + i * pw;
    B.box(x, 0, -HALF - W / 2, pw, H, W, wallMats[i % 3], { pcolor: '#d8d8d4', uvScale: [pw, 13] });
    B.box(x, 0, HALF + W / 2, pw, H, W, wallMats[(i + 1) % 3], { pcolor: '#d8d8d4', uvScale: [pw, 13] });
    B.box(-HALF - W / 2, 0, x, W, H, pw, wallMats[(i + 2) % 3], { pcolor: '#d8d8d4', uvScale: [pw, 13] });
  }
  // east wall: pillars with huge windows to space
  for (let i = 0; i <= panels; i++) {
    const z = -HALF + i * pw;
    B.box(HALF + W / 2, 0, z, W * 1.4, H, 1.6, frameMat, { pcolor: '#1a1b1f' });
  }
  B.box(HALF + W / 2, 0, 0, W, 1.4, HALF * 2, frameMat, { pcolor: '#1a1b1f' });
  B.box(HALF + W / 2, H - 2.5, 0, W, 2.5, HALF * 2, frameMat, { pcolor: '#1a1b1f', collide: false });
  B.box(HALF + W / 2, 11, 0, W * 0.8, 0.5, HALF * 2, frameMat, { collide: false, proxy: false });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x223, transparent: true, opacity: 0.18, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H - 3.9), glassMat);
  glass.position.set(HALF + 0.2, 1.4 + (H - 3.9) / 2, 0); glass.rotation.y = -Math.PI / 2; B.add(glass);
  B.colliders.push({ minX: HALF, maxX: HALF + 2, minZ: -HALF, maxZ: HALF });

  // ceiling with light strips + beams (solid: you bonk on it)
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.6, metalness: 0.5 });
  B.box(0, H, 0, HALF * 2 + 4, 1, HALF * 2 + 4, ceilMat, { pcolor: '#26282c' });
  for (let i = -4; i <= 4; i++) {
    B.box(i * 12, H - 1.4, 0, 1, 1.4, HALF * 2, frameMat, { collide: false, proxy: false });
    B.glow(i * 12, H - 1.48, 0, 0.6, 0.08, HALF * 2 - 2, '#eef3ff', 3, { proxy: i % 2 === 0 });
  }
  // floor trim lights + lane markings
  B.glow(0, 0.02, -HALF + 0.3, HALF * 2, 0.05, 0.2, '#2a2cff', 6, { proxy: false });
  B.glow(0, 0.02, HALF - 0.3, HALF * 2, 0.05, 0.2, '#2a2cff', 6, { proxy: false });
  B.glow(-HALF + 0.3, 0.02, 0, 0.2, 0.05, HALF * 2, '#2a2cff', 6, { proxy: false });
  for (const z of [-14, 14]) B.glow(0, 0.015, z, 70, 0.02, 0.18, '#c8ff00', 1.4, { proxy: false });

  // ---------- shuttles ----------
  const hull = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.5, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.12 });
  const hullTop = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.3, metalness: 0.2, clearcoat: 0.8 });
  const limeMat = new THREE.MeshPhysicalMaterial({ color: 0xc8ff00, roughness: 0.35, clearcoat: 0.6 });
  const darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080c, roughness: 0.05, metalness: 0.3, clearcoat: 1 });
  const ringMat = new THREE.MeshStandardMaterial({ map: T.decalTex('ring'), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
  const shuttle = (x, z) => {
    B.box(x, 1.3, z, 12, 3.6, 5, hull, { radius: 0.45, pcolor: '#1d1e22' });
    B.box(x, 1.25, z, 12.1, 0.5, 5.1, limeMat, { radius: 0.2, collide: false, proxy: false });
    B.box(x - 6.4, 2.2, z, 1.6, 1.6, 3.6, darkGlass, { radius: 0.6, collide: false, proxy: false });
    B.box(x + 1.5, 4.9, z, 6, 1.4, 3.6, hullTop, { radius: 0.6, pcolor: '#e0e0dc' });
    B.glow(x + 6.15, 2.2, z - 1.3, 0.2, 1.2, 1.2, '#4a5cff', 8);
    B.glow(x + 6.15, 2.2, z + 1.3, 0.2, 1.2, 1.2, '#4a5cff', 8);
    for (const [sx, sz] of [[-4, -2], [4, -2], [-4, 2], [4, 2]]) B.box(x + sx, 0, z + sz, 0.4, 1.4, 0.4, frameMat, { collide: false, proxy: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.01, z); B.add(ring);
  };
  shuttle(0, 0);
  shuttle(-30, 32);
  B.pointLight(0x4a5cff, 50, 12, 7.5, 2.2, 0, {});
  K.anchor(0, 12, 0);

  // ---------- the freighter (walk its spine) ----------
  const fhull = new THREE.MeshPhysicalMaterial({ color: 0xdadad4, roughness: 0.4, metalness: 0.25, clearcoat: 0.5 });
  B.box(28, 1.0, -30, 26, 6.8, 10, fhull, { radius: 0.6, pcolor: '#d0d0cc' });
  B.box(28, 4.2, -30, 26.2, 0.6, 10.2, limeMat, { radius: 0.2, collide: false, proxy: false });
  B.box(17, 7.8, -30, 6, 1.8, 6, hull, { radius: 0.4, pcolor: '#1d1e22' });                   // bridge module (cover up top)
  B.box(13.8, 4.0, -30, 1.4, 2.4, 7, darkGlass, { radius: 0.5, collide: false, proxy: false });
  for (const sz of [-3, 0, 3]) B.glow(41.2, 3.2, -30 + sz, 0.3, 1.8, 1.8, '#ff8a3a', 9, { proxy: false });
  for (const [sx, sz] of [[-10, -4], [10, -4], [-10, 4], [10, 4]]) B.box(28 + sx, 0, -30 + sz, 0.7, 1.0, 0.7, frameMat, { proxy: false });
  B.pointLight(0xff8a3a, 60, 16, 44, 3.2, -30, {});
  K.anchor(28, 15, -30);

  // ---------- catwalk ring at 8 m, with stairs on each side ----------
  const RW = 4, RZ = HALF - 3;
  K.catwalk(-HALF + 1, -RZ, HALF - 1, -RZ, 8, RW, steel, { railMat: steel });
  K.catwalk(-HALF + 1, RZ, HALF - 1, RZ, 8, RW, steel, { railMat: steel });
  K.catwalk(-RZ, -RZ + 2, -RZ, RZ - 2, 8, RW, steel, { railMat: steel });
  K.catwalk(RZ, -RZ + 2, RZ, RZ - 2, 8, RW, steel, { railMat: steel });
  for (const [x, z] of [[-RZ, -RZ], [RZ, -RZ], [-RZ, RZ], [RZ, RZ]]) B.glow(x, 7.74, z, 2, 0.04, 2, '#c8ff00', 2, { proxy: false });
  K.stairs(-30, -41, '-z', 2.6, 8, steel);
  K.stairs(30, 41, '+z', 2.6, 8, steel);
  K.stairs(-41, 20, '-x', 2.6, 8, steel);
  K.stairs(41, -16, '+x', 2.6, 8, steel);
  K.catwalk(41, -30, RZ - 2, -30, 8, 2.4, steel, { railMat: steel });                            // E ring -> freighter spine
  K.boost(0, -RZ, 40, false, { y: 8 });
  K.boost(0, RZ, 40, false, { y: 8 });
  K.pad(-44, 0, -7, 24, 0);
  K.pad(44, 8, 7, 24, 0);

  // ---------- high bridge at 14 m across the bay ----------
  K.catwalk(-50, 0, 50, 0, 14, 3, steel, { railMat: steel });
  B.glow(0, 13.72, 1.52, 100, 0.06, 0.06, '#c8ff00', 3, { proxy: false });
  B.glow(0, 13.72, -1.52, 100, 0.06, 0.06, '#c8ff00', 3, { proxy: false });
  for (const x of [-30, 30]) for (const s of [-1, 1]) B.box(x, 14, s * 1.45, 0.12, H - 14, 0.12, steel, { collide: false, proxy: false }); // hangers
  K.pad(-RZ, 4, 6, 22, -4, { y: 8 });
  K.pad(RZ, -4, -6, 22, 4, { y: 8 });
  K.anchor(-25, 19, 0); K.anchor(25, 19, 0); K.anchor(0, 19, -28); K.anchor(0, 19, 28);

  // ---------- cargo mezzanine (NW): two levels of crates ----------
  const crates = ['cobalt', 'white', 'black', 'lime'].map((s) => new THREE.MeshStandardMaterial({ map: T.crateTex(s), roughness: 0.45, metalness: 0.2 }));
  K.slab(-32, 4.5, -32, 22, 16, steel, { legs: true, legMat: frameMat, pcolor: '#2b2d32' });
  for (const x of [-38, -26]) for (const z of [-36, -28]) B.box(x, 0, z, 0.35, 4.1, 0.35, frameMat, { proxy: false });
  K.stairs(-24, -18, '-z', 2.5, 4.5, steel);
  K.parapet(-32, -32, 22, 16, 4.5, steel, 0.9, [1]);
  B.glow(-32, 4.05, -32, 14, 0.04, 0.3, '#eef3ff', 5, { proxy: false });
  B.pointLight(0xeef3ff, 50, 14, -32, 3.6, -32, {});
  const crate = (x, y, z, s, i) => B.box(x, y, z, s, s, s, crates[i % 4], { radius: 0.05, proxy: s > 1.6 });
  let ci = 0;
  for (const [x, z, n] of [[-40, -38, 2], [-36, -38, 1], [-30, -36, 2], [-40, -27, 1], [-34, -27, 2], [-28, -30, 1], [-25, -38, 1]]) {
    for (let l = 0; l < n; l++) crate(x, 4.5 + l * 1.8, z, 1.8, ci++);
  }
  for (const [x, z, n] of [[-40, -34, 2], [-36, -30, 1], [-22, -36, 1], [-26, -33, 2], [-34, -36, 1], [-42, -25, 1]]) {
    for (let l = 0; l < n; l++) crate(x, l * 1.8, z, 1.8, ci++);
  }

  // ---------- control tower (SE) ----------
  const cMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.4, metalness: 0.6 });
  const towerMat = new THREE.MeshStandardMaterial({ map: T.stationWallTex(9), roughness: 0.5 });
  K.block(38, 38, 10, 10, 8, towerMat, { pcolor: '#d0d0cc', uvScale: [10, 13] });
  K.stairs(29, 32, '+x', 2, 8, steel);
  B.box(38, 8, 40, 4, 1.1, 0.9, cMat, { proxy: false });
  for (const [sx, sz] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) B.box(38 + sx, 8, 38 + sz, 0.3, 3.4, 0.3, frameMat, { proxy: false });
  K.slab(38, 11.8, 38, 10, 10, frameMat, { pcolor: '#1a1b1f' });
  const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.4, 9.4), glassMat);
  towerGlass.position.set(38, 9.6, 38); B.add(towerGlass);
  K.catwalk(38, 43, 38, RZ - 2, 8, 2.4, steel, { railMat: steel });
  B.pointLight(0xc8ff00, 45, 14, 38, 10, 38, {});
  K.anchor(38, 17, 38);

  // ---------- floor cover ----------
  const stacks = [[-16, -16], [-14, -16], [15, 15], [17, 15], [-16, 14], [12, -17], [-6, 15], [5, -15], [16, -6], [-18, 2],
    [8, 12], [-8, -40], [10, -44], [-44, 12], [-46, 40], [6, 40], [20, 26], [46, 16], [-12, 30], [24, 8], [-48, -12], [44, -46]];
  stacks.forEach(([x, z], i) => {
    B.box(x, 0, z, 1.8, 1.8, 1.8, crates[i % 4], { radius: 0.05 });
    if (i % 3 === 0) B.box(x + 0.1, 1.8, z - 0.1, 1.5, 1.5, 1.5, crates[(i + 1) % 4], { radius: 0.05 });
  });
  const screenTex = T.signTex(['SYS//ERR', 'HULL 72%'], { bg: '#06080a', fg: '#c8ff00' });
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, color: new THREE.Color(2.2, 2.2, 2.2) });
  for (const [x, z, r] of [[-HALF + 1.2, -6, Math.PI / 2], [-HALF + 1.2, 6, Math.PI / 2], [0, -HALF + 1.2, 0], [20, -HALF + 1.2, 0]]) {
    B.box(x, 0, z, 3, 1.1, 0.9, cMat, { rot: r });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), screenMat);
    s.position.set(x + (r ? 0.5 : 0), 1.9, z + (r ? 0 : 0.5)); s.rotation.y = r; B.add(s);
  }
  const pillarMat = new THREE.MeshStandardMaterial({ map: T.stationWallTex(9), roughness: 0.5 });
  for (const [x, z] of [[-20, -20], [20, -18], [-20, 20], [20, 20], [0, -36], [0, 36]]) B.box(x, 0, z, 1.8, H, 1.8, pillarMat, { pcolor: '#d0d0cc', uvScale: [2, 13] });
  // fuel tanks along the west wall
  for (const z of [-44, -36]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 6, 20), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.35, metalness: 0.5 }));
    tank.position.set(-50, 3, z); tank.castShadow = true; tank.receiveShadow = true; B.add(tank);
    B.colliders.push({ minX: -52, maxX: -48, minZ: z - 2, maxZ: z + 2, minY: 0, maxY: 6 });
    B.solids.push({ min: new THREE.Vector3(-52.2, 0, z - 2.2), max: new THREE.Vector3(-47.8, 6, z + 2.2) });
    B.proxies.push({ min: [-52.2, 0, z - 2.2], max: [-47.8, 6, z + 2.2], color: new THREE.Color(0xdedede), emissive: 0, refl: 0.2 });
    B.glow(-50, 6, z, 1.3, 0.04, 1.3, '#c8ff00', 3, { proxy: false });
  }

  // ---------- lights ----------
  const ceilLights = [];
  for (const x of [-30, 0, 30]) for (const z of [-26, 26]) ceilLights.push(B.pointLight(0xeef3ff, 140, 38, x, H - 3, z, { shadow: x === 0 && z < 0 }));
  const alarms = [];
  const alarmMeshes = [];
  for (const [x, z] of [[-HALF + 0.8, -HALF + 0.8], [-HALF + 0.8, HALF - 0.8]]) {
    alarms.push(B.pointLight(0xff2a14, 0, 24, x, H - 4, z, {}));
    alarmMeshes.push(B.glow(x, H - 4.2, z, 0.6, 0.6, 0.6, '#ff2a14', 2, { proxy: false }));
  }

  // ---------- space outside ----------
  const space = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.MeshBasicMaterial({ map: T.skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  space.renderOrder = -10; B.add(space);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 32), new THREE.MeshStandardMaterial({ map: T.planetTex(), roughness: 0.8, fog: false, emissive: 0x0a0f30 }));
  planet.position.set(210, -30, -40); B.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(83.5, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.5, 2.5), transparent: true, opacity: 0.18, side: THREE.BackSide, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.position.copy(planet.position); B.add(atmo);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(110, 3, 8, 64, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.5, metalness: 0.5, fog: false }));
  arc.position.set(130, 10, 70); arc.rotation.set(Math.PI / 2.4, 0.3, 0); B.add(arc);

  const sky = { top: '#05060c', horizon: '#141a33', bottom: '#05060c' };
  const sunDir = new THREE.Vector3(-1, -0.35, 0.25).normalize();
  const sun = addSun(B, 0xfff2e0, 2.4, sunDir, 44);
  const env = buildEnv(renderer, '#1a1c22', '#2a2c34', '#4a4c52', [
    { x: 0, y: 20, z: 0, w: 60, h: 0.5, d: 60, color: '#eef3ff', i: 1.4 },
    { x: 55, y: 10, z: 0, w: 0.5, h: 18, d: 90, color: '#3a4fd0', i: 1.2 },
  ]);

  let alarmOn = false;
  const info = {
    setAlarm(on) { alarmOn = on; },
  };
  B.update((dt, t) => {
    const a = alarmOn ? Math.max(0, Math.sin(t * 6)) : 0;
    for (const l of alarms) l.intensity = a * 120;
    for (const m of alarmMeshes) m.material.color.setRGB(0.3 + a * 12, 0.05, 0.02);
    ceilLights[4].intensity = Math.random() > 0.97 ? 20 : 140;
    planet.rotation.y += dt * 0.01;
  });

  return Object.assign(info, {
    id: 'station',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 14),
    playerYaw: 0,
    spawns: ringSpawns(B, HALF - 4, 24, 2),
    fog: { color: 0x10131c, density: 0.009 },
    pads: K.pads, boosts: K.boosts, anchors: K.anchors,
    sun,
    sunDir,
    sky,
    ambient: new THREE.Color(0x30333c),
    groundAlbedo: new THREE.Color(0xa8aaa8),
    wetGround: 0.55, wetOther: 0.1,
    env, envIntensity: 0.5,
    rain: false, dust: true,
    grade: { exposure: 0.85, sat: 1.12, lift: [0, 0.005, 0.02] },
    ambience: 'station',
    menuCam: { pos: new THREE.Vector3(-15, 2.2, 18), target: new THREE.Vector3(6, 3.5, -4) },
    setRT(on) { floorMat.envMapIntensity = on ? 0.4 : 1.1; },
  });
}
