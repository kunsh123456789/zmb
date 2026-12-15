// PLANT 26: a hot-pink ration processing hall run by a fictional food conglomerate.
// Raised conveyor lines carry you along, vats you can walk across, an office mezzanine,
// a racked warehouse, a packaging tower and an overhead crane.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, ringSpawns } from './common.js';
import { makeKit } from './kit.js';
import { buildMannequin } from '../zombies.js';
import * as T from '../textures.js';

export function buildPlant(renderer) {
  T.reseed(2600);
  const B = new MapBuilder();
  const HALF = 52;
  const H = 18;
  const PINK = 0xff1f7a;
  const K = makeKit(B);

  const ft = T.stationFloorTex();
  const floorMat = new THREE.MeshStandardMaterial({ map: ft.albedo, roughnessMap: ft.rough, roughness: 0.7, metalness: 0.05, color: 0xfff4f8, envMapIntensity: 1.2 });
  addGround(B, HALF * 2 + 2, floorMat);
  const target = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshStandardMaterial({ map: T.targetDecalTex(), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  target.rotation.x = -Math.PI / 2; target.position.set(0, 0.01, 6); B.add(target);

  // ---------- walls ----------
  const wallMats = [1, 2, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: T.pinkWallTex(n), roughness: 0.45, metalness: 0.05 }));
  const W = 1.2;
  const panels = 9, pw = (HALF * 2) / panels;
  for (let i = 0; i < panels; i++) {
    const x = -HALF + pw / 2 + i * pw;
    const o = { pcolor: '#f0d0dc', uvScale: [pw, 14] };
    B.box(x, 0, -HALF - W / 2, pw, H, W, wallMats[i % 4], o);
    B.box(x, 0, HALF + W / 2, pw, H, W, wallMats[(i + 1) % 4], o);
    B.box(-HALF - W / 2, 0, x, W, H, pw, wallMats[(i + 2) % 4], o);
    B.box(HALF + W / 2, 0, x, W, H, pw, wallMats[(i + 3) % 4], o);
  }
  // ceiling: pink coffers with rings of light (solid)
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xd8185f, roughness: 0.5, metalness: 0.2 });
  B.box(0, H, 0, HALF * 2 + 4, 1, HALF * 2 + 4, ceilMat, { pcolor: '#c01050' });
  for (const [r, n] of [[11, 12], [32, 20]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    B.glow(Math.cos(a) * r, H - 0.1, Math.sin(a) * r, 2.6, 0.1, 0.6, '#ffe6f0', 7, { proxy: i % 4 === 0 });
  }
  for (const s of [-1, 1]) B.glow(s * (HALF - 0.2), 0.02, 0, 0.25, 0.05, HALF * 2, '#ff1f7a', 6, { proxy: false });
  for (const s of [-1, 1]) B.glow(0, 0.02, s * (HALF - 0.2), HALF * 2, 0.05, 0.25, '#ff1f7a', 6, { proxy: false });

  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5, metalness: 0.7 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.3, clearcoat: 0.6 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.4, metalness: 0.1 });

  // ---------- the ration monolith ----------
  const ration = T.rationTex();
  const rationMat = new THREE.MeshPhysicalMaterial({ map: ration, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  B.box(0, 0, -4, 6, 0.6, 3.4, white, { radius: 0.1, pcolor: '#eeeeea' });
  B.box(-1.3, 0.6, -4, 2.3, 7.5, 1.0, rationMat, { radius: 0.06, pcolor: '#ff2a7a' });
  B.box(1.3, 0.6, -4, 2.3, 6.2, 1.0, rationMat, { radius: 0.06, pcolor: '#ff2a7a' });
  B.pointLight(PINK, 60, 16, 0, 3, -1.5, { rtScale: 1.2 });

  // ---------- pallets of ration packs ----------
  const pallet = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.7, metalness: 0.4 });
  const packGeo = new THREE.BoxGeometry(0.55, 0.9, 0.25);
  const MAXP = 3200;
  const packs = new THREE.InstancedMesh(packGeo, rationMat, MAXP);
  let n = 0;
  const m4 = new THREE.Matrix4();
  const stack = (x, z, rows, cols, layers) => {
    B.box(x, 0, z, cols * 0.6 + 0.2, 0.18, rows * 0.3 + 0.2, pallet, { proxy: false });
    for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (n >= MAXP) return;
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
  stack(-24, 6, 4, 4, 2); stack(22, -16, 6, 4, 1); stack(-26, -14, 4, 3, 3); stack(26, 8, 4, 4, 2);

  // ---------- NORTH: raised conveyor lines (they carry you) ----------
  const beltFrame = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.35, metalness: 0.2 });
  const moving = [];
  const LINE_Z = -36, LINE_Y = 4;
  for (const [cx, len, sp] of [[-30, 28, 3.2], [0, 24, -3.2], [30, 28, 3.2]]) {
    K.slab(cx, LINE_Y, LINE_Z, len, 3, beltFrame, { t: 0.5, pcolor: '#eeeeea' });
    for (let x = cx - len / 2 + 0.6; x <= cx + len / 2; x += len / 5) for (const s of [-1, 1]) B.box(x, 0, LINE_Z + s * 1.2, 0.35, LINE_Y - 0.5, 0.35, steel, { proxy: false });
    for (const s of [-1, 1]) B.box(cx, LINE_Y, LINE_Z + s * 1.42, len, 0.35, 0.16, beltFrame, { collide: false, proxy: false });
    K.belt(cx, LINE_Z, len - 0.4, false, { y: LINE_Y, speed: sp, w: 2.2 });
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(packGeo, rationMat);
      p.rotation.z = Math.PI / 2; p.position.set(cx - len / 2 + (i + 0.5) * len / 6, LINE_Y + 0.15, LINE_Z + (i % 2 ? 0.5 : -0.5)); p.castShadow = true;
      B.add(p); moving.push({ p, x0: cx - len / 2 + 0.6, x1: cx + len / 2 - 0.6, sp });
    }
    // scanner gate over the middle of each line
    B.box(cx - 1.5, LINE_Y, LINE_Z - 1.3, 0.3, 3, 0.3, beltFrame, { proxy: false });
    B.box(cx - 1.5, LINE_Y, LINE_Z + 1.3, 0.3, 3, 0.3, beltFrame, { proxy: false });
    B.box(cx - 1.5, LINE_Y + 3, LINE_Z, 0.5, 0.4, 3.5, beltFrame, { collide: false, proxy: false });
    B.glow(cx - 1.5, LINE_Y + 2.9, LINE_Z, 0.3, 0.06, 3, '#ff1f7a', 8, { proxy: false });
  }
  for (const x of [-42, 0, 42]) K.stairs(x, -29.5, '-z', 2.2, LINE_Y, steel);
  // the old ground-level line + scanner
  B.box(4, 0, -24, 20, 0.9, 1.8, beltFrame, { pcolor: '#eeeeea' });
  K.belt(4, -24, 19.6, false, { y: 0.9, speed: 1.2, w: 1.4 });
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(packGeo, rationMat);
    p.rotation.z = Math.PI / 2; p.position.set(-5.5 + i * 2.2, 1.25, -24); p.castShadow = true;
    B.add(p); moving.push({ p, x0: -5.5, x1: 13.5, sp: 1.2 });
  }
  B.box(-1, 0, -24, 0.4, 3.2, 2.4, beltFrame, { collide: false });
  B.box(4, 0, -24, 0.4, 3.2, 2.4, beltFrame, { collide: false, proxy: false });
  B.box(1.5, 3.2, -24, 5.4, 0.5, 2.4, beltFrame, { collide: false });
  const scan = B.glow(1.5, 3.1, -24, 5, 0.06, 0.3, '#ff1f7a', 8, { proxy: false });
  K.anchor(-30, 11, -36); K.anchor(30, 11, -36);

  // ---------- display alcoves with white suits (north wall) ----------
  for (const x of [-21, -15, -9, -3]) {
    B.box(x, 0, -HALF + 0.9, 4, 0.5, 1.8, white, { radius: 0.05 });
    B.box(x - 2.1, 0, -HALF + 0.9, 0.3, 5, 1.8, pinkMat, {});
    B.box(x + 2.1, 0, -HALF + 0.9, 0.3, 5, 1.8, pinkMat, {});
    B.glow(x, 4.9, -HALF + 1.6, 3.6, 0.08, 0.15, '#ffe6f0', 6, { proxy: false });
    const suit = buildMannequin();
    suit.position.set(x, 0.5, -HALF + 0.9);
    suit.scale.setScalar(1.05);
    suit.traverse((o) => { o.castShadow = true; });
    B.add(suit);
  }

  // ---------- WEST: vats joined by catwalks ----------
  const vatMat = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.3, metalness: 0.6 });
  const VR = 4.5, VH = 10;
  for (const z of [-18, 0, 18]) {
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(VR, VR, VH, 28), vatMat);
    vat.position.set(-42, VH / 2, z); vat.castShadow = true; vat.receiveShadow = true; B.add(vat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(VR + 0.05, VR + 0.05, 0.8, 28), pinkMat);
    band.position.set(-42, 6, z); B.add(band);
    B.colliders.push({ minX: -42 - VR, maxX: -42 + VR, minZ: z - VR, maxZ: z + VR, minY: 0, maxY: VH });
    B.solids.push({ min: new THREE.Vector3(-42 - VR, 0, z - VR), max: new THREE.Vector3(-42 + VR, VH, z + VR) });
    B.proxies.push({ min: [-42 - VR, 0, z - VR], max: [-42 + VR, VH, z + VR], color: new THREE.Color(0xeeeeea), emissive: 0, refl: 0.3 });
    B.glow(-42, VH + 0.01, z, 3, 0.04, 3, '#ff1f7a', 3, { proxy: false });
    B.box(-42, VH, z, 0.8, H - VH, 0.8, steel, { proxy: false, collide: false }); // feed pipe to the ceiling
  }
  K.catwalk(-42, -13.5, -42, -4.5, VH, 2.2, steel, { railMat: steel });
  K.catwalk(-42, 4.5, -42, 13.5, VH, 2.2, steel, { railMat: steel });
  K.stairs(-25, -18, '-x', 2.4, VH, steel);
  K.pad(-30, 18, -8, 28, 0);
  B.pointLight(PINK, 60, 20, -34, 7, 0, {});
  K.anchor(-42, 15, -9); K.anchor(-42, 15, 9);

  // ---------- overhead pipe runs (grapple up, run along them) ----------
  for (const z of [-18, 18]) {
    B.box(-6, 14.4, z, 72, 1.2, 1.2, steel, { pcolor: '#2a2a2e' });
    B.glow(-6, 14.38, z, 72, 0.04, 0.3, '#ff1f7a', 2, { proxy: false });
    for (const x of [-30, 0, 24]) B.box(x, 15.6, z, 0.3, H - 15.6, 0.3, steel, { collide: false, proxy: false });
    K.anchor(-20, 17, z); K.anchor(10, 17, z);
  }

  // ---------- EAST: office mezzanine ----------
  const deskMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffd0e0, transparent: true, opacity: 0.25, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const MZ = 5;
  K.slab(42, MZ, 0, 16, 56, steel, { t: 0.5, pcolor: '#2a2a2e' });
  for (const x of [35, 49]) for (let z = -26; z <= 26; z += 8.66) B.box(x, 0, z, 0.4, MZ - 0.5, 0.4, steel, { proxy: false });
  K.stairs(27.5, -24, '+x', 2.4, MZ, steel);
  K.stairs(27.5, 24, '+x', 2.4, MZ, steel);
  K.parapet(42, 0, 16, 56, MZ, steel, 1.0, [2]);
  B.box(34.12, MZ, 0, 0.25, 1.0, 44, steel, { proxy: false });   // west edge rail between the stair landings
  // offices on top: glass partitions + desks
  for (const z of [-18, -6, 6, 18]) {
    B.box(42, MZ, z - 4, 12, 2.6, 0.12, glassMat, { cast: false, proxy: false });
    B.box(38, MZ, z, 2, 0.8, 1, deskMat, { proxy: false });
    B.box(45, MZ, z + 1, 2, 0.8, 1, deskMat, { proxy: false });
    B.box(47, MZ, z - 1.5, 0.8, 1.8, 2.2, pinkMat, { proxy: false });
  }
  // cubicles underneath
  for (const z of [-20, -10, 0, 10, 20]) {
    B.box(42, 0, z, 10, 1.6, 0.12, pinkMat, { proxy: false });
    B.box(40, 0, z + 2, 2, 0.8, 1, deskMat, { proxy: false });
  }
  B.glow(42, MZ - 0.52, 0, 10, 0.04, 40, '#ffe6f0', 3, { proxy: false });
  B.pointLight(0xfff0f5, 50, 18, 42, 3.8, 0, {});
  K.anchor(42, 12, -12); K.anchor(42, 12, 12);

  // ---------- SOUTH: racked warehouse ----------
  const rack = (x, z) => {
    const L = 10, D = 1.6, RH = 5.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(x + sx * (L / 2 - 0.08), 0, z + sz * (D / 2 - 0.08), 0.14, RH, 0.14, pinkMat, { collide: false, proxy: false });
    for (const y of [0.15, 1.95, 3.75, RH - 0.12]) B.box(x, y, z, L, 0.12, D, steel, { collide: false, proxy: false, cast: y > 5 });
    for (const y of [0.27, 2.07, 3.87]) for (let r = 0; r < 3; r++) for (let c = 0; c < 15; c++) {
      if (n >= MAXP || Math.random() < 0.18) continue;
      m4.makeTranslation(x + (c - 7) * 0.62, y + 0.45, z + (r - 1) * 0.42);
      packs.setMatrixAt(n++, m4);
    }
    B.colliders.push({ minX: x - L / 2, maxX: x + L / 2, minZ: z - D / 2, maxZ: z + D / 2, minY: 0, maxY: RH });
    B.solids.push({ min: new THREE.Vector3(x - L / 2, 0, z - D / 2), max: new THREE.Vector3(x + L / 2, RH, z + D / 2) });
    B.proxies.push({ min: [x - L / 2, 0, z - D / 2], max: [x + L / 2, RH, z + D / 2], color: new THREE.Color('#ff2a7a'), emissive: 0, refl: 0 });
  };
  for (const z of [34, 40, 46]) for (const x of [-38, -24, -10, 4]) rack(x, z);
  stack(-31, 37, 4, 3, 3); stack(-17, 43, 4, 3, 2); stack(-3, 37, 4, 3, 3); stack(-31, 49.5, 3, 4, 2); stack(11, 43, 4, 3, 1);
  K.boost(-17, 31, 34, false);
  B.pointLight(0xfff0f5, 60, 22, -17, 9, 40, {});
  K.anchor(-31, 11, 40); K.anchor(-3, 11, 40);

  // ---------- SE: packaging tower ----------
  const towerMat = new THREE.MeshStandardMaterial({ map: T.pinkWallTex(2), roughness: 0.45 });
  K.block(30, 40, 10, 10, 10, towerMat, { pcolor: '#f0d0dc', uvScale: [10, 14] });
  K.stairs(23.8, 47.5, '-z', 2.4, 10, steel);
  K.parapet(30, 40, 10, 10, 10, beltFrame, 0.8, [2]);
  const kaloSign = new THREE.MeshStandardMaterial({ map: T.pinkSignTex(['KALO']), emissiveMap: T.pinkSignTex(['KALO']), emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.4 });
  const ks = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), kaloSign);
  ks.position.set(30, 6.5, 34.98); ks.rotation.y = Math.PI; B.add(ks);
  K.pad(27.5, 40, -15.5, 18, 0, { y: 10 });                                // tower roof -> crane
  K.anchor(30, 16, 40);

  // ---------- overhead crane (y 12) ----------
  K.catwalk(14, -51, 14, 48, 12, 3, steel, { railMat: pinkMat });
  for (const z of [-48, 48]) B.box(14, 12, z, 3.4, H - 12, 0.5, steel, { collide: false, proxy: false });
  B.box(14, 9.6, 6, 1.6, 1.6, 1.6, pinkMat, { collide: false });          // hanging hook block
  B.box(14, 11.2, 6, 0.08, 0.6, 0.08, steel, { collide: false, proxy: false });
  K.stairs(30, -50, '-x', 2, 12, steel);                                   // stair run up to the crane's north end
  K.boost(14, 0, 40, true, { y: 12 });
  K.anchor(14, 16.5, -28); K.anchor(14, 16.5, 28);

  // ---------- signage ----------
  const sign = (tex, x, y, z, w, h, rotY, intensity) => {
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: intensity, roughness: 0.4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY; B.add(m);
  };
  sign(T.pinkSignTex(['EAT.', 'WORK.', 'ENDURE.']), 0, 11, -HALF + 0.02, 16, 8, 0, 0.9);
  sign(T.pinkSignTex(['2400 KCAL', 'GUARANTEED'], true), -HALF + 0.02, 13, 0, 14, 7, Math.PI / 2, 0.8);
  sign(T.pinkSignTex(['HUNGER IS', 'A CHOICE'], false), HALF - 0.02, 11, 0, 14, 7, -Math.PI / 2, 0.9);
  sign(T.posterTex('white'), -24, 11, HALF - 0.02, 6, 11, Math.PI, 0.7);
  sign(T.pinkSignTex(['SHIFT 26', 'NEVER ENDS'], true), 30, 13.5, HALF - 0.02, 12, 6, Math.PI, 0.8);

  packs.count = n; packs.castShadow = true; packs.receiveShadow = true;
  B.add(packs);

  // ---------- lights ----------
  const ceil = [];
  for (const [x, z] of [[-30, -20], [30, -20], [-30, 20], [30, 20], [0, -30], [0, 28]]) ceil.push(B.pointLight(0xfff0f5, 120, 34, x, H - 3, z, { shadow: x < 0 && z < 0 }));
  B.pointLight(PINK, 50, 20, -HALF + 2, 3, 30, {});
  B.pointLight(PINK, 50, 20, HALF - 2, 3, -36, {});
  const scanLight = B.pointLight(PINK, 40, 10, 1.5, 2.6, -24, {});

  const sky = { top: '#2a0614', horizon: '#3a0a1e', bottom: '#1a0410' };
  B.add(skyDome(sky.top, sky.horizon, sky.bottom));
  const sunDir = new THREE.Vector3(0.2, -1, 0.15).normalize();
  const sun = addSun(B, 0xffe6ee, 0.0, sunDir, 30, 1024);
  sun.castShadow = false;
  const env = buildEnv(renderer, '#ff8ab4', '#f0d8e2', '#f6f2f2', [
    { x: 0, y: 17, z: 0, w: 60, h: 0.5, d: 60, color: '#ffe6f0', i: 1.6 },
    { x: -50, y: 4, z: 0, w: 0.5, h: 6, d: 80, color: '#ff1f7a', i: 1.4 },
  ]);

  let alarmOn = false;
  const info = { setAlarm(on) { alarmOn = on; } };
  B.update((dt, t) => {
    for (const m of moving) {
      m.p.position.x += dt * m.sp;
      if (m.p.position.x > m.x1) m.p.position.x = m.x0;
      if (m.p.position.x < m.x0) m.p.position.x = m.x1;
    }
    const s = 0.5 + 0.5 * Math.sin(t * 3);
    scan.material.color.setRGB(8 * s + 1, 0.2, 2 * s + 0.4);
    scanLight.intensity = 15 + 40 * s;
    const a = alarmOn ? Math.max(0, Math.sin(t * 5)) : 0;
    ceil[3].intensity = alarmOn ? 50 + a * 90 : (Math.random() > 0.97 ? 15 : 120);
  });

  return Object.assign(info, {
    id: 'plant',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 15),
    playerYaw: 0,
    spawns: ringSpawns(B, HALF - 4, 24, 2),
    fog: { color: 0x2a0a18, density: 0.009 },
    pads: K.pads, boosts: K.boosts, anchors: K.anchors, belts: K.belts,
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
