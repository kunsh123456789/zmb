// Traversal kit shared by the big maps: stairs, platforms, catwalks, rooftop blocks, launch pads,
// speed strips and grapple anchors. Everything registers colliders / solids / RT proxies on the builder.
import * as THREE from 'three';
import { pinkSignTex } from '../textures.js';

export function makeKit(B) {
  const pads = [], boosts = [], anchors = [], belts = [], dispensers = [];
  let dispMat = null;
  let beltTex = null;
  const beltMats = [];
  const padBase = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.4, metalness: 0.5 });
  const anchorGeo = new THREE.OctahedronGeometry(0.42, 0);
  const anchorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 0.2) });
  const ringGeo = new THREE.TorusGeometry(0.75, 0.04, 6, 32);

  const K = {
    pads, boosts, anchors, belts, dispensers,

    // KALO ration dispenser: a glossy white kiosk with a pink screen. rot 0 faces +z, PI faces -z,
    // PI/2 faces +x, -PI/2 faces -x. Story mode uses them as feeders and as the place husks wait.
    dispenser(x, z, rot = 0, { light = false, lines = ['KALO', 'ONE BAR', 'ONE DAY'] } = {}) {
      if (!dispMat) dispMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ee, roughness: 0.3, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.2 });
      const side = Math.abs(Math.sin(rot)) > 0.5;
      const w = side ? 0.9 : 1.3, d = side ? 1.3 : 0.9;
      const body = B.box(x, 0, z, w, 2.5, d, dispMat, { pcolor: '#eeeeea' });
      const fx = Math.round(Math.sin(rot)), fz = Math.round(Math.cos(rot));
      const scrMat = new THREE.MeshBasicMaterial({ map: pinkSignTex(lines), color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.45), scrMat);
      scr.position.set(x + fx * (d / 2 + 0.02) * (side ? 0 : 1) + fx * (w / 2 + 0.02) * (side ? 1 : 0), 1.45, z + fz * (d / 2 + 0.02));
      scr.rotation.y = rot;
      B.add(scr);
      const top = B.glow(x, 2.5, z, w + 0.04, 0.14, d + 0.04, '#ff1f7a', 6, { proxy: false });
      if (light) B.pointLight(0xff2a7a, 40, 12, x + fx * 1.2, 2.2, z + fz * 1.2, {});
      const rec = { x, z, rot, front: [x + fx * 1.6, z + fz * 1.6], body, scr, scrMat, top, topCol: top.material.color.clone() };
      dispensers.push(rec);
      return rec;
    },

    // Solid block resting on y0 with its top walkable (rooftops, crates, plinths).
    block(x, z, w, d, h, mat, o = {}) {
      return B.box(x, o.y0 || 0, z, w, h, d, mat, o);
    },

    // Walkable slab whose top is at y (thickness t), optionally on four legs.
    slab(x, y, z, w, d, mat, { t = 0.4, legs = null, legMat = null, proxy = true, pcolor } = {}) {
      const m = B.box(x, y - t, z, w, t, d, mat, { proxy, pcolor });
      if (legs) {
        const lw = 0.35, ix = w / 2 - 0.4, iz = d / 2 - 0.4;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box(x + sx * ix, 0, z + sz * iz, lw, y - t, lw, legMat || mat, { proxy: false });
      }
      return m;
    },

    // Straight stairs climbing `height` from y0, starting at (x, z) and rising toward dir ('+x','-x','+z','-z').
    stairs(x, z, dir, width, height, mat, { y0 = 0, rise = 0.4, run = 0.5 } = {}) {
      const n = Math.ceil(height / rise);
      const r = height / n;
      const ax = dir[1] === 'x', s = dir[0] === '+' ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const c = (i + 0.5) * run * s;
        const h = r * (i + 1);
        if (ax) B.box(x + c, y0, z, run, h, width, mat, { proxy: false, cast: i % 2 === 0 });
        else B.box(x, y0, z + c, width, h, run, mat, { proxy: false, cast: i % 2 === 0 });
      }
      // one RT proxy for the whole flight (half height)
      const len = n * run;
      const x0 = ax ? (s > 0 ? x : x - len) : x - width / 2, x1 = ax ? (s > 0 ? x + len : x) : x + width / 2;
      const z0 = ax ? z - width / 2 : (s > 0 ? z : z - len), z1 = ax ? z + width / 2 : (s > 0 ? z + len : z);
      B.proxies.push({ min: [x0, y0, z0], max: [x1, y0 + height * 0.5, z1], color: mat.color ? mat.color.clone() : new THREE.Color(0.4, 0.4, 0.4), emissive: 0, refl: 0 });
      return { end: ax ? [x + len * s, z] : [x, z + len * s], top: y0 + height };
    },

    // Axis-aligned walkway at height y between two points, with thin non-blocking rails.
    catwalk(x1, z1, x2, z2, y, w, mat, { legs = 0, legMat = null, railMat = null } = {}) {
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      const along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
      const len = along ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const W = along ? len : w, D = along ? w : len;
      B.box(cx, y - 0.25, cz, W, 0.25, D, mat, {});
      if (railMat) for (const s of [-1, 1]) {
        if (along) B.box(cx, y, cz + s * (w / 2 - 0.05), W, 1.0, 0.06, railMat, { collide: false, proxy: false, cast: false });
        else B.box(cx + s * (w / 2 - 0.05), y, cz, 0.06, 1.0, D, railMat, { collide: false, proxy: false, cast: false });
      }
      if (legs) for (let i = 0; i <= legs; i++) {
        const k = i / legs - 0.5;
        B.box(along ? cx + k * (len - 0.6) : cx, 0, along ? cz : cz + k * (len - 0.6), 0.3, y - 0.25, 0.3, legMat || mat, { proxy: false });
      }
    },

    // Low wall around a roof so it reads as a roof (and stops you skidding off by accident).
    parapet(x, z, w, d, y, mat, h = 0.7, gaps = []) {
      const t = 0.25;
      const sides = [[x, z - d / 2 + t / 2, w, t], [x, z + d / 2 - t / 2, w, t], [x - w / 2 + t / 2, z, t, d], [x + w / 2 - t / 2, z, t, d]];
      sides.forEach(([sx, sz, sw, sd], i) => { if (!gaps.includes(i)) B.box(sx, y, sz, sw, h, sd, mat, { proxy: false }); });
    },

    // Launch pad. v = launch velocity; y = height of the surface it sits on.
    pad(x, z, vx, vy, vz, { y = 0, col = '#c8ff00' } = {}) {
      B.box(x, y, z, 2.6, 0.12, 2.6, padBase, { collide: false, proxy: false });
      const g = B.glow(x, y + 0.12, z, 2.2, 0.04, 2.2, col, 6, { proxy: false });
      pads.push({ x, z, y, r: 1.3, v: new THREE.Vector3(vx, vy, vz), mesh: g, col });
    },

    // Speed strip along x (rot=false) or z (rot=true).
    boost(x, z, len, rot, { y = 0 } = {}) {
      const w = rot ? 1.6 : len, d = rot ? len : 1.6;
      B.glow(x, y + 0.02, z, w, 0.03, d, '#2a2cff', 7, { proxy: false });
      boosts.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y });
    },

    // Conveyor belt surface at height y; carries anything standing on it along +x / +z (negative speed reverses).
    belt(x, z, len, alongZ, { y = 0, speed = 3, w = 1.6 } = {}) {
      if (!beltTex) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        g.fillStyle = '#141416'; g.fillRect(0, 0, 64, 64);
        g.fillStyle = '#2a2a2e'; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 6, 64);
        g.fillStyle = '#ff1f7a'; g.fillRect(0, 0, 3, 64);
        beltTex = new THREE.CanvasTexture(c); beltTex.colorSpace = THREE.SRGBColorSpace;
        beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
      }
      const t = beltTex.clone(); t.needsUpdate = true;
      t.repeat.set(len / 1.2, 1);
      if (alongZ) t.rotation = Math.PI / 2;
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.4 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(alongZ ? w : len, alongZ ? len : w), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.015, z); m.receiveShadow = true; B.add(m);
      beltMats.push({ t, speed: speed / 1.2 * (alongZ ? -1 : -1) });
      const hw = (alongZ ? w : len) / 2, hd = (alongZ ? len : w) / 2;
      belts.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, y, vx: alongZ ? 0 : speed, vz: alongZ ? speed : 0 });
    },

    // Grapple anchor: glowing lime diamond with a spinning ring.
    anchor(x, y, z) {
      const m = new THREE.Mesh(anchorGeo, anchorMat);
      m.position.set(x, y, z);
      B.add(m);
      const r = new THREE.Mesh(ringGeo, anchorMat);
      r.position.copy(m.position); B.add(r);
      anchors.push({ p: m.position, m, r });
    },
  };

  B.update((dt, t) => {
    for (const a of anchors) { a.m.rotation.y = t * 1.5; a.r.rotation.x = t * 0.8; a.r.rotation.y = t * 0.5; }
    for (const b of beltMats) b.t.offset.x = (b.t.offset.x + b.speed * dt) % 1;
    for (const p of pads) p.mesh.material.color.set(p.col).multiplyScalar(4 + Math.sin(t * 6 + p.x) * 2.5);
  });
  return K;
}
