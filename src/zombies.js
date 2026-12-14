// Zombie "shells": procedural humanoids with digital-camo plating, flow-field AI and procedural animation.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ZTYPES } from './config.js';
import { shellTex, suitTex } from './textures.js';

const EYE = {
  walker: new THREE.Color(6, 0.4, 0.2),
  runner: new THREE.Color(0.6, 0.8, 8),
  glitch: new THREE.Color(6, 0.4, 5),
  brute: new THREE.Color(4, 7, 0.3),
};
const PROXY_COL = {
  walker: new THREE.Color(0.65, 0.65, 0.6),
  runner: new THREE.Color(0.05, 0.06, 0.2),
  glitch: new THREE.Color(0.03, 0.03, 0.04),
  brute: new THREE.Color(0.03, 0.03, 0.03),
};
const ICHOR = {
  walker: [[0.75, 1, 0], [0.05, 0.05, 0.05], [0.9, 0.9, 0.85]],
  runner: [[0.15, 0.17, 1], [0.9, 0.9, 0.9], [0.05, 0.05, 0.05]],
  glitch: [[1, 0.2, 0.85], [0.75, 1, 0], [0.05, 0.05, 0.05]],
  brute: [[0.75, 1, 0], [0.05, 0.05, 0.05], [0.9, 0.9, 0.85]],
};

let KIT = null;
function kit() {
  if (KIT) return KIT;
  const suit = new THREE.MeshStandardMaterial({ map: suitTex(), roughness: 0.75, metalness: 0.1 });
  const mats = {};
  for (const t of Object.keys(ZTYPES)) {
    mats[t] = {
      shell: new THREE.MeshPhysicalMaterial({ map: shellTex(t), roughness: 0.4, metalness: 0.15, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
      eye: new THREE.MeshBasicMaterial({ color: EYE[t].clone() }),
    };
  }
  const flash = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) });
  const spike = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.3, metalness: 0.8 });
  const glitchCube = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1, 0).multiplyScalar(4) });
  KIT = {
    suit, mats, flash, spike, glitchCube,
    g: {
      pelvis: new THREE.BoxGeometry(0.34, 0.18, 0.22),
      thigh: new THREE.BoxGeometry(0.15, 0.44, 0.17),
      shin: new RoundedBoxGeometry(0.14, 0.44, 0.16, 2, 0.03),
      foot: new THREE.BoxGeometry(0.14, 0.08, 0.27),
      torso: new RoundedBoxGeometry(0.44, 0.5, 0.26, 2, 0.06),
      chest: new RoundedBoxGeometry(0.47, 0.3, 0.29, 2, 0.06),
      pack: new RoundedBoxGeometry(0.32, 0.36, 0.16, 2, 0.04),
      head: new RoundedBoxGeometry(0.25, 0.29, 0.27, 3, 0.07),
      visor: new THREE.BoxGeometry(0.19, 0.05, 0.03),
      upper: new THREE.BoxGeometry(0.12, 0.32, 0.12),
      fore: new RoundedBoxGeometry(0.12, 0.3, 0.12, 2, 0.03),
      hand: new THREE.BoxGeometry(0.1, 0.11, 0.08),
      pad: new RoundedBoxGeometry(0.26, 0.14, 0.3, 2, 0.05),
      spike: new THREE.ConeGeometry(0.035, 0.18, 5),
      cube: new THREE.BoxGeometry(0.07, 0.07, 0.07),
    },
  };
  return KIT;
}

function mesh(geo, mat, x, y, z, list) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.base = mat;
  list.push(m);
  return m;
}

