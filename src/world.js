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
    const pad = 0.35, n = this.n, cs = this.cell, h = this.half;
    // mark cells per collider (fast on big maps); low props (< 0.5 m) don't block husks
    for (const c of this.colliders) {
      if (c.minY !== undefined && c.minY > 1.6) continue;
      if (c.maxY !== undefined && c.maxY < 0.5) continue;
      const i0 = Math.max(0, Math.ceil((c.minX - pad + h) / cs - 0.5)), i1 = Math.min(n - 1, Math.floor((c.maxX + pad + h) / cs - 0.5));
      const j0 = Math.max(0, Math.ceil((c.minZ - pad + h) / cs - 0.5)), j1 = Math.min(n - 1, Math.floor((c.maxZ + pad + h) / cs - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.blocked[j * n + i] = 1;
    }
    this.flowTimer = 0;
    this.spawnPts = null;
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
    this.perched = false;
    let head = 0, tail = 0;
    const start = sj * n + si;
    if (!blocked[start]) { dist[start] = 0; q[tail++] = start; }
    else {
      this.perched = true;
      // player is up on something: seed from every free cell around the base of what they stand on
      const seen = new Set([start]); const fq = [start];
      for (let f = 0; f < fq.length && fq.length < 6000; f++) {
        const c = fq[f], i = c % n, j = (c / n) | 0;
        for (const k of [i > 0 ? c - 1 : -1, i < n - 1 ? c + 1 : -1, j > 0 ? c - n : -1, j < n - 1 ? c + n : -1]) {
          if (k < 0 || seen.has(k)) continue;
          seen.add(k);
          if (blocked[k]) fq.push(k);
          else if (dist[k] < 0) { dist[k] = Math.round(Math.hypot(k % n - si, ((k / n) | 0) - sj) * 0.5); q[tail++] = k; }
        }
      }
      // nearest foot first, so husks gather at the side of the building closest to the player
      const seeds = Array.from(q.subarray(0, tail)).sort((x, y) => dist[x] - dist[y]);
      for (let k = 0; k < tail; k++) q[k] = seeds[k];
      this.seedMin = tail ? dist[seeds[0]] : 0;
    }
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
    this.flowStuck = bi === i && bj === j;
    const tx = -this.half + (bi + 0.5) * this.cell, tz = -this.half + (bj + 0.5) * this.cell;
    out.set(tx - x, 0, tz - z);
    const l = out.length();
    if (l > 1e-5) out.divideScalar(l);
    return out;
  }

  // Ground-level points husks can spawn at: free cells, reachable from (x, z), on a 3 m lattice.
  buildSpawnPoints(x, z) {
    this.updateFlow(x, z);
    const out = [], n = this.n, step = Math.round(3 / this.cell);
    for (let j = 2; j < n - 2; j += step) for (let i = 2; i < n - 2; i += step) {
      const c = j * n + i;
      if (this.blocked[c] || this.dist[c] < 0) continue;
      // keep clear of walls
      if (this.blocked[c - 1] || this.blocked[c + 1] || this.blocked[c - n] || this.blocked[c + n]) continue;
      out.push(new THREE.Vector3(-this.half + (i + 0.5) * this.cell, 0, -this.half + (j + 0.5) * this.cell));
    }
    this.spawnPts = out;
    return out;
  }

  // Flow distance (in cells) at (x, z); -1 when unreachable.
  flowAt(x, z) {
    const [i, j] = this.cellOf(x, z);
    return this.dist[j * this.n + i];
  }

  isBlockedAt(x, z) {
    const [i, j] = this.cellOf(x, z);
    return this.blocked[j * this.n + i] === 1;
  }
}
