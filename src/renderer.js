// Render pipeline:
//   scene -> HDR target (color + depth)
//   [RT mode] hybrid ray tracer (half res): traces real rays against an analytic proxy of the
//             level (boxes + ground plane) and the zombies (spheres) for reflections, ambient
//             occlusion, emissive bounce light and ray-marched volumetric light.
//   composite (depth-aware upsample) -> bloom -> final grade (ACES, grain, aberration, damage glitch)
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const MAX_BOXES = 192;
export const MAX_SPHERES = 96;
export const MAX_RT_LIGHTS = 10;

const FS_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const RT_FRAG = /* glsl */`
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform sampler2D tBoxes;
uniform sampler2D tSpheres;
uniform int uBoxCount;
uniform int uSphereCount;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform vec3 uCamPos;
uniform vec2 uFullRes;
uniform float uFrame;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundAlbedo;
uniform float uWetGround;
uniform float uWetOther;
uniform vec4 uLightPos[${MAX_RT_LIGHTS}];
uniform vec4 uLightCol[${MAX_RT_LIGHTS}];
uniform int uLightCount;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec4 uFlashCol;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uVolDensity;
uniform float uGIStrength;

const float PI = 3.14159265;

float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

vec3 worldPos(vec2 uv, float d){
  vec4 ndc = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 v = uProjInv * ndc; v /= v.w;
  return (uViewInv * v).xyz;
}

struct Hit { float t; vec3 n; vec3 alb; vec3 emi; float refl; };

void traceBoxes(vec3 ro, vec3 rd, vec3 inv, inout Hit h){
  for(int i = 0; i < ${MAX_BOXES}; i++){
    if(i >= uBoxCount) break;
    vec4 a = texelFetch(tBoxes, ivec2(i * 3, 0), 0);
    vec4 b = texelFetch(tBoxes, ivec2(i * 3 + 1, 0), 0);
    vec3 t0 = (a.xyz - ro) * inv;
    vec3 t1 = (b.xyz - ro) * inv;
    vec3 tn = min(t0, t1);
    vec3 tf = max(t0, t1);
    float tN = max(max(tn.x, tn.y), tn.z);
    float tF = min(min(tf.x, tf.y), tf.z);
    if(tF < max(tN, 0.0) || tN > h.t || tN < 0.0) continue;
    vec4 c = texelFetch(tBoxes, ivec2(i * 3 + 2, 0), 0);
    h.t = tN;
    h.n = -sign(rd) * step(tn.yzx, tn) * step(tn.zxy, tn);
    h.alb = c.rgb;
    h.emi = c.rgb * b.w;
    h.refl = a.w;
  }
}

void traceSpheres(vec3 ro, vec3 rd, inout Hit h){
  for(int i = 0; i < ${MAX_SPHERES}; i++){
    if(i >= uSphereCount) break;
    vec4 s = texelFetch(tSpheres, ivec2(i * 2, 0), 0);
    vec3 oc = ro - s.xyz;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - s.w * s.w;
    float disc = b * b - c;
    if(disc < 0.0) continue;
    float t = -b - sqrt(disc);
    if(t < 0.0 || t > h.t) continue;
    vec4 col = texelFetch(tSpheres, ivec2(i * 2 + 1, 0), 0);
    h.t = t;
    h.n = normalize(ro + rd * t - s.xyz);
    h.alb = col.rgb;
    h.emi = col.rgb * col.a;
    h.refl = 0.1;
  }
}

Hit trace(vec3 ro, vec3 rd, float tmax){
  Hit h; h.t = tmax; h.n = vec3(0.0); h.alb = vec3(0.0); h.emi = vec3(0.0); h.refl = 0.0;
  if(rd.y < -1e-4){
    float t = -ro.y / rd.y;
    if(t > 0.0 && t < h.t){ h.t = t; h.n = vec3(0.0, 1.0, 0.0); h.alb = uGroundAlbedo; h.refl = uWetGround; }
  }
  vec3 inv = 1.0 / (rd + vec3(1e-6));
  traceBoxes(ro, rd, inv, h);
  traceSpheres(ro, rd, h);
  return h;
}

vec3 sky(vec3 rd){
  float k = clamp(rd.y * 1.4 + 0.15, 0.0, 1.0);
  return mix(uSkyHorizon, uSkyTop, k);
}

vec3 shade(vec3 p, vec3 n, vec3 alb, vec3 emi, vec3 rd){
  vec3 c = alb * (uAmbient + uSunColor * max(dot(n, -uSunDir), 0.0));
  for(int i = 0; i < ${MAX_RT_LIGHTS}; i++){
    if(i >= uLightCount) break;
    vec3 L = uLightPos[i].xyz - p;
    float d2 = dot(L, L);
    float r = uLightPos[i].w;
    float win = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
    c += alb * uLightCol[i].rgb * max(dot(n, L * inversesqrt(d2)), 0.0) / (d2 + 1.0) * win * win;
  }
  vec3 Lf = uFlashPos - p;
  float df = length(Lf);
  vec3 lf = Lf / df;
  float cone = smoothstep(uFlashCol.w, uFlashCol.w + 0.06, dot(-lf, uFlashDir));
  c += alb * uFlashCol.rgb * cone * max(dot(n, lf), 0.0) / (df * df + 1.0);
  return c + emi;
}

vec3 cosineDir(vec3 n, vec2 u){
  float r = sqrt(u.x);
  float phi = 2.0 * PI * u.y;
  vec3 t = normalize(abs(n.y) < 0.99 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, t);
  return normalize(t * r * cos(phi) + b * r * sin(phi) + n * sqrt(max(0.0, 1.0 - u.x)));
}

void main(){
  vec2 px = 1.0 / uFullRes;
  float d = texture2D(tDepth, vUv).r;
  vec3 V = normalize(worldPos(vUv, 1.0) - uCamPos);
  float noise = ign(gl_FragCoord.xy + uFrame * 5.588238);
  float noise2 = ign(gl_FragCoord.yx * 1.37 + uFrame * 3.1);

  // ---------- ray-marched volumetric light (flashlight cone + point lights) ----------
  float sceneDist = d >= 0.9999 ? 60.0 : length(worldPos(vUv, d) - uCamPos);
  if(d < 0.06) sceneDist = 0.5; // first-person weapon
  float march = min(sceneDist, 36.0);
  const int STEPS = 14;
  float stepLen = march / float(STEPS);
  vec3 vol = vec3(0.0);
  for(int s = 0; s < STEPS; s++){
    vec3 p = uCamPos + V * (stepLen * (float(s) + noise));
    vec3 Lf = p - uFlashPos;
    float df = length(Lf);
    float cone = smoothstep(uFlashCol.w, uFlashCol.w + 0.08, dot(Lf / df, uFlashDir));
    vol += uFlashCol.rgb * cone / (1.0 + df * df * 0.35) * 0.02;
    for(int i = 0; i < ${MAX_RT_LIGHTS}; i++){
      if(i >= uLightCount) break;
      vec3 L = uLightPos[i].xyz - p;
      float d2 = dot(L, L);
      float r = uLightPos[i].w * 0.6;
      float win = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
      vol += uLightCol[i].rgb * win / (d2 + 2.0) * 0.0035;
    }
  }
  vol *= stepLen * uVolDensity;
  vol *= exp(-march * uFogDensity * 0.5);

  if(d >= 0.9999 || d < 0.06){
    gl_FragColor = vec4(vol, 1.0);
    return;
  }

  // ---------- reconstruct position + normal from depth ----------
  vec3 P = worldPos(vUv, d);
  vec3 Pr = worldPos(vUv + vec2(px.x, 0.0), texture2D(tDepth, vUv + vec2(px.x, 0.0)).r);
  vec3 Pl = worldPos(vUv - vec2(px.x, 0.0), texture2D(tDepth, vUv - vec2(px.x, 0.0)).r);
  vec3 Pu = worldPos(vUv + vec2(0.0, px.y), texture2D(tDepth, vUv + vec2(0.0, px.y)).r);
  vec3 Pd = worldPos(vUv - vec2(0.0, px.y), texture2D(tDepth, vUv - vec2(0.0, px.y)).r);
  vec3 dx = length(Pr - P) < length(P - Pl) ? Pr - P : P - Pl;
  vec3 dy = length(Pu - P) < length(P - Pd) ? Pu - P : P - Pd;
  vec3 N = normalize(cross(dx, dy));
  if(dot(N, V) > 0.0) N = -N;
  float dist = length(P - uCamPos);
  vec3 ro = P + N * (0.015 + dist * 0.002);

  // ---------- ray-traced reflections ----------
  bool isGround = N.y > 0.85 && P.y < 0.08;
  float wet = isGround ? uWetGround : uWetOther * step(0.5, N.y) + uWetOther * 0.4;
  vec3 refl = vec3(0.0);
  if(wet > 0.01){
    vec3 R = reflect(V, N);
    // micro-roughness jitter, stronger away from puddles
    vec3 j = cosineDir(N, vec2(noise, noise2));
    R = normalize(mix(R, j, isGround ? 0.035 : 0.12));
    Hit h = trace(ro, R, 80.0);
    vec3 rc;
    if(h.t < 80.0){
      vec3 hp = ro + R * h.t;
      rc = shade(hp, h.n, h.alb, h.emi, R);
      rc = mix(uFogColor, rc, exp(-h.t * uFogDensity));
    } else {
      rc = sky(R);
    }
    float cosT = clamp(dot(-V, N), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - cosT, 5.0);
    refl = rc * F * wet * 1.6;
  }

  // ---------- ray-traced AO + emissive bounce (1 bounce GI from neon/emissive) ----------
  float occ = 0.0;
  vec3 gi = vec3(0.0);
  for(int k = 0; k < 2; k++){
    vec2 u = vec2(fract(noise + float(k) * 0.618034), fract(noise2 + float(k) * 0.414214));
    vec3 dir = cosineDir(N, u);
    Hit h = trace(ro, dir, 10.0);
    if(h.t < 1.6) occ += 1.0 - h.t / 1.6;
    if(h.t < 10.0){
      gi += h.emi / (1.0 + h.t * h.t * 0.25);
      // light bounced off nearby lit surfaces (cheap: sun + ambient only)
      gi += h.alb * uSunColor * max(dot(h.n, -uSunDir), 0.0) * 0.15 / (1.0 + h.t);
    }
  }
  float ao = 1.0 - occ * 0.5 * 0.85;
  gi *= 0.5 * uGIStrength;
  gl_FragColor = vec4(refl + gi * 0.6 + vol, ao);
}`;

