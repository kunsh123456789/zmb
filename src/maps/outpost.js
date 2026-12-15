// OUTPOST TAU-7: a rain-soaked rainforest research site under a hovering lime-and-black module.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, addBounds, ringSpawns, foliage, insideCollider } from './common.js';
import { makeKit } from './kit.js';
import * as T from '../textures.js';

export function buildOutpost(renderer) {
  T.reseed(809);
  const B = new MapBuilder();
  const HALF = 62;
  const K = makeKit(B);

  // ---------- ground ----------
  const gt = T.groundJungleTex();
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.albedo, roughnessMap: gt.rough, roughness: 1, metalness: 0, envMapIntensity: 0.9 });
  addGround(B, 300, groundMat);

  // concrete pad under the module
  const padMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#7d807c'), roughness: 0.45, metalness: 0.05, envMapIntensity: 1 });
  padMat.map.repeat.set(4, 3);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.08, 18), padMat);
  pad.position.set(0, 0.04, -8); pad.receiveShadow = true; B.add(pad);

  // ---------- the hovering module ----------
  const limeMat = new THREE.MeshPhysicalMaterial({ map: T.limePanelTex(), roughness: 0.38, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 1.1 });
  const blackMat = new THREE.MeshPhysicalMaterial({ map: T.blackPanelTex('N-7'), roughness: 0.35, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5, metalness: 0.7 });
  const greyMetal = new THREE.MeshStandardMaterial({ color: 0x5a5e63, roughness: 0.45, metalness: 0.7 });

  B.box(3, 11, -9, 20, 8, 12, limeMat, { radius: 1.4, pcolor: '#a8d400' });
  B.box(-11.5, 10, -9, 9, 10.5, 12.5, blackMat, { radius: 1.6, pcolor: '#141416' });
  B.box(0, 8, -9, 16, 3, 9, darkMetal, { collide: false });
  // roof rail
  B.box(3, 19, -9, 18, 0.25, 0.25, greyMetal, { collide: false, proxy: false });
  // pillars + core
  for (const [px, pz] of [[-6, -5], [6, -5], [-6, -13], [6, -13]]) B.box(px, 0, pz, 1.2, 8, 1.2, greyMetal, {});
  B.box(0, 0, -9, 3.2, 8, 3.2, darkMetal, {});
  // under-lights (emissive discs) + real lights
  for (const lx of [-5, 0, 5]) for (const lz of [-6, -12]) B.glow(lx, 7.85, lz, 0.9, 0.12, 0.9, '#ff9a3c', 6, { proxy: false });
  B.pointLight(0xff8a3a, 90, 20, -3, 7.2, -9, {});
  B.pointLight(0xff8a3a, 90, 20, 4, 7.2, -9, {});
  // lime neon strips on the front face
  B.glow(3, 14.6, -2.9, 17, 0.18, 0.1, '#c8ff00', 6);
  B.pointLight(0xc8ff00, 30, 14, 3, 12, -1.5, { rtScale: 1.2 });

  // stairs/ramp structure to the module (decor)
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.6, metalness: 0.5 });
  for (let i = 0; i < 6; i++) B.box(-8 + i * 0.6, 0, -1.2, 0.6, 0.3 + i * 0.32, 2.2, rampMat, { collide: i > 1 });
  // railing
  B.box(-4.6, 0, -1.2, 0.12, 2.8, 2.4, greyMetal, { collide: false, proxy: false });

  // ---------- cargo containers ----------
  const contMats = {};
  const cmat = (num, scheme) => {
    const k = num + scheme;
    if (!contMats[k]) contMats[k] = new THREE.MeshStandardMaterial({ map: T.containerTex(num, scheme), roughness: 0.5, metalness: 0.35, envMapIntensity: 1 });
    return contMats[k];
  };
  const containers = [
    [-9, 0, 9, '809', 'white', 0], [-2.2, 0, 10, '465', 'white', 0], [11, 0, 7, '312', 'black', Math.PI / 2],
    [16, 0, -16, '077', 'white', 0], [-19, 0, -18, '218', 'lime', Math.PI / 2], [19, 0, 12, '540', 'white', Math.PI / 2],
    [-21, 0, 7, '996', 'white', 0], [-21, 2.6, 7, '903', 'black', 0], [5, 0, 19, '131', 'cobalt', 0],
    [-12, 0, 20, '404', 'white', 0.0], [22, 0, -4, '661', 'white', 0], [-26, 0, -6, '750', 'white', Math.PI / 2],
  ];
  for (const [x, y, z, num, scheme, rot] of containers) {
    B.box(x, y, z, 6, 2.6, 2.6, cmat(num, scheme), { radius: 0.06, rot, pcolor: scheme === 'white' ? '#d8d8d0' : scheme === 'black' ? '#161618' : scheme === 'lime' ? '#b8e800' : '#2a2cff' });
  }
  // small crates / barrels
  const crateMat = new THREE.MeshStandardMaterial({ map: T.crateTex('black'), roughness: 0.6, metalness: 0.2 });
  const crateMat2 = new THREE.MeshStandardMaterial({ map: T.crateTex('cobalt'), roughness: 0.5, metalness: 0.2 });
  for (const [x, z, m] of [[-5, 13, crateMat], [-4, 13.4, crateMat2], [9, 13, crateMat2], [14, 2, crateMat], [-14, -2, crateMat2], [7, -20, crateMat]]) {
    B.box(x, 0, z, 1.2, 1.2, 1.2, m, { radius: 0.05 });
  }
  // lime barriers
  const barMat = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4, metalness: 0.1 });
  for (const [x, z, r] of [[12, -6, 0], [14.5, -6, 0], [-13, 14, Math.PI / 2], [0, 24, 0]]) B.box(x, 0, z, 2.2, 1, 0.5, barMat, { rot: r });

  // ---------- light masts ----------
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.5, metalness: 0.7 });
  for (const [x, z] of [[-17, 14], [18, -10]]) {
    B.box(x, 0, z, 0.35, 9, 0.35, mastMat, {});
    B.box(x, 9, z, 1.8, 0.4, 0.6, mastMat, { collide: false });
    B.glow(x, 8.9, z + 0.32, 1.6, 0.12, 0.06, '#e6f0ff', 8, { proxy: false });
  }
  const flood1 = B.pointLight(0xd8e6ff, 160, 30, -17, 8.5, 14.6, { shadow: true });
  const flood2 = B.pointLight(0xd8e6ff, 160, 30, 18, 8.5, -9.4, {});
  // cobalt beacon
  B.box(24, 0, 20, 0.3, 6, 0.3, mastMat, {});
  const beaconMesh = B.glow(24, 6, 20, 0.5, 0.5, 0.5, '#2a2cff', 10);
  const beacon = B.pointLight(0x3a3cff, 60, 16, 24, 6.3, 20, {});

  // ================= DISTRICTS =================
  const stone = new THREE.MeshStandardMaterial({ map: T.concreteTex('#5f665a'), roughness: 0.9, metalness: 0 });
  stone.map.repeat.set(3, 3);
  const stoneDark = new THREE.MeshStandardMaterial({ map: T.concreteTex('#3d4239'), roughness: 0.95 });
  const labMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#d8d8d2'), roughness: 0.6, metalness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: 0.5, metalness: 0.7 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4, emissive: 0x253000 });

  // ---- NORTH: stepped ruin with a shrine on top ----
  K.block(0, -46, 26, 18, 3, stone, { uvScale: 4, pcolor: '#5a6055' });
  K.block(0, -46.5, 18, 11, 3, stone, { y0: 3, uvScale: 4, pcolor: '#5a6055' });
  K.block(0, -47.5, 10, 5, 3, stone, { y0: 6, uvScale: 4, pcolor: '#5a6055' });
  K.stairs(0, -33, '-z', 4, 3, stoneDark);
  K.stairs(0, -37, '-z', 3.5, 3, stoneDark, { y0: 3 });
  K.stairs(0, -41, '-z', 3, 3, stoneDark, { y0: 6 });
  for (const [x, z] of [[-2.6, -49.4], [2.6, -49.4], [-2.6, -45.6], [2.6, -45.6]]) B.box(x, 9, z, 0.7, 3.6, 0.7, stoneDark, { proxy: false });
  K.slab(0, 13, -47.5, 7, 5, stone, {});
  B.glow(0, 9.02, -47.5, 1.6, 0.05, 1.6, '#ff8a3a', 6, { proxy: false });
  B.pointLight(0xff8a3a, 70, 18, 0, 10.5, -47.5, {});
  // broken ruin walls flanking it: wall-run lanes
  for (const sx of [-1, 1]) {
    B.box(sx * 18, 0, -50, 1, 6, 12, stone, { uvScale: 4, pcolor: '#5a6055' });
    B.box(sx * 18, 0, -36, 1, 4.5, 8, stone, { uvScale: 4, pcolor: '#5a6055' });
    B.box(sx * 24, 0, -44, 1, 7, 10, stone, { uvScale: 4, pcolor: '#5a6055' });
  }
  for (const [x, z, h] of [[-8, -30, 2.2], [9, -31, 1.4], [-30, -40, 3.5], [30, -38, 2.6]]) K.block(x, z, 1.4, 1.4, h, stoneDark, { proxy: false });
  K.pad(-8, -26, 0, 26, -13);
  K.anchor(0, 18, -47.5); K.anchor(-14, 11, -46); K.anchor(14, 11, -46);

  // ---- WEST: research labs joined by a rooftop route ----
  const labs = [[-43, -14, 12, 9], [-46, 4, 9, 12], [-41, 22, 12, 9]];
  for (const [x, z, w, d] of labs) {
    K.block(x, z, w, d, 8, labMat, { uvScale: [6, 8], pcolor: '#d0d0ca' });
    B.glow(x, 8.01, z, w - 0.3, 0.04, 0.12, '#c8ff00', 3, { proxy: false });
    for (const sz of [-1, 1]) B.glow(x, 4.5, z + sz * (d / 2 + 0.03), w * 0.7, 0.5, 0.04, '#bfe4ff', 2.2, { proxy: false });
    B.box(x - w / 4, 8, z, 1.6, 1.0, 1.2, steel, { proxy: false }); // roof AC units (cover)
    B.box(x + w / 4, 8, z + 1, 1.2, 0.8, 1.6, steel, { proxy: false });
  }
  K.stairs(-27, -16, '-x', 2.6, 8, steel);
  K.catwalk(-43.5, -9.5, -43.5, -2, 8, 2.6, steel, { legs: 2, railMat: steel });
  K.catwalk(-43.5, 10, -43.5, 17.5, 8, 2.6, steel, { legs: 2, railMat: steel });
  B.box(-46, 8, 4, 0.4, 9, 0.4, steel, { proxy: false }); // antenna
  K.anchor(-46, 19, 4); K.anchor(-41, 13, 22);
  K.pad(-30, 24, -7, 24, 0);
  K.boost(-34, 4, 10, true);
  B.pointLight(0xc8ff00, 55, 20, -38, 10, 4, {});

  // ---- EAST: container yard under a gantry crane ----
  const schemes = ['white', 'black', 'cobalt', 'lime', 'white', 'white'];
  let ci = 0;
  const yard = [[36, -26], [44, -26], [52, -26], [36, -14], [52, -14], [36, 6], [44, 6], [52, 6], [36, 18], [44, 18], [52, 18], [44, -14]];
  const heights = [2, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 1];
  yard.forEach(([x, z], i) => {
    for (let l = 0; l < heights[i]; l++) {
      const sc = schemes[ci++ % schemes.length];
      B.box(x, l * 2.6, z, 6, 2.6, 2.6, cmat(String(100 + ci * 37 % 900), sc), { radius: 0.06, pcolor: sc === 'white' ? '#d8d8d0' : sc === 'black' ? '#161618' : sc === 'lime' ? '#b8e800' : '#2a2cff' });
    }
  });
  K.stairs(36, -9, '-z', 2, 2.6, steel);
  for (const [x, z] of [[33.5, -1.6], [33.5, 1.6], [56.5, -1.6], [56.5, 1.6]]) B.box(x, 0, z, 1, 12, 1, steel, { pcolor: '#303338' });
  K.slab(45, 12.6, 0, 25, 4, lime, { pcolor: '#b8e800' });
  B.box(45, 12.6, -1.9, 25, 1, 0.1, steel, { collide: false, proxy: false });
  K.pad(26, 0, 6, 29, 0);
  K.anchor(45, 18, 0); K.anchor(36, 11, -26); K.anchor(52, 12, 18);
  K.boost(44, -20, 12, false);
  B.pointLight(0xe6f0ff, 90, 30, 45, 11.5, 0, {});

  // ---- SOUTH: raised helipad, dropship, fuel farm, blast wall ----
  K.block(-6, 44, 18, 18, 2.4, stoneDark, { uvScale: 4, pcolor: '#3a3d38' });
  K.stairs(-6, 32, '+z', 4, 2.4, steel);
  K.stairs(6, 44, '-x', 3, 2.4, steel);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: T.decalTex('ring'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(-6, 2.42, 44); B.add(ring);
  const hull = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  B.box(-6, 2.4, 47, 4.4, 3.4, 10, hull, { radius: 0.5, pcolor: '#e0e0dc' });
  B.box(-6, 4.0, 46, 14, 0.4, 3.5, blackMat, { pcolor: '#141416' });
  B.box(-6, 4.3, 41.6, 2.6, 1.2, 1.4, new THREE.MeshPhysicalMaterial({ color: 0x07080c, roughness: 0.05, clearcoat: 1 }), { collide: false, proxy: false });
  for (const sx of [-1, 1]) B.glow(-6 + sx * 6.6, 4.2, 47.4, 0.8, 0.5, 0.6, '#4a5cff', 8, { proxy: false });
  for (const [x, z] of [[18, 38], [24, 42], [18, 48]]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 4.5, 20), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4, metalness: 0.5 }));
    tank.position.set(x, 2.25, z); tank.castShadow = true; tank.receiveShadow = true; B.add(tank);
    B.colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6, minY: 0, maxY: 4.5 });
    B.solids.push({ min: new THREE.Vector3(x - 1.8, 0, z - 1.8), max: new THREE.Vector3(x + 1.8, 4.5, z + 1.8) });
    B.proxies.push({ min: [x - 1.8, 0, z - 1.8], max: [x + 1.8, 4.5, z + 1.8], color: new THREE.Color(0xdedede), emissive: 0, refl: 0.2 });
    B.glow(x, 4.5, z, 1.2, 0.04, 1.2, '#c8ff00', 3, { proxy: false });
  }
  for (const x of [-34, -20, 14, 30]) B.box(x, 0, 55, 10, 4, 1.2, stone, { uvScale: 4, pcolor: '#5a6055' });
  K.pad(8, 38, -7, 18, 0);
  K.anchor(-6, 12, 44); K.anchor(21, 11, 43);
  B.pointLight(0x3a4cff, 60, 22, -6, 7, 44, {});
  // landing lights
  for (const [x, z] of [[-14.6, 35.4], [2.6, 35.4], [-14.6, 52.6], [2.6, 52.6]]) B.glow(x, 2.4, z, 0.5, 0.15, 0.5, '#ff3a2a', 8, { proxy: false });

  // ---- KALO ration dispensers: one under the module, three in the container yard ----
  K.dispenser(1, 0, 0, { light: true });
  K.dispenser(30, -20, -Math.PI / 2);
  K.dispenser(48, 12, Math.PI);
  K.dispenser(47, -7, 0);

  // ---- scattered cover through the jungle ----
  for (const [x, z, w, d, h] of [[-30, -28, 3, 2, 2.6], [28, -46, 2, 3, 3.2], [-52, -40, 4, 2.5, 2], [52, 40, 3, 3, 2.4], [-52, 44, 2.5, 4, 3], [-24, 44, 3, 2, 1.5], [40, -50, 3, 3, 4]]) {
    K.block(x, z, w, d, h, stoneDark, { radius: 0.4, pcolor: '#3a3d38' });
  }

  // ---------- jungle (instanced: trunks, canopy blobs, leaf cards) ----------
  const bark = new THREE.MeshStandardMaterial({ map: T.barkTex(), roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leafTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  const trees = [];
  // backdrop ring outside the bounds
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + Math.random() * 0.05;
    const r = HALF + 4 + Math.random() * 16;
    trees.push([Math.cos(a) * r, Math.sin(a) * r, false]);
  }
  // groves inside, kept off structures and the compound
  for (let k = 0; k < 600 && trees.length < 150; k++) {
    const x = (Math.random() * 2 - 1) * (HALF - 3), z = (Math.random() * 2 - 1) * (HALF - 3);
    if (Math.abs(x) < 27 && Math.abs(z) < 27) continue;
    if (insideCollider(B, x, z, 3.5)) continue;
    if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 5)) continue;
    trees.push([x, z, true]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.3, 1, 7); trunkGeo.translate(0, 0.5, 0);
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const cardGeo = new THREE.PlaneGeometry(3, 3);
  const trunksI = new THREE.InstancedMesh(trunkGeo, bark, trees.length);
  const blobsI = new THREE.InstancedMesh(blobGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true }), trees.length * 4);
  const cardsI = new THREE.InstancedMesh(cardGeo, leafMat, trees.length * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
  let nb = 0, nc = 0;
  trees.forEach(([x, z, inside], i) => {
    const h = 9 + Math.random() * 9, tr = 0.3 + Math.random() * 0.35;
    m4.compose(pv.set(x, 0, z), q.identity(), sv.set(tr, h, tr)); trunksI.setMatrixAt(i, m4);
    if (inside) {
      B.colliders.push({ minX: x - tr, maxX: x + tr, minZ: z - tr, maxZ: z + tr, noWall: tr < 0.45 });
      B.solids.push({ min: new THREE.Vector3(x - tr, 0, z - tr), max: new THREE.Vector3(x + tr, h, z + tr) });
      B.proxies.push({ min: [x - 3, h - 2, z - 3], max: [x + 3, h + 2.5, z + 3], color: new THREE.Color(0x1d3a1a), emissive: 0, refl: 0 });
    }
    for (let k = 0; k < 4; k++) {
      const sc = 2.2 + Math.random() * 2.6;
      eu.set(Math.random(), Math.random() * 6, Math.random()); q.setFromEuler(eu);
      m4.compose(pv.set(x + (Math.random() - 0.5) * 4, h - 1 + Math.random() * 3, z + (Math.random() - 0.5) * 4), q, sv.set(sc, sc * 0.6, sc));
      blobsI.setMatrixAt(nb, m4);
      blobsI.setColorAt(nb++, col.setHex([0x1d3a1a, 0x24461d, 0x173016][k % 3]));
    }
    for (let k = 0; k < 2; k++) {
      eu.set(Math.random() - 0.5, Math.random() * 6, 0); q.setFromEuler(eu);
      m4.compose(pv.set(x + (Math.random() - 0.5) * 3, h - 2 + Math.random() * 2, z + (Math.random() - 0.5) * 3), q, sv.set(1, 1, 1));
      cardsI.setMatrixAt(nc++, m4);
    }
  });
  for (const im of [trunksI, blobsI, cardsI]) { im.castShadow = true; im.receiveShadow = true; B.add(im); }
  cardsI.castShadow = false;
  // undergrowth
  foliage(B, T.fernTex(), 2600, HALF + 4, { scale: [0.6, 1.6], avoid: 0.6, clear: [4, 15, 3] });
  foliage(B, T.fernTex(), 380, HALF + 4, { scale: [1.8, 2.8], avoid: 1.5, clear: [0, 10, 9] });
  K.anchor(3, 24, -9);

  // ---------- drone ----------
  const drone = new THREE.Group();
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a2cff, roughness: 0.3, metalness: 0.5 }));
  drone.add(dBody);
  const dEye = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.6, 8) }));
  dEye.position.set(0, 0, 0.32); drone.add(dEye);
  for (const [rx, rz] of [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.35], [0.55, 0.35]]) {
    const rot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0x111111, transparent: true, opacity: 0.6 }));
    rot.position.set(rx, 0.15, rz); drone.add(rot);
  }
  const droneLight = new THREE.PointLight(0x4a5cff, 25, 10, 2);
  drone.add(droneLight);
  drone.traverse((o) => { o.castShadow = true; });
  B.add(drone);
  B.rtLights.push({ light: droneLight, range: 10, scale: 1 });

  addBounds(B, HALF, 80);

  // ---------- sky / sun / env ----------
  const sky = { top: '#203048', horizon: '#6d8297', bottom: '#2b3640' };
  const dome = skyDome(sky.top, sky.horizon, sky.bottom);
  B.add(dome);
  const sun = addSun(B, 0x9fb8ff, 1.0, new THREE.Vector3(-0.35, -1, -0.45).normalize(), 44);
  const env = buildEnv(renderer, sky.top, sky.horizon, '#1a2018', [
    { x: 0, y: 20, z: -30, w: 30, h: 6, color: '#ff8a3a', i: 1.5 },
    { x: 20, y: 8, z: 20, w: 10, h: 10, color: '#c8ff00', i: 0.6 },
  ]);

  // ---------- animation ----------
  let lightningT = 6 + Math.random() * 8, flash = 0;
  const info = {
    onLightning: null,
  };
  B.update((dt, t) => {
    beacon.intensity = Math.sin(t * 4) > 0.6 ? 70 : 3;
    beaconMesh.material.color.setRGB(0.3, 0.3, Math.sin(t * 4) > 0.6 ? 12 : 1);
    const a = t * 0.18;
    drone.position.set(Math.cos(a) * 30, 14 + Math.sin(t * 0.7) * 0.6, Math.sin(a) * 26 - 4);
    drone.rotation.y = -a + Math.PI;
    drone.rotation.z = Math.sin(t * 2) * 0.05;
    lightningT -= dt;
    if (lightningT <= 0) {
      lightningT = 9 + Math.random() * 14;
      flash = 1;
      if (info.onLightning) info.onLightning();
    }
    if (flash > 0) {
      flash = Math.max(0, flash - dt * 2.5);
      const f = flash > 0.6 ? flash : flash * (0.5 + 0.5 * Math.sin(t * 60));
      sun.intensity = 1.0 + f * 9;
      dome.material.uniforms.uFlash.value = f * 1.4;
    }
    flood1.intensity = 160 * (Math.random() > 0.995 ? 0.2 : 1);
  });

  return Object.assign(info, {
    id: 'outpost',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(4, 0, 15),
    playerYaw: 0,
    spawns: ringSpawns(B, HALF - 4, 24),
    fog: { color: 0x56677a, density: 0.017 },
    pads: K.pads, boosts: K.boosts, anchors: K.anchors, dispensers: K.dispensers,
    sun,
    sunDir: new THREE.Vector3(-0.35, -1, -0.45).normalize(),
    sky,
    ambient: new THREE.Color(0x1c2632),
    groundAlbedo: new THREE.Color(0x232318),
    wetGround: 0.55, wetOther: 0.15,
    env, envIntensity: 0.55,
    rain: true, dust: false,
    grade: { exposure: 1.15, sat: 1.1, lift: [0.0, 0.01, 0.025] },
    ambience: 'jungle',
    menuCam: { pos: new THREE.Vector3(13, 1.7, 21), target: new THREE.Vector3(-2, 7, -8) },
    setRT(on) { groundMat.envMapIntensity = on ? 0.35 : 0.9; padMat.envMapIntensity = on ? 0.4 : 1; },
  });
}
