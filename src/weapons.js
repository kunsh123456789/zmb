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
  let muzzleZ = -0.5;
  if (id === 'rifle') {
    part(g, 0.07, 0.09, 0.42, 0, 0, -0.05, body);
    part(g, 0.06, 0.06, 0.2, 0, 0.01, -0.33, dark);
    cyl(g, 0.016, 0.16, 0, 0.012, -0.5, dark);
    part(g, 0.05, 0.15, 0.07, 0, -0.1, -0.06, lime, 0.25);
    part(g, 0.05, 0.08, 0.2, 0, -0.005, 0.24, dark);
    part(g, 0.03, 0.035, 0.16, 0, 0.065, -0.02, dark);
    part(g, 0.05, 0.05, 0.05, 0, 0.09, 0.02, dark);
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
    muzzleZ = -0.6;
  } else if (id === 'smg') {
    part(g, 0.075, 0.1, 0.3, 0, 0, 0, body);
    part(g, 0.05, 0.05, 0.14, 0, 0.01, -0.22, dark);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), glow); r.position.set(0, 0.01, -0.18 - i * 0.04); g.add(r); }
    part(g, 0.045, 0.2, 0.05, 0, -0.14, -0.03, dark, 0.1);
    part(g, 0.04, 0.1, 0.05, 0, -0.08, 0.1, dark, -0.3);
    part(g, 0.035, 0.05, 0.12, 0, 0.07, 0.02, body);
    muzzleZ = -0.33;
  } else {
    part(g, 0.08, 0.1, 0.5, 0, 0, -0.05, body);
    part(g, 0.016, 0.02, 0.55, -0.03, 0.03, -0.35, glow);
    part(g, 0.016, 0.02, 0.55, 0.03, 0.03, -0.35, glow);
    part(g, 0.05, 0.015, 0.55, 0, -0.005, -0.35, dark);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 18), dark); r.position.set(0, 0.015, -0.2 - i * 0.09); g.add(r); }
    part(g, 0.06, 0.09, 0.2, 0, -0.005, 0.3, dark);
    part(g, 0.04, 0.11, 0.05, 0, -0.09, 0.12, dark, -0.3);
    part(g, 0.035, 0.05, 0.18, 0, 0.08, 0.0, dark);
    part(g, 0.02, 0.025, 0.02, 0, 0.11, 0.06, glow);
    muzzleZ = -0.66;
  }
  // hands + sleeves
  const rh = new THREE.Group(); rh.position.set(0.01, -0.12, 0.1); g.add(rh);
  part(rh, 0.07, 0.08, 0.1, 0, 0, 0, glove);
  part(rh, 0.09, 0.09, 0.3, 0.02, -0.04, 0.2, sleeve, 0.35);
  const lh = new THREE.Group(); lh.position.set(-0.03, -0.06, -0.26); g.add(lh);
  part(lh, 0.08, 0.07, 0.12, 0, 0, 0, glove);
  part(lh, 0.09, 0.09, 0.35, -0.08, -0.08, 0.2, sleeve, 0.5);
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

export class Arsenal {
  constructor(camera, fx, sound) {
    this.camera = camera;
    this.fx = fx;
    this.sound = sound;
    this.root = new THREE.Group();
    this.root.position.set(0.16, -0.15, -0.44);
    this.root.scale.setScalar(0.82);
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
    this.reset();
  }

