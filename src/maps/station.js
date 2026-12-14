// DECK 03: orbital hangar. Polished white floor, graphic wall panels, a docked shuttle, windows to space.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, ringSpawns } from './common.js';
import * as T from '../textures.js';

export function buildStation(renderer) {
  T.reseed(772);
  const B = new MapBuilder();
  const HALF = 24;
  const H = 13;

  const ft = T.stationFloorTex();
  const floorMat = new THREE.MeshStandardMaterial({ map: ft.albedo, roughnessMap: ft.rough, roughness: 1, metalness: 0.1, envMapIntensity: 1.1 });
  addGround(B, HALF * 2 + 2, floorMat);

  // ---------- walls ----------
  const wallMats = [1, 2, 3].map((n) => new THREE.MeshStandardMaterial({ map: T.stationWallTex(n), roughness: 0.5, metalness: 0.1 }));
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.4, metalness: 0.7 });
  const W = 1.2;
  // north/south/west solid walls built as panels
  for (let i = 0; i < 4; i++) {
    const x = -HALF + 6 + i * 12;
    B.box(x, 0, -HALF - W / 2, 12, H, W, wallMats[i % 3], { pcolor: '#d8d8d4' });
    B.box(x, 0, HALF + W / 2, 12, H, W, wallMats[(i + 1) % 3], { pcolor: '#d8d8d4' });
    B.box(-HALF - W / 2, 0, x, W, H, 12, wallMats[(i + 2) % 3], { pcolor: '#d8d8d4' });
  }
  // east wall: pillars with huge windows to space
  for (let i = 0; i <= 4; i++) {
    const z = -HALF + i * 12;
    B.box(HALF + W / 2, 0, z, W * 1.4, H, 1.6, frameMat, { pcolor: '#1a1b1f' });
  }
  B.box(HALF + W / 2, 0, 0, W, 1.4, HALF * 2, frameMat, { pcolor: '#1a1b1f' });
  B.box(HALF + W / 2, H - 2, 0, W, 2, HALF * 2, frameMat, { pcolor: '#1a1b1f', collide: false });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x223, transparent: true, opacity: 0.18, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H - 3.4), glassMat);
  glass.position.set(HALF + 0.2, 1.4 + (H - 3.4) / 2, 0); glass.rotation.y = -Math.PI / 2; B.add(glass);
  B.colliders.push({ minX: HALF, maxX: HALF + 2, minZ: -HALF, maxZ: HALF });

  // ceiling with light strips + beams
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.6, metalness: 0.5 });
  B.box(0, H, 0, HALF * 2 + 4, 1, HALF * 2 + 4, ceilMat, { collide: false, pcolor: '#26282c' });
  for (let i = -2; i <= 2; i++) {
    B.box(i * 9.5, H - 1.2, 0, 1, 1.2, HALF * 2, frameMat, { collide: false, proxy: false });
    B.glow(i * 9.5, H - 1.28, 0, 0.5, 0.08, HALF * 2 - 2, '#eef3ff', 3, { proxy: i % 2 === 0 });
  }
  // floor trim lights
  B.glow(0, 0.02, -HALF + 0.3, HALF * 2, 0.05, 0.2, '#2a2cff', 6, { proxy: false });
  B.glow(0, 0.02, HALF - 0.3, HALF * 2, 0.05, 0.2, '#2a2cff', 6, { proxy: false });

  // ---------- the docked shuttle ----------
  const hull = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.5, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.12 });
  const hullTop = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.3, metalness: 0.2, clearcoat: 0.8 });
  const limeMat = new THREE.MeshPhysicalMaterial({ color: 0xc8ff00, roughness: 0.35, clearcoat: 0.6 });
  const darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080c, roughness: 0.05, metalness: 0.3, clearcoat: 1 });
  B.box(0, 1.3, 0, 12, 3.6, 5, hull, { radius: 0.45, pcolor: '#1d1e22' });
  B.box(0, 1.25, 0, 12.1, 0.5, 5.1, limeMat, { radius: 0.2, collide: false, proxy: false });
  B.box(-6.4, 2.2, 0, 1.6, 1.6, 3.6, darkGlass, { radius: 0.6, collide: false, proxy: false });
  B.box(1.5, 4.9, 0, 6, 1.4, 3.6, hullTop, { radius: 0.6, collide: false, pcolor: '#e0e0dc' });
  B.glow(6.15, 2.2, -1.3, 0.2, 1.2, 1.2, '#4a5cff', 8);
  B.glow(6.15, 2.2, 1.3, 0.2, 1.2, 1.2, '#4a5cff', 8);
  for (const [sx, sz] of [[-4, -2], [4, -2], [-4, 2], [4, 2]]) B.box(sx, 0, sz, 0.4, 1.4, 0.4, frameMat, { collide: false, proxy: false });
  B.pointLight(0x4a5cff, 50, 12, 7.5, 2.2, 0, {});

  // ---------- crates, consoles, pillars ----------
  const crates = ['cobalt', 'white', 'black', 'lime'].map((s) => new THREE.MeshStandardMaterial({ map: T.crateTex(s), roughness: 0.45, metalness: 0.2 }));
  const stacks = [[-16, -16], [-14, -16], [-16, -14], [15, 15], [17, 15], [-16, 14], [12, -17], [-6, 15], [5, -15], [16, -6], [-18, 2], [8, 12]];
  stacks.forEach(([x, z], i) => {
    B.box(x, 0, z, 1.8, 1.8, 1.8, crates[i % 4], { radius: 0.05 });
    if (i % 3 === 0) B.box(x + 0.1, 1.8, z - 0.1, 1.5, 1.5, 1.5, crates[(i + 1) % 4], { radius: 0.05 });
  });
  const consoleMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.4, metalness: 0.6 });
  const screenTex = T.signTex(['SYS//ERR', 'HULL 72%'], { bg: '#06080a', fg: '#c8ff00' });
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, color: new THREE.Color(2.2, 2.2, 2.2) });
  for (const [x, z, r] of [[-HALF + 1.2, -6, Math.PI / 2], [-HALF + 1.2, 6, Math.PI / 2], [0, -HALF + 1.2, 0]]) {
    B.box(x, 0, z, 3, 1.1, 0.9, consoleMat, { rot: r });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), screenMat);
    s.position.set(x + (r ? 0.5 : 0), 1.9, z + (r ? 0 : 0.5)); s.rotation.y = r; B.add(s);
  }
  const pillarMat = new THREE.MeshStandardMaterial({ map: T.stationWallTex(9), roughness: 0.5 });
  for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) B.box(x, 0, z, 1.6, H, 1.6, pillarMat, { pcolor: '#d0d0cc' });
  // landing ring decal
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: T.decalTex('ring'), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; B.add(ring);

  // ---------- lights ----------
  const ceilLights = [];
  for (const [x, z] of [[-9.5, -12], [9.5, -12], [-9.5, 12], [9.5, 12]]) ceilLights.push(B.pointLight(0xeef3ff, 75, 26, x, H - 2, z, { shadow: x < 0 && z < 0 }));
  const alarms = [];
  const alarmMeshes = [];
  for (const [x, z] of [[-HALF + 0.8, -HALF + 0.8], [-HALF + 0.8, HALF - 0.8]]) {
    alarms.push(B.pointLight(0xff2a14, 0, 16, x, H - 3, z, {}));
    alarmMeshes.push(B.glow(x, H - 3.2, z, 0.5, 0.5, 0.5, '#ff2a14', 2, { proxy: false }));
  }

  // ---------- space outside ----------
  const space = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24), new THREE.MeshBasicMaterial({ map: T.skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  space.renderOrder = -10; B.add(space);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(70, 64, 32), new THREE.MeshStandardMaterial({ map: T.planetTex(), roughness: 0.8, fog: false, emissive: 0x0a0f30 }));
  planet.position.set(170, -30, -40); B.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(73, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.5, 2.5), transparent: true, opacity: 0.18, side: THREE.BackSide, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.position.copy(planet.position); B.add(atmo);
  // ring station arc outside
  const arc = new THREE.Mesh(new THREE.TorusGeometry(90, 2.5, 8, 64, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.5, metalness: 0.5, fog: false }));
  arc.position.set(90, 10, 60); arc.rotation.set(Math.PI / 2.4, 0.3, 0); B.add(arc);

  const sky = { top: '#05060c', horizon: '#141a33', bottom: '#05060c' };
  const sunDir = new THREE.Vector3(-1, -0.35, 0.25).normalize();
  const sun = addSun(B, 0xfff2e0, 2.4, sunDir, 34);
  const env = buildEnv(renderer, '#1a1c22', '#2a2c34', '#4a4c52', [
    { x: 0, y: 12, z: 0, w: 30, h: 0.5, d: 30, color: '#eef3ff', i: 1.4 },
    { x: 25, y: 6, z: 0, w: 0.5, h: 10, d: 40, color: '#3a4fd0', i: 1.2 },
  ]);

  let alarmOn = false;
  const info = {
    setAlarm(on) { alarmOn = on; },
  };
  B.update((dt, t) => {
    const a = alarmOn ? Math.max(0, Math.sin(t * 6)) : 0;
    for (const l of alarms) l.intensity = a * 80;
    for (const m of alarmMeshes) m.material.color.setRGB(0.3 + a * 12, 0.05, 0.02);
    ceilLights[2].intensity = Math.random() > 0.97 ? 10 : 75;
    planet.rotation.y += dt * 0.01;
  });

  return Object.assign(info, {
    id: 'station',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 14),
    playerYaw: 0,
    spawns: [
      ...ringSpawns(B, 22, 10, 1),
      new THREE.Vector3(-22, 0, -22), new THREE.Vector3(-22, 0, 22), new THREE.Vector3(22, 0, -22), new THREE.Vector3(22, 0, 22),
    ],
    fog: { color: 0x10131c, density: 0.012 },
    sun,
    sunDir,
    sky,
    ambient: new THREE.Color(0x30333c),
    groundAlbedo: new THREE.Color(0xa8aaa8),
    wetGround: 0.55, wetOther: 0.1,
    env, envIntensity: 0.5,
    rain: false, dust: true,
    grade: { exposure: 0.8, sat: 1.12, lift: [0, 0.005, 0.02] },
    ambience: 'station',
    menuCam: { pos: new THREE.Vector3(-15, 2.2, 18), target: new THREE.Vector3(6, 3.5, -4) },
    setRT(on) { floorMat.envMapIntensity = on ? 0.4 : 1.1; },
  });
}
