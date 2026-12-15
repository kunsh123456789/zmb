// First-person weapons: procedural viewmodels, firing, reloading, recoil and aim assist.
import * as THREE from 'three';
import { WEAPONS } from './config.js';
import { weaponTex, muzzleFrontTex, muzzleSideTex } from './textures.js';

// Squash the viewmodel's depth into the front 5% of the depth buffer so it never clips into walls.
function vmPatch(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.05;');
  };
  mat.customProgramCacheKey = () => 'viewmodel';
  return mat;
}

function vmMat(params) { return vmPatch(new THREE.MeshStandardMaterial(params)); }
function vmBasic(color) { return vmPatch(new THREE.MeshBasicMaterial({ color })); }

function part(group, w, h, d, x, y, z, mat, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.x = rx;
  m.castShadow = false;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function cyl(group, r, len, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

// A hollow rectangular hood (4 bars) so you can look through it.
function hood(g, w, h, d, t, x, y, z, mat) {
  part(g, w, t, d, x, y + h / 2, z, mat);
  part(g, w, t, d, x, y - h / 2, z, mat);
  part(g, t, h, d, x - w / 2, y, z, mat);
  part(g, t, h, d, x + w / 2, y, z, mat);
}

function reticleMat(color) {
  const m = vmBasic(color);
  m.depthTest = false; m.transparent = true;
  return m;
}

function buildViewmodel(id) {
  const g = new THREE.Group();
  const tex = weaponTex(id);
  const body = vmMat({ map: tex, roughness: 0.35, metalness: 0.35 });
  const dark = vmMat({ color: 0x141417, roughness: 0.4, metalness: 0.8 });
  const glove = vmMat({ color: 0x1c1d22, roughness: 0.8, metalness: 0.05 });
  const sleeve = vmMat({ color: 0x2c2f55, roughness: 0.7 });
  const lime = vmMat({ color: 0xc8ff00, roughness: 0.4, emissive: 0x3a5000 });
  const glowCol = id === 'smg' ? new THREE.Color(0.3, 1.6, 2.2) : id === 'rail' ? new THREE.Color(0.6, 0.7, 4) : new THREE.Color(1.6, 2.2, 0.15);
  const glow = vmBasic(glowCol);
  let muzzleZ = -0.5, sight = null;
  if (id === 'rifle') {
    part(g, 0.07, 0.09, 0.42, 0, 0, -0.05, body);
    part(g, 0.06, 0.06, 0.2, 0, 0.01, -0.33, dark);
    cyl(g, 0.016, 0.16, 0, 0.012, -0.5, dark);
    g.userData.mag = part(g, 0.05, 0.15, 0.07, 0, -0.1, -0.06, lime, 0.25);
    part(g, 0.05, 0.08, 0.2, 0, -0.005, 0.24, dark);
    part(g, 0.03, 0.02, 0.16, 0, 0.055, -0.02, dark);
    // red-dot: mount + hollow hood + tinted glass + dot
    part(g, 0.026, 0.04, 0.04, 0, 0.083, -0.02, dark);
    hood(g, 0.048, 0.04, 0.028, 0.004, 0, 0.124, -0.03, dark);
    sight = { y: 0.124, z: -0.03, dot: 0.0028, col: new THREE.Color(5, 0.4, 0.25) };
    part(g, 0.012, 0.012, 0.3, 0.038, 0.02, -0.12, glow);
    part(g, 0.04, 0.1, 0.05, 0, -0.08, 0.08, dark, -0.3);
    muzzleZ = -0.59;
  } else if (id === 'shotgun') {
    part(g, 0.09, 0.1, 0.36, 0, 0, 0, body);
    cyl(g, 0.022, 0.42, -0.022, 0.025, -0.38, dark);
    cyl(g, 0.022, 0.42, 0.022, 0.025, -0.38, dark);
    part(g, 0.085, 0.06, 0.16, 0, -0.04, -0.3, lime);
    part(g, 0.07, 0.09, 0.22, 0, -0.01, 0.27, body);
    part(g, 0.045, 0.11, 0.05, 0, -0.09, 0.1, dark, -0.3);
    part(g, 0.018, 0.01, 0.3, 0.035, 0.052, -0.05, glow);
    part(g, 0.012, 0.018, 0.012, 0, 0.061, -0.56, lime); // front bead
    part(g, 0.008, 0.02, 0.012, -0.011, 0.06, 0.12, dark); // rear notch
    part(g, 0.008, 0.02, 0.012, 0.011, 0.06, 0.12, dark);
    sight = { y: 0.066, z: -0.56, dot: 0.0035, col: new THREE.Color(1.8, 2.6, 0.2) };
    muzzleZ = -0.6;
  } else if (id === 'smg') {
    part(g, 0.075, 0.1, 0.3, 0, 0, 0, body);
    part(g, 0.05, 0.05, 0.14, 0, 0.01, -0.22, dark);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), glow); r.position.set(0, 0.01, -0.18 - i * 0.04); g.add(r); }
    g.userData.mag = part(g, 0.045, 0.2, 0.05, 0, -0.14, -0.03, dark, 0.1);
    part(g, 0.04, 0.1, 0.05, 0, -0.08, 0.1, dark, -0.3);
    part(g, 0.035, 0.03, 0.12, 0, 0.065, 0.02, body);
    part(g, 0.026, 0.03, 0.04, 0, 0.093, 0.0, dark);
    hood(g, 0.054, 0.044, 0.02, 0.004, 0, 0.128, 0.0, dark);
    sight = { y: 0.128, z: 0.0, dot: 0.0022, ring: 0.012, col: new THREE.Color(0.4, 2.6, 3.2) };
    muzzleZ = -0.33;
  } else {
    part(g, 0.08, 0.1, 0.5, 0, 0, -0.05, body);
    part(g, 0.016, 0.02, 0.55, -0.03, 0.03, -0.35, glow);
    part(g, 0.016, 0.02, 0.55, 0.03, 0.03, -0.35, glow);
    part(g, 0.05, 0.015, 0.55, 0, -0.005, -0.35, dark);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 18), dark); r.position.set(0, 0.015, -0.2 - i * 0.09); g.add(r); }
    part(g, 0.06, 0.09, 0.2, 0, -0.005, 0.3, dark);
    part(g, 0.04, 0.11, 0.05, 0, -0.09, 0.12, dark, -0.3);
    part(g, 0.03, 0.03, 0.1, 0, 0.065, 0.0, dark);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 20, 1, true), vmPatch(new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide })));
    tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.112, 0.0); g.add(tube);
    const lens = new THREE.Mesh(new THREE.RingGeometry(0.026, 0.031, 24), glow);
    lens.position.set(0, 0.112, -0.08); g.add(lens);
    g.userData.mag = part(g, 0.05, 0.05, 0.1, 0, -0.075, -0.13, glow);
    sight = { y: 0.112, z: -0.07, dot: 0.0018, cross: true, col: new THREE.Color(0.8, 1, 5) };
    muzzleZ = -0.66;
  }
  // hands + sleeves
  const rh = new THREE.Group(); rh.position.set(0.01, -0.12, 0.1); g.add(rh);
  part(rh, 0.07, 0.08, 0.1, 0, 0, 0, glove);
  part(rh, 0.09, 0.09, 0.3, 0.02, -0.04, 0.2, sleeve, 0.35);
  const lh = new THREE.Group(); lh.position.set(-0.03, -0.06, -0.26); g.add(lh);
  part(lh, 0.08, 0.07, 0.12, 0, 0, 0, glove);
  part(lh, 0.09, 0.09, 0.35, -0.08, -0.08, 0.2, sleeve, 0.5);
  g.userData.lh = lh; g.userData.lhBase = lh.position.clone();
  // reticle: drawn on top, exactly on the sight axis
  const rm = reticleMat(sight.col);
  const ret = new THREE.Group(); ret.position.set(0, sight.y, sight.z - 0.002); g.add(ret);
  const dot = new THREE.Mesh(new THREE.PlaneGeometry(sight.dot, sight.dot), rm); ret.add(dot);
  if (sight.ring) { const r = new THREE.Mesh(new THREE.RingGeometry(sight.ring, sight.ring + 0.0016, 32), rm); ret.add(r); }
  if (sight.cross) for (const [w, h, x, y] of [[0.02, 0.0007, -0.016, 0], [0.02, 0.0007, 0.016, 0], [0.0007, 0.02, 0, -0.016], [0.0007, 0.012, 0, 0.012]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rm); b.position.set(x, y, 0); ret.add(b); }
  ret.traverse((c) => { c.renderOrder = 12; });
  if (id !== 'shotgun') ret.add(new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.038), vmPatch(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.55, 0.6), transparent: true, opacity: 0.12, depthWrite: false }))));
  g.userData.reticle = ret; g.userData.reticleMat = rm;
  g.userData.sight = new THREE.Vector3(0, sight.y, sight.z);
  if (g.userData.mag) { g.userData.magBase = g.userData.mag.position.clone(); g.userData.magRot = g.userData.mag.rotation.x; }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.015, muzzleZ);
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  // shell ejection port (right side of the receiver)
  const eject = new THREE.Object3D();
  eject.position.set(0.035, 0.03, muzzleZ * 0.3);
  g.add(eject);
  g.userData.eject = eject;
  // muzzle flash: a front star + two crossed side flames, attached to the barrel and drawn with the gun
  g.userData.flash = buildFlash(id);
  muzzle.add(g.userData.flash);
  g.userData.glow = glow;
  g.userData.baseGlow = glowCol.clone();
  return g;
}