  reset() {
    this.owned = { rifle: true };
    this.ammo = {};
    this.current = 'rifle';
    this.reloadT = 0;
    this.fireCD = 0;
    this.switchT = 0;
    this.kick = 0;
    this.lightT = 0;
    this.flashFrames = 0;
    this.shotN = 0;
    this.bobT = 0;
    this.levels = { dmg: 0, rof: 0, mag: 0, reload: 0 };
    for (const w of WEAPONS) this.ammo[w.id] = this.stats(w.id).mag;
    for (const k in this.models) this.models[k].visible = k === 'rifle';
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

  refill() { for (const w of WEAPONS) this.ammo[w.id] = this.stats(w.id).mag; this.reloadT = 0; }

  select(id) {
    if (!this.owned[id] || id === this.current) return;
    this.current = id;
    this.reloadT = 0;
    this.switchT = 0.35;
    for (const k in this.models) this.models[k].visible = k === id;
    this.sound.swap();
  }

  cycle(dir) {
    const ids = WEAPONS.filter((w) => this.owned[w.id]).map((w) => w.id);
    const i = ids.indexOf(this.current);
    this.select(ids[(i + dir + ids.length) % ids.length]);
  }

  startReload() {
    const st = this.stats();
    if (this.reloadT > 0 || this.ammo[this.current] >= st.mag) return;
    this.reloadT = st.reload;
    this.reloadMax = st.reload;
    this.sound.reload(st.reload);
  }

  get reloading() { return this.reloadT > 0; }

  // ctx: {world, zombies, player, aimAssist, onHit(z, killed, head), onShot}
  update(dt, firing, ctx) {
    const st = this.stats();
    this.fireCD -= dt;
    if (this.switchT > 0) this.switchT -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { this.reloadT = 0; this.ammo[this.current] = st.mag; }
    }
    if (!firing && this.fireCD < 0) this.fireCD = 0;
    // several shots per frame are allowed so the fire rate holds at low frame rates
    for (let n = 0; n < 4 && firing && this.fireCD <= 0 && this.switchT <= 0 && this.reloadT <= 0; n++) {
      if (this.ammo[this.current] <= 0) {
        this.sound.empty();
        this.fireCD = 0.25;
        this.startReload();
        break;
      }
      this.fire(st, ctx);
      this.fireCD = Math.max(this.fireCD, -0.1) + 60 / st.rpm;
      this.ammo[this.current]--;
      if (this.ammo[this.current] <= 0) { setTimeout(() => this.startReload(), 180); break; }
    }
    // viewmodel animation
    const p = ctx.player;
    this.kick = Math.max(0, this.kick - dt * 6 * (this.kick + 0.2));
    const moving = p.moveAmount;
    this.bobT += dt * (6 + moving * 5) * (0.2 + moving);
    const m = this.models[this.current];
    let y = Math.sin(this.bobT * 2) * 0.008 * moving;
    let x = Math.cos(this.bobT) * 0.012 * moving;
    let rx = this.kick * 1.2, rz = 0;
    if (this.reloadT > 0) {
      const k = 1 - this.reloadT / this.reloadMax;
      const dip = Math.sin(k * Math.PI);
      y -= dip * 0.12; rx -= dip * 0.5; rz = dip * 0.6;
    }
    if (this.switchT > 0) { y -= this.switchT * 0.6; rx -= this.switchT * 1.2; }
    m.position.set(x + p.swayX * 0.02, y + p.swayY * 0.02, this.kick * 0.9);
    m.rotation.set(rx, p.swayX * 0.05, rz);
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
    ctx.player.addRecoil(st.recoil);

    // aim assist: bend the central ray toward a nearby target
    let base = _dir.clone();
    if (ctx.aimAssist) {
      const tgt = zombies.aimTarget(_ro, base, 0.07, st.range, world);
      if (tgt) {
        const want = tgt.p.clone().sub(_ro).normalize();
        base.lerp(want, 0.85).normalize();
      }
    }
    const spread = st.spread + st.moveSpread * ctx.player.moveAmount;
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
          anyHit = true; killedAny = killedAny || killed; headAny = headAny || h.head;
          if (ctx.onHit) ctx.onHit(h.z, killed, h.head);
        }
        if (!st.pierce) endT = hits[0].t;
      }
      const end = _ro.clone().addScaledVector(d, endT);
      if (wh && (st.pierce || !hits.length)) {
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
    if (anyHit) this.sound.hitmark();
    if (ctx.onShot) ctx.onShot(anyHit, killedAny, headAny);
  }
}
