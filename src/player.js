// Keyboard-only first-person controller: WASD move, arrow keys look (with acceleration), flashlight.
import * as THREE from 'three';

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
    this.yaw = yaw; this.pitch = 0;
    this.maxHp = 100; this.hp = 100;
    this.armor = 0;
    this.speedMul = 1;
    this.alive = true;
    this.shake = 0;
    this.lastHurt = 0;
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
    let fx = 0, fz = 0;
    if (canMove && this.alive) {
      if (keys.has('KeyW')) fz -= 1;
      if (keys.has('KeyS')) fz += 1;
      if (keys.has('KeyA')) fx -= 1;
      if (keys.has('KeyD')) fx += 1;
    }
    const len = Math.hypot(fx, fz);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    // sprint works in any direction (a bit less when backpedalling); less control in the air
    this.sprinting = sprint && len > 0 && canMove && this.alive;
    const speed = 5.0 * this.speedMul * (this.sprinting ? (fz > 0 ? 1.25 : 1.45) : 1);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = 0, wz = 0;
    if (len > 0) {
      fx /= len; fz /= len;
      wx = fx * cos + fz * sin;
      wz = -fx * sin + fz * cos;
    }
    const acc = 1 - Math.exp(-dt * (this.grounded ? 12 : 3.5));
    this.vel.x += (wx * speed - this.vel.x) * acc;
    this.vel.z += (wz * speed - this.vel.z) * acc;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    world.collide(this.pos, 0.35, this.pos.y);

    // ---------- jump (X) + gravity; can land on low crates and cars ----------
    this.events.jumped = false; this.events.landed = 0;
    const jumpKey = keys.has('KeyX');
    if (jumpKey && !this.jumpHeld && this.grounded && canMove && this.alive) {
      this.vy = 6.6; this.grounded = false; this.events.jumped = true;
    }
    this.jumpHeld = jumpKey;
    this.vy -= 21 * dt;
    let ny = this.pos.y + this.vy * dt;
    const g = world.groundAt(this.pos.x, this.pos.z, 0.2, this.pos.y);
    if (ny <= g) {
      if (!this.grounded) { this.events.landed = Math.max(0.1, -this.vy); this.landDip = Math.min(0.14, -this.vy * 0.016); }
      ny = g; this.vy = 0; this.grounded = true;
    } else this.grounded = false;
    this.pos.y = ny;
    this.landDip = Math.max(0, this.landDip - dt * 0.6);

    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.moveAmount = this.grounded ? Math.min(1, sp / 5) : this.moveAmount * Math.exp(-dt * 8);
    if (this.grounded) this.bob += dt * sp * 1.9;

    // ---------- camera ----------
    this.recoilPitch *= Math.exp(-dt * 9);
    this.recoilYaw *= Math.exp(-dt * 9);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = this.shake * this.shake;
    const cam = this.camera;
    cam.position.set(
      this.pos.x + (Math.random() - 0.5) * sh * 0.12,
      this.pos.y + 1.65 - this.landDip + Math.sin(this.bob * 2) * 0.045 * this.moveAmount + (Math.random() - 0.5) * sh * 0.12,
      this.pos.z,
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + this.recoilYaw;
    cam.rotation.x = this.pitch + this.recoilPitch;
    cam.rotation.z = Math.sin(this.bob) * 0.006 * this.moveAmount + (Math.random() - 0.5) * sh * 0.04 - this.yawVel * 0.006;
    this.flash.intensity = this.flashOn ? 18 : 0;
  }
}