function buildModel(type) {
  const K = kit();
  const M = K.mats[type];
  const meshes = [];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  hips.add(mesh(K.g.pelvis, K.suit, 0, 0, 0, meshes));
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.11, -0.05, 0); hips.add(leg);
    leg.add(mesh(K.g.thigh, K.suit, 0, -0.22, 0, meshes));
    const knee = new THREE.Group(); knee.position.y = -0.44; leg.add(knee);
    knee.add(mesh(K.g.shin, M.shell, 0, -0.22, 0.01, meshes));
    knee.add(mesh(K.g.foot, K.suit, 0, -0.43, 0.05, meshes));
    legs.push({ leg, knee });
  }
  const spine = new THREE.Group(); spine.position.y = 0.08; hips.add(spine);
  spine.add(mesh(K.g.torso, K.suit, 0, 0.27, 0, meshes));
  spine.add(mesh(K.g.chest, M.shell, 0, 0.38, 0.01, meshes));
  if (type !== 'runner') spine.add(mesh(K.g.pack, M.shell, 0, 0.32, -0.19, meshes));
  const neck = new THREE.Group(); neck.position.y = 0.6; spine.add(neck);
  neck.add(mesh(K.g.head, M.shell, 0, 0.14, 0, meshes));
  const visor = mesh(K.g.visor, M.eye, 0, 0.16, 0.13, meshes);
  visor.castShadow = false;
  neck.add(visor);
  if (type === 'runner') {
    for (let i = 0; i < 5; i++) {
      const sp = mesh(K.g.spike, K.spike, (i - 2) * 0.05, 0.3, -0.04, meshes);
      sp.rotation.z = (i - 2) * -0.3;
      neck.add(sp);
    }
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.29, 0.5, 0); spine.add(sh);
    sh.add(mesh(K.g.upper, K.suit, 0, -0.16, 0, meshes));
    if (type === 'brute') sh.add(mesh(K.g.pad, M.shell, s * 0.04, 0.02, 0, meshes));
    const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
    el.add(mesh(K.g.fore, M.shell, 0, -0.15, 0, meshes));
    el.add(mesh(K.g.hand, K.suit, 0, -0.33, 0, meshes));
    arms.push({ sh, el });
  }
  const cubes = [];
  if (type === 'glitch') {
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(K.g.cube, K.glitchCube);
      c.userData.phase = Math.random() * 6.28;
      c.userData.r = 0.35 + Math.random() * 0.3;
      c.userData.y = 0.4 + Math.random() * 1.4;
      root.add(c); cubes.push(c);
    }
  }
  return { root, body, hips, spine, neck, legs, arms, meshes, cubes, visor };
}

// Static white display suit (for the ration plant's alcoves).
let MANNEQUIN = null;
export function buildMannequin() {
  if (!MANNEQUIN) {
    MANNEQUIN = {
      shell: new THREE.MeshPhysicalMaterial({ color: 0xf2f2ee, roughness: 0.25, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1 }),
      suit: new THREE.MeshStandardMaterial({ color: 0xbdbdc2, roughness: 0.5, metalness: 0.4 }),
      eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 1.6) }),
    };
  }
  const K = kit();
  const m = buildModel('walker');
  for (const mesh of m.meshes) {
    const b = mesh.userData.base;
    mesh.material = b === K.suit ? MANNEQUIN.suit : b === K.mats.walker.eye ? MANNEQUIN.eye : MANNEQUIN.shell;
  }
  m.arms.forEach((a, i) => { a.sh.rotation.set(-0.3, 0, (i ? -1 : 1) * 0.25); a.el.rotation.x = -0.5; });
  return m.root;
}

const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _h = new THREE.Vector3();

export class Zombie {
  constructor(type, pos, hpScale, speedScale) {
    this.type = type;
    this.def = ZTYPES[type];
    this.hp = this.maxHp = this.def.hp * hpScale;
    this.speed = this.def.speed * speedScale * (0.85 + Math.random() * 0.3);
    this.pos = pos.clone();
    this.vel = new THREE.Vector3();
    this.yaw = Math.random() * 6.28;
    this.state = 'rise';
    this.t = 0;
    this.phase = Math.random() * 10;
    this.attackT = 0;
    this.attackCD = 0.5;
    this.flash = 0;
    this.groanT = 1 + Math.random() * 5;
    this.teleportT = 3 + Math.random() * 3;
    this.dead = false;
    this.remove = false;
    this.lastDir = new THREE.Vector3();
    this.stagger = 0;
    this.model = buildModel(type);
    this.model.root.scale.setScalar(this.def.scale);
    this.model.root.position.copy(this.pos);
    this.model.root.position.y = -1.9 * this.def.scale;
    this.headPos = new THREE.Vector3();
    this.torsoPos = new THREE.Vector3();
  }

  get alive() { return !this.dead; }

  setFlash(on) {
    for (const m of this.model.meshes) m.material = on ? kit().flash : m.userData.base;
  }

  // hit spheres in world space
  updateHitSpheres() {
    this.model.root.updateMatrixWorld(true);
    this.model.neck.getWorldPosition(this.headPos);
    this.headPos.y += 0.14 * this.def.scale;
    this.model.spine.getWorldPosition(this.torsoPos);
    this.torsoPos.y += 0.25 * this.def.scale;
  }
}

export class ZombieManager {
  constructor(scene, effects, sound) {
    this.scene = scene;
    this.fx = effects;
    this.sound = sound;
    this.list = [];
    this.onPlayerHit = null;
    this.onKill = null;
  }

