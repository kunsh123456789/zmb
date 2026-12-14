// OUTPOST TAU-7: a rain-soaked rainforest research site under a hovering lime-and-black module.
import * as THREE from 'three';
import { MapBuilder, skyDome, buildEnv } from './builder.js';
import { addGround, addSun, addBounds, ringSpawns, foliage } from './common.js';
import * as T from '../textures.js';

export function buildOutpost(renderer) {
  T.reseed(809);
  const B = new MapBuilder();
  const HALF = 33;

  // ---------- ground ----------
  const gt = T.groundJungleTex();
  const groundMat = new THREE.MeshStandardMaterial({ map: gt.albedo, roughnessMap: gt.rough, roughness: 1, metalness: 0, envMapIntensity: 0.9 });
  addGround(B, 160, groundMat);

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

  B.box(3, 11, -9, 20, 8, 12, limeMat, { radius: 1.4, collide: false, pcolor: '#a8d400' });
  B.box(-11.5, 10, -9, 9, 10.5, 12.5, blackMat, { radius: 1.6, collide: false, pcolor: '#141416' });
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

  // ---------- jungle ----------
  const bark = new THREE.MeshStandardMaterial({ map: T.barkTex(), roughness: 0.9 });
  const canopyMats = [0x1d3a1a, 0x24461d, 0x173016].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, flatShading: true }));
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leafTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  const icos = [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)];
  const trees = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + Math.random() * 0.2;
    const r = 30 + Math.random() * 12;
    trees.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  trees.push([-26, 16], [27, 2], [-4, 27], [25, -23], [-27, -24], [13, 26], [-29, 2]);
  for (const [x, z] of trees) {
    const h = 9 + Math.random() * 8, tr = 0.3 + Math.random() * 0.35;
    const inside = Math.abs(x) < HALF && Math.abs(z) < HALF;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.7, tr * 1.3, h, 7), bark);
    trunk.position.set(x, h / 2, z); trunk.castShadow = true; trunk.receiveShadow = true; B.add(trunk);
    if (inside) {
      B.colliders.push({ minX: x - tr, maxX: x + tr, minZ: z - tr, maxZ: z + tr });
      B.solids.push({ min: new THREE.Vector3(x - tr, 0, z - tr), max: new THREE.Vector3(x + tr, h, z + tr) });
      B.proxies.push({ min: [x - tr, 0, z - tr], max: [x + tr, h, z + tr], color: new THREE.Color(0x2b261f), emissive: 0, refl: 0 });
    }
    const blobs = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < blobs; k++) {
      const s = 2.2 + Math.random() * 2.6;
      const m = new THREE.Mesh(icos[k % 2], canopyMats[k % 3]);
      m.scale.set(s, s * 0.6, s);
      m.position.set(x + (Math.random() - 0.5) * 4, h - 1 + Math.random() * 3, z + (Math.random() - 0.5) * 4);
      m.rotation.set(Math.random(), Math.random() * 6, Math.random());
      m.castShadow = true; B.add(m);
    }
    if (inside) B.proxies.push({ min: [x - 3, h - 2, z - 3], max: [x + 3, h + 2.5, z + 3], color: new THREE.Color(0x1d3a1a), emissive: 0, refl: 0 });
    // hanging leaf cards
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), leafMat);
      p.position.set(x + (Math.random() - 0.5) * 3, h - 2 + Math.random() * 2, z + (Math.random() - 0.5) * 3);
      p.rotation.set(Math.random() - 0.5, Math.random() * 6, 0);
      B.add(p);
    }
  }
  // undergrowth
  foliage(B, T.fernTex(), 900, 40, { scale: [0.6, 1.6], avoid: 0.6, clear: [4, 15, 3] });
  foliage(B, T.fernTex(), 140, 40, { scale: [1.8, 2.8], avoid: 1.5, clear: [0, 10, 9] });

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

  addBounds(B, HALF);

  // ---------- sky / sun / env ----------
  const sky = { top: '#203048', horizon: '#6d8297', bottom: '#2b3640' };
  const dome = skyDome(sky.top, sky.horizon, sky.bottom);
  B.add(dome);
  const sun = addSun(B, 0x9fb8ff, 1.0, new THREE.Vector3(-0.35, -1, -0.45).normalize(), 42);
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
    drone.position.set(Math.cos(a) * 14, 8 + Math.sin(t * 0.7) * 0.6, Math.sin(a) * 10 - 4);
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
    spawns: ringSpawns(B, 31, 14),
    fog: { color: 0x56677a, density: 0.026 },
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
