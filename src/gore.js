// Dismemberment: zombie body parts break off as physics debris, with weapon-specific deaths
// (head pops, limbs torn off, shotgun bursts, SMG dissolves, rail vaporisation) and floor splats.
import * as THREE from 'three';
import { splatTex } from './textures.js';

const MAX_GIBS = 260;
const MAX_SPLATS = 70;
const _q = new THREE.Quaternion(), _ax = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export function meshesOf(obj) {
  const out = [];
  obj.traverse((o) => { if (o.isMesh && o.visible) out.push(o); });
  return out;
}

export class Gore {
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.gibs = [];
    this.splats = [];
    this.splatIdx = 0;
    this.splatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.splatMats = {};
    this.splatMap = null;
  }

  // Turn a mesh that lives inside a zombie model into a free-flying piece.
  detach(mesh, vel, { spin = 10, trail = null, burn = null, life = 5 } = {}) {
    if (!mesh.visible) return null;
    mesh.updateWorldMatrix(true, false);
    const g = new THREE.Mesh(mesh.geometry, mesh.userData.base || mesh.material);
    mesh.matrixWorld.decompose(g.position, g.quaternion, g.scale);
    g.castShadow = true;
    this.scene.add(g);
    mesh.visible = false;
    if (this.gibs.length >= MAX_GIBS) this.remove(0);
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const r = mesh.geometry.boundingSphere.radius * g.scale.x * 0.6;
    this.gibs.push({
      m: g, v: vel.clone(), w: new THREE.Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin),
      r, life, max: life, trail, trailT: 0, trailLeft: trail ? 0.7 : 0, burn, s0: g.scale.x, rest: false,
    });
    return g;
  }

  remove(i) {
    const g = this.gibs[i];
    this.scene.remove(g.m);
    this.gibs.splice(i, 1);
  }

  splat(x, z, color, size = 1) {
    if (!this.splatMap) this.splatMap = splatTex();
    const key = color.join(',');
    if (!this.splatMats[key]) {
      this.splatMats[key] = new THREE.MeshBasicMaterial({
        map: this.splatMap, color: new THREE.Color(color[0] * 0.7, color[1] * 0.7, color[2] * 0.7), transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: 0.9,
      });
    }
    let m;
    if (this.splats.length < MAX_SPLATS) { m = new THREE.Mesh(this.splatGeo, this.splatMats[key]); m.renderOrder = 1; this.scene.add(m); this.splats.push(m); }
    else { m = this.splats[this.splatIdx++ % MAX_SPLATS]; m.material = this.splatMats[key]; }
    m.position.set(x, 0.012, z);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.scale.setScalar(size * (0.7 + Math.random() * 0.6));
    m.visible = true;
  }

  clear() {
    for (const g of this.gibs) this.scene.remove(g.m);
    this.gibs.length = 0;
    for (const s of this.splats) this.scene.remove(s);
    this.splats.length = 0;
  }

  update(dt) {
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i];
      g.life -= dt;
      if (g.life <= 0) { this.remove(i); continue; }
      const m = g.m;
      if (!g.rest) {
        g.v.y -= 18 * dt;
        m.position.addScaledVector(g.v, dt);
        const wl = g.w.length();
        if (wl > 0.01) { _q.setFromAxisAngle(_ax.copy(g.w).divideScalar(wl), wl * dt); m.quaternion.premultiply(_q); }
        if (m.position.y < g.r) {
          m.position.y = g.r;
          if (g.v.y < -1.5) {
            g.v.y = -g.v.y * 0.32;
            g.v.x *= 0.6; g.v.z *= 0.6; g.w.multiplyScalar(0.55);
            if (g.trail && Math.random() < 0.5) this.splat(m.position.x, m.position.z, g.trail, 0.45);
          } else {
            g.v.set(0, 0, 0); g.w.multiplyScalar(0.2); g.rest = true;
          }
        }
      }
      // ichor trail while flying
      if (g.trailLeft > 0 && g.trail) {
        g.trailLeft -= dt; g.trailT -= dt;
        if (g.trailT <= 0) {
          g.trailT = 0.03;
          this.fx.chunks(m.position, 1, [g.trail], { speed: 0.6, size: 0.04, life: 0.8 });
        }
      }
      // rail kills: parts burn away into embers
      if (g.burn) {
        const k = Math.max(0, 1 - (g.max - g.life) / 1.1);
        m.scale.setScalar(g.s0 * k);
        if (Math.random() < 0.6) this.fx.burst(m.position, 1, g.burn, { speed: 0.8, up: 2, gravity: 1.5, size: 0.035, life: 0.6 });
        if (k <= 0.02) { this.remove(i); continue; }
      } else if (g.life < 1) {
        m.position.y -= dt * 0.25; // sink into the floor before vanishing
      }
    }
  }
}
