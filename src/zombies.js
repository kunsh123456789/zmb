// Zombie "shells": procedural humanoids with digital-camo plating, flow-field AI and procedural animation.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ZTYPES } from './config.js';
import { shellTex, suitTex } from './textures.js';
import { Gore, meshesOf } from './gore.js';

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
    this.onImpact = null; // ({style, type, pos}) for hitstop / screen punch
    this.gore = new Gore(scene, effects);
    this.onBoss = null; // (event, z) for the story: 'slam' | 'charge' | 'roar' | 'stun'
    this.onShock = null; // (shock) when a boss shockwave catches the player on the ground
    this.noise = { x: 0, z: 0, t: 0 }; // last gunshot: wakes sleeping husks nearby
    this.shocks = [];
  }

  // opts: quiet (no spawn flash), standing (skip the rise), dormant {r, face:[x,z]} (stands still until
  // disturbed), boss {name, hp, scale, ...} (overrides the type's stats and turns on the boss AI)
  spawn(type, pos, hpScale, speedScale, opts = {}) {
    const z = new Zombie(type, pos, hpScale, speedScale);
    if (opts.boss) {
      const b = opts.boss;
      z.def = { ...z.def, ...b.def };
      z.hp = z.maxHp = b.hp;
      z.speed = z.def.speed;
      z.model.root.scale.setScalar(z.def.scale);
      z.boss = { name: b.name, act: null, t: 0, cd: 3, summons: [0.66, 0.33], phase2: false };
      // an ember glow in the suit so it reads in the dark (own materials; parts that already glow keep theirs)
      const ember = new Map();
      for (const mesh of z.model.meshes) {
        const base = mesh.userData.base;
        if (!base || !base.emissive || base.emissive.getHex() !== 0) continue;
        if (!ember.has(base)) { const c = base.clone(); c.emissive.setRGB(0.16, 0.035, 0.01); c.emissiveIntensity = 1; ember.set(base, c); }
        mesh.userData.base = mesh.material = ember.get(base);
      }
    }
    if (opts.standing || opts.dormant) { z.state = 'chase'; z.model.root.position.copy(z.pos); }
    if (opts.dormant) {
      z.dormant = { r: opts.dormant.r || 7, wake: Infinity };
      if (opts.dormant.face) z.yaw = Math.atan2(opts.dormant.face[0] - pos.x, opts.dormant.face[1] - pos.z);
      z.model.root.rotation.y = z.yaw;
      z.phase = Math.random() * 10;
    }
    this.scene.add(z.model.root);
    this.list.push(z);
    if (!opts.quiet) {
      this.fx.beam(pos, type === 'glitch' ? [5, 0.4, 4] : [0.6, 0.7, 6]);
      this.fx.burst(pos.clone().setY(pos.y + 0.2), 30, type === 'glitch' ? [4, 0.5, 3] : [0.5, 0.7, 5], { speed: 4, up: 2, life: 0.8, size: 0.06 });
      this.sound.spawn(pos);
    }
    return z;
  }

  wake(z) {
    if (!z.dormant) return;
    z.dormant = null;
    z.stagger = 0.25;
    z.attackCD = 0.6;
    this.sound.groan(z.headPos, z.type === 'runner' ? 1.5 : 0.9);
    // the ones standing next to it turn round a moment later
    for (const o of this.list) {
      if (!o.dormant || o.dead) continue;
      if (Math.hypot(o.pos.x - z.pos.x, o.pos.z - z.pos.z) < 9) o.dormant.wake = Math.min(o.dormant.wake, 0.25 + Math.random() * 0.7);
    }
  }

  // An expanding wall of light along the ground. Jump over it.
  shock(x, y, zz, { speed = 13, max = 17, dmg = 26 } = {}) {
    if (!this.shockGeo) {
      this.shockGeo = new THREE.CylinderGeometry(1, 1, 0.9, 72, 1, true).translate(0, 0.45, 0);
      this.shockMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.3), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    }
    const m = new THREE.Mesh(this.shockGeo, this.shockMat.clone());
    m.position.set(x, y + 0.02, zz);
    m.scale.set(0.5, 1, 0.5);
    this.scene.add(m);
    this.shocks.push({ x, y, z: zz, r: 0.5, speed, max, dmg, hit: false, m });
  }

  updateShocks(dt, player) {
    for (let i = this.shocks.length - 1; i >= 0; i--) {
      const s = this.shocks[i];
      s.r += s.speed * dt;
      const k = s.r / s.max;
      s.m.scale.set(s.r, 1 - k * 0.5, s.r);
      s.m.material.opacity = 0.9 * (1 - k * k);
      if (!s.hit && player.alive) {
        const d = Math.hypot(player.pos.x - s.x, player.pos.z - s.z);
        const low = player.pos.y - s.y < 0.75; // jump to clear it
        if (low && Math.abs(d - s.r) < 0.8) { s.hit = true; if (this.onShock) this.onShock(s); }
      }
      if (s.r >= s.max) { this.scene.remove(s.m); s.m.material.dispose(); this.shocks.splice(i, 1); }
    }
  }

  // Boss behaviour layered over the chase: slam (telegraphed, then a shockwave), charge (wind up, then a
  // straight rush that stuns it if it hits a wall), and a roar that calls help at 66% and 33% health.
  // Returns true when it moved the boss itself this frame.
  bossAI(z, dt, ppos, dist, toP, world, player) {
    const B = z.boss, m = z.model;
    B.cd -= dt;
    if (!B.phase2 && z.hp < z.maxHp * 0.5) { B.phase2 = true; z.speed *= 1.25; if (this.onBoss) this.onBoss('phase2', z); }
    const face = (x, zz, k = 8) => {
      let dy = Math.atan2(x - z.pos.x, zz - z.pos.z) - z.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      z.yaw += dy * Math.min(1, dt * k);
    };
    if (B.act) B.t += dt;
    if (B.act === 'slam') {
      face(ppos.x, ppos.z, 3);
      if (B.t > 0.9 && !B.done) {
        B.done = true;
        this.shock(z.pos.x, z.pos.y, z.pos.z, { speed: B.phase2 ? 15 : 13, max: B.phase2 ? 20 : 16, dmg: 26 });
        if (B.phase2) setTimeout(() => { if (!z.dead) this.shock(z.pos.x, z.pos.y, z.pos.z, { speed: 11, max: 14, dmg: 20 }); }, 450);
        this.fx.burst(_h.copy(z.pos).setY(z.pos.y + 0.2), 60, [0.6, 0.6, 0.55], { speed: 8, up: 0.6, life: 0.7, size: 0.07, gravity: -8 });
        if (this.onBoss) this.onBoss('slam', z);
      }
      if (B.t > 1.35) { B.act = null; B.cd = B.phase2 ? 2.2 : 3.4; }
      return true;
    }
    if (B.act === 'wind') {
      face(ppos.x, ppos.z, 10);
      if (B.t > 0.75) {
        B.act = 'charge'; B.t = 0; B.hit = false;
        B.dir = new THREE.Vector3(Math.sin(z.yaw), 0, Math.cos(z.yaw));
        if (this.onBoss) this.onBoss('charge', z);
      }
      return true;
    }
    if (B.act === 'charge') {
      const sp = B.phase2 ? 19 : 16;
      const bx = z.pos.x, bz = z.pos.z;
      z.pos.x += B.dir.x * sp * dt; z.pos.z += B.dir.z * sp * dt;
      world.collide(z.pos, z.def.radius * 0.8, z.pos.y, 0.5);
      const moved = Math.hypot(z.pos.x - bx, z.pos.z - bz);
      if (Math.random() < 0.6) this.fx.burst(_h.copy(z.pos).setY(z.pos.y + 0.1), 3, [0.5, 0.5, 0.45], { speed: 3, up: 0.5, life: 0.4, size: 0.05, gravity: -6 });
      if (!B.hit && dist < z.def.reach + 0.6 && Math.abs(ppos.y - z.pos.y) < 1.6) {
        B.hit = true;
        if (this.onPlayerHit) this.onPlayerHit(z, 34, B.dir);
      }
      if (moved < sp * dt * 0.35 && B.t > 0.1) { // hit a wall: dazed, take extra damage
        B.act = 'stun'; B.t = 0;
        this.sound.land(18, z.pos);
        this.fx.burst(_h.copy(z.pos).setY(z.pos.y + 2), 40, [3, 3, 2.5], { speed: 6, life: 0.4, size: 0.05 });
        if (this.onBoss) this.onBoss('stun', z);
      } else if (B.t > 1.25) { B.act = null; B.cd = B.phase2 ? 1.6 : 2.6; }
      return true;
    }
    if (B.act === 'stun') {
      if (B.t > 2.2) { B.act = null; B.cd = 1.2; }
      return true;
    }
    if (B.act === 'roar') {
      face(ppos.x, ppos.z, 4);
      if (B.t > 1.3) { B.act = null; B.cd = 1.5; }
      return true;
    }
    // pick a move
    if (B.summons.length && z.hp < z.maxHp * B.summons[0]) {
      B.summons.shift(); B.act = 'roar'; B.t = 0;
      if (this.onBoss) this.onBoss('roar', z);
      return true;
    }
    if (B.cd <= 0 && player.alive && Math.abs(ppos.y - z.pos.y) < 3) {
      if (dist < 9) { B.act = 'slam'; B.t = 0; B.done = false; this.sound.groan(z.headPos, 0.5); if (this.onBoss) this.onBoss('windup', z); return true; }
      if (dist < 32 && world.hasLOS(z.pos.x, z.pos.z, ppos.x, ppos.z)) { B.act = 'wind'; B.t = 0; this.sound.groan(z.headPos, 0.45); if (this.onBoss) this.onBoss('aim', z); return true; }
    }
    return false;
  }

  get aliveCount() { return this.list.filter((z) => !z.dead).length; }

  clear() {
    for (const z of this.list) this.scene.remove(z.model.root);
    this.list.length = 0;
    for (const s of this.shocks) this.scene.remove(s.m);
    this.shocks.length = 0;
    this.gore.clear();
  }

  // Break one limb (arm or leg group) off a zombie and throw it.
  tearLimb(z, group, dir, force = 5) {
    const ich = ICHOR[z.type][0];
    const parts = meshesOf(group);
    if (!parts.length) return false;
    group.getWorldPosition(_v);
    for (const mm of parts) {
      const vel = new THREE.Vector3(dir.x * force + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, dir.z * force + (Math.random() - 0.5) * 3);
      this.gore.detach(mm, vel, { spin: 14, trail: ich });
    }
    this.fx.chunks(_v, 18, ICHOR[z.type], { speed: 4, dir: dir.clone().multiplyScalar(0.5), size: 0.06 });
    this.fx.burst(_v, 12, [ich[0] * 4, ich[1] * 4, ich[2] * 4], { speed: 4, size: 0.05, life: 0.35 });
    this.sound.gib(_v, false);
    return true;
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
        [_h.copy(z.pos).setY(z.pos.y + 0.55 * s), 0.26 * s, false],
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

  // hit: {weapon, dist}
  damage(z, amount, head, dir, point, hit = {}) {
    if (z.dead) return false;
    let dmg = amount * (head ? 2.2 : 1);
    if (z.def.armor && !head) dmg *= z.def.armor;
    if (z.boss && z.boss.act === 'stun') dmg *= 1.8;
    if (z.dormant) this.wake(z);
    z.hp -= dmg;
    z.flash = 0.07;
    z.stagger = Math.min(0.3, z.stagger + (z.type === 'brute' ? 0.03 : 0.14));
    // hit reaction: snap away from the shot, head whips back on headshots
    z.flinch = 1; z.flinchHead = head;
    z.flinchSide = Math.sign(dir.x * Math.cos(z.yaw) - dir.z * Math.sin(z.yaw)) || 1;
    z.flinchAmt = Math.min(1, 0.45 + dmg / z.maxHp) * (z.type === 'brute' ? 0.4 : 1);
    // shove: heavier hits push harder
    if (z.type !== 'brute') { z.pos.x += dir.x * Math.min(0.3, dmg * 0.006); z.pos.z += dir.z * Math.min(0.3, dmg * 0.006); }
    const ich = ICHOR[z.type];
    this.fx.chunks(point, head ? 16 : 9, ich, { speed: 4, dir: dir.clone().multiplyScalar(0.7), size: 0.05 });
    this.fx.burst(point, head ? 12 : 6, [ich[0][0] * 3, ich[0][1] * 3, ich[0][2] * 3], { speed: 3.5, size: 0.04, life: 0.3, dir });
    // exit spray out of the back
    this.fx.chunks(point.clone().addScaledVector(dir, 0.3), 5, ich, { speed: 5, dir: dir.clone().multiplyScalar(1.2), size: 0.04, life: 0.9 });
    if (Math.random() < 0.25) this.gore.splat(point.x + dir.x * 1.2, point.z + dir.z * 1.2, ich[0], 0.5);
    if (z.hp <= 0) {
      this.kill(z, dir, head, hit, point);
      return true;
    }
    // big non-lethal hits can tear an arm off; it keeps coming
    if (!head && dmg >= z.maxHp * 0.35 && Math.random() < 0.55) {
      const arm = z.model.arms.find((a) => meshesOf(a.sh).length);
      if (arm) this.tearLimb(z, arm.sh, dir, 4);
    }
    return false;
  }

  deathStyle(z, head, hit) {
    if (z.type === 'brute') return 'burst';
    if (z.type === 'glitch') return 'dissolve';
    if (hit.weapon === 'rail') return 'rail';
    if (hit.weapon === 'slam') return 'burst';
    if (hit.weapon === 'shotgun' && (hit.dist || 99) < 9) return 'burst';
    if (head) return 'head';
    if (hit.weapon === 'smg') return 'dissolve';
    return 'limb';
  }

  kill(z, dir, head, hit = {}, point = null) {
    z.dead = true;
    z.state = 'dying';
    z.t = 0;
    z.fallDir = Math.atan2(dir.x, dir.z) - z.yaw;
    z.setFlash(false);
    const ich = ICHOR[z.type];
    const hot = [ich[0][0] * 4, ich[0][1] * 4, ich[0][2] * 4];
    const c = z.torsoPos.clone();
    const m = z.model;
    const style = this.deathStyle(z, head, hit);
    z.style = style;
    const big = z.type === 'brute';
    this.fx.chunks(c, big ? 60 : 24, ich, { speed: 5, size: 0.07, life: 2 });
    this.fx.burst(c, 20, hot, { speed: 5, size: 0.05, life: 0.5 });
    this.sound.death(c, big);
    this.gore.splat(z.pos.x, z.pos.z, ich[0], big ? 2.6 : 1.4);

    if (style === 'burst') {
      // the whole body comes apart outward from the hit
      const from = point || c;
      for (const mm of meshesOf(m.root)) {
        mm.getWorldPosition(_v);
        _d.subVectors(_v, from).setY(0).normalize();
        const f = 4 + Math.random() * (big ? 6 : 8);
        const vel = new THREE.Vector3(_d.x * f * 0.6 + dir.x * f * 0.7, 2.5 + Math.random() * 5, _d.z * f * 0.6 + dir.z * f * 0.7);
        this.gore.detach(mm, vel, { spin: 16, trail: ich[0], life: 5 + Math.random() * 2 });
      }
      this.fx.chunks(c, big ? 140 : 80, ich, { speed: big ? 9 : 7, size: 0.08, life: 2.2 });
      this.fx.burst(c, 60, hot, { speed: 8, size: 0.06, life: 0.5 });
      this.fx.ring(z.pos, [hot[0] * 0.6, hot[1] * 0.6, hot[2] * 0.6], big ? 6 : 3.5, big ? 0.6 : 0.4);
      for (let i = 0; i < (big ? 6 : 3); i++) this.gore.splat(z.pos.x + (Math.random() - 0.5) * 4 + dir.x * 2, z.pos.z + (Math.random() - 0.5) * 4 + dir.z * 2, ich[0], 0.8 + Math.random());
      this.sound.gib(c, true);
      z.remove = true; this.scene.remove(m.root);
    } else if (style === 'rail') {
      // vaporised: thrown down the beam and burnt away
      for (const mm of meshesOf(m.root)) {
        const f = 9 + Math.random() * 7;
        const vel = new THREE.Vector3(dir.x * f + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 3, dir.z * f + (Math.random() - 0.5) * 2);
        this.gore.detach(mm, vel, { spin: 18, burn: [0.8, 1, 6], life: 1.2 });
      }
      this.fx.burst(c, 70, [0.8, 1, 6], { speed: 6, size: 0.05, life: 0.7, dir });
      this.fx.ring(z.pos, [0.6, 0.8, 5], 3, 0.35);
      this.sound.gib(c, true);
      z.remove = true; this.scene.remove(m.root);
    } else if (style === 'head') {
      // head pops, neck fountains while the body drops
      const parts = meshesOf(m.neck);
      for (const mm of parts) {
        if (mm.geometry === kit().g.head) { mm.visible = false; continue; } // the head itself bursts
        this.gore.detach(mm, new THREE.Vector3(dir.x * 5 + (Math.random() - 0.5) * 3, 4 + Math.random() * 3, dir.z * 5 + (Math.random() - 0.5) * 3), { spin: 20, trail: ich[0] });
      }
      this.fx.chunks(z.headPos, 50, ich, { speed: 6, dir: dir.clone().multiplyScalar(0.8), size: 0.07, life: 1.8 });
      this.fx.burst(z.headPos, 40, hot, { speed: 6, size: 0.06, life: 0.45 });
      this.sound.gib(z.headPos, false);
      z.fountain = 0.9;
    } else if (style === 'limb') {
      // tear off whatever limb is nearest the shot
      const groups = [...m.arms.map((a) => a.sh), ...m.legs.map((l) => l.leg)];
      let best = null, bd = 1e9;
      for (const gp of groups) {
        gp.getWorldPosition(_v);
        const dd = point ? _v.distanceToSquared(point) : Math.random();
        if (dd < bd && meshesOf(gp).length) { bd = dd; best = gp; }
      }
      if (best) this.tearLimb(z, best, dir, 6);
    } else if (style === 'dissolve') {
      // pulse-disintegrates into glowing cubes, part by part
      z.dissolve = meshesOf(m.root).sort(() => Math.random() - 0.5);
      z.dissolveCol = z.type === 'glitch' ? [4, 0.5, 3.5] : [0.5, 2.6, 3.4];
      if (z.type === 'glitch') this.fx.chunks(c, 100, ich, { speed: 7, size: 0.08, life: 2.2 });
    }
    if (this.onImpact) this.onImpact({ style, type: z.type, head, pos: c, color: ich[0] });
    if (this.onKill) this.onKill(z, head);
  }

  update(dt, t, player, world, rt) {
    const ppos = player.pos;
    this.gore.update(dt);
    this.noise.t = Math.max(0, this.noise.t - dt);
    this.updateShocks(dt, player);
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
        m.root.position.set(z.pos.x, z.pos.y + (-1.9 + 1.9 * (1 - Math.pow(1 - k, 3))) * s, z.pos.z);
        z.yaw = Math.atan2(ppos.x - z.pos.x, ppos.z - z.pos.z);
        m.root.rotation.y = z.yaw;
        if (z.t > 0.9) { z.state = 'chase'; z.t = 0; }
        this.animate(z, dt, t, 0.2);
        z.updateHitSpheres();
        continue;
      }
      if (z.state === 'dying') {
        if (z.fountain > 0) { // neck spray after a head pop
          z.fountain -= dt;
          m.neck.getWorldPosition(_v);
          this.fx.chunks(_v, 2, ICHOR[z.type], { speed: 2.5 * Math.max(0.3, z.fountain), size: 0.045, life: 1, dir: _h.set(0, 2.5, 0) });
        }
        if (z.dissolve) { // remove a few parts per frame, each popping into light
          const n = Math.max(1, Math.ceil(z.dissolve.length * dt / Math.max(0.05, 0.45 - z.t)));
          for (let i = 0; i < n && z.dissolve.length; i++) {
            const mm = z.dissolve.pop();
            mm.getWorldPosition(_v);
            mm.visible = false;
            this.fx.burst(_v, 10, z.dissolveCol, { speed: 2.5, up: 1.5, size: 0.05, life: 0.5, gravity: 2 });
            this.fx.chunks(_v, 2, [[0.05, 0.05, 0.05]], { speed: 2, size: 0.05, life: 1 });
          }
          if (!z.dissolve.length) { z.remove = true; this.scene.remove(m.root); continue; }
        }
        { // killed mid-air: drop to whatever is below
          const g = world.groundAt(z.pos.x, z.pos.z, 0.15, z.pos.y + 0.3);
          if (z.pos.y > g) { z.vy = (z.vy || 0) - 30 * dt; z.pos.y = Math.max(g, z.pos.y + z.vy * dt); m.root.position.y = z.pos.y; }
        }
        const k = Math.min(1, z.t / 0.55);
        m.body.rotation.x = k * 1.45 * Math.cos(z.fallDir || 0);
        m.body.rotation.z = -k * 1.45 * Math.sin(z.fallDir || 0) * 0.6;
        m.body.position.y = -k * 0.15;
        if (z.t > 1.1) {
          const d = (z.t - 1.1) / 0.6;
          m.root.scale.set(s * (1 + d * 0.2), s * Math.max(0.01, 1 - d), s * (1 + d * 0.2));
          if (Math.random() < 0.5) this.fx.burst(z.pos.clone().setY(z.pos.y + 0.3), 2, [0.6, 0.8, 0], { speed: 1, up: 3, gravity: 2, size: 0.04 });
        }
        if (z.t > 1.7) { z.remove = true; this.scene.remove(m.root); }
        continue;
      }

      // ---------- sleeping: stand facing whatever they were waiting at, until disturbed ----------
      if (z.dormant) {
        const D = z.dormant;
        D.wake -= dt;
        const d = Math.hypot(ppos.x - z.pos.x, ppos.z - z.pos.z);
        const heard = this.noise.t > 0 && Math.hypot(this.noise.x - z.pos.x, this.noise.z - z.pos.z) < 20;
        if ((player.alive && d < D.r && Math.abs(ppos.y - z.pos.y) < 4) || z.hp < z.maxHp || heard || D.wake <= 0) this.wake(z);
        else {
          m.root.position.set(z.pos.x, z.pos.y, z.pos.z);
          m.root.rotation.y = z.yaw;
          this.animate(z, dt, t, 0);
          m.neck.rotation.x = 0.45 + Math.sin(t * 0.7 + z.phase) * 0.05; // heads bowed toward the dispenser
          for (const A of m.arms) { A.sh.rotation.x = -0.15; A.el.rotation.x = -0.2; }
          m.spine.rotation.x = 0.28;
          z.updateHitSpheres();
          continue;
        }
      }

      // ---------- AI ----------
      const toP = _d.set(ppos.x - z.pos.x, 0, ppos.z - z.pos.z);
      const dist = toP.length();
      toP.divideScalar(Math.max(dist, 1e-4));
      let dir = _v;
      const dh = ppos.y - z.pos.y;
      if (z.boss && !z.leap && this.bossAI(z, dt, ppos, dist, toP, world, player)) {
        { // keep it on the ground while it acts
          const g = world.groundAt(z.pos.x, z.pos.z, 0.15, z.pos.y + 0.5);
          if (z.pos.y > g + 0.02) { z.vy = (z.vy || 0) - 30 * dt; z.pos.y = Math.max(g, z.pos.y + z.vy * dt); } else { z.pos.y = g; z.vy = 0; }
        }
        m.root.position.set(z.pos.x, z.pos.y, z.pos.z);
        m.root.rotation.y = z.yaw;
        this.animate(z, dt, t, z.boss.act === 'charge' ? 3 : 0.3);
        z.updateHitSpheres();
        continue;
      }
      // up on a roof (or level with the player on one): chase directly; on the ground follow the flow field
      z.pressing = dh > 1.2 && z.pos.y <= 0.6 && world.perched && world.flowAt(z.pos.x, z.pos.z) >= 0 && world.flowAt(z.pos.x, z.pos.z) <= world.seedMin + 2;
      if (z.pos.y > 0.6 && dh > -1.5) dir.copy(toP);
      else if (z.pos.y > 0.6) dir.copy(toP);
      else if (dist < 4 && Math.abs(dh) < 1.5 && world.hasLOS(z.pos.x, z.pos.z, ppos.x, ppos.z)) dir.copy(toP);
      else if (z.pressing) dir.copy(toP); // at the foot of the player's perch: press in, then leap
      else {
        world.flowDir(z.pos.x, z.pos.z, dir);
        if (world.flowStuck && world.perched && dh > 1.2) { dir.copy(toP); z.pressing = true; }
      }
      if (dir.lengthSq() < 0.25) dir.copy(toP);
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

      // leaping up onto a ledge / roof after the player
      if (z.leap) {
        const L = z.leap;
        L.t += dt / L.dur;
        const k = Math.min(1, L.t);
        z.pos.x = L.from.x + (L.to.x - L.from.x) * k;
        z.pos.z = L.from.z + (L.to.z - L.from.z) * k;
        z.pos.y = L.from.y + (L.to.y - L.from.y) * k + Math.sin(k * Math.PI) * L.arc;
        z.yaw = Math.atan2(L.to.x - L.from.x, L.to.z - L.from.z);
        m.root.position.copy(z.pos);
        m.root.rotation.y = z.yaw;
        m.root.rotation.x = Math.sin(k * Math.PI) * 0.6;
        this.animate(z, dt, t, 2.5);
        z.updateHitSpheres();
        if (k >= 1) {
          z.leap = null; z.pos.y = L.to.y; m.root.rotation.x = 0; z.stagger = 0.12; z.vy = 0;
          this.fx.burst(_h.copy(z.pos).setY(z.pos.y + 0.1), 12, [0.5, 0.5, 0.5], { speed: 2.5, up: 0.5, life: 0.4, size: 0.04, gravity: -6 });
          this.sound.land(z.type === 'brute' ? 12 : 6, z.pos);
        }
        continue;
      }
      z.leapCD = (z.leapCD || 0) - dt;
      if (dh > 1.2 && (dist < 8 || z.pressing) && z.leapCD <= 0 && z.state !== 'attack' && z.stagger <= 0.05) {
        const reachH = Math.min(dist - 0.7, 5.5);
        const tx = z.pos.x + toP.x * reachH, tz = z.pos.z + toP.z * reachH;
        const ty = world.groundAt(tx, tz, 0.25, Math.min(z.pos.y + 12, ppos.y + 1));
        if (ty - z.pos.y > 0.8 && ty <= ppos.y + 1) {
          const up = ty - z.pos.y;
          z.leap = { from: z.pos.clone(), to: new THREE.Vector3(tx, ty, tz), t: 0, dur: (0.4 + Math.sqrt(up) * 0.11) * (z.type === 'brute' ? 1.3 : z.type === 'runner' ? 0.8 : 1), arc: 1 + up * 0.15 };
          z.leapCD = 1.2 + Math.random() * 1.5;
          this.sound.groan(z.headPos, z.type === 'brute' ? 0.8 : 1.7);
          continue;
        }
        z.leapCD = 0.3;
      }

      // grappled toward the player: fly in, then stagger
      if (z.yank) {
        z.yank.t += dt / 0.28;
        const k = Math.min(1, z.yank.t), e = 1 - (1 - k) * (1 - k);
        z.pos.x = z.yank.from.x + (z.yank.to.x - z.yank.from.x) * e;
        z.pos.z = z.yank.from.z + (z.yank.to.z - z.yank.from.z) * e;
        z.pos.y = z.yank.from.y + ((z.yank.to.y || 0) - z.yank.from.y) * e;
        world.collide(z.pos, z.def.radius * 0.8, z.pos.y, 0.5);
        m.root.position.set(z.pos.x, z.pos.y + Math.sin(k * Math.PI) * 0.9, z.pos.z);
        m.root.rotation.x = -Math.sin(k * Math.PI) * 0.5;
        this.animate(z, dt, t, 0);
        z.updateHitSpheres();
        if (k >= 1) { z.yank = null; z.stagger = 0.3; z.attackCD = Math.max(z.attackCD, 0.7); m.root.rotation.x = 0; }
        continue;
      }
      if (z.flinch > 0) z.flinch = Math.max(0, z.flinch - dt * 5.5);
      const reach = z.def.reach;
      let moveSpeed = z.speed * (1 - z.stagger * 2.5);
      z.stagger = Math.max(0, z.stagger - dt);
      z.attackCD -= dt;

      if (z.state === 'attack') {
        moveSpeed *= 0.15;
        z.attackT += dt;
        if (z.attackT > 0.38 && !z.hitDone) {
          z.hitDone = true;
          if (dist < reach + 0.4 && Math.abs(ppos.y - z.pos.y) < 1.4 && this.onPlayerHit) this.onPlayerHit(z); // jump over them to dodge
          this.sound.swipe(z.torsoPos);
        }
        if (z.attackT > 0.75) { z.state = 'chase'; z.attackCD = z.def.rate; }
      } else if (dist < reach && Math.abs(dh) < 1.6 && z.attackCD <= 0 && player.alive) {
        z.state = 'attack'; z.attackT = 0; z.hitDone = false;
      }

      // teleporting corrupt shells
      if (z.def.teleport) {
        z.teleportT -= dt;
        if (z.teleportT <= 0 && dh > 1.5 && dist < 30) {
          // corrupt shells blink straight up onto the player's level
          z.teleportT = 4 + Math.random() * 3;
          const px = ppos.x - toP.x * 2.5, pz = ppos.z - toP.z * 2.5;
          const g = world.groundAt(px, pz, 0.25, ppos.y + 0.5);
          if (Math.abs(g - ppos.y) < 0.6) {
            this.fx.chunks(z.torsoPos, 40, ICHOR.glitch, { speed: 3, size: 0.06, life: 1 });
            this.sound.teleport(z.torsoPos);
            z.pos.set(px, g, pz);
            this.fx.burst(_h.copy(z.pos).setY(g + 1), 30, [4, 0.4, 3.5], { speed: 4, size: 0.05 });
          }
        } else if (z.teleportT <= 0 && dist > 6) {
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
      world.collide(z.pos, z.def.radius * 0.8, z.pos.y, 0.5);
      { // stand on whatever is underfoot; walk off edges and fall
        const g = world.groundAt(z.pos.x, z.pos.z, 0.15, z.pos.y + 0.5);
        if (z.pos.y > g + 0.02) { z.vy = (z.vy || 0) - 30 * dt; z.pos.y = Math.max(g, z.pos.y + z.vy * dt); if (z.pos.y <= g) z.vy = 0; }
        else { z.pos.y = g; z.vy = 0; }
      }

      const targetYaw = dist < 6 ? Math.atan2(toP.x, toP.z) : Math.atan2(z.lastDir.x, z.lastDir.z);
      let dy = targetYaw - z.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      z.yaw += dy * Math.min(1, dt * 8);
      m.root.position.set(z.pos.x, z.pos.y, z.pos.z);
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
        if (z.remove || (z.state === 'dying' && z.t > 0.3)) continue;
        const s = z.def.scale;
        rt.writeSphere(z.torsoPos.x, z.torsoPos.y, z.torsoPos.z, 0.33 * s, PROXY_COL[z.type], 0);
        rt.writeSphere(z.headPos.x, z.headPos.y, z.headPos.z, 0.18 * s, PROXY_COL[z.type], 0);
        rt.writeSphere(z.pos.x, z.pos.y + 0.55 * s, z.pos.z, 0.25 * s, PROXY_COL[z.type], 0);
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
    if (z.flinch > 0) {
      const f = z.flinch * z.flinch * z.flinchAmt;
      m.spine.rotation.x -= f * 0.55;
      m.spine.rotation.z += f * 0.35 * z.flinchSide;
      m.neck.rotation.x -= f * (z.flinchHead ? 1.3 : 0.35);
      m.neck.rotation.z += f * (z.flinchHead ? 0.5 : 0.15) * z.flinchSide;
      for (const A of m.arms) A.sh.rotation.x += f * 0.6;
    }

    if (z.boss && z.boss.act) {
      const B = z.boss;
      const k = Math.min(1, B.t / 0.6);
      if (B.act === 'slam') {
        const up = B.t < 0.9 ? k : Math.max(0, 1 - (B.t - 0.9) * 6);
        for (const A of m.arms) { A.sh.rotation.x = -1.35 - up * 1.75; A.el.rotation.x = -0.3; }
        m.spine.rotation.x = 0.2 - up * 0.45 + (B.t > 0.9 ? 0.7 : 0);
      } else if (B.act === 'wind' || B.act === 'charge') {
        m.spine.rotation.x = 0.75;
        m.neck.rotation.x = -0.6;
        for (const A of m.arms) { A.sh.rotation.x = 0.4; A.el.rotation.x = -0.6; }
      } else if (B.act === 'roar') {
        m.spine.rotation.x = -0.35;
        m.neck.rotation.x = -0.8 + Math.sin(t * 40) * 0.05;
        m.arms.forEach((A, i) => { A.sh.rotation.x = -1.2; A.sh.rotation.z = (i ? -1 : 1) * 1.1; });
      } else if (B.act === 'stun') {
        m.spine.rotation.x = 0.9 + Math.sin(t * 6) * 0.08;
        m.neck.rotation.z = Math.sin(t * 3) * 0.5;
        for (const A of m.arms) { A.sh.rotation.x = 0.1; A.el.rotation.x = 0; }
      }
    }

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