  spawn(type, pos, hpScale, speedScale) {
    const z = new Zombie(type, pos, hpScale, speedScale);
    this.scene.add(z.model.root);
    this.list.push(z);
    this.fx.beam(pos, type === 'glitch' ? [5, 0.4, 4] : [0.6, 0.7, 6]);
    this.fx.burst(pos.clone().setY(0.2), 30, type === 'glitch' ? [4, 0.5, 3] : [0.5, 0.7, 5], { speed: 4, up: 2, life: 0.8, size: 0.06 });
    this.sound.spawn(pos);
    return z;
  }

  get aliveCount() { return this.list.filter((z) => !z.dead).length; }

  clear() {
    for (const z of this.list) this.scene.remove(z.model.root);
    this.list.length = 0;
  }

  // Returns sorted hits [{z, t, head, point}]
  raycast(ro, rd, maxT) {
    const hits = [];
    for (const z of this.list) {
      if (z.dead || z.state === 'rise' && z.t < 0.4) continue;
      const s = z.def.scale;
      const spheres = [
        [z.headPos, 0.2 * s, true],
        [z.torsoPos, 0.34 * s, false],
        [_h.copy(z.pos).setY(0.55 * s), 0.26 * s, false],
      ];
      let best = null;
      for (const [c, r, head] of spheres) {
        _v.subVectors(ro, c);
        const b = _v.dot(rd);
        const cc = _v.lengthSq() - r * r;
        const disc = b * b - cc;
        if (disc < 0) continue;
        const t = -b - Math.sqrt(disc);
        if (t < 0 || t > maxT) continue;
        if (!best || t < best.t) best = { z, t, head };
      }
      if (best) { best.point = ro.clone().addScaledVector(rd, best.t); hits.push(best); }
    }
    hits.sort((a, b) => a.t - b.t);
    return hits;
  }

  // Closest zombie whose head/torso lies within `angle` radians of the ray (for aim assist).
  aimTarget(ro, rd, maxAngle, maxDist, world) {
    let best = null, bestA = maxAngle;
    for (const z of this.list) {
      if (z.dead || z.state === 'rise') continue;
      for (const [p, head] of [[z.torsoPos, false], [z.headPos, true]]) {
        _d.subVectors(p, ro);
        const dist = _d.length();
        if (dist > maxDist) continue;
        _d.divideScalar(dist);
        const a = Math.acos(Math.min(1, _d.dot(rd)));
        const bias = head ? 0.6 : 1; // prefer torso unless the head is clearly closer
        if (a * bias < bestA) {
          if (world.raycast(ro, _d, dist - 0.3)) continue;
          bestA = a * bias; best = { z, p: p.clone(), head };
        }
      }
    }
    return best;
  }

  damage(z, amount, head, dir, point) {
    if (z.dead) return false;
    let dmg = amount * (head ? 2.2 : 1);
    if (z.def.armor && !head) dmg *= z.def.armor;
    z.hp -= dmg;
    z.flash = 0.07;
    z.stagger = Math.min(0.25, z.stagger + (z.type === 'brute' ? 0.03 : 0.12));
    const ich = ICHOR[z.type];
    this.fx.chunks(point, head ? 14 : 8, ich, { speed: 3.5, dir: dir.clone().multiplyScalar(0.6), size: 0.05 });
    this.fx.burst(point, head ? 10 : 5, [ich[0][0] * 3, ich[0][1] * 3, ich[0][2] * 3], { speed: 3, size: 0.04, life: 0.3, dir });
    if (z.hp <= 0) {
      this.kill(z, dir, head);
      return true;
    }
    return false;
  }

  kill(z, dir, head) {
    z.dead = true;
    z.state = 'dying';
    z.t = 0;
    z.fallDir = Math.atan2(dir.x, dir.z) - z.yaw;
    z.setFlash(false);
    const ich = ICHOR[z.type];
    const c = z.torsoPos.clone();
    this.fx.chunks(c, z.type === 'brute' ? 80 : 40, ich, { speed: 5, size: 0.07, life: 2 });
    this.fx.burst(c, 30, [ich[0][0] * 4, ich[0][1] * 4, ich[0][2] * 4], { speed: 5, size: 0.05, life: 0.6 });
    this.sound.death(c, z.type === 'brute');
    if (z.type === 'glitch') {
      // collapses into pixels immediately
      this.fx.chunks(c, 120, ich, { speed: 7, size: 0.08, life: 2.2 });
      z.t = 1.0;
    }
    if (this.onKill) this.onKill(z, head);
  }