const FLASH = {
  rifle: { size: 0.14, len: 0.22, col: [2.0, 1.6, 1.0] },
  smg: { size: 0.1, len: 0.15, col: [1.2, 1.9, 2.2] },
  shotgun: { size: 0.21, len: 0.3, col: [2.3, 1.6, 0.9] },
  rail: { size: 0.16, len: 0.12, col: [1.0, 1.2, 3.0] },
};
let _frontTex = null, _sideTex = null;
function buildFlash(id) {
  const f = FLASH[id];
  if (!_frontTex) { _frontTex = [muzzleFrontTex(5), muzzleFrontTex(4), muzzleFrontTex(6)]; _sideTex = muzzleSideTex(); }
  const mk = (map) => vmPatch(new THREE.MeshBasicMaterial({ map, color: new THREE.Color(...f.col), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const grp = new THREE.Group();
  const front = new THREE.Mesh(new THREE.PlaneGeometry(f.size, f.size), mk(_frontTex[0]));
  front.position.z = -0.005;
  grp.add(front);
  const sideGeo = new THREE.PlaneGeometry(f.len, f.size * 0.7);
  sideGeo.translate(f.len / 2, 0, 0);
  for (let i = 0; i < 2; i++) {
    const side = new THREE.Mesh(sideGeo, mk(_sideTex));
    side.rotation.y = Math.PI / 2; // +x of the plane points down the barrel (-z)
    const roll = new THREE.Group();
    roll.rotation.z = i * Math.PI / 2; // two crossed planes around the barrel axis
    roll.add(side);
    grp.add(roll);
  }
  grp.traverse((c) => { c.renderOrder = 10; c.frustumCulled = false; });
  grp.visible = false;
  grp.userData.front = front;
  return grp;
}

const _dir = new THREE.Vector3(), _ro = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Quaternion();
const _e = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3();

// Damped spring for one channel of viewmodel motion: kicks overshoot slightly and settle fast.
class Spring {
  constructor(k = 260, c = 20) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(dt, target = 0) { this.v += (-(this.x - target) * this.k - this.v * this.c) * dt; this.x += this.v * dt; }
}
const HIP = new THREE.Vector3(0.16, -0.15, -0.44);
const VM_SCALE = 0.82;

export class Arsenal {
  constructor(camera, fx, sound) {
    this.camera = camera;
    this.fx = fx;
    this.sound = sound;
    this.root = new THREE.Group();
    this.root.position.copy(HIP);
    this.root.scale.setScalar(VM_SCALE);
    camera.add(this.root);
    this.models = {};
    for (const w of WEAPONS) {
      const m = buildViewmodel(w.id);
      m.visible = false;
      this.root.add(m);
      this.models[w.id] = m;
    }
    this.muzzleLight = new THREE.PointLight(0xffc67a, 0, 7, 2);
    this.muzzleLight.position.set(0.2, -0.05, -0.9);
    camera.add(this.muzzleLight);
    // springs: position x/y/z, rotation x/y/z
    this.sp = { px: new Spring(), py: new Spring(), pz: new Spring(320, 24), rx: new Spring(220, 17), ry: new Spring(), rz: new Spring(180, 16) };
    this.reset();
  }

  reset() {
    this.owned = { rifle: true };
    this.ammo = {};
    this.current = 'rifle';
    this.reloadT = 0; this.reloadMax = 1; this.reloadKind = null; this.reloadStage = 0; this.shellsIn = 0;
    this.fireCD = 0;
    this.switchT = 0;
    this.kick = 0;
    this.lightT = 0;
    this.flashFrames = 0;
    this.shotN = 0;
    this.bobT = 0;
    this.aim = 0; this.aimHeld = false;
    this.bloom = 0;
    this.sprint = 0; this.air = 0;
    this.lastYaw = null; this.lastPitch = 0; this.swayX = 0; this.swayY = 0;
    this.triggerHeld = false;
    this.levels = { dmg: 0, rof: 0, mag: 0, reload: 0 };
    for (const k in this.sp) { this.sp[k].x = 0; this.sp[k].v = 0; }
    for (const w of WEAPONS) this.ammo[w.id] = this.stats(w.id).mag;
    for (const k in this.models) { this.models[k].visible = k === 'rifle'; this.restoreMag(this.models[k]); }
  }

  def(id = this.current) { return WEAPONS.find((w) => w.id === id); }

  stats(id = this.current) {
    const w = this.def(id), L = this.levels;
    return {
      ...w,
      dmg: w.dmg * (1 + 0.15 * L.dmg),
      rpm: w.rpm * (1 + 0.1 * L.rof),
      mag: Math.round(w.mag * (1 + 0.25 * L.mag)),
      reload: w.reload * Math.pow(0.85, L.reload),
    };
  }

  unlock(id) {
    this.owned[id] = true;
    this.ammo[id] = this.stats(id).mag;
    this.select(id);
  }

  refill() { for (const w of WEAPONS) this.ammo[w.id] = this.stats(w.id).mag; this.cancelReload(); }

  select(id) {
    if (!this.owned[id] || id === this.current) return;
    this.cancelReload();
    this.current = id;
    this.switchT = 0.32;
    for (const k in this.models) this.models[k].visible = k === id;
    this.sound.swap();
    this.sp.rx.v -= 6; this.sp.py.v -= 0.6;
  }

  cycle(dir) {
    const ids = WEAPONS.filter((w) => this.owned[w.id]).map((w) => w.id);
    const i = ids.indexOf(this.current);
    this.select(ids[(i + dir + ids.length) % ids.length]);
  }

  restoreMag(m) {
    const mag = m.userData.mag;
    if (!mag) return;
    mag.visible = true;
    mag.position.copy(m.userData.magBase);
    mag.rotation.x = m.userData.magRot;
  }

  cancelReload() {
    this.reloadT = 0; this.reloadKind = null;
    const m = this.models[this.current];
    if (m) { this.restoreMag(m); m.userData.lh.position.copy(m.userData.lhBase); }
  }

  startReload() {
    const st = this.stats();
    if (this.reloadT > 0 || this.ammo[this.current] >= st.mag) return;
    const empty = this.ammo[this.current] === 0;
    this.reloadStage = 0;
    if (st.reloadKind === 'shell') {
      // shell by shell: lift, N shells, pump if it was empty
      const n = st.mag - this.ammo[this.current];
      this.reloadKind = 'shell'; this.shellsIn = 0; this.shellsWanted = n; this.pumpNeeded = empty;
      this.reloadMax = 0.28 + n * 0.36 * Math.pow(0.85, this.levels.reload) + (empty ? 0.32 : 0.12);
    } else {
      // tactical reload (rounds left) skips the bolt and is quicker
      this.reloadKind = empty ? 'empty' : 'tac';
      this.reloadMax = st.reload * (empty ? 1 : 0.8);
    }
    this.reloadT = this.reloadMax;
    this.sound.reloadStart();
  }

  get reloading() { return this.reloadT > 0; }

  // Reload choreography: sounds, mag drop and refill happen at fixed points of the animation.
  updateReload(dt, st, m) {
    this.reloadT -= dt;
    const el = this.reloadMax - this.reloadT;
    const k = el / this.reloadMax;
    const ud = m.userData;
    if (this.reloadKind === 'shell') {
      const per = 0.36 * Math.pow(0.85, this.levels.reload);
      const want = Math.min(this.shellsWanted, Math.max(0, Math.floor((el - 0.28) / per) + 1));
      while (this.shellsIn < want && el > 0.28 + this.shellsIn * per + per * 0.6) {
        this.shellsIn++;
        this.ammo[this.current] = Math.min(st.mag, this.ammo[this.current] + 1);
        this.sound.shellIn();
        this.sp.rx.v += 1.6; this.sp.pz.v += 0.25;
      }
      if (this.reloadStage === 0 && this.pumpNeeded && this.shellsIn >= this.shellsWanted && this.reloadT < 0.24) {
        this.reloadStage = 1; this.sound.pump(); this.sp.pz.v += 0.9; this.sp.rx.v -= 2;
      }
    } else {
      const mag = ud.mag;
      if (this.reloadStage === 0 && k > 0.22) {
        this.reloadStage = 1;
        this.sound.magOut();
        if (mag) {
          mag.updateMatrixWorld(true);
          mag.getWorldPosition(_v);
          const down = new THREE.Vector3(0, -2.2, 0).add(_r.set(Math.random() - 0.5, 0, Math.random() - 0.5));
          this.fx.casing(_v, down, this.current === 'rail' ? [0.6, 0.7, 4, 1] : this.current === 'rifle' ? [0.8, 1, 0.1, 1] : [0.08, 0.08, 0.1, 1], 0.06);
          mag.visible = false;
        }
      }
      if (this.reloadStage === 1 && k > 0.56) {
        this.reloadStage = 2;
        this.sound.magIn();
        if (mag) mag.visible = true;
        this.sp.rx.v += 4; this.sp.py.v += 0.5;
      }
      if (this.reloadStage === 2 && this.reloadKind === 'empty' && k > 0.8) {
        this.reloadStage = 3;
        this.sound.bolt();
        this.sp.pz.v += 0.8; this.sp.rz.v -= 3;
      }
      // left hand goes down to the mag well and back with the new mag
      if (mag) {
        const hk = Math.max(0, Math.sin(Math.min(1, Math.max(0, (k - 0.18) / 0.45)) * Math.PI));
        ud.lh.position.set(ud.lhBase.x + hk * 0.03, ud.lhBase.y - hk * 0.14, ud.lhBase.z + hk * 0.16);
        if (this.reloadStage === 2) { // new mag slides up into the well
          const ik = Math.min(1, (k - 0.48) / 0.08);
          mag.position.set(ud.magBase.x, ud.magBase.y - (1 - ik) * 0.08, ud.magBase.z);
        }
      }
    }
    if (this.reloadT <= 0) {
      if (this.reloadKind !== 'shell') this.ammo[this.current] = st.mag;
      this.cancelReload();
    }
  }

  // ctx: {world, zombies, player, aimAssist, onHit(z, killed, head), onShot}. opts: {aim: bool}
  update(dt, firing, ctx, opts = {}) {
    const st = this.stats();
    const p = ctx.player;
    const m = this.models[this.current];
    this.fireCD -= dt;
    if (this.switchT > 0) this.switchT -= dt;

    // aim down sights
    this.aimHeld = !!opts.aim && this.switchT <= 0;
    const aimTarget = this.aimHeld && this.reloadKind !== 'empty' && this.reloadKind !== 'tac' ? 1 : 0;
    this.aim += Math.sign(aimTarget - this.aim) * Math.min(Math.abs(aimTarget - this.aim), dt / st.adsTime);
    const aimE = this.aim * this.aim * (3 - 2 * this.aim); // smoothstep
    p.aim = aimE; p.aimFov = st.adsFov; p.aiming = this.aimHeld;

    // sprint pose lowers the gun; pulling the trigger snaps it up (you keep sprinting) and it stays up
    // for a moment after the last shot so it doesn't bob between taps
    this.fireHold = firing ? 0.35 : Math.max(0, (this.fireHold || 0) - dt);
    const sprinting = p.sprinting && !this.aimHeld && this.fireHold <= 0;
    this.sprint += ((sprinting ? 1 : 0) - this.sprint) * (1 - Math.exp(-dt * (sprinting ? 9 : 30)));

    // shotgun: pulling the trigger with shells loaded interrupts the reload
    if (firing && this.reloadKind === 'shell' && this.ammo[this.current] > 0 && this.shellsIn > 0) this.cancelReload();
    if (this.reloadT > 0) this.updateReload(dt, st, m);
    if (!firing && this.fireCD < 0) this.fireCD = 0;
    // several shots per frame are allowed so the fire rate holds at low frame rates
    const canFire = this.switchT <= 0 && this.reloadT <= 0 && this.sprint < 0.35;
    for (let n = 0; n < 4 && firing && this.fireCD <= 0 && canFire; n++) {
      if (this.ammo[this.current] <= 0) {
        if (!this.triggerHeld) this.sound.empty();
        this.fireCD = 0.2;
        this.startReload();
        break;
      }
      this.fire(st, ctx);
      this.fireCD = Math.max(this.fireCD, -0.1) + 60 / st.rpm;
      this.ammo[this.current]--;
      if (this.ammo[this.current] <= 0) { setTimeout(() => { if (this.ammo[this.current] <= 0) this.startReload(); }, 220); break; }
    }
    this.triggerHeld = firing;
    this.bloom = Math.max(0, this.bloom - dt * (firing ? 0.03 : 0.12));

    // ---------- viewmodel motion ----------
    this.kick = Math.max(0, this.kick - dt * 6 * (this.kick + 0.2));
    const sp = this.sp;
    const h = 1 / 240;
    for (let tt = 0; tt < dt; tt += h) { const d = Math.min(h, dt - tt); for (const k in sp) sp[k].step(d); }
    // look sway: the gun lags behind where you turn
    if (this.lastYaw === null) { this.lastYaw = p.yaw; this.lastPitch = p.pitch; }
    let dy = p.yaw - this.lastYaw; const dp = p.pitch - this.lastPitch;
    this.lastYaw = p.yaw; this.lastPitch = p.pitch;
    const inv = dt > 0 ? 1 / dt : 0;
    const swayK = 1 - Math.exp(-dt * 12);
    this.swayX += (THREE.MathUtils.clamp(dy * inv * 0.012, -0.05, 0.05) - this.swayX) * swayK;
    this.swayY += (THREE.MathUtils.clamp(dp * inv * 0.012, -0.04, 0.04) - this.swayY) * swayK;
    // footstep bob (figure eight, synced to steps), bigger while sprinting
    const mv = p.moveAmount * (1 - aimE * 0.85);
    const sb = 1 + this.sprint * 1.4;
    const bx = Math.cos(p.bob) * 0.011 * mv * sb;
    const by = -Math.abs(Math.sin(p.bob)) * 0.009 * mv * sb + Math.sin(p.bob * 2) * 0.002 * mv;
    // breathing idle
    this.bobT += dt;
    const idle = (1 - aimE * 0.8) * (1 - p.moveAmount);
    const ix = Math.sin(this.bobT * 1.1) * 0.0025 * idle, iy = Math.sin(this.bobT * 2.2) * 0.002 * idle;
    // air: the gun trails vertical speed; landing dips it
    this.air += (THREE.MathUtils.clamp(-p.vy * 0.0035, -0.04, 0.05) - this.air) * (1 - Math.exp(-dt * 10));
    const land = p.landDip * 0.35;
    // strafe lean
    const lean = p.lean * 2.2;
    const sw = 1 - aimE * 0.75;

    // pose blend: hip <-> ADS (sight on the camera axis)
    const sight = m.userData.sight;
    const ax = -sight.x * VM_SCALE, ay = -sight.y * VM_SCALE, az = st.adsZ;
    this.root.position.set(HIP.x + (ax - HIP.x) * aimE, HIP.y + (ay - HIP.y) * aimE, HIP.z + (az - HIP.z) * aimE);

    // sprint pose: gun lowered and canted inward; slide cants it the other way
    const spr = this.sprint;
    const slide = p.sliding ? 1 : 0;
    let x = bx + ix + this.swayX * -0.9 * sw - spr * 0.05 + sp.px.x;
    let y = by + iy + this.swayY * -0.7 * sw - spr * 0.05 + this.air * sw - land + sp.py.x;
    let z = sp.pz.x + spr * 0.03;
    let rx = sp.rx.x - spr * 0.32 + this.swayY * 1.2 * sw - this.air * 1.5 * sw;
    let ry = sp.ry.x + spr * 0.75 + this.swayX * 1.6 * sw;
    let rz = sp.rz.x + spr * 0.32 + lean * sw - slide * 0.35 + this.swayX * 1.2 * sw;
    // reload tilt
    if (this.reloadT > 0) {
      const k = 1 - this.reloadT / this.reloadMax;
      const tilt = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      if (this.reloadKind === 'shell') { rz -= tilt * 0.45; rx += tilt * 0.12; y -= tilt * 0.03; x -= tilt * 0.02; }
      else { rz -= tilt * 0.6; rx += tilt * 0.22; y -= tilt * 0.05; x -= tilt * 0.03; }
    }
    if (this.switchT > 0) { const k = this.switchT / 0.32; y -= k * k * 0.25; rx -= k * k * 0.9; }
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    // reticle only lights up while aiming
    m.userData.reticleMat.opacity = Math.max(0, aimE * 1.3 - 0.3);
    m.userData.reticle.visible = aimE > 0.25;
    // glow pulse while firing
    const gl = m.userData.glow;
    gl.color.copy(m.userData.baseGlow).multiplyScalar(1 + this.kick * 4);
    if (this.lightT > 0) {
      this.lightT -= dt;
      this.muzzleLight.intensity = this.lightT > 0 ? 8 * (this.lightT / 0.05) : 0;
    }
    // muzzle flash shows for exactly two rendered frames per shot
    const fl = m.userData.flash;
    if (this.flashFrames > 0) { this.flashFrames--; fl.visible = true; } else fl.visible = false;
  }

  // current cone half-angle, for firing and the crosshair
  spreadNow(st, p) {
    const air = p.grounded ? 0 : 0.012;
    const hip = st.spread + this.bloom + st.moveSpread * p.moveAmount + air;
    const adsK = st.adsSpread !== undefined ? st.adsSpread : 0.12;
    return hip * (1 - this.aim * (1 - adsK));
  }

  fire(st, ctx) {
    const cam = this.camera;
    const { world, zombies } = ctx;
    cam.getWorldPosition(_ro);
    cam.getWorldDirection(_dir);
    const muzzle = this.models[this.current].userData.muzzle;
    muzzle.getWorldPosition(_m);
    this.sound.shot(st.sound);
    this.shotN++;
    // flash: random roll, size and star shape every shot
    const model = this.models[this.current];
    const fl = model.userData.flash;
    fl.rotation.z = Math.random() * Math.PI * 2;
    fl.scale.setScalar(0.8 + Math.random() * 0.45);
    fl.userData.front.material.map = _frontTex[this.shotN % 3];
    this.flashFrames = 2;
    this.lightT = 0.05;
    // muzzle smoke wisp + ejected casing
    cam.getWorldDirection(_dir);
    _r.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(_q));
    _u.set(0, 1, 0).applyQuaternion(_q);
    if (st.id !== 'rail' && (st.id !== 'smg' || this.shotN % 2 === 0)) {
      this.fx.smoke(_v.copy(_m).addScaledVector(_dir, 0.12), { size: [0.05, st.id === 'shotgun' ? 0.45 : 0.28], life: 0.9, alpha: st.id === 'shotgun' ? 0.22 : 0.12, rise: 0.35, drift: _dir.clone().multiplyScalar(0.6) });
    }
    if (st.id !== 'rail') {
      model.userData.eject.getWorldPosition(_e);
      const vel = _r.clone().multiplyScalar(2.2 + Math.random()).addScaledVector(_u, 2 + Math.random()).addScaledVector(_dir, -0.6 + Math.random() * 0.4);
      const col = st.id === 'shotgun' ? [0.55, 0.06, 0.04, 1] : [0.85, 0.6, 0.18, 1];
      this.fx.casing(_e, vel, col, st.id === 'shotgun' ? 0.035 : 0.022);
      this.sound.casing(0.35 + Math.random() * 0.2);
    }
    this.muzzleLight.color.setRGB(...(st.id === 'rail' ? [0.4, 0.45, 1] : st.id === 'smg' ? [0.5, 0.9, 1] : [1, 0.78, 0.48]));
    this.kick = Math.min(0.35, this.kick + st.kick);
    // camera recoil climbs over a burst; the gun itself punches back on springs (less when aiming)
    const pl = ctx.player;
    const side = (Math.random() * 2 - 1) * st.rh + st.rh * 0.35 * Math.sin(this.shotN * 0.7);
    pl.addRecoil(st.rv * (1 - this.aim * 0.3), side * (1 - this.aim * 0.4));
    const vk = 1 - this.aim * 0.55, sp = this.sp;
    sp.pz.v += st.vk * 22 * vk;
    sp.rx.v += st.vr * 30 * vk;
    sp.ry.v += (Math.random() - 0.5) * st.vr * 10 * vk;
    sp.rz.v += (Math.random() - 0.5) * st.vr * 22 * vk;
    sp.py.v += st.vk * 3 * vk;
    pl.fovKick = Math.max(pl.fovKick, st.fovPunch);
    if (st.id === 'shotgun' || st.id === 'rail') pl.shake = Math.min(1, pl.shake + (st.id === 'rail' ? 0.35 : 0.22));
    this.bloom = Math.min(st.bloomMax, this.bloom + st.bloom);
    const left = this.ammo[this.current] - 1;
    if (left <= Math.max(2, Math.floor(st.mag * 0.25))) this.sound.lowAmmo(left);

    // aim assist: bend the central ray toward a nearby target
    let base = _dir.clone();
    if (ctx.aimAssist) {
      const tgt = zombies.aimTarget(_ro, base, 0.07, st.range, world);
      if (tgt) {
        const want = tgt.p.clone().sub(_ro).normalize();
        base.lerp(want, 0.85).normalize();
      }
    }
    const spread = this.spreadNow(st, ctx.player);
    let anyHit = false, killedAny = false, headAny = false;
    for (let i = 0; i < st.pellets; i++) {
      const d = base.clone();
      if (spread > 0) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
        const up = Math.abs(d.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const t1 = new THREE.Vector3().crossVectors(d, up).normalize();
        const t2 = new THREE.Vector3().crossVectors(d, t1);
        d.addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r).normalize();
      }
      const wh = world.raycast(_ro, d, st.range);
      const maxT = wh ? wh.t : st.range;
      const hits = zombies.raycast(_ro, d, maxT);
      let endT = maxT;
      const dmgFalloff = (t) => (st.id === 'shotgun' ? Math.max(0.35, 1 - t / 30) : 1);
      if (hits.length) {
        const list = st.pierce ? hits : [hits[0]];
        for (const h of list) {
          const killed = zombies.damage(h.z, st.dmg * dmgFalloff(h.t), h.head, d, h.point, { weapon: st.id, dist: h.t });
          if (!anyHit) this.sound.flesh(h.point, h.head);
          anyHit = true; killedAny = killedAny || killed; headAny = headAny || h.head;
          if (ctx.onHit) ctx.onHit(h.z, killed, h.head);
        }
        if (!st.pierce) endT = hits[0].t;
      }
      // story objects (feeders) are spheres the game checks itself
      let tgHit = false;
      if (ctx.hitTarget) {
        const tt = ctx.hitTarget(_ro, d, st.pierce ? maxT + 0.6 : endT + 0.6, st.dmg * dmgFalloff(endT));
        if (tt != null) { tgHit = true; anyHit = true; if (!st.pierce) endT = Math.min(endT, tt); }
      }
      const end = _ro.clone().addScaledVector(d, endT);
      if (wh && (st.pierce || !hits.length) && !tgHit) {
        const n = wh.normal;
        const few = st.pellets > 1;
        this.fx.burst(end, few ? 2 : 5, [2.2, 1.8, 1.1], { speed: 5, life: 0.16, size: 0.018, dir: n, gravity: -14 });
        this.fx.chunks(end, few ? 1 : 3, [[0.18, 0.18, 0.18, 1], [0.42, 0.42, 0.38, 1]], { speed: 2.5, dir: n, size: 0.025, life: 0.8 });
        if (i < 3) this.fx.smoke(_v.copy(end).addScaledVector(n, 0.06), { size: [0.08, 0.5], life: 0.7, alpha: 0.28, color: 0x8a8a86, rise: 0.15, drift: n.clone().multiplyScalar(0.5) });
        this.fx.hole(end, n, st.id === 'rail' ? 0.16 : few ? 0.06 : 0.09);
        if (i === 0) this.sound.impact(end);
      }
      if (st.id === 'rail') this.fx.tracer(_m, end, st.tracer, 0.03, 0.3);
      else if (i < 4 && (st.id !== 'smg' || this.shotN % 2 === 0)) {
        const c = st.tracer;
        this.fx.streak(_m, end, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7], { speed: 300 + Math.random() * 60, len: st.id === 'shotgun' ? 1.2 : 2.2, width: 0.011 });
      }
      if (st.id === 'rail') {
        // ionized trail
        const steps = Math.min(60, Math.floor(endT * 2));
        for (let k = 0; k < steps; k++) {
          const p = _m.clone().lerp(end, k / steps);
          this.fx.burst(p, 1, [0.6, 0.7, 5], { speed: 0.4, life: 0.8, size: 0.04, gravity: 0.5 });
        }
      }
    }
    // shotgun / rail jump: firing at a surface right below you shoves you away from it
    cam.getWorldDirection(_dir);
    if ((st.id === 'shotgun' || st.id === 'rail') && _dir.y < -0.4 && ctx.player.knock) {
      const g = world.raycast(_ro, _dir, 4);
      if (g) {
        const f = (st.id === 'rail' ? 21 : 15) * (1 - g.t / 9);
        ctx.player.knock(-_dir.x * f, -_dir.y * f, -_dir.z * f);
        if (ctx.onRecoilJump) ctx.onRecoilJump(st.id);
      }
    }
    if (anyHit) this.sound.hitmark(headAny, killedAny);
    if (ctx.onShot) ctx.onShot(anyHit, killedAny, headAny);
  }
}
