// PLANT 26: a hot-pink ration processing hall run by a fictional food conglomerate.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, ringSpawns } from './common.js';
import { buildMannequin } from '../zombies.js';
import * as T from '../textures.js';

export function buildPlant(renderer) {
  T.reseed(2600);
  const B = new MapBuilder();
  const HALF = 23;
  const H = 14;
  const PINK = 0xff1f7a;

  const ft = T.stationFloorTex();
  const floorMat = new THREE.MeshStandardMaterial({ map: ft.albedo, roughnessMap: ft.rough, roughness: 0.7, metalness: 0.05, color: 0xfff4f8, envMapIntensity: 1.2 });
  addGround(B, HALF * 2 + 2, floorMat);
  const target = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: T.targetDecalTex(), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  target.rotation.x = -Math.PI / 2; target.position.set(0, 0.01, 6); B.add(target);

  // ---------- walls ----------
  const wallMats = [1, 2, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: T.pinkWallTex(n), roughness: 0.45, metalness: 0.05 }));
  const W = 1.2;
  for (let i = 0; i < 4; i++) {
    const x = -HALF + 5.75 + i * 11.5;
    B.box(x, 0, -HALF - W / 2, 11.5, H, W, wallMats[i % 4], { pcolor: '#f0d0dc' });
    B.box(x, 0, HALF + W / 2, 11.5, H, W, wallMats[(i + 1) % 4], { pcolor: '#f0d0dc' });
    B.box(-HALF - W / 2, 0, x, W, H, 11.5, wallMats[(i + 2) % 4], { pcolor: '#f0d0dc' });
    B.box(HALF + W / 2, 0, x, W, H, 11.5, wallMats[(i + 3) % 4], { pcolor: '#f0d0dc' });
  }
  // ceiling: pink coffers with a ring of light
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xd8185f, roughness: 0.5, metalness: 0.2 });
  B.box(0, H, 0, HALF * 2 + 4, 1, HALF * 2 + 4, ceilMat, { collide: false, pcolor: '#c01050' });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B.glow(Math.cos(a) * 11, H - 0.1, Math.sin(a) * 11, 2.6, 0.1, 0.6, '#ffe6f0', 7, { proxy: i % 3 === 0 });
  }
  for (const s of [-1, 1]) B.glow(s * (HALF - 0.2), 0.02, 0, 0.25, 0.05, HALF * 2, '#ff1f7a', 6, { proxy: false });

  // ---------- the ration monolith ----------
  const ration = T.rationTex();
  const rationMat = new THREE.MeshPhysicalMaterial({ map: ration, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.3, clearcoat: 0.6 });
  B.box(0, 0, -4, 6, 0.6, 3.4, white, { radius: 0.1, pcolor: '#eeeeea' });
  B.box(-1.3, 0.6, -4, 2.3, 7.5, 1.0, rationMat, { radius: 0.06, pcolor: '#ff2a7a' });
  B.box(1.3, 0.6, -4, 2.3, 6.2, 1.0, rationMat, { radius: 0.06, pcolor: '#ff2a7a' });
  B.pointLight(PINK, 60, 16, 0, 3, -1.5, { rtScale: 1.2 });

  // ---------- pallets of ration packs ----------
  const pallet = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.7, metalness: 0.4 });
  const packGeo = new THREE.BoxGeometry(0.55, 0.9, 0.25);
  const packs = new THREE.InstancedMesh(packGeo, rationMat, 900);
  let n = 0;
  const m4 = new THREE.Matrix4();
  const stack = (x, z, rows, cols, layers) => {
    B.box(x, 0, z, cols * 0.6 + 0.2, 0.18, rows * 0.3 + 0.2, pallet, { proxy: false });
    for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (n >= 900) return;
      m4.makeTranslation(x + (c - (cols - 1) / 2) * 0.6, 0.18 + 0.45 + l * 0.92, z + (r - (rows - 1) / 2) * 0.3);
      packs.setMatrixAt(n++, m4);
    }
    const top = 0.18 + layers * 0.92;
    B.colliders.push({ minX: x - cols * 0.3 - 0.1, maxX: x + cols * 0.3 + 0.1, minZ: z - rows * 0.15 - 0.1, maxZ: z + rows * 0.15 + 0.1, minY: 0, maxY: top });
    B.solids.push({ min: new THREE.Vector3(x - cols * 0.3, 0, z - rows * 0.15), max: new THREE.Vector3(x + cols * 0.3, top, z + rows * 0.15) });
    B.proxies.push({ min: [x - cols * 0.3, 0, z - rows * 0.15], max: [x + cols * 0.3, top, z + rows * 0.15], color: new THREE.Color('#ff2a7a'), emissive: 0, refl: 0 });
  };
  stack(-14, -12, 6, 4, 3); stack(-14, -6, 6, 4, 2); stack(14, 12, 6, 4, 3); stack(9, 15, 4, 5, 2);
  stack(-15, 14, 6, 3, 2); stack(15, -3, 5, 4, 3); stack(-6, 16, 4, 4, 1); stack(6, -14, 4, 3, 2);
  packs.count = n; packs.castShadow = true; packs.receiveShadow = true;
  B.add(packs);

  // ---------- conveyor line ----------
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6, metalness: 0.6 });
  const beltFrame = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.35, metalness: 0.2 });
  B.box(4, 0, -17.5, 20, 0.9, 1.8, beltFrame, { pcolor: '#eeeeea' });
  B.box(4, 0.9, -17.5, 19.6, 0.08, 1.4, beltMat, { collide: false, proxy: false });
  const moving = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(packGeo, rationMat);
    p.rotation.z = Math.PI / 2; p.position.set(-6 + i * 2.2, 1.25, -17.5); p.castShadow = true;
    B.add(p); moving.push(p);
  }
  // scanner gate over the belt
  B.box(-1, 0, -17.5, 0.4, 3.2, 2.4, beltFrame, { collide: false });
  B.box(4, 0, -17.5, 0.4, 3.2, 2.4, beltFrame, { collide: false, proxy: false });
  B.box(1.5, 3.2, -17.5, 5.4, 0.5, 2.4, beltFrame, { collide: false });
  const scan = B.glow(1.5, 3.1, -17.5, 5, 0.06, 0.3, '#ff1f7a', 8, { proxy: false });

  // ---------- display alcoves with white suits ----------
  const alcoveMat = new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.4, metalness: 0.1 });
  for (const x of [-15, -9, 9, 15]) {
    B.box(x, 0, -HALF + 0.9, 4, 0.5, 1.8, white, { radius: 0.05 });
    B.box(x - 2.1, 0, -HALF + 0.9, 0.3, 5, 1.8, alcoveMat, {});
    B.box(x + 2.1, 0, -HALF + 0.9, 0.3, 5, 1.8, alcoveMat, {});
    B.glow(x, 4.9, -HALF + 1.6, 3.6, 0.08, 0.15, '#ffe6f0', 6, { proxy: false });
    const suit = buildMannequin();
    suit.position.set(x, 0.5, -HALF + 0.9);
    suit.scale.setScalar(1.05);
    suit.traverse((o) => { o.castShadow = true; });
    B.add(suit);
  }

  // ---------- signage ----------
  const sign = (tex, x, y, z, w, h, rotY, intensity, pc) => {
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: intensity, roughness: 0.4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY; B.add(m);
  };
  sign(T.pinkSignTex(['EAT.', 'WORK.', 'ENDURE.']), 0, 9.5, -HALF + 0.02, 12, 6, 0, 0.9, '#ff1f7a');
  sign(T.pinkSignTex(['2400 KCAL', 'GUARANTEED'], true), -HALF + 0.02, 9, 0, 12, 6, Math.PI / 2, 0.8, '#ffffff');
  sign(T.pinkSignTex(['HUNGER IS', 'A CHOICE'], false), HALF - 0.02, 9, 4, 12, 6, -Math.PI / 2, 0.9, '#ff1f7a');
  sign(T.posterTex('white'), 10, 8, HALF - 0.02, 5, 10, Math.PI, 0.7, '#ffffff');

  // ---------- lights ----------
  const ceil = [];
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) ceil.push(B.pointLight(0xfff0f5, 70, 24, x, H - 2, z, { shadow: x < 0 && z < 0 }));
  B.pointLight(PINK, 50, 18, -HALF + 2, 3, 0, {});
  B.pointLight(PINK, 50, 18, HALF - 2, 3, 0, {});
  const scanLight = B.pointLight(PINK, 40, 10, 1.5, 2.6, -17.5, {});

  const sky = { top: '#2a0614', horizon: '#3a0a1e', bottom: '#1a0410' };
  B.add(skyDome(sky.top, sky.horizon, sky.bottom));
  const sunDir = new THREE.Vector3(0.2, -1, 0.15).normalize();
  const sun = addSun(B, 0xffe6ee, 0.0, sunDir, 30, 1024);
  sun.castShadow = false;
  const env = buildEnv(renderer, '#ff8ab4', '#f0d8e2', '#f6f2f2', [
    { x: 0, y: 13, z: 0, w: 26, h: 0.5, d: 26, color: '#ffe6f0', i: 1.6 },
    { x: -23, y: 4, z: 0, w: 0.5, h: 6, d: 40, color: '#ff1f7a', i: 1.4 },
  ]);

  let alarmOn = false;
  const info = { setAlarm(on) { alarmOn = on; } };
  B.update((dt, t) => {
    for (const p of moving) { p.position.x += dt * 1.2; if (p.position.x > 13.5) p.position.x = -5.5; }
    const s = 0.5 + 0.5 * Math.sin(t * 3);
    scan.material.color.setRGB(8 * s + 1, 0.2, 2 * s + 0.4);
    scanLight.intensity = 15 + 40 * s;
    const a = alarmOn ? Math.max(0, Math.sin(t * 5)) : 0;
    ceil[3].intensity = alarmOn ? 30 + a * 50 : (Math.random() > 0.97 ? 8 : 70);
  });

  return Object.assign(info, {
    id: 'plant',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 15),
    playerYaw: 0,
    spawns: ringSpawns(B, 21, 14, 1),
    fog: { color: 0x2a0a18, density: 0.012 },
    sun,
    sunDir,
    sky,
    ambient: new THREE.Color(0x4a2030),
    groundAlbedo: new THREE.Color(0xd8d0d4),
    wetGround: 0.6, wetOther: 0.12,
    env, envIntensity: 0.55,
    rain: false, dust: true,
    grade: { exposure: 0.85, sat: 1.1, lift: [0.02, 0, 0.01] },
    ambience: 'station',
    menuCam: { pos: new THREE.Vector3(12, 1.9, 17), target: new THREE.Vector3(-2, 4, -6) },
    setRT(on) { floorMat.envMapIntensity = on ? 0.45 : 1.2; },
  });
}