  update(dt, t, player, world, rt) {
    const ppos = player.pos;
    for (const z of this.list) {
      z.t += dt;
      const m = z.model;
      const s = z.def.scale;
      if (z.flash > 0) {
        z.flash -= dt;
        z.setFlash(z.flash > 0);
      }
      if (z.state === 'rise') {
        const k = Math.min(1, z.t / 0.9);
        m.root.position.set(z.pos.x, (-1.9 + 1.9 * (1 - Math.pow(1 - k, 3))) * s, z.pos.z);
        z.yaw = Math.atan2(ppos.x - z.pos.x, ppos.z - z.pos.z);
        m.root.rotation.y = z.yaw;
        if (z.t > 0.9) { z.state = 'chase'; z.t = 0; }
        this.animate(z, dt, t, 0.2);
        z.updateHitSpheres();
        continue;
      }
      if (z.state === 'dying') {
        const k = Math.min(1, z.t / 0.55);
        m.body.rotation.x = k * 1.45 * Math.cos(z.fallDir || 0);
        m.body.rotation.z = -k * 1.45 * Math.sin(z.fallDir || 0) * 0.6;
        m.body.position.y = -k * 0.15;
        if (z.t > 1.1) {
          const d = (z.t - 1.1) / 0.6;
          m.root.scale.set(s * (1 + d * 0.2), s * Math.max(0.01, 1 - d), s * (1 + d * 0.2));
          if (Math.random() < 0.5) this.fx.burst(z.pos.clone().setY(0.3), 2, [0.6, 0.8, 0], { speed: 1, up: 3, gravity: 2, size: 0.04 });
        }
        if (z.t > 1.7) { z.remove = true; this.scene.remove(m.root); }
        continue;
      }

      // ---------- AI ----------
      const toP = _d.set(ppos.x - z.pos.x, 0, ppos.z - z.pos.z);
      const dist = toP.length();
      toP.divideScalar(Math.max(dist, 1e-4));
      let dir = _v;
      if (dist < 4 && world.hasLOS(z.pos.x, z.pos.z, ppos.x, ppos.z)) dir.copy(toP);
      else world.flowDir(z.pos.x, z.pos.z, dir);
      z.lastDir.lerp(dir, Math.min(1, dt * 6)).normalize();

      // separation
      const sep = _h.set(0, 0, 0);
      for (const o of this.list) {
        if (o === z || o.dead) continue;
        const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z;
        const d2 = dx * dx + dz * dz;
        const rr = z.def.radius + o.def.radius;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          sep.x += (dx / d) * (rr - d); sep.z += (dz / d) * (rr - d);
        }
      }

      const reach = z.def.reach;
      let moveSpeed = z.speed * (1 - z.stagger * 2.5);
      z.stagger = Math.max(0, z.stagger - dt);
      z.attackCD -= dt;

      if (z.state === 'attack') {
        moveSpeed *= 0.15;
        z.attackT += dt;
        if (z.attackT > 0.38 && !z.hitDone) {
          z.hitDone = true;
          if (dist < reach + 0.4 && this.onPlayerHit) this.onPlayerHit(z);
          this.sound.swipe(z.torsoPos);
        }
        if (z.attackT > 0.75) { z.state = 'chase'; z.attackCD = z.def.rate; }
      } else if (dist < reach && z.attackCD <= 0 && player.alive) {
        z.state = 'attack'; z.attackT = 0; z.hitDone = false;
      }

      // teleporting corrupt shells
      if (z.def.teleport) {
        z.teleportT -= dt;
        if (z.teleportT <= 0 && dist > 6) {
          z.teleportT = 3.5 + Math.random() * 3;
          const steps = 6 + Math.floor(Math.random() * 4);
          const p = z.pos.clone();
          this.fx.chunks(z.torsoPos, 40, ICHOR.glitch, { speed: 3, size: 0.06, life: 1 });
          for (let i = 0; i < steps * 2; i++) {
            world.flowDir(p.x, p.z, _h.set(0, 0, 0));
            p.addScaledVector(_h, 0.5);
          }
          if (p.distanceTo(ppos) > 2.5) {
            this.sound.teleport(z.torsoPos);
            z.pos.copy(p);
            this.fx.burst(p.clone().setY(1), 30, [4, 0.4, 3.5], { speed: 4, size: 0.05 });
          }
        }
      }

      if (dist > reach * 0.7) {
        z.vel.set(z.lastDir.x * moveSpeed, 0, z.lastDir.z * moveSpeed);
      } else z.vel.set(0, 0, 0);
      z.pos.x += (z.vel.x + sep.x * 4) * dt;
      z.pos.z += (z.vel.z + sep.z * 4) * dt;
      world.collide(z.pos, z.def.radius * 0.8);

      const targetYaw = dist < 6 ? Math.atan2(toP.x, toP.z) : Math.atan2(z.lastDir.x, z.lastDir.z);
      let dy = targetYaw - z.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      z.yaw += dy * Math.min(1, dt * 8);
      m.root.position.set(z.pos.x, 0, z.pos.z);
      m.root.rotation.y = z.yaw;

      this.animate(z, dt, t, moveSpeed);
      z.updateHitSpheres();

      z.groanT -= dt;
      if (z.groanT <= 0) {
        z.groanT = 3 + Math.random() * 6;
        if (dist < 30) this.sound.groan(z.headPos, z.type === 'brute' ? 0.6 : z.type === 'runner' ? 1.4 : z.type === 'glitch' ? 1.8 : 1);
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].remove) this.list.splice(i, 1);

