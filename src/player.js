// Keyboard-only first-person controller: WASD move, arrow keys look (with acceleration), flashlight.
import * as THREE from 'three';

// Movement tuning. Momentum-heavy: slides and wall kicks build speed that bleeds off slowly.
export const MV = {
  walk: 7.2, sprint: 1.35, groundAccel: 14, friction: 10, overDecay: 1.4,
  airAccel: 24, airDrag: 0.12, gravity: 22,
  jumpV: 7.4, doubleV: 7.2, coyote: 0.12, buffer: 0.14,
  slideBoost: 3.4, slideMin: 3.5, slideFriction: 0.55, slideEnd: 3.2,
  wallOut: 6.2, wallUp: 7.4, wallJumps: 3,
  wallRunMin: 7, wallRunTime: 1.7, wallRunGrav: 3.2, maxSpeed: 22,
};

export class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.holdYaw = 0;
    this.holdPitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shake = 0;
    this.bob = 0;
    this.moveAmount = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.hurtDir = 0;
    this.vy = 0;
    this.grounded = true;
    this.jumpHeld = false;
    this.landDip = 0;
    this.events = { jumped: false, landed: 0 };
    this.baseFov = camera.fov;
    this.eyeH = 1.65; this.roll = 0; this.speed = 0;
    this.airJumps = 1; this.wallJumps = MV.wallJumps;
    this.jumpBuf = 0; this.coyote = 0;
    this.sliding = false; this.slideCD = 0; this.slideHeld = false; this.slideArmed = false;
    this.wallRun = false; this.wallRunT = 0; this.wallRunCD = 0; this.wallN = { nx: 0, nz: 0 }; this.stepT = 1;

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
    this.vel.set(0, 0, 0);
    this.pos.y = 0; this.vy = 0; this.grounded = true; this.landDip = 0;
    this.sliding = false; this.wallRun = false; this.airJumps = 1; this.wallJumps = MV.wallJumps; this.eyeH = 1.65; this.roll = 0;
    this.yaw = yaw; this.pitch = 0;
    this.maxHp = 100; this.hp = 100;
    this.armor = 0;
    this.speedMul = 1;
    this.alive = true;
    this.shake = 0;
    this.lastHurt = 0;
  }

  endWallRun(cd) {
    if (this.wallRun) this.wallRunCD = cd;
    this.wallRun = false;
  }

  addRecoil(r) {
    this.recoilPitch += r;
    this.recoilYaw += (Math.random() - 0.5) * r * 0.6;
  }

  damage(amount, from) {
    if (!this.alive) return 0;
    const dmg = amount * (1 - this.armor);
    this.hp = Math.max(0, this.hp - dmg);
    this.shake = Math.min(1, this.shake + 0.45);
    this.lastHurt = 0;
    if (from) {
      const a = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
      this.hurtDir = a;
    }
    if (this.hp <= 0) this.alive = false;
    return dmg;
  }

  // keys: Set of KeyboardEvent.code
  update(dt, keys, world, sens = 1, canMove = true) {
    this.lastHurt += dt;
    // ---------- look (arrow keys with ramp-up for fine aim) ----------
    const yawIn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
    const pitchIn = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    this.holdYaw = yawIn ? this.holdYaw + dt : 0;
    this.holdPitch = pitchIn ? this.holdPitch + dt : 0;
    const yawRate = 2.7 * sens * Math.min(1, 0.32 + this.holdYaw * 1.6);
    const pitchRate = 1.8 * sens * Math.min(1, 0.32 + this.holdPitch * 1.6);
    const k = 1 - Math.exp(-dt * 18);
    this.yawVel += (yawIn * yawRate - this.yawVel) * k;
    this.pitchVel += (pitchIn * pitchRate - this.pitchVel) * k;
    if (canMove) {
      this.yaw += this.yawVel * dt;
      this.pitch = THREE.MathUtils.clamp(this.pitch + this.pitchVel * dt, -1.3, 1.3);
    }
    this.swayX += ((-this.yawVel * 0.4) - this.swayX) * Math.min(1, dt * 8);
    this.swayY += ((-this.pitchVel * 0.4) - this.swayY) * Math.min(1, dt * 8);

    // ---------- move ----------
    this.events.jumped = false; this.events.landed = 0; this.events.double = false;
    this.events.wallJump = false; this.events.slide = false; this.events.step = 0;
    const able = canMove && this.alive;
    let fx = 0, fz = 0;
    if (able) {
      if (keys.has('KeyW')) fz -= 1;
      if (keys.has('KeyS')) fz += 1;
      if (keys.has('KeyA')) fx -= 1;
      if (keys.has('KeyD')) fx += 1;
    }
    const len = Math.hypot(fx, fz);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = 0, wz = 0;
    if (len > 0) {
      fx /= len; fz /= len;
      wx = fx * cos + fz * sin;
      wz = -fx * sin + fz * cos;
    }
    const hasWish = len > 0;
    const sprint = able && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    this.sprinting = sprint && hasWish;
    const runSpeed = MV.walk * this.speedMul * (this.sprinting ? (fz > 0 ? 1.15 : MV.sprint) : 1);

    // jump input: edge-triggered with a small buffer; coyote time after leaving a ledge
    const jumpKey = able && keys.has('KeyX');
    if (jumpKey && !this.jumpHeld) this.jumpBuf = MV.buffer; else this.jumpBuf -= dt;
    this.jumpHeld = jumpKey;
    const slideKey = able && keys.has('KeyC');
    this.coyote = this.grounded ? MV.coyote : this.coyote - dt;
    this.slideCD -= dt;
    this.wallRunCD -= dt;

    const v = this.vel;
    let speed = Math.hypot(v.x, v.z);
    const wall = this.grounded ? null : world.wallContact(this.pos.x, this.pos.z, 0.35 + 0.32, this.pos.y);

    // ----- jumps: ground > wall > double -----
    if (this.jumpBuf > 0) {
      if (this.grounded || this.coyote > 0) {
        this.vy = MV.jumpV;
        this.grounded = false; this.coyote = 0; this.jumpBuf = 0;
        if (this.sliding) { this.sliding = false; this.slideCD = 0.15; } // slide-jump keeps all momentum
        this.events.jumped = true;
      } else if (this.wallRun || (wall && this.wallJumps > 0)) {
        const n = this.wallRun ? this.wallN : wall;
        const into = v.x * n.nx + v.z * n.nz;
        if (into < 0) { v.x -= n.nx * into; v.z -= n.nz * into; }
        v.x += n.nx * MV.wallOut + wx * 2.5;
        v.z += n.nz * MV.wallOut + wz * 2.5;
        if (this.wallRun) { const k = 1.12; v.x *= k; v.z *= k; }
        this.vy = MV.wallUp;
        this.wallJumps = Math.max(0, this.wallJumps - 1);
        this.airJumps = 1; // a wall kick refreshes the double jump
        this.endWallRun(0.3);
        this.jumpBuf = 0;
        this.events.wallJump = true;
      } else if (this.airJumps > 0) {
        this.airJumps--;
        this.vy = MV.doubleV;
        if (hasWish) {
          const sp = Math.max(speed, runSpeed * 0.85);
          v.x = wx * sp; v.z = wz * sp; // double jump lets you change direction without losing speed
        }
        this.jumpBuf = 0;
        this.events.double = true;
      }
    }
    speed = Math.hypot(v.x, v.z);

    // ----- slide -----
    // a slide starts on a fresh press of C, or on landing while C is held (slide out of a jump)
    const slideFresh = slideKey && (!this.slideHeld || this.slideArmed);
    this.slideHeld = slideKey;
    if (!this.grounded) this.slideArmed = true;
    if (this.grounded && slideFresh && !this.sliding && speed > MV.slideMin) {
      this.slideArmed = false;
      this.sliding = true;
      let dx = v.x, dz = v.z;
      if (speed < 0.5) { dx = wx; dz = wz; }
      const dl = Math.hypot(dx, dz) || 1;
      // the boost shrinks the faster you already are, so slide-hop chains level off
      const boost = this.slideCD <= 0 ? MV.slideBoost * Math.max(0, Math.min(1, 1 - (speed - runSpeed) / 9)) : 0;
      const sp = Math.min(MV.maxSpeed, Math.max(speed, runSpeed) + boost);
      v.x = (dx / dl) * sp; v.z = (dz / dl) * sp;
      this.slideCD = 0.6;
      this.events.slide = true;
      speed = sp;
    }
    if (this.grounded && !slideKey) this.slideArmed = false;
    if (this.sliding && (!this.grounded || !slideKey || speed < MV.slideEnd)) this.sliding = false;

    // ----- wall run -----
    if (!this.grounded && !this.wallRun && wall && this.wallRunCD <= 0 && able && keys.has('KeyW') && speed > MV.wallRunMin * 0.75) {
      const along = Math.abs((v.x * wall.nx + v.z * wall.nz) / (speed || 1));
      if (along < 0.8 && this.vy < 4) {
        this.wallRun = true; this.wallRunT = 0; this.wallN = { nx: wall.nx, nz: wall.nz };
        this.vy = Math.max(this.vy, 1.2);
        this.airJumps = 1;
      }
    }
    if (this.wallRun) {
      this.wallRunT += dt;
      const still = wall && (wall.nx * this.wallN.nx + wall.nz * this.wallN.nz) > 0.6;
      if (!still || this.grounded || !keys.has('KeyW') || this.wallRunT > MV.wallRunTime) this.endWallRun(0.25);
    }

    // ----- horizontal acceleration -----
    if (this.wallRun) {
      const n = this.wallN;
      const into = v.x * n.nx + v.z * n.nz;
      v.x -= n.nx * into; v.z -= n.nz * into; // slide along the wall
      const sp = Math.max(Math.hypot(v.x, v.z), MV.wallRunMin);
      const l = Math.hypot(v.x, v.z) || 1;
      v.x = (v.x / l) * sp - n.nx * 0.5; v.z = (v.z / l) * sp - n.nz * 0.5; // slight pull keeps contact
      this.stepT -= dt * sp * 0.55;
      if (this.stepT <= 0) { this.stepT = 1; this.events.step = 2; }
    } else if (this.sliding) {
      const decay = Math.exp(-MV.slideFriction * dt);
      v.x *= decay; v.z *= decay;
      if (hasWish) { // gentle steering
        const sp = Math.hypot(v.x, v.z);
        const k = 1 - Math.exp(-dt * 1.8);
        v.x += (wx * sp - v.x) * k; v.z += (wz * sp - v.z) * k;
        const l = Math.hypot(v.x, v.z) || 1; v.x = v.x / l * sp; v.z = v.z / l * sp;
      }
    } else if (this.grounded) {
      if (!hasWish) {
        const f = Math.exp(-MV.friction * dt); v.x *= f; v.z *= f;
      } else if (speed > runSpeed + 0.1) {
        // over-speed (from slides / wall kicks) bleeds off slowly: momentum
        const turn = 1 - Math.exp(-dt * 10);
        let dx = v.x / speed + (wx - v.x / speed) * turn, dz = v.z / speed + (wz - v.z / speed) * turn;
        const dl = Math.hypot(dx, dz) || 1;
        const sp = runSpeed + (speed - runSpeed) * Math.exp(-MV.overDecay * dt);
        v.x = dx / dl * sp; v.z = dz / dl * sp;
      } else {
        const k = 1 - Math.exp(-MV.groundAccel * dt);
        v.x += (wx * runSpeed - v.x) * k; v.z += (wz * runSpeed - v.z) * k;
      }
    } else {
      // air: steer freely but never gain speed past what you had (or your run speed)
      const cap = Math.max(speed, runSpeed);
      if (hasWish) { v.x += wx * MV.airAccel * dt; v.z += wz * MV.airAccel * dt; }
      const sp = Math.hypot(v.x, v.z);
      if (sp > cap) { v.x *= cap / sp; v.z *= cap / sp; }
      const drag = 1 - MV.airDrag * dt; v.x *= drag; v.z *= drag;
    }

    { const sp = Math.hypot(v.x, v.z); if (sp > MV.maxSpeed) { v.x *= MV.maxSpeed / sp; v.z *= MV.maxSpeed / sp; } }
    // ----- integrate + collide (kill velocity into whatever we hit) -----
    const px = this.pos.x + v.x * dt, pz = this.pos.z + v.z * dt;
    this.pos.x = px; this.pos.z = pz;
    world.collide(this.pos, 0.35, this.pos.y);
    const ddx = this.pos.x - px, ddz = this.pos.z - pz, dd = Math.hypot(ddx, ddz);
    if (dd > 1e-5) {
      const nx = ddx / dd, nz = ddz / dd, into = v.x * nx + v.z * nz;
      if (into < 0) { v.x -= nx * into; v.z -= nz * into; }
    }

    // ----- vertical -----
    if (this.wallRun) this.vy = Math.max(this.vy - MV.wallRunGrav * dt, -2.5);
    else this.vy -= MV.gravity * dt;
    let ny = this.pos.y + this.vy * dt;
    const g = world.groundAt(this.pos.x, this.pos.z, 0.2, this.pos.y);
    if (ny <= g) {
      if (!this.grounded) {
        this.events.landed = Math.max(0.1, -this.vy);
        this.landDip = Math.min(0.14, -this.vy * 0.016);
        this.airJumps = 1; this.wallJumps = MV.wallJumps;
        this.endWallRun(0);
      }
      ny = g; this.vy = 0; this.grounded = true;
    } else this.grounded = false;
    this.pos.y = ny;
    this.landDip = Math.max(0, this.landDip - dt * 0.6);

    const sp = Math.hypot(v.x, v.z);
    this.speed = sp;
    this.moveAmount = this.grounded && !this.sliding ? Math.min(1, sp / MV.walk) : this.moveAmount * Math.exp(-dt * 8);
    if (this.grounded && !this.sliding) {
      const prev = this.bob;
      this.bob += dt * Math.min(sp, 10) * 1.55;
      if (Math.floor(prev / Math.PI) !== Math.floor(this.bob / Math.PI) && sp > 1.5) this.events.step = 1;
    }
    this.eyeH += ((this.sliding ? 0.95 : 1.65) - this.eyeH) * (1 - Math.exp(-dt * 14));
    const rollT = this.wallRun ? -(this.wallN.nx * cos - this.wallN.nz * sin) * 0.16 : 0;
    this.roll += (rollT - this.roll) * (1 - Math.exp(-dt * 10));
    const fovT = this.baseFov + Math.min(16, Math.max(0, (sp - MV.walk) * 1.5)) + (this.sliding ? 4 : 0);
    if (Math.abs(this.camera.fov - fovT) > 0.05) {
      this.camera.fov += (fovT - this.camera.fov) * (1 - Math.exp(-dt * 6));
      this.camera.updateProjectionMatrix();
    }

    // ---------- camera ----------
    this.recoilPitch *= Math.exp(-dt * 9);
    this.recoilYaw *= Math.exp(-dt * 9);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = this.shake * this.shake;
    const cam = this.camera;
    cam.position.set(
      this.pos.x + (Math.random() - 0.5) * sh * 0.12,
      this.pos.y + this.eyeH - this.landDip + Math.sin(this.bob * 2) * 0.045 * this.moveAmount + (Math.random() - 0.5) * sh * 0.12,
      this.pos.z,
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + this.recoilYaw;
    cam.rotation.x = this.pitch + this.recoilPitch;
    cam.rotation.z = this.roll + Math.sin(this.bob) * 0.006 * this.moveAmount + (Math.random() - 0.5) * sh * 0.04 - this.yawVel * 0.006;
    this.flash.intensity = this.flashOn ? 18 : 0;
  }
}
