// PROVING GROUND: a movement test field on a platform in orbit. Wall-run lanes, a wall-jump shaft,
// a pillar forest, floating stairs, a tower, launch pads, speed strips, grapple anchors, a ring course
// and a target range.
import * as THREE from 'three';
import { MapBuilder, buildEnv } from './builder.js';
import { addGround, addSun } from './common.js';
import * as T from '../textures.js';

export function buildProving(renderer) {
  T.reseed(7);
  const B = new MapBuilder();
  const HALF = 42;

  const ft = T.provingFloorTex();
  ft.repeat.set(HALF * 2 / 10, HALF * 2 / 10);
  const floorMat = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.9 });
  addGround(B, HALF * 2, floorMat);
  // tall invisible bounds (you can get high here) + glowing edge
  const inv = new THREE.MeshBasicMaterial({ visible: false });
  for (const [x, z, w, d] of [[0, -HALF - 1, HALF * 2 + 4, 2], [0, HALF + 1, HALF * 2 + 4, 2], [-HALF - 1, 0, 2, HALF * 2], [HALF + 1, 0, 2, HALF * 2]]) {
    B.box(x, 0, z, w, 60, d, inv, { proxy: false, cast: false, receive: false });
    B.colliders[B.colliders.length - 1].noWall = true;
  }
  for (const s of [-1, 1]) {
    B.glow(0, 0.02, s * (HALF - 0.15), HALF * 2, 0.04, 0.3, '#c8ff00', 5, { proxy: false });
    B.glow(s * (HALF - 0.15), 0.02, 0, 0.3, 0.04, HALF * 2, '#c8ff00', 5, { proxy: false });
  }

  const mats = {};
  const wallMat = (label, scheme = 'white', rep = [1, 1]) => {
    const k = label + scheme + rep;
    if (!mats[k]) { const t = T.provingWallTex(label, scheme); t.repeat.set(rep[0], rep[1]); mats[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1 }); }
    return mats[k];
  };
  const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.4, metalness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.4, metalness: 0.1 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.35, metalness: 0.1, emissive: 0x2a3a00 });
  const cobalt = new THREE.MeshStandardMaterial({ color: 0x2a2cff, roughness: 0.35, metalness: 0.2 });

  // ---------- A. wall-run lane (west): two long walls you can run and kick between ----------
  B.box(-32, 0, -12, 1, 7, 40, wallMat('WR-A', 'white', [4, 1]), { pcolor: '#e0e0da' });
  B.box(-24, 0, -12, 1, 7, 28, wallMat('WR-B', 'black', [3, 1]), { pcolor: '#161618' });
  B.glow(-31.45, 6.9, -12, 0.06, 0.12, 40, '#c8ff00', 5, { proxy: false });
  B.glow(-23.45, 6.9, -12, 0.06, 0.12, 28, '#c8ff00', 5, { proxy: false });
  B.box(-16, 0, 22, 18, 5, 1, wallMat('WR-C', 'cobalt', [2, 1]), { pcolor: '#2a2cff' });

  // ---------- B. wall-jump shaft (north-west): kick up between two walls to a platform ----------
  B.box(-13.7, 0, -36, 1, 8, 4, wallMat('WJ', 'white'), { pcolor: '#e0e0da' });
  B.box(-10.3, 0, -36, 1, 8, 4, wallMat('WJ', 'white'), { pcolor: '#e0e0da' });
  B.box(-12, 8, -36, 5, 0.4, 5, lime, { pcolor: '#c8ff00' });

  // ---------- C. pillar forest (north): wall-run and kick from pillar to pillar ----------
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = 0 + i * 5.5, z = -26 + j * 5.5;
    B.box(x, 0, z, 1.6, 9 + ((i + j) % 3) * 2, 1.6, (i + j) % 2 ? black : white, { pcolor: (i + j) % 2 ? '#161618' : '#e0e0da' });
  }

  // ---------- D. floating stairs (east): double-jump up to a summit platform ----------
  const stairs = [[22, 2.0, 22], [27, 3.6, 16], [31, 5.2, 9], [32, 6.8, 1], [29, 8.4, -6], [23, 10, -9]];
  stairs.forEach(([x, y, z], i) => B.box(x, y, z, 3.2, 0.5, 3.2, i % 2 ? cobalt : white, { pcolor: i % 2 ? '#2a2cff' : '#e0e0da' }));
  B.box(16, 11, -12, 6, 0.6, 6, lime, { pcolor: '#c8ff00' });

  // ---------- E. tower (far north) ----------
  B.box(-2, 0, -36, 7, 16, 7, wallMat('TWR', 'black'), { pcolor: '#161618' });
  B.glow(-2, 16, -36, 7.2, 0.1, 7.2, '#c8ff00', 4, { proxy: false });

  // ---------- F. mantle blocks + low cover around the middle ----------
  for (const [x, z, h, m] of [[-6, 8, 1, white], [-4, 8, 1.6, black], [6, 10, 1.2, cobalt], [10, 12, 0.4, white], [-10, 4, 2.2, white], [4, -2, 1, black]]) {
    B.box(x, 0, z, 2, h, 2, m, { pcolor: '#888888' });
  }

  // ---------- launch pads, speed strips, grapple anchors ----------
  const pads = [];
  const pad = (x, z, vx, vy, vz, col = '#c8ff00') => {
    B.box(x, 0, z, 2.6, 0.12, 2.6, black, { collide: false, proxy: false });
    const g = B.glow(x, 0.12, z, 2.2, 0.04, 2.2, col, 6, { proxy: false });
    pads.push({ x, z, r: 1.3, v: new THREE.Vector3(vx, vy, vz), mesh: g, col });
  };
  pad(0, 18, 0, 26, 0);                 // straight up
  pad(-18, 12, -10, 13, -12);           // toward the wall lane
  pad(12, 2, 0, 15, -14);               // into the pillar forest
  pad(-2, -26, 0, 33, -4.5, '#2a2cff');  // onto the tower roof
  pad(20, 28, 4, 14, -5);               // onto the floating stairs

  const boosts = [];
  const boost = (x, z, len, rot) => {
    const w = rot ? 1.6 : len, d = rot ? len : 1.6;
    B.glow(x, 0.02, z, w, 0.03, d, '#2a2cff', 7, { proxy: false });
    boosts.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  };
  boost(0, 8, 10, true);
  boost(-28, 14, 8, true);

  const anchors = [];
  const anchorGeo = new THREE.OctahedronGeometry(0.42, 0);
  const anchorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 0.2) });
  const ringGeo = new THREE.TorusGeometry(0.75, 0.04, 6, 32);
  const anchor = (x, y, z) => {
    const m = new THREE.Mesh(anchorGeo, anchorMat);
    m.position.set(x, y, z);
    B.add(m);
    const r = new THREE.Mesh(ringGeo, anchorMat);
    r.position.copy(m.position); B.add(r);
    anchors.push({ p: m.position, m, r });
  };
  anchor(-2, 21, -36); anchor(8, 14, -18); anchor(-28, 12, -14); anchor(28, 13, 6);
  anchor(16, 16, -12); anchor(-12, 13, -36); anchor(30, 9, 30); anchor(-30, 9, 30); anchor(0, 11, 4);

  // ---------- G. target range (south-east) ----------
  B.box(28, 0, 36, 18, 3, 0.6, wallMat('RANGE', 'black', [2, 1]), { pcolor: '#161618' });
  const dummies = [[22, 31], [26, 31], [30, 31], [34, 31]].map(([x, z]) => new THREE.Vector3(x, 0, z));

  // ---------- ring course ----------
  const ringPts = [
    [0, 4, 22], [0, 9, 12], [-20, 6, 4], [-28, 4.5, -8], [-28, 5, -26], [-12, 10, -36],
    [4, 8, -24], [-2, 19, -36], [16, 14, -12], [31, 7.5, 4], [24, 4, 22], [8, 2, 28],
  ];
  const rings = ringPts.map(([x, y, z], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.5, 0.5), transparent: true, opacity: 0.5 }));
    m.position.set(x, y, z);
    const n = ringPts[(i + 1) % ringPts.length];
    m.lookAt(n[0], n[1], n[2]);
    B.add(m);
    return m;
  });

  // ---------- signage ----------
  const sign = (lines, x, y, z, w, h, rot, bg = '#c8ff00', fg = '#141416') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T.signTex(lines, { bg, fg }), color: new THREE.Color(1.3, 1.3, 1.3) }));
    m.position.set(x, y, z); m.rotation.y = rot; B.add(m);
  };
  sign(['PROVING', 'GROUND'], 0, 6.5, -39.45, 7, 3.5, 0);
  sign(['WALL', 'RUN'], -23.45, 4.5, 1.9, 3.2, 1.6, Math.PI / 2, '#141416', '#c8ff00');
  sign(['KICK', 'UP'], -12, 10.5, -38.4, 3, 1.5, 0, '#e8e8e2', '#141416');
  sign(['TARGET', 'RANGE'], 28, 2, 35.65, 5, 2.5, Math.PI, '#141416', '#c8ff00');

  // ---------- space ----------
  const space = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 24), new THREE.MeshBasicMaterial({ map: T.skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  space.renderOrder = -10; B.add(space);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(120, 64, 32), new THREE.MeshStandardMaterial({ map: T.planetTex(), roughness: 0.8, fog: false, emissive: 0x0a0f30 }));
  planet.position.set(-60, -150, -170); B.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(125, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.5, 2.5), transparent: true, opacity: 0.2, side: THREE.BackSide, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.position.copy(planet.position); B.add(atmo);
  // the platform's underside, so the edge reads as a slab floating in orbit
  const slab = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 3, HALF * 2), black);
  slab.position.y = -1.52; B.add(slab);

  const sunDir = new THREE.Vector3(-0.6, -0.75, -0.3).normalize();
  const sun = addSun(B, 0xfff4e6, 3.2, sunDir, HALF + 4, 4096);
  B.pointLight(0xc8ff00, 40, 18, 16, 13, -12, {});
  B.pointLight(0x3a4cff, 50, 20, -2, 18, -36, {});
  B.pointLight(0xffffff, 40, 20, -28, 8, -12, {});
  const env = buildEnv(renderer, '#0a0c16', '#1e2440', '#3a3e48', [
    { x: 0, y: 14, z: 0, w: 30, h: 0.5, d: 30, color: '#dfe6ff', i: 1.2 },
    { x: -20, y: 6, z: -20, w: 0.5, h: 10, d: 30, color: '#c8ff00', i: 0.6 },
  ]);

  let t0 = 0;
  B.update((dt, t) => {
    t0 = t;
    for (const a of anchors) { a.m.rotation.y = t * 1.5; a.r.rotation.x = t * 0.8; a.r.rotation.y = t * 0.5; }
    for (const p of pads) p.mesh.material.color.set(p.col).multiplyScalar(4 + Math.sin(t * 6 + p.x) * 2.5);
    planet.rotation.y += dt * 0.006;
  });

  return {
    id: 'proving',
    builder: B,
    half: HALF,
    playerStart: new THREE.Vector3(0, 0, 32),
    playerYaw: 0,
    spawns: [[-20, 30], [20, 20], [-30, 0], [30, -20], [0, -12], [-20, -30], [36, 36], [-36, 36]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    pads, boosts, anchors, rings, dummies,
    fog: { color: 0x0a0c16, density: 0.004 },
    sun, sunDir,
    sky: { top: '#03040a', horizon: '#10142a', bottom: '#03040a' },
    ambient: new THREE.Color(0x3a3e4a),
    groundAlbedo: new THREE.Color(0x303236),
    wetGround: 0.25, wetOther: 0.05,
    env, envIntensity: 0.6,
    rain: false, dust: false,
    grade: { exposure: 0.95, sat: 1.12, lift: [0, 0.004, 0.02] },
    ambience: 'station',
    menuCam: { pos: new THREE.Vector3(10, 6, 36), target: new THREE.Vector3(-4, 6, -20) },
    setRT() {},
  };
}
