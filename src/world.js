// Collision, ray casting and a BFS flow field that steers zombies around obstacles.
import * as THREE from 'three';

export class World {
  constructor(map) {
    this.map = map;
    this.colliders = map.builder.colliders;
    this.solids = map.builder.solids;
    this.half = map.half;
    // flow field grid
    this.cell = 0.6;
    this.n = Math.ceil((this.half * 2) / this.cell);
    this.blocked = new Uint8Array(this.n * this.n);
    this.dist = new Int32Array(this.n * this.n).fill(-1);
    this.queue = new Int32Array(this.n * this.n);
    const pad = 0.35;
    for (let j = 0; j < this.n; j++) {
      for (let i = 0; i < this.n; i++) {
        const x = -this.half + (i + 0.5) * this.cell, z = -this.half + (j + 0.5) * this.cell;
        for (const c of this.colliders) {
          if (c.minY !== undefined && c.minY > 1.6) continue;
          if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) { this.blocked[j * this.n + i] = 1; break; }
        }
      }
    }
    this.flowTimer = 0;
  }

  cellOf(x, z) {
    const i = Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / this.cell)));
    const j = Math.max(0, Math.min(this.n - 1, Math.floor((z + this.half) / this.cell)));
    return [i, j];
  }

  // Resolve a circle against all colliders (XZ) and the map bounds.
  // Highest walkable top under a circle at (x,z) that is not above feet height y.
  groundAt(x, z, r, y) {
    let g = 0;
    for (const c of this.colliders) {
      if (c.maxY === undefined || c.maxY > y + 0.05 || c.maxY <= g) continue;
      if (x + r < c.minX || x - r > c.maxX || z + r < c.minZ || z - r > c.maxZ) continue;
      g = c.maxY;
    }
    return g;
  }

  // Lowest underside above a body's head (feet at y), or Infinity.
  ceilingAt(x, z, r, y) {
    let c0 = Infinity;
    for (const c of this.colliders) {
      if (c.minY === undefined || c.minY < y + 1.0 || c.minY >= c0) continue;
      if (x + r < c.minX || x - r > c.maxX || z + r < c.minZ || z - r > c.maxZ) continue;
      c0 = c.minY;
    }
    return c0;
  }

  // Nearest wall face within reach of a body at feet height y. Returns {nx, nz, d} (normal points
  // from the wall toward the body) or null. Ignores low props, things below the feet and invisible bounds.
  wallContact(x, z, reach, y) {
    let best = null, bd = reach;
    for (const c of this.colliders) {
      if (c.noWall) continue;
      if (c.maxY !== undefined && c.maxY < y + 1.2) continue;
      if (c.minY !== undefined && c.minY > y + 0.6) continue;
      const cx = Math.max(c.minX, Math.min(x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - cx, dz = z - cz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-4 || d >= bd) continue;
      bd = d; best = { nx: dx / d, nz: dz / d, d };
    }
    return best;
  }

  // Top of a climbable block at (x,z) between y+lo and y+hi, with standing room above; else null.
  ledgeTop(x, z, y, lo, hi) {
    let top = null;
    for (const c of this.colliders) {
      if (c.maxY === undefined || c.noWall) continue;
      if (x < c.minX - 0.05 || x > c.maxX + 0.05 || z < c.minZ - 0.05 || z > c.maxZ + 0.05) continue;
      if (c.maxY > y + lo && c.maxY <= y + hi) { if (top === null || c.maxY > top) top = c.maxY; }
    }
    if (top === null) return null;
    for (const c of this.colliders) { // something taller stacked there?
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
      if (c.maxY === undefined || (c.maxY > top + 0.05 && (c.minY === undefined || c.minY < top + 1.7))) return null;
    }
    return top;
  }

  // step: things whose top is within `step` of the feet are walked onto instead of blocking
  collide(pos, r, yBottom = 0, step = 0.05) {
    for (const c of this.colliders) {
      if (c.minY !== undefined && c.minY > yBottom + 1.5) continue;
      if (c.maxY !== undefined && (c.maxY < 0.25 || c.maxY <= yBottom + step)) continue; // low, or standing on top of it
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d);
          pos.z += (dz / d) * (r - d);
        } else {
          // center inside box: push out along the smallest axis
          const l = pos.x - c.minX, rr = c.maxX - pos.x, b = pos.z - c.minZ, f = c.maxZ - pos.z;
          const m = Math.min(l, rr, b, f);
          if (m === l) pos.x = c.minX - r; else if (m === rr) pos.x = c.maxX + r; else if (m === b) pos.z = c.minZ - r; else pos.z = c.maxZ + r;
        }
      }
    }
    const h = this.half - r;
    pos.x = Math.max(-h, Math.min(h, pos.x));
    pos.z = Math.max(-h, Math.min(h, pos.z));
  }

  // Ray vs. solid boxes + ground. Returns {t, normal} or null.
  raycast(ro, rd, maxT) {
    let best = maxT, nrm = null;
    if (rd.y < -1e-5) {
      const t = -ro.y / rd.y;
      if (t > 0 && t < best) { best = t; nrm = new THREE.Vector3(0, 1, 0); }
    }
    for (const s of this.solids) {
      let tmin = -Infinity, tmax = Infinity, axis = -1, sgn = 1;
      for (let a = 0; a < 3; a++) {
        const o = a === 0 ? ro.x : a === 1 ? ro.y : ro.z;
        const d = a === 0 ? rd.x : a === 1 ? rd.y : rd.z;
        const mn = a === 0 ? s.min.x : a === 1 ? s.min.y : s.min.z;
        const mx = a === 0 ? s.max.x : a === 1 ? s.max.y : s.max.z;
        if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { tmin = Infinity; break; } continue; }
        let t1 = (mn - o) / d, t2 = (mx - o) / d;
        let sg = -1;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; sg = 1; }
        if (t1 > tmin) { tmin = t1; axis = a; sgn = sg; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) break;
      }
      if (tmin <= tmax && tmin > 0 && tmin < best) {
        best = tmin;
        nrm = new THREE.Vector3(axis === 0 ? sgn : 0, axis === 1 ? sgn : 0, axis === 2 ? sgn : 0);
      }
    }
    return nrm ? { t: best, normal: nrm } : null;
  }

  hasLOS(ax, az, bx, bz) {
    const ro = new THREE.Vector3(ax, 1.2, az);
    const rd = new THREE.Vector3(bx - ax, 0, bz - az);
    const len = rd.length();
    if (len < 1e-4) return true;
    rd.divideScalar(len);
    const hit = this.raycast(ro, rd, len);
    return !hit;
  }

  // BFS from the player cell outward.
  updateFlow(px, pz) {
    const n = this.n, dist = this.dist, q = this.queue, blocked = this.blocked;
    dist.fill(-1);
    let [si, sj] = this.cellOf(px, pz);
    let head = 0, tail = 0;
    const start = sj * n + si;
    dist[start] = 0; q[tail++] = start;
    while (head < tail) {
      const c = q[head++];
      const i = c % n, j = (c / n) | 0;
      const d = dist[c] + 1;
      if (i > 0) { const k = c - 1; if (dist[k] < 0 && !blocked[k]) { dist[k] = d; q[tail++] = k; } }
      if (i < n - 1) { const k = c + 1; if (dist[k] < 0 && !blocked[k]) { dist[k] = d; q[tail++] = k; } }
      if (j > 0) { const k = c - n; if (dist[k] < 0 && !blocked[k]) { dist[k] = d; q[tail++] = k; } }
      if (j < n - 1) { const k = c + n; if (dist[k] < 0 && !blocked[k]) { dist[k] = d; q[tail++] = k; } }
    }
  }

  // Direction (unit XZ) that moves down the flow field from (x,z). Writes into out.
  flowDir(x, z, out) {
    const n = this.n, dist = this.dist;
    const [i, j] = this.cellOf(x, z);
    let best = dist[j * n + i];
    if (best < 0) best = 1e9;
    let bi = i, bj = j;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const d = dist[nj * n + ni];
        if (d < 0) continue;
        // no corner cutting
        if (di && dj && (dist[j * n + ni] < 0 || dist[nj * n + i] < 0)) continue;
        const dd = d + (di && dj ? 0.4 : 0);
        if (dd < best) { best = dd; bi = ni; bj = nj; }
      }
    }
    const tx = -this.half + (bi + 0.5) * this.cell, tz = -this.half + (bj + 0.5) * this.cell;
    out.set(tx - x, 0, tz - z);
    const l = out.length();
    if (l > 1e-5) out.divideScalar(l);
    return out;
  }

  isBlockedAt(x, z) {
    const [i, j] = this.cellOf(x, z);
    return this.blocked[j * this.n + i] === 1;
  }
}
