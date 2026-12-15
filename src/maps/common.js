import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function addGround(B, size, mat) {
  const g = new THREE.PlaneGeometry(size, size, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  B.add(m);
  return m;
}

export function addSun(B, color, intensity, dir, half = 40, mapSize = 2048) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(dir).multiplyScalar(-60);
  l.target.position.set(0, 0, 0);
  l.castShadow = true;
  l.shadow.mapSize.set(mapSize, mapSize);
  const c = l.shadow.camera;
  c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 1; c.far = 160;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.04;
  B.add(l); B.add(l.target);
  return l;
}

export function addBounds(B, half, H = 6) {
  const t = 2;
  const opts = { proxy: false, cast: false, receive: false };
  const inv = new THREE.MeshBasicMaterial({ visible: false });
  B.box(0, 0, -half - t / 2, half * 2 + t * 2, H, t, inv, opts);
  B.box(0, 0, half + t / 2, half * 2 + t * 2, H, t, inv, opts);
  B.box(-half - t / 2, 0, 0, t, H, half * 2, inv, opts);
  B.box(half + t / 2, 0, 0, t, H, half * 2, inv, opts);
  // invisible boundaries are not wall-runnable
  for (let i = 1; i <= 4; i++) B.colliders[B.colliders.length - i].noWall = true;
}

export function insideCollider(B, x, z, pad = 0.8) {
  return B.colliders.some((c) => x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad);
}

export function ringSpawns(B, radius, n, jitter = 3) {
  const out = [];
  for (let i = 0; i < n * 6 && out.length < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
    const r = radius - Math.random() * jitter;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!insideCollider(B, x, z, 1.2)) out.push(new THREE.Vector3(x, 0, z));
  }
  return out;
}

// Crossed-quad foliage, instanced.
export function foliage(B, tex, count, area, { scale = [0.8, 1.8], avoid = 1, color = 0xffffff, width = 1.6, height = 1.2, y = 0, tint = 0.15, clear = null, keep = null } = {}) {
  const p1 = new THREE.PlaneGeometry(width, height); p1.translate(0, height / 2, 0);
  const p2 = p1.clone(); p2.rotateY(Math.PI / 2);
  const p3 = p1.clone(); p3.rotateY(Math.PI / 4);
  const geo = mergeGeometries([p1, p2, p3]);
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, metalness: 0, color, envMapIntensity: 0.8, emissive: 0x16300c, emissiveMap: tex, emissiveIntensity: 0.6 });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0;
  for (let i = 0; i < count * 4 && n < count; i++) {
    const x = (Math.random() * 2 - 1) * area, z = (Math.random() * 2 - 1) * area;
    if (insideCollider(B, x, z, avoid)) continue;
    if (clear && Math.hypot(x - clear[0], z - clear[1]) < clear[2]) continue;
    if (keep && !keep(x, z)) continue;
    const sc = scale[0] + Math.random() * (scale[1] - scale[0]);
    q.setFromEuler(new THREE.Euler(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2));
    s.set(sc, sc * (0.8 + Math.random() * 0.4), sc);
    p.set(x, y, z);
    m4.compose(p, q, s);
    im.setMatrixAt(n, m4);
    col.setHSL(0.22 + Math.random() * 0.08, 0.35, 0.62 + Math.random() * tint);
    im.setColorAt(n, col);
    n++;
  }
  im.count = n;
  im.receiveShadow = true;
  im.castShadow = false;
  B.add(im);
  return im;
}
