// Particles (square "pixel" debris), tracers, muzzle flash, rain and spawn beams.
import * as THREE from 'three';
import { smokeTex, bulletHoleTex } from './textures.js';

const MAXP = 3000;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // ---------- pixel particles ----------
    const g = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAXP * 3);
    this.pCol = new Float32Array(MAXP * 4);
    this.pSize = new Float32Array(MAXP);
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.pMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * vC.a, vC.a); }`,
    });
    this.points = new THREE.Points(g, this.pMat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.parts = [];
    // solid (non-additive) debris uses a second system
    const g2 = new THREE.BufferGeometry();
    this.dPos = new Float32Array(MAXP * 3);
    this.dCol = new Float32Array(MAXP * 4);
    this.dSize = new Float32Array(MAXP);
    g2.setAttribute('position', new THREE.BufferAttribute(this.dPos, 3).setUsage(THREE.DynamicDrawUsage));
    g2.setAttribute('color', new THREE.BufferAttribute(this.dCol, 4).setUsage(THREE.DynamicDrawUsage));
    g2.setAttribute('size', new THREE.BufferAttribute(this.dSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.dMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ if(vC.a < 0.05) discard; gl_FragColor = vC; }`,
    });
    this.dpoints = new THREE.Points(g2, this.dMat);
    this.dpoints.frustumCulled = false;
    scene.add(this.dpoints);
    this.debris = [];

    // ---------- tracers ----------
    this.tracers = [];
    this.tracerGeo = new THREE.BoxGeometry(1, 1, 1);
    this.tracerGeo.translate(0, 0, 0.5);

    // ---------- smoke puffs (muzzle wisps, impact dust) ----------
    this.smokeMap = smokeTex();
    this.smokes = [];
    for (let i = 0; i < 64; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeMap, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      scene.add(sp);
      this.smokes.push({ sp, life: 0, max: 1, v: new THREE.Vector3(), s0: 0.1, s1: 0.4, a: 0.2 });
    }
    this.smokeIdx = 0;

    // ---------- bullet holes ----------
    this.holeMat = new THREE.MeshBasicMaterial({ map: bulletHoleTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.holeGeo = new THREE.PlaneGeometry(1, 1);
    this.holes = [];
    this.holeIdx = 0;

    // ---------- beams (spawn columns) ----------
    this.beams = [];
    this.beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, true);
    this.beamGeo.translate(0, 0.5, 0);

    this.rain = null;
    this.dust = null;
  }

  setPixelScale(h, fov) {
    const s = h / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    this.pMat.uniforms.uScale.value = s;
    this.dMat.uniforms.uScale.value = s;
  }

  // additive glowing pixels
  burst(pos, n, color, { speed = 3, life = 0.6, size = 0.05, up = 1, gravity = -9, spread = 1, dir = null } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= MAXP) this.parts.shift();
      const v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * up, (Math.random() - 0.5) * 2).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7) * spread);
      if (dir) v.addScaledVector(dir, speed * (0.4 + Math.random()));
      this.parts.push({ p: pos.clone(), v, life: life * (0.5 + Math.random() * 0.5), max: life, c: color, s: size * (0.5 + Math.random()), g: gravity });
    }
  }

  // opaque debris pixels (ichor / shell chips)
  chunks(pos, n, colors, { speed = 4, life = 1.4, size = 0.06, dir = null } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.debris.length >= MAXP) this.debris.shift();
      const v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      if (dir) v.addScaledVector(dir, speed * 0.6);
      this.debris.push({ p: pos.clone(), v, life: life * (0.6 + Math.random() * 0.4), max: life, c: colors[Math.floor(Math.random() * colors.length)], s: size * (0.6 + Math.random() * 0.8) });
    }
  }

  tracer(from, to, color, width = 0.025, life = 0.06) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(this.tracerGeo, mat);
    const d = to.clone().sub(from);
    const len = d.length();
    m.position.copy(from);
    m.lookAt(to);
    m.scale.set(width, width, len);
    this.scene.add(m);
    this.tracers.push({ m, life, max: life, w: width });
  }

  // A short bright streak that travels from -> to (a bullet you can actually follow)
  streak(from, to, color, { speed = 320, len = 2.2, width = 0.012 } = {}) {
    const dist = from.distanceTo(to);
    if (dist < 0.5) return;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(this.tracerGeo, mat);
    m.position.copy(from);
    m.lookAt(to);
    m.scale.set(width, width, 0.001);
    this.scene.add(m);
    this.tracers.push({ m, streak: true, from: from.clone(), dir: to.clone().sub(from).normalize(), dist, head: 0, speed, len, w: width });
  }

  smoke(pos, { size = [0.1, 0.4], life = 0.8, alpha = 0.2, color = 0x9a9ca4, rise = 0.5, drift = null } = {}) {
    const s = this.smokes[this.smokeIdx++ % this.smokes.length];
    s.sp.position.copy(pos);
    s.sp.material.color.set(color);
    s.sp.material.rotation = Math.random() * Math.PI * 2;
    s.sp.visible = true;
    s.life = s.max = life * (0.8 + Math.random() * 0.4);
    s.s0 = size[0]; s.s1 = size[1]; s.a = alpha;
    s.v.set((Math.random() - 0.5) * 0.3, rise, (Math.random() - 0.5) * 0.3);
    if (drift) s.v.add(drift);
  }

  // expanding ground shockwave
  ring(pos, color = [3, 3, 3], radius = 3, life = 0.45) {
    if (!this.ringGeo) this.ringGeo = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.ringGeo, mat);
    m.position.set(pos.x, (pos.y || 0) + 0.06, pos.z);
    this.scene.add(m);
    this.beams.push({ m, life, max: life, ring: radius });
  }

  hole(pos, normal, size = 0.09) {
    let m;
    if (this.holes.length < 120) { m = new THREE.Mesh(this.holeGeo, this.holeMat); m.renderOrder = 1; this.scene.add(m); this.holes.push(m); }
    else m = this.holes[this.holeIdx++ % this.holes.length];
    m.position.copy(pos).addScaledVector(normal, 0.004);
    m.lookAt(pos.x + normal.x, pos.y + normal.y, pos.z + normal.z);
    m.rotateZ(Math.random() * Math.PI * 2);
    m.scale.setScalar(size * (0.8 + Math.random() * 0.4));
    m.visible = true;
  }

  // a single debris pixel with a given velocity (shell casings)
  casing(pos, vel, color, size = 0.022) {
    if (this.debris.length >= MAXP) this.debris.shift();
    this.debris.push({ p: pos.clone(), v: vel.clone(), life: 1.4, max: 1.4, c: color, s: size });
  }

  beam(pos, color = [0.6, 0.7, 6]) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.beamGeo, mat);
    m.position.copy(pos);
    m.scale.set(1, 12, 1);
    this.scene.add(m);
    this.beams.push({ m, life: 0.9, max: 0.9 });
  }

  // ---------- weather ----------
  makeRain(count = 9000) {
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(count * 2 * 4);
    const ends = new Float32Array(count * 2);
    const pos = new Float32Array(count * 2 * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random(), b = Math.random(), c = Math.random(), s = 14 + Math.random() * 6;
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 4;
        seeds[o] = a; seeds[o + 1] = b; seeds[o + 2] = c; seeds[o + 3] = s;
        ends[i * 2 + k] = k;
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    g.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSize: { value: 36 }, uHeight: { value: 22 },
        uWind: { value: new THREE.Vector3(1.2, 0, 0.6) },
        uFlashPos: { value: new THREE.Vector3() }, uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
        uBase: { value: new THREE.Color(0.06, 0.07, 0.09) }, uLightning: { value: 0 },
      },
      vertexShader: `attribute vec4 aSeed; attribute float aEnd; uniform float uTime; uniform vec3 uCam; uniform float uSize; uniform float uHeight; uniform vec3 uWind;
        uniform vec3 uFlashPos; uniform vec3 uFlashDir; varying float vA; varying float vL;
        void main(){
          vec2 rel = aSeed.xy * uSize;
          vec2 xz = uCam.xz + mod(rel - uCam.xz + uSize * 0.5, uSize) - uSize * 0.5;
          float y = mod(aSeed.z * uHeight - uTime * aSeed.w, uHeight) + uCam.y - uHeight * 0.35;
          vec3 vel = vec3(uWind.x, -aSeed.w, uWind.z);
          vec3 p = vec3(xz.x, y, xz.y) - vel * aEnd * 0.035;
          vec3 L = p - uFlashPos; float d = length(L);
          vL = smoothstep(0.8, 0.95, dot(L / d, uFlashDir)) * 2.0 / (1.0 + d * d * 0.08);
          vA = (1.0 - aEnd) * step(0.0, y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uBase; uniform float uLightning; varying float vA; varying float vL;
        void main(){ vec3 c = uBase * (1.0 + uLightning * 8.0) + vec3(0.9, 0.95, 1.0) * vL * 0.05; gl_FragColor = vec4(c * vA, vA); }`,
    });
    const rain = new THREE.LineSegments(g, mat);
    rain.frustumCulled = false;
    this.scene.add(rain);
    this.rain = rain;
    return rain;
  }

  makeDust(count = 1500, half = 24, height = 12) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * half;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() * 2 - 1) * half;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: new THREE.Color(0.5, 0.55, 0.7), size: 0.03, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const d = new THREE.Points(g, mat);
    this.scene.add(d);
    this.dust = d;
  }

  update(dt, t, cam, flashPos, flashDir) {
    // particles
    let n = 0;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.v.y += p.g * dt;
      p.v.multiplyScalar(1 - dt * 1.5);
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.01) { p.p.y = 0.01; p.v.y *= -0.3; }
    }
    for (const p of this.parts) {
      const a = Math.min(1, p.life / p.max * 2);
      this.pPos[n * 3] = p.p.x; this.pPos[n * 3 + 1] = p.p.y; this.pPos[n * 3 + 2] = p.p.z;
      this.pCol[n * 4] = p.c[0]; this.pCol[n * 4 + 1] = p.c[1]; this.pCol[n * 4 + 2] = p.c[2]; this.pCol[n * 4 + 3] = a;
      this.pSize[n] = p.s;
      n++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true;

    let m = 0;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const p = this.debris[i];
      p.life -= dt;
      if (p.life <= 0) { this.debris.splice(i, 1); continue; }
      p.v.y -= 14 * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.02) { p.p.y = 0.02; p.v.set(p.v.x * 0.4, -p.v.y * 0.2, p.v.z * 0.4); }
    }
    for (const p of this.debris) {
      const a = Math.min(1, p.life / p.max * 3);
      this.dPos[m * 3] = p.p.x; this.dPos[m * 3 + 1] = p.p.y; this.dPos[m * 3 + 2] = p.p.z;
      this.dCol[m * 4] = p.c[0]; this.dCol[m * 4 + 1] = p.c[1]; this.dCol[m * 4 + 2] = p.c[2]; this.dCol[m * 4 + 3] = a;
      this.dSize[m] = p.s;
      m++;
    }
    const g2 = this.dpoints.geometry;
    g2.setDrawRange(0, m);
    g2.attributes.position.needsUpdate = true; g2.attributes.color.needsUpdate = true; g2.attributes.size.needsUpdate = true;

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      if (tr.streak) {
        tr.head += tr.speed * dt;
        const tail = Math.max(0, tr.head - tr.len);
        if (tail >= tr.dist) { this.scene.remove(tr.m); tr.m.material.dispose(); this.tracers.splice(i, 1); continue; }
        const head = Math.min(tr.head, tr.dist);
        tr.m.position.copy(tr.from).addScaledVector(tr.dir, tail);
        tr.m.scale.z = Math.max(0.001, head - tail);
        continue;
      }
      tr.life -= dt;
      if (tr.life <= 0) { this.scene.remove(tr.m); tr.m.material.dispose(); this.tracers.splice(i, 1); continue; }
      tr.m.material.opacity = tr.life / tr.max;
      const w = tr.w * (0.5 + tr.life / tr.max);
      tr.m.scale.x = w; tr.m.scale.y = w;
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) { this.scene.remove(b.m); b.m.material.dispose(); this.beams.splice(i, 1); continue; }
      const k = b.life / b.max;
      b.m.material.opacity = k;
      if (b.ring) { const r = 0.2 + (1 - k * k) * b.ring; b.m.scale.set(r, 1, r); continue; }
      b.m.scale.set(0.3 + (1 - k) * 1.5, 12 * k + 0.5, 0.3 + (1 - k) * 1.5);
    }

    for (const s of this.smokes) {
      if (!s.sp.visible) continue;
      s.life -= dt;
      if (s.life <= 0) { s.sp.visible = false; continue; }
      const k = 1 - s.life / s.max;
      s.sp.position.addScaledVector(s.v, dt);
      s.v.multiplyScalar(1 - dt * 1.2);
      s.sp.scale.setScalar(s.s0 + (s.s1 - s.s0) * Math.sqrt(k));
      s.sp.material.opacity = s.a * Math.min(1, k * 8) * (1 - k);
      s.sp.material.rotation += dt * 0.3;
    }

    if (this.rain) {
      const u = this.rain.material.uniforms;
      u.uTime.value = t; u.uCam.value.copy(cam);
      u.uFlashPos.value.copy(flashPos); u.uFlashDir.value.copy(flashDir);
    }
    if (this.dust) {
      this.dust.rotation.y = t * 0.01;
      this.dust.position.y = Math.sin(t * 0.2) * 0.3;
    }
  }

  clear() {
    this.parts.length = 0; this.debris.length = 0;
    for (const tr of this.tracers) { this.scene.remove(tr.m); tr.m.material.dispose(); }
    for (const b of this.beams) { this.scene.remove(b.m); b.m.material.dispose(); }
    this.tracers.length = 0; this.beams.length = 0;
    for (const s of this.smokes) s.sp.visible = false;
    for (const h of this.holes) this.scene.remove(h);
    this.holes.length = 0;
  }
}
