// First-person controller. Look with arrow keys or mouse; WASD move with momentum, X jump / double /
// wall jump, C slide, V dash, wall runs, mantling and step-up. Physics runs in fixed 120 Hz substeps so
// the game moves at the same speed at any frame rate.
import * as THREE from 'three';

// Movement tuning. Snappy on the ground, momentum-heavy in the air: slides, dashes and wall kicks build
// speed that bleeds off slowly.
export const MV = {
  walk: 8.5, sprint: 1.3, groundAccel: 95, stopDecel: 140, overDecay: 1.3,
  airAccel: 30, airDrag: 0.1, gravity: 30, fallMul: 1.35,
  jumpV: 10.6, jumpCut: 0.5, doubleV: 10, coyote: 0.12, buffer: 0.14, hopGrace: 0.12,
  slideBoost: 4, slideMin: 3.5, slideFriction: 0.5, slideEnd: 3.2, slideJump: 1.1,
  wallOut: 6.8, wallUp: 9.6, wallJumps: 3,
  wallRunMin: 9, wallRunTime: 2.0, wallRunGrav: 2.4, wallSlip: 0.45,
  dashSpeed: 24, dashTime: 0.16, dashCharges: 2, dashRecharge: 1.1,
  shiftTap: 0.2, // a Left Shift press shorter than this (while moving) is a dash, longer is sprint
  step: 0.45, maxSpeed: 26,
  slamSpeed: 44, slamMin: 1.4, slamBounce: 0.35,
  hookAccel: 78, hookMax: 34, hookGrav: 0.3, hookTime: 3,
  padCD: 0.35, boostAdd: 7, boostMax: 24,
};
const STEP = 1 / 120;

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.yawVel = 0; this.pitchVel = 0;
    this.holdYaw = 0; this.holdPitch = 0;
    this.mouseDX = 0; this.mouseDY = 0;
    this.recoilPitch = 0; this.recoilYaw = 0; this.recoilVP = 0; this.recoilVY = 0; this.lastShot = 9;
    this.aim = 0; this.aimFov = 50; this.aiming = false; this.sprinting = false;
    this.shake = 0; this.bob = 0; this.moveAmount = 0;
    this.swayX = 0; this.swayY = 0; this.hurtDir = 0;
    this.baseFov = camera.fov;
    this.fovKick = 0;
    this.events = {};
    this.acc = 0;

    // flashlight
    this.flash = new THREE.SpotLight(0xe8efff, 18, 45, 0.42, 0.6, 1.3);
    this.flash.castShadow = true;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.camera.near = 0.3;
    this.flash.shadow.camera.far = 50;
    this.flash.shadow.bias = -0.0005;
    this.flash.shadow.normalBias = 0.03;
    this.flash.position.set(0.16, -0.12, -0.95);
    camera.add(this.flash);
    this.flash.target.position.set(0.05, -0.3, -12);
    camera.add(this.flash.target);
    this.flashOn = true;
    this.reset();
  }

  reset(start, yaw = 0) {
    if (start) this.pos.copy(start);
    this.pos.y = 0;
    this.vel.set(0, 0, 0); this.vy = 0;
    this.grounded = true; this.landT = 1; this.landDip = 0;
    this.airJumps = 1; this.wallJumps = MV.wallJumps;
    this.jumpBuf = 0; this.coyote = 0; this.jumpHeld = false; this.jumpCutOK = false;
    this.sliding = false; this.slideCD = 0; this.slideHeld = false; this.slideArmed = false;
    this.wallRun = false; this.wallRunT = 0; this.wallRunCD = 0; this.wallN = { nx: 0, nz: 0 }; this.stepT = 1;
    this.dashT = 0; this.dashCharges = MV.dashCharges; this.dashRefill = 0; this.dashHeld = false; this.dashDir = { x: 0, z: 0 };
    this.mantleT = -1; this.mantleFrom = new THREE.Vector3(); this.mantleTo = new THREE.Vector3();
    this.eyeH = 1.65; this.stepOffset = 0; this.roll = 0; this.lean = 0; this.speed = 0; this.fovKick = 0;
    this.yaw = yaw; this.pitch = 0;
    this.maxHp = 100; this.hp = 100;
    this.armor = 0; this.speedMul = 1;
    this.alive = true; this.shake = 0; this.lastHurt = 0; this.invuln = 0;
    this.slamming = false; this.slamFrom = 0; this.slamBounceT = 0; this.slamH = 0;
    this.hook = null; this.hookHeld = false;
    this.padCD = 0; this.onBoost = false;
    this.pads = this.pads || null; this.boosts = this.boosts || null; this.belts = this.belts || null;
  }

  // Grapple: pull toward a world point. `target` may be an object with a .pos to follow.
  attachHook(point, target = null) {
    this.hook = { p: point.clone(), target, t: 0 };
    this.slamming = false; this.sliding = false; this.endWallRun(0.2);
    if (this.grounded) { this.grounded = false; this.vy = Math.max(this.vy, 6); this.pos.y += 0.02; }
    this.jumpCutOK = false;
  }

  releaseHook(fling = false) {
    if (!this.hook) return;
    this.hook = null;
    if (fling) this.vy = Math.max(this.vy, 0) + 4.5;
    this.events.hookOff = true;
  }

  // External shove (weapon recoil jumps, explosions).
  knock(vx, vy, vz) {
    this.vel.x += vx; this.vel.z += vz;
    if (vy > 0) { this.vy = Math.max(this.vy, 0) + vy; this.grounded = false; this.pos.y += 0.01; }
    else this.vy += vy;
    this.jumpCutOK = false; this.slamming = false;
    this.endWallRun(0.2);
  }

  endWallRun(cd) {
    if (this.wallRun) this.wallRunCD = cd;
    this.wallRun = false;
  }

  // Recoil arrives over ~40 ms (velocity), builds during a burst and recovers once you stop firing.
  addRecoil(up, side = 0) {
    this.recoilVP += up * 26;
    this.recoilVY += side * 26;
    this.lastShot = 0;
  }

  damage(amount, from) {
    if (!this.alive || this.invuln > 0) return 0;
    const dmg = amount * (1 - this.armor);
    this.hp = Math.max(0, this.hp - dmg);
    this.shake = Math.min(1, this.shake + 0.45);
    this.lastHurt = 0;
    if (from) this.hurtDir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
    if (this.hp <= 0) this.alive = false;
    return dmg;
  }

  // keys: Set of KeyboardEvent.code. opts: {look: 'keys'|'mouse', mouseSens, invertY}
  update(dt, keys, world, sens = 1, canMove = true, opts = {}) {
    this.lastHurt += dt;
    const ev = this.events;
    ev.jumped = false; ev.landed = 0; ev.double = false; ev.wallJump = false; ev.slide = false;
    ev.step = 0; ev.dash = false; ev.mantle = false;
    ev.pad = null; ev.boost = false; ev.slamStart = false; ev.slam = 0; ev.slamBounce = false; ev.dashJump = false; ev.hookOff = false; ev.hookReq = false;

    // ---------- look ----------
    if (opts.look === 'mouse') {
      const ms = 0.0022 * (opts.mouseSens || 1) * (1 - this.aim * 0.4);
      if (canMove) {
        this.yaw -= this.mouseDX * ms;
        this.pitch = THREE.MathUtils.clamp(this.pitch - this.mouseDY * ms * (opts.invertY ? -1 : 1), -1.4, 1.4);
      }
      this.yawVel = dt > 0 ? -this.mouseDX * ms / dt * 0.3 : 0;
      this.pitchVel = dt > 0 ? -this.mouseDY * ms / dt * 0.3 : 0;
    }
    this.mouseDX = 0; this.mouseDY = 0;
    if (opts.look !== 'mouse') {
      const yawIn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
      const pitchIn = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      this.holdYaw = yawIn ? this.holdYaw + dt : 0;
      this.holdPitch = pitchIn ? this.holdPitch + dt : 0;
      // starts at 70% speed (fast flicks), reaches full speed in ~0.2 s, stops dead on release
      const aimSlow = 1 - this.aim * 0.5;
      const yawRate = 3.3 * sens * aimSlow * Math.min(1, 0.7 + this.holdYaw * 1.5);
      const pitchRate = 2.2 * sens * aimSlow * Math.min(1, 0.7 + this.holdPitch * 1.5);
      const k = 1 - Math.exp(-dt * 30);
      this.yawVel = yawIn ? this.yawVel + (yawIn * yawRate - this.yawVel) * k : 0;
      this.pitchVel = pitchIn ? this.pitchVel + (pitchIn * pitchRate - this.pitchVel) * k : 0;
      if (canMove) {
        this.yaw += this.yawVel * dt;
        this.pitch = THREE.MathUtils.clamp(this.pitch + this.pitchVel * dt, -1.4, 1.4);
      }
    }
    this.swayX += ((-this.yawVel * 0.4) - this.swayX) * Math.min(1, dt * 10);
    this.swayY += ((-this.pitchVel * 0.4) - this.swayY) * Math.min(1, dt * 10);

    // ---------- input sampled once per frame ----------
    const able = canMove && this.alive;
    let fx = 0, fz = 0;
    if (able) {
      if (keys.has('KeyW')) fz -= 1;
      if (keys.has('KeyS')) fz += 1;
      if (keys.has('KeyA')) fx -= 1;
      if (keys.has('KeyD')) fx += 1;
    }
    const len = Math.hypot(fx, fz);
    if (len > 0) { fx /= len; fz /= len; }
    const jumpKey = able && (keys.has('Space') || keys.has('KeyX'));
    const slideKey = able && keys.has('KeyC');
    const dashKey = able && keys.has('KeyV');
    const sprint = able && keys.has('ShiftLeft') && !this.aiming;
    if (jumpKey && !this.jumpHeld) this.jumpBuf = MV.buffer;
    if (!jumpKey && this.jumpCutOK && this.vy > 0) { this.vy *= MV.jumpCut; this.jumpCutOK = false; } // short hop
    this.jumpHeld = jumpKey;
    // tap Left Shift while moving = dash that way; hold it = sprint
    const shiftKey = able && keys.has('ShiftLeft');
    if (shiftKey && !this.shiftHeld) this.shiftDownT = 0;
    if (shiftKey) this.shiftDownT += dt;
    const shiftTap = !shiftKey && this.shiftHeld && this.shiftDownT < MV.shiftTap && len > 0;
    this.shiftHeld = shiftKey;
    const dashPress = (dashKey && !this.dashHeld) || shiftTap;
    this.dashHeld = dashKey;
    const slamPress = slideKey && !this.slideHeld && !this.grounded;
    const hookKey = able && keys.has('KeyZ');
    if (hookKey && !this.hookHeld) this.events.hookReq = true; // main picks the target and calls attachHook
    if (!hookKey && this.hookHeld) this.releaseHook();
    this.hookHeld = hookKey;
    const inp = { fx, fz, has: len > 0, slideKey, sprint, dashPress, slamPress };
    this.sprinting = sprint && len > 0 && fz <= 0 && this.grounded && !this.sliding;

    // ---------- fixed-step physics ----------
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.step(STEP, inp, world);
      inp.dashPress = false; inp.slamPress = false;
    }

    // ---------- per-frame presentation ----------
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.speed = sp;
    this.moveAmount = this.grounded && !this.sliding ? Math.min(1, sp / MV.walk) : this.moveAmount * Math.exp(-dt * 8);
    if (this.grounded && !this.sliding && this.mantleT < 0) {
      const prev = this.bob;
      this.bob += dt * Math.min(sp, 11) * 1.45;
      if (Math.floor(prev / Math.PI) !== Math.floor(this.bob / Math.PI) && sp > 1.5) ev.step = 1;
    }
    this.eyeH += ((this.sliding ? 0.9 : 1.65) - this.eyeH) * (1 - Math.exp(-dt * (this.sliding ? 32 : 16)));
    this.stepOffset *= Math.exp(-dt * 18);
    this.landDip = Math.max(0, this.landDip - dt * 0.9);
    this.invuln = Math.max(0, this.invuln - dt);
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const rollT = this.wallRun ? -(this.wallN.nx * cos - this.wallN.nz * sin) * 0.17 : 0;
    this.roll += (rollT - this.roll) * (1 - Math.exp(-dt * 12));
    this.lean += ((this.grounded ? -fx * 0.022 : 0) - this.lean) * (1 - Math.exp(-dt * 10));
    this.fovKick *= Math.exp(-dt * 5);
    const fovHip = this.baseFov + Math.min(18, Math.max(0, (sp - MV.walk) * 1.4)) + (this.sliding ? 5 : 0) + this.fovKick;
    const fovT = fovHip + (this.aimFov + this.fovKick * 0.3 - fovHip) * this.aim;
    if (Math.abs(this.camera.fov - fovT) > 0.05) {
      this.camera.fov += (fovT - this.camera.fov) * (1 - Math.exp(-dt * (this.aim > 0.02 && this.aim < 0.98 ? 40 : 12)));
      this.camera.updateProjectionMatrix();
    }

    // ---------- camera ----------
    this.lastShot += dt;
    const rk = Math.exp(-dt * 26);
    this.recoilPitch += this.recoilVP * (1 - rk) / 26; this.recoilVP *= rk;
    this.recoilYaw += this.recoilVY * (1 - rk) / 26; this.recoilVY *= rk;
    const rec = this.lastShot < 0.12 ? 1.2 : 7; // holds while firing, settles back once you let go
    this.recoilPitch = Math.min(this.recoilPitch, 0.22) * Math.exp(-dt * rec);
    this.recoilYaw = THREE.MathUtils.clamp(this.recoilYaw, -0.08, 0.08) * Math.exp(-dt * rec * 1.3);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = this.shake * this.shake;
    const cam = this.camera;
    cam.position.set(
      this.pos.x + (Math.random() - 0.5) * sh * 0.12,
      this.pos.y + this.eyeH + this.stepOffset - this.landDip + Math.sin(this.bob * 2) * 0.04 * this.moveAmount + (Math.random() - 0.5) * sh * 0.12,
      this.pos.z,
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + this.recoilYaw;
    cam.rotation.x = this.pitch + this.recoilPitch;
    cam.rotation.z = this.roll + this.lean + Math.sin(this.bob) * 0.005 * this.moveAmount + (Math.random() - 0.5) * sh * 0.04 - this.yawVel * 0.005;
    this.flash.intensity = this.flashOn ? 18 : 0;
  }

  // One fixed physics step.
  step(dt, inp, world) {
    const ev = this.events;
    const v = this.vel;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = inp.fx * cos + inp.fz * sin, wz = -inp.fx * sin + inp.fz * cos;
    const runSpeed = MV.walk * this.speedMul * (inp.sprint && inp.has ? (inp.fz > 0 ? 1.12 : MV.sprint) : 1) * (this.aiming ? 0.72 : 1);
    this.jumpBuf -= dt;
    this.coyote = this.grounded ? MV.coyote : this.coyote - dt;
    this.slideCD -= dt; this.wallRunCD -= dt; this.landT += dt; this.padCD -= dt; this.slamBounceT -= dt;
    if (this.dashCharges < MV.dashCharges) {
      this.dashRefill += dt;
      if (this.dashRefill >= MV.dashRecharge) { this.dashRefill = 0; this.dashCharges++; }
    }

    // ----- mantle in progress: a short scripted climb -----
    if (this.mantleT >= 0) {
      this.mantleT += dt / 0.2;
      const k = Math.min(1, this.mantleT);
      const e = 1 - (1 - k) * (1 - k);
      this.pos.x = THREE.MathUtils.lerp(this.mantleFrom.x, this.mantleTo.x, k);
      this.pos.z = THREE.MathUtils.lerp(this.mantleFrom.z, this.mantleTo.z, k);
      this.pos.y = THREE.MathUtils.lerp(this.mantleFrom.y, this.mantleTo.y, e);
      if (k >= 1) {
        this.mantleT = -1; this.grounded = true; this.vy = 0; this.landT = 0;
        this.airJumps = 1; this.wallJumps = MV.wallJumps;
      }
      return;
    }

    let speed = Math.hypot(v.x, v.z);
    const wall = this.grounded ? null : world.wallContact(this.pos.x, this.pos.z, 0.35 + 0.32, this.pos.y);

    // ----- launch pads + speed strips -----
    if (this.pads && this.padCD <= 0) {
      for (const p of this.pads) {
        if (Math.abs(this.pos.y - (p.y || 0)) > 0.5 || Math.hypot(this.pos.x - p.x, this.pos.z - p.z) > p.r) continue;
        v.x = p.v.x; v.z = p.v.z; this.vy = p.v.y;
        this.grounded = false; this.pos.y += 0.02; this.coyote = 0; this.jumpCutOK = false;
        this.airJumps = 1; this.wallJumps = MV.wallJumps; this.dashCharges = MV.dashCharges;
        this.sliding = false; this.slamming = false; this.endWallRun(0.2); this.releaseHook();
        this.padCD = MV.padCD; this.fovKick = Math.max(this.fovKick, 10);
        ev.pad = p;
        break;
      }
    }
    if (this.boosts) {
      let on = false;
      if (this.grounded) for (const b of this.boosts) if (Math.abs(this.pos.y - (b.y || 0)) < 0.3 && this.pos.x > b.minX && this.pos.x < b.maxX && this.pos.z > b.minZ && this.pos.z < b.maxZ) { on = true; break; }
      if (on && !this.onBoost) {
        let dx = v.x, dz = v.z, l = Math.hypot(dx, dz);
        if (l < 1) { dx = -sin; dz = -cos; l = 1; }
        const sp = Math.min(MV.boostMax, Math.max(speed, runSpeed) + MV.boostAdd);
        v.x = dx / l * sp; v.z = dz / l * sp; speed = sp;
        this.landT = 0; this.fovKick = Math.max(this.fovKick, 6);
        ev.boost = true;
      }
      this.onBoost = on;
    }
    // conveyor belts carry you along
    if (this.belts && this.grounded) {
      for (const b of this.belts) {
        if (Math.abs(this.pos.y - b.y) < 0.3 && this.pos.x > b.minX && this.pos.x < b.maxX && this.pos.z > b.minZ && this.pos.z < b.maxZ) {
          this.pos.x += b.vx * dt; this.pos.z += b.vz * dt; break;
        }
      }
    }

    // ----- ground slam: crouch in the air -----
    if (inp.slamPress && !this.slamming && !this.wallRun && !this.hook) {
      const g = world.groundAt(this.pos.x, this.pos.z, 0.2, this.pos.y + 0.05);
      if (this.pos.y - g > MV.slamMin) {
        this.slamming = true; this.slamFrom = this.pos.y;
        this.vy = -MV.slamSpeed; v.x *= 0.15; v.z *= 0.15;
        this.dashT = 0; this.slideArmed = false; this.jumpCutOK = false;
        ev.slamStart = true;
      }
    }

    // ----- grapple pull -----
    if (this.hook) {
      const h = this.hook;
      h.t += dt;
      if (h.target) { if (h.target.dead || !h.target.pos) { this.releaseHook(); } else h.p.set(h.target.pos.x, h.target.pos.y + 1.2, h.target.pos.z); }
    }
    if (this.hook) {
      const h = this.hook;
      const dx = h.p.x - this.pos.x, dy = h.p.y - (this.pos.y + 1.1), dz = h.p.z - this.pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (h.target && d < 3) { v.x *= 0.08; v.z *= 0.08; this.vy = Math.min(this.vy, 3); this.releaseHook(true); } // arrive beside a heavy
      else if (d < 1.6 || h.t > MV.hookTime) { this.releaseHook(true); }
      else {
        const ux = dx / d, uy = dy / d, uz = dz / d;
        const a = MV.hookAccel * dt;
        v.x += ux * a; this.vy += uy * a; v.z += uz * a;
        // bleed sideways velocity so the line reels you in instead of orbiting
        const along = v.x * ux + this.vy * uy + v.z * uz;
        const k = Math.exp(-dt * 2.5);
        v.x = ux * along + (v.x - ux * along) * k; this.vy = uy * along + (this.vy - uy * along) * k; v.z = uz * along + (v.z - uz * along) * k;
        if (inp.has) { v.x += wx * MV.airAccel * 0.5 * dt; v.z += wz * MV.airAccel * 0.5 * dt; }
        const sp3 = Math.hypot(v.x, this.vy, v.z);
        if (sp3 > MV.hookMax) { const f = MV.hookMax / sp3; v.x *= f; this.vy *= f; v.z *= f; }
        if (this.jumpBuf > 0) { // jump off the line: keep the speed, pop up
          this.jumpBuf = 0; this.releaseHook(); this.vy = Math.max(this.vy, 0) + MV.doubleV * 0.7; ev.double = true;
        } else {
          this.integrate(dt, world, MV.hookGrav);
          return;
        }
      }
    }

    // ----- dash -----
    if (inp.dashPress && this.dashCharges > 0 && this.dashT <= 0) {
      let dx = wx, dz = wz;
      if (!inp.has) { dx = -sin; dz = -cos; }
      this.dashDir.x = dx; this.dashDir.z = dz;
      this.dashT = MV.dashTime; this.dashCharges--; this.dashRefill = 0;
      this.vy = Math.max(this.vy, 0); this.invuln = Math.max(this.invuln, 0.22);
      this.endWallRun(0.15); this.sliding = false;
      this.fovKick = 9;
      ev.dash = true;
    }
    if (this.dashT > 0 && this.jumpBuf > 0 && (this.grounded || this.coyote > 0 || this.airJumps > 0)) {
      // dash-jump: cash the dash into a long, flat leap
      if (!(this.grounded || this.coyote > 0)) this.airJumps--;
      const out = MV.dashSpeed * 0.88;
      v.x = this.dashDir.x * out; v.z = this.dashDir.z * out;
      this.vy = MV.jumpV * 0.92;
      this.dashT = 0; this.grounded = false; this.coyote = 0; this.jumpBuf = 0; this.jumpCutOK = false;
      this.fovKick = Math.max(this.fovKick, 8);
      ev.dashJump = true;
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      v.x = this.dashDir.x * MV.dashSpeed; v.z = this.dashDir.z * MV.dashSpeed; this.vy = 0;
      if (this.dashT <= 0) { // leave the dash fast, not at dash speed
        const out = Math.max(runSpeed * 1.25, speed * 0.55);
        v.x = this.dashDir.x * out; v.z = this.dashDir.z * out;
      }
      this.integrate(dt, world, false);
      return;
    }

    // ----- jumps: ground > wall > double -----
    if (this.jumpBuf > 0) {
      if (this.grounded || this.coyote > 0) {
        this.vy = MV.jumpV;
        if (this.slamBounceT > 0) { // jump right after a slam: launch by how far you fell
          this.vy += Math.min(15, 5 + this.slamH * 0.9); this.slamBounceT = 0;
          this.fovKick = Math.max(this.fovKick, 8);
          ev.slamBounce = true;
        }
        if (this.sliding) { this.sliding = false; this.slideCD = 0.15; v.x *= MV.slideJump; v.z *= MV.slideJump; }
        this.grounded = false; this.coyote = 0; this.jumpBuf = 0; this.jumpCutOK = true;
        ev.jumped = true;
      } else if (this.wallRun || (wall && this.wallJumps > 0)) {
        const n = this.wallRun ? this.wallN : wall;
        const into = v.x * n.nx + v.z * n.nz;
        if (into < 0) { v.x -= n.nx * into; v.z -= n.nz * into; }
        v.x += n.nx * MV.wallOut + wx * 2.5;
        v.z += n.nz * MV.wallOut + wz * 2.5;
        if (this.wallRun) { v.x *= 1.12; v.z *= 1.12; }
        this.vy = MV.wallUp;
        this.wallJumps = Math.max(0, this.wallJumps - 1);
        this.airJumps = 1;
        this.endWallRun(0.3);
        this.jumpBuf = 0; this.jumpCutOK = false;
        this.fovKick = Math.max(this.fovKick, 4);
        this.slamming = false;
        ev.wallJump = true;
      } else if (this.airJumps > 0) {
        this.airJumps--;
        this.vy = MV.doubleV;
        if (inp.has) {
          const sp = Math.max(speed, runSpeed * 0.9);
          v.x = wx * sp; v.z = wz * sp;
        }
        this.jumpBuf = 0; this.jumpCutOK = false; this.slamming = false;
        ev.double = true;
      }
    }
    speed = Math.hypot(v.x, v.z);

    // ----- slide -----
    const slideFresh = inp.slideKey && (!this.slideHeld || this.slideArmed);
    this.slideHeld = inp.slideKey;
    if (!this.grounded && !this.slamming) this.slideArmed = true;
    if (this.grounded && slideFresh && !this.sliding && speed > MV.slideMin) {
      this.slideArmed = false;
      this.sliding = true;
      const boost = this.slideCD <= 0 ? MV.slideBoost * Math.max(0, Math.min(1, 1 - (speed - runSpeed) / 9)) : 0;
      const sp = Math.min(MV.maxSpeed, Math.max(speed, runSpeed) + boost);
      v.x = v.x / speed * sp; v.z = v.z / speed * sp;
      this.slideCD = 0.6;
      ev.slide = true;
      speed = sp;
    }
    if (this.grounded && !inp.slideKey) this.slideArmed = false;
    if (this.sliding && (!this.grounded || !inp.slideKey || speed < MV.slideEnd)) this.sliding = false;

    // ----- wall run: starts on contact when moving along a wall -----
    if (!this.grounded && !this.wallRun && wall && this.wallRunCD <= 0 && inp.has && inp.fz <= 0 && speed > MV.wallRunMin * 0.6) {
      const along = Math.abs((v.x * wall.nx + v.z * wall.nz) / (speed || 1));
      if (along < 0.85 && this.vy < 5) {
        this.wallRun = true; this.wallRunT = 0; this.wallN = { nx: wall.nx, nz: wall.nz };
        this.vy = Math.max(this.vy, 1.5);
        this.airJumps = 1;
      }
    }
    if (this.wallRun) {
      this.wallRunT += dt;
      const still = wall && (wall.nx * this.wallN.nx + wall.nz * this.wallN.nz) > 0.6;
      if (!still || this.grounded || !inp.has || inp.fz > 0 || this.wallRunT > MV.wallRunTime + MV.wallSlip) this.endWallRun(0.25);
    }

    // ----- ledge mantle: pushing forward into something up to chest height -----
    if (inp.fz < 0 && this.mantleT < 0 && !this.sliding && !this.slamming) {
      const fwx = -sin, fwz = -cos;
      const lo = this.grounded ? MV.step : 0.3, hi = this.grounded ? 1.15 : 1.75;
      if (this.grounded || this.vy < 3) {
        const top = world.ledgeTop(this.pos.x + fwx * 0.55, this.pos.z + fwz * 0.55, this.pos.y, lo, hi);
        if (top !== null) {
          { // the probe is just past our radius, so we are touching the ledge's face
            this.mantleT = 0;
            this.mantleFrom.copy(this.pos);
            this.mantleTo.set(this.pos.x + fwx * 0.75, top, this.pos.z + fwz * 0.75);
            this.endWallRun(0.2); this.sliding = false;
            const keep = Math.max(Math.hypot(v.x, v.z) * 0.6, runSpeed * 0.6);
            v.x = fwx * keep; v.z = fwz * keep; this.vy = 0;
            ev.mantle = true;
            return;
          }
        }
      }
    }

    // ----- horizontal acceleration -----
    if (this.wallRun) {
      const n = this.wallN;
      const into = v.x * n.nx + v.z * n.nz;
      v.x -= n.nx * into; v.z -= n.nz * into;
      const l = Math.hypot(v.x, v.z) || 1;
      const sp = Math.max(l, MV.wallRunMin);
      v.x = (v.x / l) * sp - n.nx * 0.5; v.z = (v.z / l) * sp - n.nz * 0.5;
      this.stepT -= dt * sp * 0.6;
      if (this.stepT <= 0) { this.stepT = 1; ev.step = 2; }
    } else if (this.sliding) {
      const decay = Math.exp(-MV.slideFriction * dt);
      v.x *= decay; v.z *= decay;
      if (inp.has) {
        const sp = Math.hypot(v.x, v.z);
        const k = 1 - Math.exp(-dt * 2);
        v.x += (wx * sp - v.x) * k; v.z += (wz * sp - v.z) * k;
        const l = Math.hypot(v.x, v.z) || 1; v.x = v.x / l * sp; v.z = v.z / l * sp;
      }
    } else if (this.grounded) {
      if (!inp.has) {
        // hard stop
        const drop = MV.stopDecel * dt;
        if (speed <= drop) { v.x = 0; v.z = 0; } else { v.x -= v.x / speed * drop; v.z -= v.z / speed * drop; }
      } else if (speed > runSpeed + 0.1) {
        // over-speed bleeds off slowly (momentum); none at all just after landing (bunny hops)
        const turn = 1 - Math.exp(-dt * 12);
        const dx = v.x / speed + (wx - v.x / speed) * turn, dz = v.z / speed + (wz - v.z / speed) * turn;
        const dl = Math.hypot(dx, dz) || 1;
        const sp = this.landT < MV.hopGrace ? speed : runSpeed + (speed - runSpeed) * Math.exp(-MV.overDecay * dt);
        v.x = dx / dl * sp; v.z = dz / dl * sp;
      } else {
        // linear acceleration toward the wish velocity: full speed in ~0.09 s
        const tx = wx * runSpeed - v.x, tz = wz * runSpeed - v.z;
        const tl = Math.hypot(tx, tz), a = MV.groundAccel * dt * (1 + (tl > runSpeed ? 0.6 : 0));
        if (tl <= a) { v.x += tx; v.z += tz; } else { v.x += tx / tl * a; v.z += tz / tl * a; }
      }
    } else if (this.slamming) {
      this.vy = Math.min(this.vy, -MV.slamSpeed);
    } else {
      const cap = Math.max(speed, runSpeed);
      if (inp.has) { v.x += wx * MV.airAccel * dt; v.z += wz * MV.airAccel * dt; }
      const sp = Math.hypot(v.x, v.z);
      if (sp > cap) { v.x *= cap / sp; v.z *= cap / sp; }
      const drag = 1 - MV.airDrag * dt; v.x *= drag; v.z *= drag;
    }
    this.integrate(dt, world, true);
  }

  integrate(dt, world, gravity) {
    const v = this.vel, ev = this.events;
    const gm = gravity === true ? 1 : gravity === false ? 0 : gravity;
    { const cap = this.hook ? MV.hookMax : MV.maxSpeed, sp = Math.hypot(v.x, v.z); if (sp > cap && this.dashT <= 0) { v.x *= cap / sp; v.z *= cap / sp; } }
    const step = this.grounded ? MV.step : 0.05;
    const px = this.pos.x + v.x * dt, pz = this.pos.z + v.z * dt;
    this.pos.x = px; this.pos.z = pz;
    world.collide(this.pos, 0.35, this.pos.y, step);
    const ddx = this.pos.x - px, ddz = this.pos.z - pz, dd = Math.hypot(ddx, ddz);
    if (dd > 1e-6) {
      const nx = ddx / dd, nz = ddz / dd, into = v.x * nx + v.z * nz;
      if (into < 0) { v.x -= nx * into; v.z -= nz * into; }
    }
    if (gm) {
      if (this.hook) this.vy -= MV.gravity * gm * dt;
      else if (this.wallRun) {
        const g = this.wallRunT > MV.wallRunTime ? MV.gravity * 0.6 : MV.wallRunGrav; // slip down at the end
        this.vy = Math.max(this.vy - g * dt, -4);
      } else this.vy -= MV.gravity * (this.vy < 0 ? MV.fallMul : 1) * dt;
    }
    let ny = this.pos.y + this.vy * dt;
    if (this.vy > 0) { // bonk heads on undersides
      const ceil = world.ceilingAt(this.pos.x, this.pos.z, 0.3, this.pos.y);
      if (ny + 1.8 > ceil) { ny = Math.max(this.pos.y, ceil - 1.8); this.vy = 0; this.jumpCutOK = false; }
    }
    const g = world.groundAt(this.pos.x, this.pos.z, 0.2, this.pos.y + step);
    if (ny <= g) {
      if (!this.grounded) {
        ev.landed = Math.max(ev.landed, -this.vy);
        this.landDip = Math.min(0.2, -this.vy * 0.014);
        this.airJumps = 1; this.wallJumps = MV.wallJumps; this.landT = 0;
        this.endWallRun(0);
        this.jumpCutOK = false;
        if (this.slamming) {
          this.slamming = false;
          this.slamH = Math.max(0, this.slamFrom - g);
          this.slamBounceT = MV.slamBounce;
          this.slideArmed = false; this.sliding = false;
          ev.slam = Math.max(1, this.slamH);
        }
        if (this.hook && this.hook.t > 0.15) this.releaseHook();
      } else if (g > this.pos.y + 0.02) this.stepOffset -= g - this.pos.y; // smooth step-up
      ny = g; this.vy = 0; this.grounded = true;
    } else this.grounded = false;
    this.pos.y = ny;
  }
}
