// TAU-7 TRIAL SITE: the story's chapter 01 level. One long route through a jungle canyon, zone after
// zone, so you push forward through the husks instead of circling an arena:
//   landing pad -> jungle trail -> commissary plaza -> lab street -> container yard (gantry crane)
//   -> ravine -> ziggurat plaza -> south road -> extraction pad
// Everything off the route is rock wall and jungle. The rock walls are wall-runnable.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, addBounds, foliage } from './common.js';
import { makeKit } from './kit.js';
import * as T from '../textures.js';

// open zones [x0, x1, z0, z1]; they overlap or touch where the route passes from one to the next
const ZONES = [
  [-74, -50, 54, 76], // landing pad
  [-70, -54, 20, 60], // jungle trail
  [-76, -42, -6, 22], // commissary plaza
  [-42, -6, -4, 24], // lab street (labs stand along its edges)
  [-26, 6, -66, 0], // container yard
  [-26, 46, -78, -58], // ravine
  [28, 76, -58, -6], // ziggurat plaza
  [50, 72, -6, 50], // south road
  [20, 72, 44, 76], // extraction pad
];

export function buildTrial(renderer) {
  T.reseed(2607);
  const B = new MapBuilder();
  const HALF = 80;
  const K = makeKit(B);

  // ---------- ground ----------
  const gt = T.groundJungleTex();
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.albedo, roughnessMap: gt.rough, roughness: 1, metalness: 0, envMapIntensity: 0.9 });
  addGround(B, 400, groundMat);

  const padMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#7d807c'), roughness: 0.45, metalness: 0.05, envMapIntensity: 1 });
  const floor = (x, z, w, d, rep = [4, 3]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), padMat.clone());
    m.material.map = padMat.map.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(rep[0], rep[1]);
    m.position.set(x, 0.04, z); m.receiveShadow = true; B.add(m);
    return m;
  };

  const limeMat = new THREE.MeshPhysicalMaterial({ map: T.limePanelTex(), roughness: 0.38, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 1.1 });
  const blackMat = new THREE.MeshPhysicalMaterial({ map: T.blackPanelTex('T-7'), roughness: 0.35, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5, metalness: 0.7 });
  const greyMetal = new THREE.MeshStandardMaterial({ color: 0x5a5e63, roughness: 0.45, metalness: 0.7 });
  const stone = new THREE.MeshStandardMaterial({ map: T.concreteTex('#5f665a'), roughness: 0.9, metalness: 0 });
  stone.map.repeat.set(3, 3);
  const stoneDark = new THREE.MeshStandardMaterial({ map: T.concreteTex('#3d4239'), roughness: 0.95 });
  const labMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#d8d8d2'), roughness: 0.6, metalness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: 0.5, metalness: 0.7 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4, emissive: 0x253000 });
  const hull = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  const crateMat = new THREE.MeshStandardMaterial({ map: T.crateTex('black'), roughness: 0.6, metalness: 0.2 });
  const crateMat2 = new THREE.MeshStandardMaterial({ map: T.crateTex('cobalt'), roughness: 0.5, metalness: 0.2 });
  const barMat = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4, metalness: 0.1 });
  const contMats = {};
  const cmat = (num, scheme) => {
    const k = num + scheme;
    if (!contMats[k]) contMats[k] = new THREE.MeshStandardMaterial({ map: T.containerTex(num, scheme), roughness: 0.5, metalness: 0.35, envMapIntensity: 1 });
    return contMats[k];
  };
  const PC = { white: '#d8d8d0', black: '#161618', lime: '#b8e800', cobalt: '#2a2cff' };
  const container = (x, y, z, num, scheme, rot = 0) => B.box(x, y, z, 6, 2.6, 2.6, cmat(num, scheme), { radius: 0.06, rot, pcolor: PC[scheme] });
  const crate = (x, z, m = crateMat, y = 0) => B.box(x, y, z, 1.2, 1.2, 1.2, m, { radius: 0.05 });
  const boulder = (x, z, w, d, h) => K.block(x, z, w, d, h, stoneDark, { radius: 0.4, pcolor: '#3a3d38' });
  const mast = (x, z, col = 0xd8e6ff, intensity = 150, range = 28, lightDir = 1) => {
    B.box(x, 0, z, 0.35, 9, 0.35, steel, {});
    B.box(x, 9, z, 1.8, 0.4, 0.6, steel, { collide: false });
    B.glow(x, 8.9, z + 0.32 * lightDir, 1.6, 0.12, 0.06, '#e6f0ff', 8, { proxy: false });
    return B.pointLight(col, intensity, range, x, 8.5, z + 0.6 * lightDir, {});
  };

  // ================= the canyon =================
  // 4 m cells; any closed cell touching an open one becomes a rock column. Their colliders run far
  // above the rock so nobody climbs out of the route; the RT proxy matches what you see.
  const CELL = 4, N = (HALF * 2) / CELL;
  const open = new Uint8Array(N * N);
  const cx = (i) => -HALF + (i + 0.5) * CELL;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx(i), z = cx(j);
    if (ZONES.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) open[j * N + i] = 1;
  }
  const rocks = [], interior = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (open[j * N + i]) continue;
    let edge = false;
    for (let dj = -1; dj <= 1 && !edge; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < N && b < N && open[b * N + a]) { edge = true; break; }
    }
    if (edge) rocks.push([cx(i), cx(j)]); else interior.push([cx(i), cx(j)]);
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true });
  const rockGeo = new THREE.BoxGeometry(1, 1, 1); rockGeo.translate(0, 0.5, 0);
  const rockI = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  const lumpGeo = new THREE.DodecahedronGeometry(1, 0);
  const lumpI = new THREE.InstancedMesh(lumpGeo, rockMat, rocks.length * 3);
  const mossI = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }), rocks.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
  let nl = 0;
  rocks.forEach(([x, z], k) => {
    const h = 11 + T.rnd() * 9;
    const w = CELL + 0.3;
    m4.compose(pv.set(x, 0, z), q.identity(), sv.set(w, h, w)); rockI.setMatrixAt(k, m4);
    rockI.setColorAt(k, col.setHSL(0.22 + T.rnd() * 0.06, 0.08, 0.16 + T.rnd() * 0.06));
    B.solids.push({ min: new THREE.Vector3(x - w / 2, 0, z - w / 2), max: new THREE.Vector3(x + w / 2, h, z + w / 2) });
    B.proxies.push({ min: [x - w / 2, 0, z - w / 2], max: [x + w / 2, h, z + w / 2], color: new THREE.Color(0x2d3229), emissive: 0, refl: 0 });
    // lumps break up the block silhouette; moss on top
    for (let l = 0; l < 3; l++) {
      const s = 1.4 + T.rnd() * 1.8;
      eu.set(T.rnd() * 3, T.rnd() * 3, T.rnd() * 3); q.setFromEuler(eu);
      m4.compose(pv.set(x + (T.rnd() - 0.5) * 3, h * (0.25 + T.rnd() * 0.75), z + (T.rnd() - 0.5) * 3), q, sv.set(s, s * 0.8, s));
      lumpI.setMatrixAt(nl, m4);
      lumpI.setColorAt(nl++, col.setHSL(0.2 + T.rnd() * 0.08, 0.1, 0.14 + T.rnd() * 0.08));
    }
    q.identity();
    m4.compose(pv.set(x, h, z), q, sv.set(2.6 + T.rnd(), 1 + T.rnd() * 0.8, 2.6 + T.rnd())); mossI.setMatrixAt(k, m4);
    mossI.setColorAt(k, col.setHex([0x1d3a1a, 0x24461d, 0x173016][k % 3]));
  });
  lumpI.count = nl;
  // colliders: one per run of rock along x (fewer boxes for physics to test)
  const rowRuns = new Map();
  for (const [x, z] of rocks) { if (!rowRuns.has(z)) rowRuns.set(z, []); rowRuns.get(z).push(x); }
  for (const [z, xs] of rowRuns) {
    xs.sort((a, b) => a - b);
    let a = xs[0], b = xs[0];
    const flush = () => B.colliders.push({ minX: a - CELL / 2 - 0.15, maxX: b + CELL / 2 + 0.15, minZ: z - CELL / 2 - 0.15, maxZ: z + CELL / 2 + 0.15, minY: 0, maxY: 60 });
    for (let k = 1; k < xs.length; k++) { if (xs[k] - b > CELL + 0.1) { flush(); a = xs[k]; } b = xs[k]; }
    flush();
  }
  for (const im of [rockI, lumpI, mossI]) { im.castShadow = true; im.receiveShadow = true; B.add(im); }

  // ================= 1. LANDING PAD (start) =================
  K.block(-62, 68, 14, 12, 2.4, stoneDark, { uvScale: 4, pcolor: '#3a3d38' });
  K.stairs(-62, 59, '+z', 4, 2.4, steel);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ map: T.decalTex('ring'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(-62, 2.42, 68); B.add(ring);
  B.box(-62, 2.4, 70, 4.4, 3.4, 9, hull, { radius: 0.5, pcolor: '#e0e0dc' });
  B.box(-62, 4.0, 69, 13, 0.4, 3.2, blackMat, { pcolor: '#141416' });
  for (const sx of [-1, 1]) B.glow(-62 + sx * 6.1, 4.2, 70.4, 0.8, 0.5, 0.6, '#4a5cff', 8, { proxy: false });
  for (const [x, z] of [[-68.6, 62.4], [-55.4, 62.4], [-68.6, 73.6], [-55.4, 73.6]]) B.glow(x, 2.4, z, 0.5, 0.15, 0.5, '#ff3a2a', 8, { proxy: false });
  B.pointLight(0x3a4cff, 50, 20, -62, 7, 66, {});
  crate(-57, 57, crateMat2); crate(-56, 58.4); crate(-68, 57);

  // ================= 2. JUNGLE TRAIL =================
  boulder(-66, 48, 3, 2, 2.2); boulder(-57, 40, 2.4, 3, 1.6); boulder(-64, 33, 4, 2.5, 2.6); boulder(-58, 26, 2.5, 2, 1.4);
  // a fallen gate and a burned-out cart
  B.box(-62, 0, 44, 6, 0.6, 0.8, darkMetal, { rot: 0.35 });
  container(-59, 0, 34, '218', 'lime', Math.PI / 2);
  K.boost(-62, 50, 10, true);
  K.boost(-61, 28, 8, true);
  const trailMast = mast(-55.5, 38, 0xd8e6ff, 120, 24);

  // ================= 3. COMMISSARY PLAZA =================
  floor(-58, 6, 30, 24, [5, 4]);
  // hovering module over the dispenser
  B.box(-58, 10, -1, 18, 7, 10, limeMat, { radius: 1.3, pcolor: '#a8d400' });
  B.box(-70, 9.5, -1, 7, 9, 10.5, blackMat, { radius: 1.4, pcolor: '#141416' });
  for (const [px, pz] of [[-64, 3], [-52, 3], [-64, -4], [-52, -4]]) B.box(px, 0, pz, 1.1, 10, 1.1, greyMetal, {});
  for (const lx of [-62, -58, -54]) B.glow(lx, 9.85, 2, 0.9, 0.12, 0.9, '#ff9a3c', 6, { proxy: false });
  B.pointLight(0xff8a3a, 90, 20, -58, 9, 2, {});
  B.glow(-58, 13.2, 4.05, 16, 0.18, 0.1, '#c8ff00', 6);
  K.dispenser(-58, 1, 0, { light: true });
  container(-70, 0, 14, '809', 'white', 0); container(-46, 0, 16, '465', 'white', Math.PI / 2);
  container(-48, 0, -2, '540', 'black', 0); container(-48, 2.6, -2, '131', 'cobalt', 0);
  crate(-66, 9); crate(-65, 10.4, crateMat2); crate(-50, 9, crateMat2);
  for (const [x, z, r] of [[-62, 16, 0], [-52, 14, 0], [-44, 6, Math.PI / 2]]) B.box(x, 0, z, 2.2, 1, 0.5, barMat, { rot: r });
  K.anchor(-58, 18, 8);

  // ================= 4. LAB STREET =================
  floor(-24, 10, 36, 12, [6, 2]);
  const labs = [[-34, 0, 10, 8], [-16, 0, 10, 8], [-25, 20, 12, 8]];
  for (const [x, z, w, d] of labs) {
    K.block(x, z, w, d, 8, labMat, { uvScale: [6, 8], pcolor: '#d0d0ca' });
    B.glow(x, 8.01, z, w - 0.3, 0.04, 0.12, '#c8ff00', 3, { proxy: false });
    const face = z < 10 ? 1 : -1;
    B.glow(x, 4.5, z + face * (d / 2 + 0.03), w * 0.7, 0.5, 0.04, '#bfe4ff', 2.2, { proxy: false });
    B.box(x - w / 4, 8, z, 1.6, 1.0, 1.2, steel, { proxy: false });
    B.box(x + w / 4, 8, z - face, 1.2, 0.8, 1.6, steel, { proxy: false });
  }
  K.stairs(-40, 5.5, '+x', 2.6, 8, steel); // up onto lab 1's roof from the street
  K.catwalk(-30, 4, -30, 16, 8, 2.4, steel, { legs: 2, railMat: steel }); // lab 1 -> lab 3 across the street
  K.catwalk(-29, 0, -21, 0, 8, 2.4, steel, { legs: 2, railMat: steel }); // lab 1 -> lab 2
  crate(-26, 7); crate(-25, 8.2, crateMat2); crate(-12, 13); crate(-20, 14, crateMat2);
  container(-9, 0, 18, '996', 'white', Math.PI / 2);
  K.boost(-24, 11, 14, false);
  B.pointLight(0xc8ff00, 55, 22, -25, 10, 10, {});
  mast(-8, 2, 0xd8e6ff, 120, 26);
  mast(-41, 16, 0xd8e6ff, 100, 24, -1);

  // ================= 5. CONTAINER YARD =================
  floor(-10, -33, 32, 66, [5, 10]);
  const sch = ['white', 'black', 'cobalt', 'white', 'lime', 'white'];
  let ci = 0;
  for (const [x, z, n, rot] of [[-20, -8, 2, 0], [-2, -12, 1, 0], [-21, -24, 1, Math.PI / 2], [1, -26, 3, Math.PI / 2], [-14, -40, 2, 0], [-1, -48, 1, 0], [-21, -44, 3, Math.PI / 2], [-8, -58, 1, 0]]) {
    for (let l = 0; l < n; l++) container(x, l * 2.6, z, String(100 + (ci * 37) % 900), sch[ci++ % sch.length], rot);
  }
  // gantry crane across the yard; the lime pad throws you up onto it
  for (const [x, z] of [[-23.5, -31.6], [-23.5, -28.4], [3.5, -31.6], [3.5, -28.4]]) B.box(x, 0, z, 1, 12, 1, steel, { pcolor: '#303338' });
  K.slab(-10, 12.6, -30, 28, 4, lime, { pcolor: '#b8e800' });
  B.box(-10, 12.6, -31.9, 28, 1, 0.1, steel, { collide: false, proxy: false });
  K.pad(-10, -21, 0, 29, -6);
  K.dispenser(-18, -16, Math.PI / 2);
  K.dispenser(-2, -38, -Math.PI / 2);
  K.dispenser(-14, -54, 0);
  K.anchor(-10, 18, -30); K.anchor(-20, 12, -50);
  B.pointLight(0xe6f0ff, 90, 30, -10, 11.5, -30, {});
  const yardMast = mast(4, -6, 0xd8e6ff, 140, 28, -1);

  // ================= 6. RAVINE =================
  for (const sx of [0, 1]) B.box(-2 + sx * 22, 0, -70, 1, 5 + sx, 9, stone, { uvScale: 4, pcolor: '#5a6055' }); // broken walls: wall-run them
  B.box(10, 0, -64, 10, 4, 1, stone, { uvScale: 4, pcolor: '#5a6055' });
  boulder(4, -73, 3, 2.5, 2.2); boulder(16, -60.5, 2.5, 2, 1.6); boulder(30, -72, 4, 3, 2.8); boulder(38, -62, 2, 2, 1.4);
  for (const [x, z, h] of [[-14, -74, 3.5], [26, -66, 2.2], [42, -74, 3]]) K.block(x, z, 1.4, 1.4, h, stoneDark, { proxy: false });
  K.boost(14, -68, 16, false);
  K.pad(32, -64, 0, 22, 10);
  B.pointLight(0xff8a3a, 50, 18, 20, 4, -70, {});
  mast(6, -59, 0xd8e6ff, 120, 26, -1);
  mast(40, -77, 0xd8e6ff, 110, 24);

  // ================= 7. ZIGGURAT PLAZA =================
  K.block(54, -40, 26, 18, 3, stone, { uvScale: 4, pcolor: '#5a6055' });
  K.block(54, -40.5, 18, 11, 3, stone, { y0: 3, uvScale: 4, pcolor: '#5a6055' });
  K.block(54, -41.5, 10, 5, 3, stone, { y0: 6, uvScale: 4, pcolor: '#5a6055' });
  K.stairs(54, -27, '-z', 4, 3, stoneDark);
  K.stairs(54, -31, '-z', 3.5, 3, stoneDark, { y0: 3 });
  K.stairs(54, -35, '-z', 3, 3, stoneDark, { y0: 6 });
  for (const [x, z] of [[51.4, -43.4], [56.6, -43.4], [51.4, -39.6], [56.6, -39.6]]) B.box(x, 9, z, 0.7, 3.6, 0.7, stoneDark, { proxy: false });
  K.slab(54, 13, -41.5, 7, 5, stone, {});
  B.glow(54, 9.02, -41.5, 1.6, 0.05, 1.6, '#ff8a3a', 6, { proxy: false });
  B.pointLight(0xff8a3a, 70, 18, 54, 10.5, -41.5, {});
  for (const sx of [-1, 1]) {
    B.box(54 + sx * 17, 0, -48, 1, 6, 10, stone, { uvScale: 4, pcolor: '#5a6055' });
    B.box(54 + sx * 17, 0, -30, 1, 4.5, 8, stone, { uvScale: 4, pcolor: '#5a6055' });
  }
  for (const [x, z, h] of [[44, -22, 2.2], [63, -24, 1.4], [36, -40, 3.5], [70, -14, 2.6], [40, -12, 1.8]]) K.block(x, z, 1.4, 1.4, h, stoneDark, { proxy: false });
  K.pad(46, -20, 0, 26, -12);
  K.anchor(54, 18, -41.5); K.anchor(40, 11, -40); K.anchor(68, 11, -40);
  const zigMast = mast(32, -12, 0xd8e6ff, 120, 26);

  // ================= 8. SOUTH ROAD =================
  floor(61, 22, 20, 56, [3, 9]);
  for (const [x, z] of [[54, 8], [68, 28], [55, 40]]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 4.5, 20), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4, metalness: 0.5 }));
    tank.position.set(x, 2.25, z); tank.castShadow = true; tank.receiveShadow = true; B.add(tank);
    B.colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6, minY: 0, maxY: 4.5 });
    B.solids.push({ min: new THREE.Vector3(x - 1.8, 0, z - 1.8), max: new THREE.Vector3(x + 1.8, 4.5, z + 1.8) });
    B.proxies.push({ min: [x - 1.8, 0, z - 1.8], max: [x + 1.8, 4.5, z + 1.8], color: new THREE.Color(0xdedede), emissive: 0, refl: 0.2 });
    B.glow(x, 4.5, z, 1.2, 0.04, 1.2, '#c8ff00', 3, { proxy: false });
  }
  container(64, 0, 0, '312', 'black', 0); container(58, 0, 18, '077', 'white', Math.PI / 2); container(66, 0, 36, '661', 'white', 0);
  for (const [x, z, r] of [[60, 12, 0], [62, 30, 0], [57, 26, Math.PI / 2]]) B.box(x, 0, z, 2.2, 1, 0.5, barMat, { rot: r });
  K.boost(61, 14, 16, true);
  K.boost(60, 34, 12, true);
  const roadMast = mast(70.5, 14, 0xd8e6ff, 130, 26);

  // ================= 9. EXTRACTION PAD =================
  K.block(34, 60, 18, 18, 2.4, stoneDark, { uvScale: 4, pcolor: '#3a3d38' });
  K.stairs(46, 60, '-x', 4, 2.4, steel);
  K.stairs(34, 48, '+z', 4, 2.4, steel);
  const ring2 = ring.clone(); ring2.position.set(34, 2.42, 60); B.add(ring2);
  B.box(34, 2.4, 63, 4.4, 3.4, 10, hull, { radius: 0.5, pcolor: '#e0e0dc' });
  B.box(34, 4.0, 62, 14, 0.4, 3.5, blackMat, { pcolor: '#141416' });
  for (const sx of [-1, 1]) B.glow(34 + sx * 6.6, 4.2, 63.4, 0.8, 0.5, 0.6, '#4a5cff', 8, { proxy: false });
  for (const [x, z] of [[25.4, 51.4], [42.6, 51.4], [25.4, 68.6], [42.6, 68.6]]) B.glow(x, 2.4, z, 0.5, 0.15, 0.5, '#ff3a2a', 8, { proxy: false });
  B.pointLight(0x3a4cff, 60, 22, 34, 7, 60, {});
  K.anchor(34, 12, 60);

  // ---------- jungle: trees beyond the walls, a few inside the wider zones ----------
  const bark = new THREE.MeshStandardMaterial({ map: T.barkTex(), roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leafTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  const trees = [];
  for (const [x, z] of interior) if (T.rnd() < 0.3) trees.push([x + (T.rnd() - 0.5) * 3, z + (T.rnd() - 0.5) * 3, false, 16 + T.rnd() * 10]);
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    const r = HALF + 6 + T.rnd() * 14;
    trees.push([Math.cos(a) * r, Math.sin(a) * r, false, 16 + T.rnd() * 10]);
  }
  for (const [x, z] of [[-67, 40], [-56, 50], [-68, 26], [-8, -74], [8, -61], [22, -75], [36, -68], [74, -50], [32, -50]]) trees.push([x, z, true, 10 + T.rnd() * 6]);
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.3, 1, 7); trunkGeo.translate(0, 0.5, 0);
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const cardGeo = new THREE.PlaneGeometry(3, 3);
  const trunksI = new THREE.InstancedMesh(trunkGeo, bark, trees.length);
  const blobsI = new THREE.InstancedMesh(blobGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true }), trees.length * 4);
  const cardsI = new THREE.InstancedMesh(cardGeo, leafMat, trees.length * 2);
  let nb = 0, nc = 0;
  trees.forEach(([x, z, inside, h], i) => {
    const tr = 0.3 + T.rnd() * 0.35;
    m4.compose(pv.set(x, 0, z), q.identity(), sv.set(tr, h, tr)); trunksI.setMatrixAt(i, m4);
    if (inside) {
      B.colliders.push({ minX: x - tr, maxX: x + tr, minZ: z - tr, maxZ: z + tr, noWall: tr < 0.45 });
      B.solids.push({ min: new THREE.Vector3(x - tr, 0, z - tr), max: new THREE.Vector3(x + tr, h, z + tr) });
    }
    for (let k = 0; k < 4; k++) {
      const sc = 2.4 + T.rnd() * 3;
      eu.set(T.rnd(), T.rnd() * 6, T.rnd()); q.setFromEuler(eu);
      m4.compose(pv.set(x + (T.rnd() - 0.5) * 4, h - 1 + T.rnd() * 3, z + (T.rnd() - 0.5) * 4), q, sv.set(sc, sc * 0.6, sc));
      blobsI.setMatrixAt(nb, m4);
      blobsI.setColorAt(nb++, col.setHex([0x1d3a1a, 0x24461d, 0x173016][k % 3]));
    }
    for (let k = 0; k < 2; k++) {
      eu.set(T.rnd() - 0.5, T.rnd() * 6, 0); q.setFromEuler(eu);
      m4.compose(pv.set(x + (T.rnd() - 0.5) * 3, h - 2 + T.rnd() * 2, z + (T.rnd() - 0.5) * 3), q, sv.set(1, 1, 1));
      cardsI.setMatrixAt(nc++, m4);
    }
  });
  for (const im of [trunksI, blobsI, cardsI]) { im.castShadow = true; im.receiveShadow = true; B.add(im); }
  cardsI.castShadow = false;
  foliage(B, T.fernTex(), 2400, HALF, { scale: [0.6, 1.6], avoid: 0.6, clear: [-62, 55, 3] });
  // the big ferns stay along the canyon walls, clear of the middle of the route
  const edge = (x, z) => !ZONES.some(([x0, x1, z0, z1]) => x > x0 + 3 && x < x1 - 3 && z > z0 + 3 && z < z1 - 3);
  foliage(B, T.fernTex(), 300, HALF, { scale: [1.8, 2.8], avoid: 1.5, clear: [-58, 6, 10], keep: edge });

  addBounds(B, HALF, 80);

  // ---------- sky / sun / env ----------
  const sky = { top: '#1c2a42', horizon: '#647a90', bottom: '#2b3640' };
  const dome = skyDome(sky.top, sky.horizon, sky.bottom);
  B.add(dome);
  const sunDir = new THREE.Vector3(-0.35, -1, -0.45).normalize();
  const sun = addSun(B, 0x9fb8ff, 1.0, sunDir, 44);
  const env = buildEnv(renderer, sky.top, sky.horizon, '#1a2018', [
    { x: 0, y: 20, z: -30, w: 30, h: 6, color: '#ff8a3a', i: 1.5 },
    { x: 20, y: 8, z: 20, w: 10, h: 10, color: '#c8ff00', i: 0.6 },
  ]);

  // ---------- animation ----------
  let lightningT = 6 + T.rnd() * 8, flash = 0;
  const info = { onLightning: null };
  const masts = [trailMast, yardMast, zigMast, roadMast];
  B.update((dt, t) => {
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
    for (const m of masts) if (Math.random() > 0.996) m.intensity *= 0.3; else m.intensity += (130 - m.intensity) * Math.min(1, dt * 10);
  });

  return Object.assign(info, {
    id: 'trial',
    name: 'TRIAL SITE',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(-62, 0, 55),
    playerYaw: 0,
    spawns: [[-62, 40], [-60, 0], [-24, 10], [-10, -30], [10, -68], [50, -18], [60, 20], [40, 54]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    fog: { color: 0x56677a, density: 0.018 },
    pads: K.pads, boosts: K.boosts, anchors: K.anchors, dispensers: K.dispensers,
    sun,
    sunDir,
    sky,
    ambient: new THREE.Color(0x26323f),
    groundAlbedo: new THREE.Color(0x232318),
    wetGround: 0.55, wetOther: 0.15,
    env, envIntensity: 0.55,
    rain: true, dust: false,
    grade: { exposure: 1.25, sat: 1.1, lift: [0.0, 0.01, 0.025] },
    ambience: 'jungle',
    menuCam: { pos: new THREE.Vector3(-50, 6, 24), target: new THREE.Vector3(-60, 4, 2) },
    setRT(on) { groundMat.envMapIntensity = on ? 0.35 : 0.9; },
  });
}
