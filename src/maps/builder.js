// Helpers shared by all maps: boxes that register collision + ray-tracing proxies,
// lights that register with the ray tracer, sky domes and environment maps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function worldUVBox(w, h, d, scale = 4) {
  const [su, sv] = Array.isArray(scale) ? scale : [scale, scale];
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // face order: +x, -x, +y, -y, +z, -z ; 4 verts each
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / su, uv.getY(i) * dims[f][1] / sv);
    }
  }
  return g;
}

const _lin = new THREE.Color();
export function linColor(hex) { return new THREE.Color(hex); } // THREE.Color hex input is sRGB -> stored linear

export class MapBuilder {
  constructor() {
    this.root = new THREE.Group();
    this.colliders = []; // {minX,maxX,minZ,maxZ}
    this.proxies = []; // {min,max,color,emissive,refl}
    this.solids = []; // 3D boxes for bullets {min:Vector3,max:Vector3}
    this.rtLights = []; // {light:PointLight, range}
    this.updaters = [];
    this.geoCache = new Map();
  }

  add(obj) { this.root.add(obj); return obj; }

  // Box resting on y (bottom). opts: mat, collide, proxy color/emissive, rounded radius, rotY (0 or PI/2)
  box(x, y, z, w, h, d, mat, o = {}) {
    const { collide = true, proxy = true, cast = true, receive = true, radius = 0, uvScale = 0, rot = 0 } = o;
    // uvScale may be a number or [u, v] meters per texture tile
    let geo;
    if (radius > 0) {
      const key = `r${w},${h},${d},${radius}`;
      geo = this.geoCache.get(key);
      if (!geo) { geo = new RoundedBoxGeometry(w, h, d, 3, radius); this.geoCache.set(key, geo); }
    } else if (uvScale) {
      geo = worldUVBox(w, h, d, uvScale);
    } else {
      const key = `b${w},${h},${d}`;
      geo = this.geoCache.get(key);
      if (!geo) { geo = new THREE.BoxGeometry(w, h, d); this.geoCache.set(key, geo); }
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + h / 2, z);
    m.rotation.y = rot;
    m.castShadow = cast;
    m.receiveShadow = receive;
    this.root.add(m);
    const sw = Math.abs(Math.sin(rot)) > 0.5;
    const hw = (sw ? d : w) / 2, hd = (sw ? w : d) / 2;
    if (collide) this.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, minY: y, maxY: y + h });
    if (collide || o.solid) this.solids.push({ min: new THREE.Vector3(x - hw, y, z - hd), max: new THREE.Vector3(x + hw, y + h, z + hd) });
    if (proxy) {
      const col = o.pcolor ? new THREE.Color(o.pcolor) : (mat.color ? mat.color.clone() : new THREE.Color(0.5, 0.5, 0.5));
      this.proxies.push({
        min: [x - hw, y, z - hd], max: [x + hw, y + h, z + hd],
        color: col, emissive: o.pemissive || 0, refl: o.prefl || 0,
      });
    }
    return m;
  }

  // emissive strip / panel that only exists as light (no collision)
  glow(x, y, z, w, h, d, color, intensity = 4, o = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false, fog: o.fog !== undefined ? o.fog : true });
    return this.box(x, y, z, w, h, d, mat, { collide: false, cast: false, receive: false, pcolor: color, pemissive: intensity * 0.6, ...o });
  }

  pointLight(color, intensity, range, x, y, z, o = {}) {
    const l = new THREE.PointLight(color, intensity, range, 2);
    l.position.set(x, y, z);
    if (o.shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.bias = -0.002;
      l.shadow.camera.near = 0.3;
    }
    this.root.add(l);
    if (o.rt !== false) this.rtLights.push({ light: l, range, scale: o.rtScale || 1 });
    return l;
  }

  update(fn) { this.updaters.push(fn); }
}

export function skyDome(top, horizon, bottom, { radius = 250, stars = 0 } = {}) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uHor: { value: new THREE.Color(horizon) },
      uBot: { value: new THREE.Color(bottom) },
      uFlash: { value: 0 },
      uStars: { value: stars },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uBot; uniform float uFlash; uniform float uStars; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){ float y = vDir.y; vec3 c = y > 0.0 ? mix(uHor, uTop, pow(clamp(y,0.0,1.0), 0.6)) : mix(uHor, uBot, clamp(-y*3.0,0.0,1.0));
        if(uStars > 0.0){ vec3 q = floor(vDir * 300.0); float s = h(q); c += step(0.997, s) * uStars * (0.5 + 0.5*h(q+1.0)); }
        c += uFlash * vec3(0.7,0.8,1.0) * (0.6 + 0.4*y);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

// Build a prefiltered environment map from a tiny scene of sky gradient + emissive panels.
export function buildEnv(renderer, top, horizon, bottom, panels = []) {
  const env = new THREE.Scene();
  env.add(skyDome(top, horizon, bottom, { radius: 50 }));
  for (const p of panels) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d || 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.i || 3) }));
    m.position.set(p.x, p.y, p.z);
    env.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.02);
  pm.dispose();
  return rt.texture;
}