const COMPOSITE_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tRT;
uniform sampler2D tDepth;
uniform vec2 uRTRes;
uniform float uEnabled;
uniform float uNear;
uniform float uFar;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
void main(){
  vec4 sc = texture2D(tScene, vUv);
  if(uEnabled < 0.5){ gl_FragColor = sc; return; }
  float d0 = texture2D(tDepth, vUv).r;
  float z0 = lin(d0);
  vec4 acc = vec4(0.0); float wsum = 0.0;
  vec2 tp = 1.0 / uRTRes;
  for(int y = -2; y <= 2; y++) for(int x = -2; x <= 2; x++){
    vec2 o = vec2(float(x), float(y)) * tp;
    vec4 r = texture2D(tRT, vUv + o);
    float zd = lin(texture2D(tDepth, vUv + o).r);
    float w = exp(-abs(zd - z0) / (0.04 * z0 + 0.02)) * exp(-float(x * x + y * y) * 0.18);
    acc += r * w; wsum += w;
  }
  acc /= max(wsum, 1e-4);
  vec4 c = texture2D(tRT, vUv);
  acc = wsum < 0.05 ? c : acc;
  float ao = d0 < 0.06 || d0 >= 0.9999 ? 1.0 : acc.a;
  gl_FragColor = vec4(sc.rgb * ao + acc.rgb, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform float uTime;
uniform float uExposure;
uniform float uDamage;
uniform float uGlitch;
uniform float uLowHealth;
uniform float uSpeed;
uniform float uKick;
uniform vec3 uKickCol;
uniform float uSat;
uniform vec3 uLift;
float h1(float n){ return fract(sin(n) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = I * c; c = RRTAndODTFit(c); c = O * c; return clamp(c, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, step(0.0031308, c)); }
void main(){
  vec2 uv = vUv;
  // glitch slices
  float g = uGlitch + uDamage * 0.6;
  if(g > 0.01){
    float row = floor(uv.y * 48.0);
    float r = h1(row + floor(uTime * 24.0));
    if(r < g * 0.35) uv.x += (h1(row * 7.1 + uTime) - 0.5) * 0.08 * g;
  }
  vec2 cc = uv - 0.5;
  // speed: slight radial zoom-blur at the edges; kill punch: aberration spike
  uv -= cc * uKick * 0.012;
  float ab = 0.0015 + dot(cc, cc) * (0.006 + uSpeed * 0.02) + g * 0.012 + uKick * 0.01;
  vec3 col;
  col.r = texture2D(tDiffuse, uv + cc * ab * 2.0).r;
  col.g = texture2D(tDiffuse, uv).g;
  col.b = texture2D(tDiffuse, uv - cc * ab * 2.0).b;
  col *= uExposure;
  col = aces(col);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col += uLift * (1.0 - l);
  // damage + low health tint
  float vig = smoothstep(0.85, 0.2, length(cc * vec2(1.1, 1.0)));
  col *= mix(0.55, 1.0, vig);
  float pulse = 0.5 + 0.5 * sin(uTime * 5.0);
  col = mix(col, vec3(1.0, 0.13, 0.05), (1.0 - vig) * (uDamage * 0.8 + uLowHealth * 0.35 * pulse));
  // speed lines: thin radial streaks at the screen edges
  if(uSpeed > 0.01){
    float ang = atan(cc.y, cc.x);
    float id = floor(ang * 72.0 / 6.2831853);
    float on = step(0.82, h1(id * 3.7 + floor(uTime * 18.0)));
    float rad = length(cc * vec2(1.6, 1.0));
    float streak = on * smoothstep(0.32, 0.75, rad) * (1.0 - abs(fract(ang * 72.0 / 6.2831853) - 0.5) * 2.0);
    col += vec3(0.85, 0.95, 1.0) * streak * uSpeed * 0.32;
  }
  // kill punch: brief flash toward the kill colour at the edges
  col = mix(col, uKickCol, uKick * 0.18 * (1.0 - vig * 0.7));
  // grain + scanline
  float n = h2(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5;
  col += n * 0.022;
  col *= 0.985 + 0.015 * sin(gl_FragCoord.y * 3.14159);
  col = toSRGB(clamp(col, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export class Pipeline {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.autoClear = true;
    this.renderer = r;
    this.rtEnabled = false;
    this.scale = 1;
    this.frame = 0;

    const depthTexture = new THREE.DepthTexture(4, 4);
    depthTexture.type = THREE.UnsignedIntType;
    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture });
    this.rtRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.compRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });

    this.boxData = new Float32Array(MAX_BOXES * 3 * 4);
    this.boxTex = new THREE.DataTexture(this.boxData, MAX_BOXES * 3, 1, THREE.RGBAFormat, THREE.FloatType);
    this.boxTex.needsUpdate = true;
    this.sphereData = new Float32Array(MAX_SPHERES * 2 * 4);
    this.sphereTex = new THREE.DataTexture(this.sphereData, MAX_SPHERES * 2, 1, THREE.RGBAFormat, THREE.FloatType);
    this.sphereTex.needsUpdate = true;

    const lp = [], lc = [];
    for (let i = 0; i < MAX_RT_LIGHTS; i++) { lp.push(new THREE.Vector4()); lc.push(new THREE.Vector4()); }

    this.rtMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT,
      fragmentShader: RT_FRAG,
      uniforms: {
        tDepth: { value: depthTexture },
        tBoxes: { value: this.boxTex },
        tSpheres: { value: this.sphereTex },
        uBoxCount: { value: 0 },
        uSphereCount: { value: 0 },
        uProjInv: { value: new THREE.Matrix4() },
        uViewInv: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uFullRes: { value: new THREE.Vector2(1, 1) },
        uFrame: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0, -1, 0) },
        uSunColor: { value: new THREE.Color() },
        uAmbient: { value: new THREE.Color() },
        uSkyTop: { value: new THREE.Color() },
        uSkyHorizon: { value: new THREE.Color() },
        uGroundAlbedo: { value: new THREE.Color() },
        uWetGround: { value: 0.5 },
        uWetOther: { value: 0.1 },
        uLightPos: { value: lp },
        uLightCol: { value: lc },
        uLightCount: { value: 0 },
        uFlashPos: { value: new THREE.Vector3() },
        uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashCol: { value: new THREE.Vector4() },
        uFogColor: { value: new THREE.Color() },
        uFogDensity: { value: 0.02 },
        uVolDensity: { value: 1 },
        uGIStrength: { value: 1 },
      },
      depthTest: false, depthWrite: false,
    });
    this.compMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: this.sceneRT.texture },
        tRT: { value: this.rtRT.texture },
        tDepth: { value: depthTexture },
        uRTRes: { value: new THREE.Vector2(1, 1) },
        uEnabled: { value: 0 },
        uNear: { value: 0.05 },
        uFar: { value: 400 },
      },
      depthTest: false, depthWrite: false,
    });
    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT,
      fragmentShader: FINAL_FRAG,
      uniforms: {
        tDiffuse: { value: this.compRT.texture },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uExposure: { value: 1 },
        uDamage: { value: 0 },
        uGlitch: { value: 0 },
        uLowHealth: { value: 0 },
        uSpeed: { value: 0 },
        uKick: { value: 0 },
        uKickCol: { value: new THREE.Color(1, 1, 1) },
        uSat: { value: 1.15 },
        uLift: { value: new THREE.Color(0, 0, 0) },
      },
      depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.rtMat);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.5, 1.25);
    this.resize();
  }

  get u() { return this.rtMat.uniforms; }

  setScale(s) { this.scale = s; this.resize(); }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * dpr)), H = Math.max(2, Math.floor(h * dpr));
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.sceneRT.setSize(W, H);
    this.compRT.setSize(W, H);
    const rw = Math.max(2, Math.floor(W / 2)), rh = Math.max(2, Math.floor(H / 2));
    this.rtRT.setSize(rw, rh);
    this.u.uFullRes.value.set(W, H);
    this.compMat.uniforms.uRTRes.value.set(rw, rh);
    this.finalMat.uniforms.uRes.value.set(W, H);
    this.bloom.setSize(W, H);
  }

  // proxies: [{min:[x,y,z], max:[x,y,z], color:THREE.Color(linear), emissive:number, refl:number}]
  // Big maps have more proxy boxes than the shader takes: keep them all and stream the nearest ones.
  setBoxes(proxies) {
    this.allBoxes = proxies;
    this.boxFrom = null;
    this.updateBoxes(null, true);
  }

  updateBoxes(cam, force = false) {
    const all = this.allBoxes;
    if (!all) return;
    if (!force && cam && this.boxFrom && this.boxFrom.distanceToSquared(cam) < 9) return;
    let list = all;
    if (all.length > MAX_BOXES && cam) {
      // distance from the camera to each box surface, with big boxes favoured
      const sc = this._sc || (this._sc = []);
      sc.length = 0;
      for (let i = 0; i < all.length; i++) {
        const p = all[i];
        const dx = Math.max(p.min[0] - cam.x, 0, cam.x - p.max[0]);
        const dy = Math.max(p.min[1] - cam.y, 0, cam.y - p.max[1]);
        const dz = Math.max(p.min[2] - cam.z, 0, cam.z - p.max[2]);
        const size = (p.max[0] - p.min[0]) + (p.max[1] - p.min[1]) + (p.max[2] - p.min[2]);
        sc.push({ p, k: Math.hypot(dx, dy, dz) - Math.min(20, size * 0.4) - (p.emissive ? 4 : 0) });
      }
      sc.sort((a, b) => a.k - b.k);
      list = sc.slice(0, MAX_BOXES).map((e) => e.p);
    } else if (all.length > MAX_BOXES) list = all.slice(0, MAX_BOXES);
    if (cam) (this.boxFrom || (this.boxFrom = cam.clone())).copy(cam);
    const n = list.length;
    const d = this.boxData;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      const o = i * 12;
      d[o] = p.min[0]; d[o + 1] = p.min[1]; d[o + 2] = p.min[2]; d[o + 3] = p.refl || 0;
      d[o + 4] = p.max[0]; d[o + 5] = p.max[1]; d[o + 6] = p.max[2]; d[o + 7] = p.emissive || 0;
      d[o + 8] = p.color.r; d[o + 9] = p.color.g; d[o + 10] = p.color.b; d[o + 11] = 0;
    }
    this.boxTex.needsUpdate = true;
    this.u.uBoxCount.value = n;
  }

  // spheres: Float32 data written by caller via writeSphere
  beginSpheres() { this._sc = 0; }
  writeSphere(x, y, z, r, color, emissive) {
    if (this._sc >= MAX_SPHERES) return;
    const o = this._sc * 8, d = this.sphereData;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = r;
    d[o + 4] = color.r; d[o + 5] = color.g; d[o + 6] = color.b; d[o + 7] = emissive;
    this._sc++;
  }
  endSpheres() { this.u.uSphereCount.value = this._sc; this.sphereTex.needsUpdate = true; }

  render(scene, camera, dt, t) {
    const r = this.renderer;
    this.frame++;
    // 1. scene
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);

    // 2. hybrid ray tracing
    if (this.rtEnabled) {
      const u = this.u;
      u.uProjInv.value.copy(camera.projectionMatrixInverse);
      u.uViewInv.value.copy(camera.matrixWorld);
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      u.uFrame.value = this.frame % 64;
      this.quad.material = this.rtMat;
      r.setRenderTarget(this.rtRT);
      this.quad.render(r);
    }
    // 3. composite
    this.compMat.uniforms.uEnabled.value = this.rtEnabled ? 1 : 0;
    this.compMat.uniforms.uNear.value = camera.near;
    this.compMat.uniforms.uFar.value = camera.far;
    this.quad.material = this.compMat;
    r.setRenderTarget(this.compRT);
    this.quad.render(r);
    // 4. bloom (blends onto compRT)
    this.bloom.render(r, null, this.compRT, dt, false);
    // 5. final grade to screen
    this.finalMat.uniforms.uTime.value = t;
    this.quad.material = this.finalMat;
    r.setRenderTarget(null);
    this.quad.render(r);
  }
}