    // ray tracing proxies
    if (rt) {
      rt.beginSpheres();
      for (const z of this.list) {
        if (z.state === 'dying' && z.t > 0.3) continue;
        const s = z.def.scale;
        rt.writeSphere(z.torsoPos.x, z.torsoPos.y, z.torsoPos.z, 0.33 * s, PROXY_COL[z.type], 0);
        rt.writeSphere(z.headPos.x, z.headPos.y, z.headPos.z, 0.18 * s, PROXY_COL[z.type], 0);
        rt.writeSphere(z.pos.x, 0.55 * s, z.pos.z, 0.25 * s, PROXY_COL[z.type], 0);
        rt.writeSphere(z.headPos.x, z.headPos.y + 0.02, z.headPos.z, 0.05, EYE[z.type], 1.2);
      }
      rt.endSpheres();
    }
  }

  animate(z, dt, t, speed) {
    const m = z.model;
    const runner = z.type === 'runner';
    const brute = z.type === 'brute';
    z.phase += dt * (runner ? 2.2 : brute ? 0.9 : 1.6) * Math.max(0.6, speed);
    const p = z.phase;
    const sw = Math.sin(p);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const L = m.legs[i];
      L.leg.rotation.x = sw * s * (runner ? 0.85 : 0.5);
      L.knee.rotation.x = Math.max(0, -Math.sin(p + (s > 0 ? 0 : Math.PI))) * (runner ? 1.3 : 0.7);
      const A = m.arms[i];
      if (z.state === 'attack') {
        const a = z.attackT;
        A.sh.rotation.x = a < 0.38 ? -1.35 - (a / 0.38) * 1.3 : -2.65 + Math.min(1, (a - 0.38) / 0.12) * 2.1;
        A.el.rotation.x = a < 0.38 ? -0.6 : -0.1;
      } else if (runner) {
        A.sh.rotation.x = -sw * s * 1.0 - 0.3;
        A.el.rotation.x = -1.2;
      } else {
        A.sh.rotation.x = -1.35 + Math.sin(p * 0.5 + i) * 0.18;
        A.el.rotation.x = -0.25 + Math.sin(p + i) * 0.1;
      }
      A.sh.rotation.z = s * (brute ? 0.35 : 0.12);
    }
    m.spine.rotation.x = runner ? 0.45 : brute ? 0.2 : 0.18 + Math.sin(p * 2) * 0.04;
    m.spine.rotation.z = Math.sin(p) * 0.08;
    m.hips.position.y = 0.95 + Math.abs(Math.cos(p)) * 0.05;
    m.neck.rotation.z = Math.sin(t * 1.3 + z.phase) * 0.25;
    m.neck.rotation.x = -0.2 + Math.sin(t * 2.1) * 0.1;
    if (z.stagger > 0) m.spine.rotation.x -= z.stagger * 2;

    if (z.type === 'glitch') {
      for (const c of m.cubes) {
        const a = t * 2 + c.userData.phase;
        c.position.set(Math.cos(a) * c.userData.r, c.userData.y + Math.sin(a * 1.7) * 0.1, Math.sin(a) * c.userData.r);
        c.visible = Math.random() > 0.15;
      }
      const jitter = Math.random() < 0.08;
      m.spine.position.x = jitter ? (Math.random() - 0.5) * 0.2 : 0;
      m.neck.position.x = jitter ? (Math.random() - 0.5) * 0.15 : 0;
      m.visor.visible = Math.random() > 0.05;
    }
  }
}
