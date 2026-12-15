// SECTOR 9: drowned neon district. Wet asphalt, brutalist towers, giant graphic signage.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, addBounds, ringSpawns } from './common.js';
import { makeKit } from './kit.js';
import * as T from '../textures.js';

export function buildCity(renderer) {
  T.reseed(465);
  const B = new MapBuilder();
  const HALF = 62;
  const K = makeKit(B);

  const at = T.asphaltTex();
  const groundMat = new THREE.MeshStandardMaterial({ map: at.albedo, roughnessMap: at.rough, roughness: 1, metalness: 0.0, envMapIntensity: 1.3 });
  addGround(B, 320, groundMat);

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
  for (let z = -58; z < 60; z += 5) {
    if (Math.abs(z + 4) < 5) continue;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.5), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(0, 0.012, z); B.add(l);
  }

  // ---------- skyline (outside the bounds) ----------
  const concrete = T.concreteTex('#6f7074');
  const facades = [T.facadeTex(['#ffd9a0', '#9fd6ff']), T.facadeTex(['#c8ff00', '#ffffff'], 0.25), T.facadeTex(['#ff2fd0', '#9fd6ff'], 0.3)];
  const facadeMats = facades.map((f) => new THREE.MeshStandardMaterial({ map: f.albedo, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.6, metalness: 0.2 }));
  const concMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.85, metalness: 0 });
  const capMat = new THREE.MeshStandardMaterial({ map: T.concreteTex('#4a4b50'), roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.45, metalness: 0.75 });
  let fi = 0;
  const tower = (x, z, w, d, h) => B.box(x, 0, z, w, h, d, facadeMats[fi++ % 3], { uvScale: [16, 48], pcolor: '#2e2f33', collide: false });
  for (let x = -78; x <= 78; x += 17) { tower(x, -HALF - 14, 15, 14, 30 + Math.random() * 45); tower(x, HALF + 14, 15, 14, 26 + Math.random() * 40); }
  for (let z = -61; z <= 61; z += 17) { tower(-HALF - 14, z, 14, 15, 30 + Math.random() * 45); tower(HALF + 14, z, 14, 15, 26 + Math.random() * 40); }

  // ---------- district buildings: walkable roofs ----------
  const building = (x, z, w, d, h, o = {}) => {
    B.box(x, 0, z, w, h, d, facadeMats[fi++ % 3], { uvScale: [16, 48], pcolor: '#2e2f33' });
    B.box(x, h - 0.24, z, w + 0.24, 0.25, d + 0.24, capMat, { collide: false, proxy: false });
    if (o.neon) B.glow(x, h + 0.01, z + d / 2 + 0.13, w, 0.1, 0.06, o.neon, 4, { proxy: false });
    for (const [ax, az, aw, ad] of o.ac || []) B.box(x + ax, h, z + az, aw, 1.1, ad, steel, { proxy: false });
  };
  // north
  building(-46, -46, 22, 18, 10, { neon: '#c8ff00', ac: [[-4, -3, 2, 1.6], [5, 2, 1.4, 2]] });   // NW
  building(-14, -46, 14, 16, 7, { ac: [[2, -3, 2.4, 1.4]] });                                // N low
  building(8, -48, 18, 14, 13, { neon: '#ff2fd0' });                                         // N tall
  // west
  building(-47, -18, 18, 16, 14, { ac: [[3, 3, 2, 2]] });                                    // W tall
  building(-47, 15, 18, 16, 8, { neon: '#2a2cff', ac: [[-4, 2, 1.6, 2.4]] });                // W low
  // east
  building(47, -18, 16, 14, 9, { ac: [[-3, -2, 2, 1.4]] });
  building(47, 16, 16, 16, 9, { neon: '#c8ff00' });
  // south, either side of the rail line
  building(-44, 38, 16, 8, 6);
  building(44, 38, 16, 8, 8, { neon: '#ff2fd0' });
  building(-30, 57, 20, 6, 5);
  building(30, 57, 20, 6, 5);

  // fire escapes
  K.stairs(-57, -36.2, '+x', 1.6, 10, steel);           // NW roof
  K.stairs(-21, -37.2, '+x', 1.6, 7, steel);            // N low roof
  K.stairs(-36.6, 7.5, '+z', 1.8, 8, steel);            // W low roof
  K.stairs(38.1, 30, '-z', 1.8, 9, steel);              // E roof
  K.stairs(35.1, 44, '-z', 1.6, 8, steel);              // SE roof
  // rooftop links
  K.catwalk(52, -11, 52, 8, 9, 2.2, steel, { railMat: steel });                    // E roof <-> E roof over the street
  K.catwalk(-43, -0.5, -43, 7, 8.4, 2.4, steel, { railMat: steel });                         // overpass <-> W low roof
  K.pad(-12, -46, 13, 23, 0, { y: 7 });                                                     // N low -> N tall
  K.pad(-29, -18, -8.5, 31, 0);                                                                 // street -> W tall
  K.pad(-32, 38, -6, 22, 0);                                                                  // street -> SW roof

  // ---------- giant signage on the inner faces ----------
  const emiSign = (tex, x, y, z, w, h, rotY, intensity, pc) => {
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: intensity, roughness: 0.4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY; B.add(m);
    const sw = Math.abs(Math.sin(rotY)) > 0.5;
    const hw = sw ? 0.1 : w / 2, hd = sw ? w / 2 : 0.1;
    B.proxies.push({ min: [x - hw, y - h / 2, z - hd], max: [x + hw, y + h / 2, z + hd], color: new THREE.Color(pc), emissive: intensity * 0.8, refl: 0 });
    return m;
  };
  emiSign(T.signTex(['ESCAPE//'], { bg: '#c8ff00', fg: '#0b0b0c' }), 8, 7.5, -40.94, 14, 7, 0, 1.6, '#c8ff00');
  emiSign(T.posterTex('cobalt'), -40, 5, -36.94, 6, 8, 0, 1.8, '#2a2cff');
  emiSign(T.posterTex('white'), -9.5, 4, -37.94, 4, 5, 0, 1.2, '#dddddd');
  emiSign(T.posterTex('escape'), -44, 3.4, 33.94, 5, 5.5, Math.PI, 1.4, '#c8ff00');
  emiSign(T.signTex(['NULL', 'ZONE'], { bg: '#0b0b0c', fg: '#ff2fd0' }), 46, 4.4, 33.94, 9, 6, Math.PI, 2.2, '#ff2fd0');
  emiSign(T.signTex(['465'], { bg: '#ecece6', fg: '#2a2cff', deco: false }), -37.94, 9, -18, 12, 7, Math.PI / 2, 1.4, '#cccccc');
  emiSign(T.posterTex('black'), 38.94, 5, 12.5, 6, 7, -Math.PI / 2, 1.6, '#c8ff00');
  emiSign(T.signTex(['DO NOT', 'RETURN'], { bg: '#2a2cff', fg: '#ecece6' }), 38.94, 4.6, -18, 10, 6, -Math.PI / 2, 1.6, '#2a2cff');
  // rooftop billboards (grapple up to them)
  for (const [x, z, h, tex, pc] of [[-47, -22, 14, T.signTex(['SECTOR', '9'], { bg: '#0b0b0c', fg: '#c8ff00' }), '#c8ff00'], [8, -52, 13, T.posterTex('cobalt'), '#2a2cff'], [44, 40, 8, T.signTex(['NO', 'EXIT'], { bg: '#ff2fd0', fg: '#0b0b0c' }), '#ff2fd0']]) {
    for (const sx of [-3, 3]) B.box(x + sx, h, z, 0.3, 3, 0.3, steel, { proxy: false });
    emiSign(tex, x, h + 5, z + 0.05, 10, 4.5, 0, 1.6, pc);
    B.box(x, h + 2.7, z - 0.15, 10.4, 4.9, 0.2, steel, { proxy: false });
    K.anchor(x, h + 9, z + 2);
  }

  // ---------- overpass: walkable, ramps down at both ends ----------
  const bridgeMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.8 });
  B.box(0, 7, -4, 92, 1.4, 7, bridgeMat, { uvScale: 6 });
  B.box(0, 8.4, -0.65, 92, 1, 0.3, bridgeMat, { collide: false, proxy: false });
  B.box(0, 8.4, -7.35, 92, 1, 0.3, bridgeMat, { collide: false, proxy: false });
  K.stairs(56.5, -4, '-x', 6.4, 8.4, bridgeMat);
  K.stairs(-56.5, -4, '+x', 6.4, 8.4, bridgeMat);
  for (const px of [-30, -14, 14, 30]) B.box(px, 0, -4, 1.6, 7, 4, bridgeMat, { uvScale: 4 });
  B.glow(0, 6.95, -0.6, 90, 0.08, 0.08, '#c8ff00', 2.2, { proxy: false });
  const hz = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4 });
  for (const px of [-30, -14, 14, 30]) B.box(px, 1.2, -4, 1.65, 0.5, 4.05, hz, { collide: false, proxy: false });
  K.boost(0, -4, 30, false, { y: 8.4 });
  K.pad(-6, -13, 0, 25, 6);
  K.pad(6, 5, 0, 25, -6);
  K.anchor(0, 15, -4);

  // ---------- elevated rail line + station ----------
  K.slab(0, 7, 46, 124, 5, concMat, { pcolor: '#56575c' });
  for (let x = -54; x <= 54; x += 12) B.box(x, 0, 46, 1.2, 6.6, 1.6, concMat, {});
  for (const dz of [-1.2, 1.2]) B.box(0, 7, 46 + dz, 124, 0.12, 0.12, steel, { collide: false, proxy: false, cast: false });
  B.glow(0, 6.55, 43.48, 124, 0.08, 0.06, '#2a2cff', 3, { proxy: false });
  K.slab(0, 7, 50.2, 24, 3.4, concMat, { pcolor: '#56575c' });
  B.glow(0, 7.01, 49.1, 24, 0.02, 0.2, '#c8ff00', 3, { proxy: false });
  K.stairs(-21, 50.5, '+x', 2.6, 7, steel, { run: 0.5 });
  K.stairs(21, 50.5, '-x', 2.6, 7, steel, { run: 0.5 });
  const trainMat = new THREE.MeshPhysicalMaterial({ map: T.signTex(['SECTOR 9 TRANSIT'], { bg: '#ecece6', fg: '#2a2cff', w: 2048, h: 512 }), roughness: 0.35, metalness: 0.4, clearcoat: 0.8 });
  B.box(27, 7, 46, 22, 3.3, 3.2, trainMat, { radius: 0.25, pcolor: '#dddddd' });
  B.box(-36, 7, 46, 14, 3.3, 3.2, trainMat, { radius: 0.25, pcolor: '#dddddd' });
  for (const sx of [-1, 1]) B.glow(27 + sx * 11.02, 8.4, 46, 0.06, 0.4, 2, '#ffffff', 8, { proxy: false });
  K.anchor(27, 15, 46); K.anchor(-36, 15, 46);
  B.pointLight(0xc8ff00, 60, 18, 0, 10, 50.5, {});

  // ---------- parking structure (NE) ----------
  K.slab(44, 3.6, -46, 24, 22, concMat, { pcolor: '#56575c' });
  K.slab(44, 7.2, -49, 24, 16, concMat, { pcolor: '#56575c' });
  for (let x = 34; x <= 54; x += 10) for (const z of [-55, -46, -37]) B.box(x, 0, z, 0.6, z < -40 ? 6.8 : 3.2, 0.6, concMat, { proxy: false });
  K.stairs(36, -30.5, '-z', 4, 3.6, concMat);
  K.stairs(52, -36.5, '-z', 4, 3.6, concMat, { y0: 3.6, run: 0.5 });
  K.parapet(44, -46, 24, 22, 3.6, concMat, 0.9, [1]);
  K.parapet(44, -49, 24, 16, 7.2, concMat, 0.9, [1]);
  B.glow(44, 3.15, -46, 18, 0.04, 0.3, '#dfeaff', 5, { proxy: false });
  B.pointLight(0xdfeaff, 70, 16, 44, 3.0, -44, {});
  K.anchor(44, 13, -49);
  K.boost(44, -51, 14, false, { y: 7.2 });

  // ---------- north alley (wall-run between N low and N tall) ----------
  B.glow(-4, 3, -39.2, 0.06, 0.06, 0.06, '#ff2fd0', 1, { proxy: false });
  B.pointLight(0xff2fd0, 45, 14, -4, 4, -44, {});
  K.anchor(-4, 12, -48);

  // ---------- vehicles ----------
  const carColors = [0xe8e8e2, 0x16161a, 0x2a2cff, 0x8b8d90];
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0.1, clearcoat: 1 });
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2) });
  const car = (x, z, rot, ci, y = 0) => {
    const body = new THREE.MeshPhysicalMaterial({ color: carColors[ci % 4], roughness: 0.3, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1 });
    const sw = Math.abs(Math.sin(rot)) > 0.5;
    B.box(x, y + 0.3, z, sw ? 1.9 : 4.4, 0.85, sw ? 4.4 : 1.9, body, { radius: 0.2, pcolor: '#' + new THREE.Color(carColors[ci % 4]).getHexString() });
    B.colliders[B.colliders.length - 1].minY = y;
    B.box(x, y + 1.1, z, sw ? 1.7 : 2.4, 0.6, sw ? 2.4 : 1.7, glass, { radius: 0.15, collide: false, proxy: false });
    const tx = sw ? 0 : 2.21, tz = sw ? 2.21 : 0;
    const s = Math.sin(rot) > 0.5 || Math.cos(rot) < -0.5 ? -1 : 1;
    B.box(x - tx * s, y + 0.75, z - tz * s, sw ? 1.5 : 0.04, 0.12, sw ? 0.04 : 1.5, tail, { collide: false, proxy: false, cast: false });
    const wm = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
    for (const [wx, wz] of [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12), wm);
      wh.rotation.x = Math.PI / 2;
      if (sw) { wh.position.set(x + wz, y + 0.34, z + wx); wh.rotation.set(0, 0, Math.PI / 2); } else wh.position.set(x + wx, y + 0.34, z + wz);
      B.add(wh);
    }
  };
  car(-8, 8, 0, 0); car(9, -11, Math.PI / 2, 1); car(-19, -12, Math.PI / 2, 2); car(18, 14, 0.0, 3); car(4, 20, 0, 1); car(-21, 18, Math.PI / 2, 0);
  car(40, -52, Math.PI / 2, 0, 3.6); car(48, -40, Math.PI / 2, 2, 3.6); car(38, -50, 0, 1, 7.2); car(-24, 34, 0, 3); car(22, 30, Math.PI / 2, 0); car(-55, 30, Math.PI / 2, 1); car(55, -30, 0, 2); car(-20, -30, 0, 1);
  // bus
  const busMat = new THREE.MeshPhysicalMaterial({ map: T.signTex(['SECTOR 9 TRANSIT'], { bg: '#ecece6', fg: '#2a2cff', w: 2048, h: 512 }), roughness: 0.35, metalness: 0.4, clearcoat: 0.8 });
  B.box(17, 0.4, -2, 3, 3, 11, busMat, { radius: 0.3, pcolor: '#dddddd' });

  // jersey barriers
  const jMat = new THREE.MeshStandardMaterial({ map: T.crateTex('white'), roughness: 0.7 });
  for (const [x, z, r] of [[-3, -18, 0], [0, -18, 0], [-24, 2, Math.PI / 2], [-24, 5, Math.PI / 2], [6, 7, 0.0], [24, -20, 0], [-10, -24, 0], [-30, 30, 0], [-27, 30, 0], [30, 24, Math.PI / 2], [10, 36, 0], [-50, 3, Math.PI / 2], [26, -36, 0]]) {
    B.box(x, 0, z, 2.6, 1, 0.7, jMat, { rot: r });
  }
  // dumpsters & crates
  const dumpMat = new THREE.MeshStandardMaterial({ color: 0x1d4a2a, roughness: 0.5, metalness: 0.5 });
  B.box(-26, 0, -22, 3, 1.6, 1.8, dumpMat, {});
  B.box(26, 0, 24, 1.8, 1.6, 3, dumpMat, {});
  B.box(-4, 0, -52, 3, 1.6, 1.8, dumpMat, {}); B.box(-2.5, 0, -42, 1.8, 1.6, 3, dumpMat, {});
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
  B.pointLight(0xff2fd0, 70, 20, 46, 6, 31, { rtScale: 1.3 });
  B.pointLight(0xc8ff00, 70, 20, 8, 8, -38, { rtScale: 1.3 });
  B.pointLight(0x2a2cff, 60, 18, -40, 6, -34, {});
  const flicker = B.pointLight(0xff9a3a, 40, 14, -35, 4, 4, {});

  addBounds(B, HALF, 80);

  const sky = { top: '#0c0d1c', horizon: '#3a2c52', bottom: '#0d0d14' };
  B.add(skyDome(sky.top, sky.horizon, sky.bottom));
  const sun = addSun(B, 0x8a8fd8, 0.4, new THREE.Vector3(0.3, -1, 0.5).normalize(), 44);
  const env = buildEnv(renderer, sky.top, sky.horizon, '#08080c', [
    { x: 8, y: 8, z: -40, w: 14, h: 7, color: '#c8ff00', i: 2 },
    { x: 46, y: 5, z: 34, w: 9, h: 6, color: '#ff2fd0', i: 2 },
    { x: 39, y: 5, z: -18, w: 2, h: 6, color: '#2a2cff', i: 2.5 },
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
    spawns: ringSpawns(B, HALF - 4, 24),
    fog: { color: 0x1d1b2e, density: 0.019 },
    pads: K.pads, boosts: K.boosts, anchors: K.anchors,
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
