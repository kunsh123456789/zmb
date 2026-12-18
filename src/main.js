// NULL//WAVE: keyboard-only first-person zombie wave survival.
import * as THREE from 'three';
import { Pipeline, MAX_RT_LIGHTS } from './renderer.js';
import { setMaxAniso } from './textures.js';
import { buildOutpost } from './maps/outpost.js';
import { buildCity } from './maps/city.js';
import { buildStation } from './maps/station.js';
import { buildPlant } from './maps/plant.js';
import { buildProving } from './maps/proving.js';
import { buildTrial } from './maps/trial.js';
import { rationTex } from './textures.js';
import { World } from './world.js';
import { Effects } from './effects.js';
import { Player } from './player.js';
import { Arsenal } from './weapons.js';
import { ZombieManager } from './zombies.js';
import { Sound } from './audio.js';
import { UI, ListNav } from './ui.js';
import { keys, takePresses, onAnyKey } from './input.js';
import { MAPS, UPGRADES, WEAPONS, DEFAULT_SETTINGS, waveRoster, upgradeCost } from './config.js';
import { CHAPTERS, printName } from './story.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
};

const savedSettings = store.get('nullwave.settings', {});
if (!(savedSettings.v >= 2)) { delete savedSettings.look; savedSettings.v = 2; } // mouse look is the default from v2
const settings = { ...DEFAULT_SETTINGS, ...savedSettings };
const ui = new UI();
const sound = new Sound();
sound.volume = settings.volume;
sound.musicOn = settings.music;

const pipe = new Pipeline($('gl'));
setMaxAniso(Math.min(8, pipe.renderer.capabilities.getMaxAnisotropy()));
pipe.setScale(settings.scale);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 400);
scene.add(camera);
const fx = new Effects(scene);
const player = new Player(camera, scene);
const arsenal = new Arsenal(camera, fx, sound);
const zombies = new ZombieManager(scene, fx, sound);
const rain = fx.makeRain();
fx.makeDust();

const BUILDERS = { outpost: buildOutpost, city: buildCity, station: buildStation, plant: buildPlant, proving: buildProving, trial: buildTrial };
const mapCache = {};
let map = null, world = null;
let mapIndex = Math.max(0, MAPS.findIndex((m) => m.id === store.get('nullwave.map', 'outpost')));

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  pipe.resize();
  fx.setPixelScale(pipe.H, camera.fov);
}
window.addEventListener('resize', onResize);

// ---------------------------------------------------------------- maps
function loadMap(id) {
  if (map) scene.remove(map.builder.root);
  if (!mapCache[id]) {
    const m = BUILDERS[id](pipe.renderer);
    mapCache[id] = { map: m, world: new World(m) };
  }
  ({ map, world } = mapCache[id]);
  scene.add(map.builder.root);
  scene.fog = new THREE.FogExp2(map.fog.color, map.fog.density);
  scene.environment = map.env;
  scene.environmentIntensity = map.envIntensity;
  pipe.setBoxes(map.builder.proxies);
  const u = pipe.u;
  u.uSunDir.value.copy(map.sunDir);
  u.uSunColor.value.copy(map.sun.color).multiplyScalar(map.sun.intensity / Math.PI);
  u.uAmbient.value.copy(map.ambient);
  u.uSkyTop.value.set(map.sky.top);
  u.uSkyHorizon.value.set(map.sky.horizon);
  u.uGroundAlbedo.value.copy(map.groundAlbedo);
  u.uWetGround.value = map.wetGround;
  u.uWetOther.value = map.wetOther;
  u.uFogColor.value.set(map.fog.color);
  u.uFogDensity.value = map.fog.density;
  u.uVolDensity.value = map.rain ? 1.3 : 0.8;
  u.uGIStrength.value = 1;
  rain.visible = map.rain;
  rain.material.uniforms.uBase.value.set(map.id === 'city' ? 0x1a1b26 : 0x1b2330).multiplyScalar(1.2);
  fx.dust.visible = map.dust;
  const fu = pipe.finalMat.uniforms;
  fu.uExposure.value = map.grade.exposure;
  fu.uSat.value = map.grade.sat;
  fu.uLift.value.setRGB(...map.grade.lift);
  map.onLightning = () => {
    sound.thunder(0.3 + Math.random() * 1.2);
    lightning = 1;
  };
  sound.setAmbience(map.ambience);
  player.pads = map.pads || null;
  player.boosts = map.boosts || null;
  player.belts = map.belts || null;
  applyGraphics();
}

let lightning = 0;

function applyGraphics() {
  const rt = settings.graphics === 'rt';
  pipe.rtEnabled = rt;
  if (map) {
    map.setRT(rt);
    const sz = rt ? 4096 : 2048;
    if (map.sun.shadow.mapSize.x !== sz) {
      map.sun.shadow.mapSize.set(sz, sz);
      if (map.sun.shadow.map) { map.sun.shadow.map.dispose(); map.sun.shadow.map = null; }
    }
  }
  const fs = rt ? 2048 : 1024;
  if (player.flash.shadow.mapSize.x !== fs) {
    player.flash.shadow.mapSize.set(fs, fs);
    if (player.flash.shadow.map) { player.flash.shadow.map.dispose(); player.flash.shadow.map = null; }
  }
  pipe.bloom.strength = rt ? 0.95 : 0.85;
  ui.setGfx(settings.graphics);
}

function saveSettings() { store.set('nullwave.settings', settings); }

// ---------------------------------------------------------------- ration pickups
const pickups = [];
const packGeo = new THREE.BoxGeometry(0.28, 0.42, 0.12);
let packMat = null;
function dropRation(pos) {
  if (!packMat) packMat = new THREE.MeshStandardMaterial({ map: rationTex(), emissive: 0xff1f7a, emissiveIntensity: 0.5, roughness: 0.3 });
  const m = new THREE.Mesh(packGeo, packMat);
  m.position.set(pos.x, 0.6, pos.z);
  m.castShadow = true;
  scene.add(m);
  pickups.push({ m, t: 0 });
  fx.burst(m.position, 16, [4, 0.3, 1.4], { speed: 2, up: 2, size: 0.04, life: 0.6 });
}
function clearPickups() { for (const p of pickups) scene.remove(p.m); pickups.length = 0; }
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.m.rotation.y += dt * 2;
    p.m.position.y = 0.6 + Math.sin(p.t * 3) * 0.1;
    p.m.visible = p.t < 20 || Math.floor(p.t * 8) % 2 === 0;
    const near = Math.hypot(p.m.position.x - player.pos.x, p.m.position.z - player.pos.z) < 1.3;
    if (p.t > 26 || (near && player.hp < player.maxHp)) {
      if (p.t <= 26) {
        const heal = Math.min(30, player.maxHp - player.hp);
        player.hp += heal;
        sound.buy();
        ui.notice(`Ration consumed // +${Math.round(heal)} integrity`);
        fx.burst(p.m.position, 30, [4, 0.3, 1.4], { speed: 3, size: 0.05, life: 0.5 });
      }
      scene.remove(p.m);
      pickups.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- game state
let state = 'boot';
let returnTo = 'menu';
const G = {
  mode: 'waves', wave: 0, credits: 0, kills: 0, heads: 0, earned: 0,
  spawnQ: [], roster: null, spawnT: 0, phase: 'combat', interT: 0, levels: {}, flowT: 0, bonus: 0, startDelay: 0,
  chain: 0, chainAt: -99, bestChain: 0,
};
let dmgFlash = 0;
let hitstop = 0, kick = 0;
const kickCol = new THREE.Color(1, 1, 1);
let deathT = 0;

const menuNav = new ListNav($('menu-items'), (li) => menuAction(li.dataset.act));
const pauseNav = new ListNav($('pause-items'), (li) => pauseAction(li.dataset.act));
const overNav = new ListNav($('over-items'), (li) => overAction(li.dataset.act));
const shopNav = new ListNav($('shop-items'), (li) => shopBuy(li.dataset.u));
// click the arrows to step a value down/up; click anywhere else on the row to step it up (wrapping round)
const setNav = new ListNav($('settings-items'), (li, e) => changeSetting(e && e.target.closest('.dec') ? -1 : 1, !(e && e.target.closest('.inc'))));
$('maps').addEventListener('click', (e) => {
  const c = e.target.closest('.map');
  if (c) { selectMap([...$('maps').children].indexOf(c)); }
});

function selectMap(i) {
  mapIndex = (i + MAPS.length) % MAPS.length;
  ui.setMapSel(mapIndex);
  store.set('nullwave.map', MAPS[mapIndex].id);
  sound.blip();
  if (!mapCache[MAPS[mapIndex].id]) {
    ui.setBoot(`Compiling ${MAPS[mapIndex].name}…`, 0.6);
    ui.show('boot', true);
    setTimeout(() => { loadMap(MAPS[mapIndex].id); ui.show('boot', false); }, 30);
  } else loadMap(MAPS[mapIndex].id);
}

function toMenu() {
  state = 'menu';
  if (map && map.id !== MAPS[mapIndex].id) loadMap(MAPS[mapIndex].id);
  G.mode = 'waves';
  testHud(false);
  S.active = false; S.cur = null; S.cine = null; S.term = null; S.outro = false;
  resetStoryWorld();
  ui.setStoryHud(false);
  $('story-val').textContent = S.done ? 'Complete' : S.unlocked > 0 ? `Chapter ${CHAPTERS[S.unlocked].num}` : 'New';
  releaseMouse();
  zombies.clear();
  clearPickups();
  fx.clear();
  ui.only('menu');
  menuNav.set(0);
  ui.setMapSel(mapIndex);
  ui.setBest(store.get('nullwave.best', null));
  if (map && map.setAlarm) map.setAlarm(false);
  player.flashOn = false;
  arsenal.root.visible = false;
}

function menuAction(act) {
  sound.blip(true);
  if (act === 'story') openStory();
  else if (act === 'start') startRun();
  else if (act === 'test') startTest();
  else if (act === 'gfx') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); saveSettings(); }
  else if (act === 'settings') openSettings('menu');
  else if (act === 'controls') { returnTo = state; state = 'controls'; ui.show('controls', true); }
}

function pauseAction(act) {
  sound.blip(true);
  if (act === 'resume') resume();
  else if (act === 'gfx') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); saveSettings(); }
  else if (act === 'settings') openSettings('paused');
  else if (act === 'controls') { returnTo = 'paused'; state = 'controls'; ui.show('pause', false); ui.show('controls', true); }
  else if (act === 'quit') toMenu();
}

function overAction(act) {
  sound.blip(true);
  if (act === 'retry') { if (G.mode === 'test') startTest(); else if (G.mode === 'story') storyRespawn(); else startRun(); }
  else toMenu();
}

// ---------------------------------------------------------------- settings
const SCALES = [0.5, 0.75, 1];
function settingRows() {
  return [
    { k: 'graphics', label: 'Graphics', value: settings.graphics === 'rt' ? 'Ray traced' : 'Standard' },
    { k: 'scale', label: 'Render scale', value: `${Math.round(settings.scale * 100)}%` },
    { k: 'look', label: 'Look with', value: settings.look === 'mouse' ? 'Mouse / touchpad' : 'Arrow keys' },
    { k: 'sens', label: 'Arrow look speed', value: settings.sens.toFixed(1) },
    { k: 'mouseSens', label: 'Mouse sensitivity', value: settings.mouseSens.toFixed(1) },
    { k: 'invertY', label: 'Invert mouse Y', value: settings.invertY ? 'On' : 'Off' },
    { k: 'speedo', label: 'Speedometer', value: settings.speedo ? 'On' : 'Off' },
    { k: 'aimAssist', label: 'Aim assist', value: settings.aimAssist ? 'On' : 'Off' },
    { k: 'volume', label: 'Volume', value: `${Math.round(settings.volume * 100)}` },
    { k: 'music', label: 'Music', value: settings.music ? 'On' : 'Off' },
  ];
}
function openSettings(from) {
  returnTo = from;
  state = 'settings';
  ui.renderSettings(settingRows());
  setNav.set(0);
  if (from === 'paused') ui.show('pause', false); // the pause sheet would otherwise sit on top of it
  ui.show('settings', true);
}
function changeSetting(d, wrap = false) {
  const k = settingRows()[setNav.i].k;
  if (k === 'graphics') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); }
  else if (k === 'scale') { const i = SCALES.indexOf(settings.scale); const j = (i < 0 ? 2 : i) + d; settings.scale = SCALES[wrap ? (j + 3) % 3 : Math.max(0, Math.min(2, j))]; pipe.setScale(settings.scale); onResize(); }
  else if (k === 'sens') settings.sens = stepVal(settings.sens, d * 0.1, 0.4, 2.5, wrap);
  else if (k === 'look') { settings.look = settings.look === 'mouse' ? 'keys' : 'mouse'; if (settings.look === 'keys') releaseMouse(); }
  else if (k === 'mouseSens') settings.mouseSens = stepVal(settings.mouseSens, d * 0.1, 0.2, 4, wrap);
  else if (k === 'invertY') settings.invertY = !settings.invertY;
  else if (k === 'speedo') settings.speedo = !settings.speedo;
  else if (k === 'aimAssist') settings.aimAssist = !settings.aimAssist;
  else if (k === 'volume') { settings.volume = stepVal(settings.volume, d * 0.1, 0, 1, wrap); sound.setVolume(settings.volume); }
  else if (k === 'music') { settings.music = !settings.music; sound.musicOn = settings.music; }
  sound.blip();
  saveSettings();
  const i = setNav.i;
  ui.renderSettings(settingRows());
  setNav.set(i);
}
// Step a value by d within [lo, hi]; with wrap, stepping past the top goes back to the bottom.
function stepVal(v, d, lo, hi, wrap) {
  let n = Math.round((v + d) * 10) / 10;
  if (wrap && n > hi + 1e-6) n = lo;
  return Math.round(Math.max(lo, Math.min(hi, n)) * 10) / 10;
}
function closeOverlay() {
  ui.show('settings', false);
  ui.show('controls', false);
  state = returnTo;
  if (state === 'paused') { ui.show('pause', true); pauseNav.set(pauseNav.i); }
}

// ---------------------------------------------------------------- run / waves
function startRun() {
  if (map.id !== MAPS[mapIndex].id) loadMap(MAPS[mapIndex].id);
  G.mode = 'waves';
  testHud(false);
  ui.setStoryHud(false);
  zombies.clear();
  clearPickups();
  fx.clear();
  player.reset(map.playerStart, map.playerYaw);
  arsenal.reset();
  arsenal.root.visible = true;
  player.flashOn = true;
  Object.assign(G, { wave: 0, credits: 0, kills: 0, heads: 0, earned: 0, levels: {}, spawnQ: [], phase: 'combat', chain: 0, bestChain: 0 });
  world.updateFlow(player.pos.x, player.pos.z);
  ui.only('hud');
  state = 'playing';
  grabMouse();
  nextWave();
}

function nextWave() {
  G.wave++;
  G.roster = waveRoster(G.wave);
  G.spawnQ = G.roster.list.slice();
  G.spawnT = 2.2;
  G.phase = 'combat';
  ui.only('hud');
  state = 'playing';
  grabMouse();
  const boss = G.wave % 5 === 0;
  ui.banner(`Wave ${String(G.wave).padStart(2, '0')}`, boss ? 'Heavy signatures detected. Brutes inbound.' : `${G.spawnQ.length} hostiles inbound`, boss);
  sound.waveStart();
  if (map.setAlarm) map.setAlarm(true);
}

// Spawn out of sight, 16-40 m away, at a point husks can walk from.
function pickSpawn() {
  const pts = world.spawnPts || world.buildSpawnPoints(map.playerStart.x, map.playerStart.z);
  camera.getWorldDirection(_fwd);
  let best = null, bestS = -1e9;
  for (let k = 0; k < 24; k++) {
    const s = pts[Math.floor(Math.random() * pts.length)];
    const dx = s.x - player.pos.x, dz = s.z - player.pos.z, d = Math.hypot(dx, dz);
    const facing = (dx * _fwd.x + dz * _fwd.z) / (d || 1);
    const score = -Math.abs(d - 26) * 0.15 - Math.max(0, facing - 0.35) * 6 + (d > 14 ? 0 : -20) + Math.random();
    if (score > bestS) { bestS = score; best = s; }
  }
  const s = (best || map.spawns[0]).clone();
  s.x += (Math.random() - 0.5) * 1.5; s.z += (Math.random() - 0.5) * 1.5;
  return s;
}

// The sun's shadow map covers a 90 m box that follows the player (snapped to texels so edges don't swim).
const _sunT = new THREE.Vector3();
function followSun() {
  const sun = map.sun;
  if (!sun || !sun.castShadow || map.half <= 40) return;
  const c = sun.shadow.camera;
  const texel = (c.right - c.left) / sun.shadow.mapSize.x;
  _sunT.set(Math.round(player.pos.x / texel) * texel, 0, Math.round(player.pos.z / texel) * texel);
  sun.target.position.copy(_sunT);
  sun.position.copy(_sunT).addScaledVector(map.sunDir, -80);
  sun.target.updateMatrixWorld();
}

function waveCleared() {
  G.phase = 'cleared';
  G.bonus = 150 + G.wave * 60;
  G.credits += G.bonus; G.earned += G.bonus;
  G.interT = 2.6;
  ui.banner('Wave cleared', `+${G.bonus} credits`, true, 2.4);
  sound.waveClear();
  if (map.setAlarm) map.setAlarm(false);
}

let spaceGuard = 0; // Space is also jump: ignore it briefly when an overlay pops up mid-fight
function openShop() {
  state = 'shop';
  spaceGuard = performance.now() + 700;
  releaseMouse();
  arsenal.refill();
  ui.renderShop({ ...G, hp: player.hp, maxHp: player.maxHp }, G.levels, arsenal.owned, G.mode === 'story' ? storyShopText() : null);
  ui.show('shop', true);
  shopNav.set(shopNav.i || 0);
}

function shopBuy(id) {
  if (id === 'deploy') { ui.show('shop', false); sound.blip(true); if (G.mode === 'story') beginChapter(S.next); else nextWave(); return; }
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return;
  const lvl = G.levels[id] || 0;
  const cost = upgradeCost(u, lvl);
  const owned = u.kind === 'weapon' && arsenal.owned[u.weapon];
  if (owned || lvl >= u.max || G.credits < cost || (id === 'heal' && player.hp >= player.maxHp)) { sound.deny(); return; }
  G.credits -= cost;
  G.levels[id] = lvl + 1;
  const L = G.levels[id];
  if (u.kind === 'weapon') {
    arsenal.unlock(u.weapon);
    const slot = WEAPONS.filter((w) => arsenal.owned[w.id]).findIndex((w) => w.id === u.weapon) + 1;
    ui.notice(`${u.name} equipped. Press ${slot} or Q/E to switch`);
  }
  else if (['dmg', 'rof', 'mag', 'reload'].includes(id)) { arsenal.levels[id] = L; if (id === 'mag') arsenal.refill(); }
  else if (id === 'hp') { player.maxHp += 25; player.hp += 25; }
  else if (id === 'armor') player.armor = 0.1 * L;
  else if (id === 'speed') player.speedMul = 1 + 0.08 * L;
  else if (id === 'heal') player.hp = player.maxHp;
  sound.buy();
  const i = shopNav.i;
  ui.renderShop({ ...G, hp: player.hp, maxHp: player.maxHp }, G.levels, arsenal.owned, G.mode === 'story' ? storyShopText() : null);
  shopNav.set(i);
}

function gameOver() {
  state = 'over';
  spaceGuard = performance.now() + 700;
  releaseMouse();
  deathT = 0;
  sound.gameOver();
  if (map.setAlarm) map.setAlarm(false);
  if (G.mode === 'story') {
    S.active = false;
    ui.clearRadio();
    ui.objMarker(false);
    ui.overText(`Shell 26-${printTag()} lost`, 'REPRINT<span>/</span>ING', 'Reprint at checkpoint');
    ui.stats(G, [['Chapter', chapter().num], ['Next print', `26-${printName(S.prints + 1)}`], ['Kills', G.kills], ['Best chain', G.bestChain]]);
  } else {
    ui.overText('Signal lost', 'DEAD<span>/</span>RISING', G.mode === 'test' ? 'Restart' : 'Redeploy');
    const best = store.get('nullwave.best', null);
    if (G.mode === 'waves' && (!best || G.wave > best.wave || (G.wave === best.wave && G.kills > best.kills))) {
      store.set('nullwave.best', { wave: G.wave, kills: G.kills, map: MAPS[mapIndex].name });
    }
    ui.stats(G);
  }
  setTimeout(() => { if (state === 'over') { ui.show('over', true); overNav.set(0); } }, 1400);
}

function pause() { state = 'paused'; releaseMouse(); ui.show('pause', true); pauseNav.set(0); }
function resume() { ui.show('pause', false); state = 'playing'; grabMouse(); }

zombies.onKill = (z, head) => {
  if (player.dashCharges < 2) player.dashRefill += 0.55; // kills feed the dash
  // run and gun: kills in quick succession chain, every kill patches you up (more up close, on the
  // move, or in a long chain) and a chain pays more credits
  G.chain = t - G.chainAt < 3 ? G.chain + 1 : 1;
  G.chainAt = t;
  G.bestChain = Math.max(G.bestChain, G.chain);
  const near = Math.hypot(z.pos.x - player.pos.x, z.pos.z - player.pos.z) < 5;
  const moving = player.speed > 9;
  let heal = 3 + (near ? 5 : 0) + (head ? 2 : 0) + (moving ? 3 : 0);
  if (G.chain >= 5) heal *= 1.5;
  heal = player.alive ? Math.min(heal, player.maxHp - player.hp) : 0;
  player.hp += heal;
  ui.chain(G.chain, Math.round(heal), moving ? 'On the run' : near ? 'Close kill' : head ? 'Headshot' : '');
  const r = Math.round((z.def.reward + (head ? 25 : 0)) * (1 + Math.min(G.chain - 1, 10) * 0.1));
  G.credits += r; G.earned += r; G.kills++;
  if (head) G.heads++;
  if (G.mode === 'story' && S.cur && S.cur.act === 'kill') S.cnt.kill = (S.cnt.kill || 0) + 1;
  if (Math.random() < (z.type === 'brute' ? 0.6 : 0.09)) dropRation(z.pos);
};
// kill feedback: brief hitstop, screen punch tinted with the ichor, camera shake on big ones
let lastStop = 0;
zombies.onImpact = ({ style, type, head, color }) => {
  const big = style === 'burst' || style === 'rail';
  const stop = type === 'brute' ? 0.11 : big ? 0.06 : head ? 0.045 : 0.03;
  if (t - lastStop > 0.12 || stop > 0.05) { hitstop = Math.max(hitstop, stop); lastStop = t; }
  kick = Math.min(1, kick + (big ? 0.9 : head ? 0.6 : 0.4));
  kickCol.setRGB(color[0], color[1], color[2]);
  if (big) player.shake = Math.min(1, player.shake + (type === 'brute' ? 0.5 : 0.25));
  if (big) player.fovKick = Math.max(player.fovKick, 3);
  if (style === 'burst') player.dashCharges = Math.min(2, player.dashCharges + 1);
};
zombies.onPlayerHit = (z, dmg, dir) => {
  if (state !== 'playing') return;
  player.damage((dmg || z.def.dmg) * (1 + Math.max(0, G.wave - 1) * 0.03), z.pos);
  if (dir) player.knock(dir.x * 13, 6, dir.z * 13); // a boss charge throws you
  if (G.mode === 'test') { player.hp = Math.max(1, player.hp); player.alive = true; testHurt = 0; }
  sound.hurt();
  dmgFlash = 1;
  const bearing = THREE.MathUtils.radToDeg(Math.atan2(z.pos.x - player.pos.x, -(z.pos.z - player.pos.z)));
  ui.hurt(bearing - heading());
  if (!player.alive) gameOver();
};
const shotCtx = {
  world: null, zombies, player, aimAssist: true,
  onHit: (z, killed, head) => ui.hitmarker(killed, head),
  // gunfire is loud: sleeping husks within earshot wake up
  onShot: () => { zombies.noise.x = player.pos.x; zombies.noise.z = player.pos.z; zombies.noise.t = 0.35; },
  hitTarget: (ro, rd, maxT, dmg) => hitTarget(ro, rd, maxT, dmg),
};

function heading() { return ((THREE.MathUtils.radToDeg(-player.yaw) % 360) + 360) % 360; }

// ---------------------------------------------------------------- input
function handlePresses() {
  for (const { code, repeat } of takePresses()) {
    if (code === 'KeyG' && !repeat && state !== 'settings') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); saveSettings(); ui.notice(settings.graphics === 'rt' ? 'Ray tracing on' : 'Ray tracing off'); continue; }
    if (state === 'menu') {
      if (code === 'ArrowLeft' || code === 'KeyA') selectMap(mapIndex - 1);
      else if (code === 'ArrowRight' || code === 'KeyD') selectMap(mapIndex + 1);
      else if (code === 'ArrowUp' || code === 'KeyW') { menuNav.move(-1); sound.blip(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { menuNav.move(1); sound.blip(); }
      else if ((code === 'Enter' || code === 'Space') && !repeat) menuAction(menuNav.current.dataset.act);
    } else if (state === 'story') {
      if (code === 'ArrowUp' || code === 'KeyW') { storyNav.move(-1); sound.blip(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { storyNav.move(1); sound.blip(); }
      else if ((code === 'Enter' || code === 'Space') && !repeat) storyPick(+storyNav.current.dataset.ch);
      else if ((code === 'Escape' || code === 'Backspace') && !repeat) { ui.show('story', false); state = 'menu'; sound.blip(); }
    } else if (state === 'cine') {
      if (repeat) continue;
      if (code === 'Escape') cineSkip();
      else if (code === 'Enter' || code === 'Space' || code === 'KeyE') cineNext();
    } else if (state === 'term') {
      if (repeat) continue;
      if (code === 'Escape' || code === 'Backspace') termNext(true);
      else if (code === 'Enter' || code === 'KeyE' || (code === 'Space' && performance.now() > spaceGuard)) termNext();
    } else if (state === 'settings') {
      if (code === 'ArrowUp' || code === 'KeyW') { setNav.move(-1); sound.blip(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { setNav.move(1); sound.blip(); }
      else if (code === 'ArrowLeft' || code === 'KeyA') changeSetting(-1);
      else if (code === 'ArrowRight' || code === 'KeyD' || code === 'Space') changeSetting(1);
      else if ((code === 'Escape' || code === 'Enter' || code === 'Backspace') && !repeat) closeOverlay();
    } else if (state === 'controls') {
      if (!repeat && ['Escape', 'Enter', 'Backspace', 'Space'].includes(code)) closeOverlay();
    } else if (state === 'playing') {
      if (repeat) continue;
      if (code === 'Escape' || code === 'KeyP') pause();
      else if (code === 'KeyR') arsenal.startReload();
      else if (code === 'KeyF') player.flashOn = !player.flashOn;
      else if (code === 'KeyZ') arsenal.cycle(1);
      else if (G.mode === 'test' && code === 'KeyH') testSpawn();
      else if (G.mode === 'test' && code === 'KeyK') { zombies.clear(); spawnDummies(); ui.notice('Field cleared'); }
      else if (G.mode === 'test' && code === 'KeyT') testReset();
      else if (/^(Digit|Numpad)[1-4]$/.test(code)) {
        // number keys pick from the weapons you own, in order (1 = first owned, 2 = second...)
        const ids = WEAPONS.filter((w) => arsenal.owned[w.id]).map((w) => w.id);
        const id = ids[+code.slice(-1) - 1];
        if (id) arsenal.select(id); else ui.notice('Empty slot. Buy weapons between waves');
      }
    } else if (state === 'paused') {
      if (code === 'ArrowUp' || code === 'KeyW') { pauseNav.move(-1); sound.blip(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { pauseNav.move(1); sound.blip(); }
      else if ((code === 'Enter' || code === 'Space') && !repeat) pauseAction(pauseNav.current.dataset.act);
      else if ((code === 'Escape' || code === 'KeyP') && !repeat) resume();
    } else if (state === 'shop') {
      if (code === 'ArrowUp' || code === 'KeyW') { shopNav.move(-1); sound.blip(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { shopNav.move(1); sound.blip(); }
      else if ((code === 'Enter' || code === 'Space') && performance.now() > spaceGuard && !repeat) shopBuy(shopNav.current.dataset.u);
      else if (code === 'KeyN' && !repeat) shopBuy('deploy');
    } else if (state === 'over' && ui.isShown('over')) {
      if (code === 'ArrowUp' || code === 'KeyW') overNav.move(-1);
      else if (code === 'ArrowDown' || code === 'KeyS') overNav.move(1);
      else if ((code === 'Enter' || (code === 'Space' && performance.now() > spaceGuard)) && !repeat) overAction(overNav.current.dataset.act);
    }
  }
}

onAnyKey(() => sound.init());
window.addEventListener('pointerdown', () => { sound.init(); window.focus(); });

// ---------------------------------------------------------------- story
// SATIETY: chapters from story.js. Each step is a beat: reach, hold, clear, collect, destroy, boss,
// escape or a mid-chapter cutscene. A director trickles husks in (or surges), ambushes rise at set
// spots, sleepers stand at dispensers until disturbed. Radio lines run in the HUD, terminals and
// cutscenes take over the screen between beats.
const S = {
  ch: 0, step: -1, cur: null, active: false, holdT: 0, midI: 0, waveI: 0, trickleT: 0, clearQ: [], clearT: 0,
  cp: null, prints: 25, cnt: {}, lastYaw: 0, lastPos: new THREE.Vector3(), hooked: false, shots: 0,
  cine: null, term: null, next: 0, outroT: -1, inZone: false,
  pend: [], sleepers: [], got: new Set(), cores: [], targets: [], callT: 0, boss: null, bossT: 0, timer: 0,
  mark: null, markT: 0, purge: 0, purgeK: 0, sirenT: 0, logMeshes: [], packs: [], wp: 0,
  logs: new Set(store.get('nullwave.logs', [])),
  unlocked: store.get('nullwave.story', 0), done: store.get('nullwave.storyDone', false),
};
const storyNav = new ListNav($('story-items'), (li) => storyPick(+li.dataset.ch));
ui.onRadio = (who) => sound.radio(who);

// objective beacon: a lime light column, a ground ring sized to the zone, a spinning diamond
const beacon = new THREE.Group();
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 0.15), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 40, 12, 1, true), beamMat);
beam.position.y = 20;
const zoneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 2.6, 0.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const zone = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 72), zoneMat);
zone.rotation.x = -Math.PI / 2; zone.position.y = 0.07;
const zoneFill = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.8, 0.05), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
zoneFill.rotation.x = -Math.PI / 2; zoneFill.position.y = 0.06;
const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 3.2, 0.3), toneMapped: false }));
diamond.position.y = 1.6;
beacon.add(beam, zone, zoneFill, diamond);
beacon.visible = false;
scene.add(beacon);

// data cores (collect) and hidden logs: small glowing props with a thin column so you can spot them
const coreGeo = new THREE.OctahedronGeometry(0.26, 0);
const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.4, 0.4), toneMapped: false });
const shellGeo = new THREE.OctahedronGeometry(0.42, 0);
const shellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.3, 0.1), wireframe: true, toneMapped: false });
const colGeo = new THREE.CylinderGeometry(0.04, 0.04, 7, 6, 1, true).translate(0, 3.5, 0);
const coreColMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.8, 0.1), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const logColMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.15, 0.8), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const logHaloMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 1.1), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const haloGeo = new THREE.RingGeometry(0.42, 0.5, 32);

function chapter() { return CHAPTERS[S.ch]; }
function printTag() { return printName(S.prints); }
function applyLevels() {
  const L = (id) => G.levels[id] || 0;
  player.maxHp = 100 + 25 * L('hp'); player.hp = player.maxHp;
  player.armor = 0.1 * L('armor'); player.speedMul = 1 + 0.08 * L('speed');
}
function withBoot(id, msg, fn) {
  if (!mapCache[id]) {
    ui.setBoot(msg, 0.6);
    ui.show('boot', true);
    setTimeout(() => { fn(); ui.show('boot', false); }, 30);
  } else fn();
}

function openStory() {
  returnTo = 'menu';
  state = 'story';
  ui.renderStory(CHAPTERS, S.unlocked, S.done);
  ui.show('story', true);
  storyNav.set(Math.min(S.unlocked, CHAPTERS.length - 1));
}

// credits you start a chapter with when picking it from the select screen (what you'd have earned)
const CH_CREDITS = [0, 0, 1800, 3800, 6200, 8800];
function storyPick(k) {
  if (k > S.unlocked) { sound.deny(); ui.notice('Finish the chapter before it first'); return; }
  sound.blip(true);
  ui.show('story', false);
  // a fresh run state; starting past chapter 1 hands you requisition credits and opens the shop first
  G.mode = 'story';
  testHud(false);
  arsenal.reset();
  Object.assign(G, { wave: 1, credits: 0, kills: 0, heads: 0, earned: 0, levels: {}, spawnQ: [], phase: 'story', chain: 0, bestChain: 0 });
  S.prints = 25;
  S.fromCh = false;
  const credits = CH_CREDITS[k] || 0;
  if (credits > 0) {
    G.credits = credits;
    for (const w of CHAPTERS[k - 1].give) arsenal.owned[w] = true;
    S.ch = k - 1;
    S.next = k;
    openShop();
  } else beginChapter(k);
}

// everything a chapter leaves lying around: pending spawns, props, dispenser damage, the boss, the purge
function resetStoryWorld() {
  S.pend.length = 0; S.sleepers.length = 0; S.packs = [];
  S.targets = []; S.boss = null; S.bossT = 0; S.mark = null;
  S.purge = 0; setPurge(0);
  clearCores(); clearLogs();
  ui.bossBar(null); ui.timer(null);
  beacon.visible = false;
  if (map) for (const d of map.dispensers || []) { d.scr.visible = true; d.scrMat.color.setScalar(1.6); d.top.material.color.copy(d.topCol); }
}

function beginChapter(k) {
  S.ch = k; S.next = k;
  const ch = chapter();
  withBoot(ch.map, `Compiling ${ch.place}…`, () => {
    loadMap(ch.map);
    G.mode = 'story';
    G.phase = 'story';
    G.wave = ch.diff;
    zombies.clear(); clearPickups(); fx.clear();
    resetStoryWorld();
    player.reset(map.playerStart, map.playerYaw);
    applyLevels();
    for (const w of ch.give) if (!arsenal.owned[w]) { arsenal.owned[w] = true; }
    arsenal.refill();
    arsenal.select(ch.give[ch.give.length - 1]);
    arsenal.root.visible = false;
    player.flashOn = true;
    world.updateFlow(player.pos.x, player.pos.z);
    S.cp = [map.playerStart.x, map.playerStart.z];
    S.active = false; S.cur = null; S.outro = false;
    ui.clearRadio();
    makeLogs(ch);
    // the first step's sleepers are already standing there when the intro cuts to them
    const st0 = ch.steps[0];
    if (st0 && st0.sleepers) {
      for (const sl of st0.sleepers) spawnSleepers(sl);
      zombies.update(0.016, t, { pos: new THREE.Vector3(1e4, 0, 1e4), alive: false }, world, null); // strike the waiting pose
    }
    playCine(ch, ch.intro, () => {
      resumePlay();
      ui.banner(`Chapter ${ch.num}`, ch.title, k % 2 === 1, 3);
      sound.waveStart();
      const newGun = ch.give[ch.give.length - 1];
      if (k > 1 && newGun !== 'rifle') ui.notice(`${WEAPONS.find((w) => w.id === newGun).name} issued`, 3);
      S.active = true;
      S.trickleT = 5;
      storyStep(0, false, true);
    });
  });
}

function resumePlay() {
  ui.only('hud');
  ui.setStoryHud(true, printTag());
  state = 'playing';
  grabMouse();
  arsenal.root.visible = true;
}

function stepHead(i = S.step) { const ch = chapter(); return `${ch.num} // ${ch.title}  ·  ${i + 1}/${ch.steps.length}`; }
function stepLabel(st) {
  let n = 0, total = 0;
  if (st.k === 'collect') { n = S.got.size; total = st.items.length; }
  if (st.k === 'destroy') { n = S.targets.filter((T) => T.dead).length; total = S.targets.length; }
  return st.label.replace('{n}', n).replace('{total}', total);
}

// quiet: a respawn into the same step (no radio, keep what was already collected / destroyed)
// keepSleepers: beginChapter already stood them up for the intro
function storyStep(i, quiet = false, keepSleepers = false) {
  const ch = chapter();
  S.step = i;
  S.cur = ch.steps[i] || null;
  S.holdT = 0; S.midI = 0; S.waveI = 0; S.cnt = {}; S.shots = arsenal.shotN; S.hooked = !!player.hook;
  S.lastYaw = player.yaw; S.lastPos.copy(player.pos);
  const st = S.cur;
  clearCores();
  ui.timer(null);
  if (!st || st.k !== 'boss') ui.bossBar(null);
  S.purge = st && st.k === 'escape' ? 1 : 0;
  if (!st) { chapterDone(); return; }
  if (st.cp) S.cp = st.cp;
  if (st.k === 'cine') {
    S.active = false;
    beacon.visible = false;
    playCine(ch, st.pages, () => { resumePlay(); S.active = true; storyStep(i + 1); });
    return;
  }
  if (st.k === 'clear') { S.clearQ = st.spawn.slice(); S.clearT = 1.2; }
  if (st.dummies) {
    for (const p of map.dummies || []) { const z = zombies.spawn('walker', p, 0.6, 0.0001); z.yaw = Math.PI; }
  }
  if (st.sleepers && !keepSleepers) { S.sleepers.length = 0; for (const sl of st.sleepers) spawnSleepers(sl); }
  if (st.ambush) for (const a of st.ambush) ambush(a);
  // packs stand along the way and only appear once you're close (keeps the husk count sane)
  S.packs = (st.packs || []).map((pk) => ({ ...pk, up: false }));
  if (st.k === 'run' && !quiet) S.wp = 0;
  if (st.k === 'run' && S.wp >= st.path.length) S.wp = st.path.length - 1;
  if (st.k === 'collect') { if (!quiet) S.got = new Set(); makeCores(st); }
  if (st.k === 'destroy') {
    if (!quiet || !S.targets.length) {
      S.targets = st.targets.map((idx) => ({ d: map.dispensers[idx], hp: st.hp, max: st.hp, dead: false, flash: 0 })).filter((T) => T.d);
    }
    S.callT = 1;
  } else S.targets = [];
  if (st.k === 'boss') startBoss(st, quiet);
  if (st.k === 'escape') S.timer = st.time;
  if (!quiet && st.radio && st.k !== 'boss') for (const [who, text] of st.radio) ui.radio(who, text);
  updateMark();
  if (map.setAlarm) map.setAlarm(['hold', 'clear', 'boss', 'escape', 'destroy'].includes(st.k));
  ui.objective(stepHead(i), stepLabel(st), st.keys || '', true);
  ui.objProgress(st.k === 'hold' || st.k === 'do' ? 0 : st.k === 'run' ? S.wp / st.path.length : null);
}

// where the beacon and marker point: the step's spot, or the nearest core / feeder still standing
function updateMark() {
  const st = S.cur;
  let m = null;
  if (st) {
    if (st.k === 'collect') {
      let bd = 1e9;
      for (const c of S.cores) { const d = Math.hypot(c.at[0] - player.pos.x, c.at[2] - player.pos.z) + Math.abs(c.at[1] - player.pos.y) * 2; if (d < bd) { bd = d; m = { at: c.at, r: 1.2, fill: false }; } }
    } else if (st.k === 'destroy') {
      let bd = 1e9;
      for (const T of S.targets) { if (T.dead) continue; const d = Math.hypot(T.d.x - player.pos.x, T.d.z - player.pos.z); if (d < bd) { bd = d; m = { at: [T.d.x, 0, T.d.z], r: 1.6, fill: false, tall: 2.6 }; } }
    } else if (st.k === 'boss') m = null;
    else if (st.k === 'run') m = { at: st.path[S.wp], r: st.r || 4, fill: false };
    else if (st.at) m = { at: st.at, r: st.k === 'hold' || st.k === 'escape' ? st.r : st.r || 2.2, fill: st.k === 'hold' || st.k === 'escape' };
  }
  S.mark = m;
  if (!m) { beacon.visible = false; return; }
  beacon.position.set(m.at[0], m.at[1], m.at[2]);
  zone.scale.setScalar(m.r); zoneFill.scale.setScalar(m.r);
  zoneFill.visible = m.fill;
  diamond.position.y = m.tall ? m.tall + 0.8 : 1.6;
  beacon.visible = true;
}

function stepDone() {
  const st = S.cur;
  if (!st) return;
  if (st.at && st.at[1] < 0.5 && st.k !== 'do' && st.k !== 'boss') S.cp = [st.at[0], st.at[2]];
  sound.objective();
  if (S.mark) fx.ring(_p.set(S.mark.at[0], S.mark.at[1] + 0.1, S.mark.at[2]), [2.4, 3.2, 0.3], S.mark.r * 1.6, 0.6);
  S.cur = null;
  const next = () => {
    ui.radioQ.length = 0; // drop lines still waiting from the last beat; the one playing finishes
    if (st.done) for (const [who, text] of st.done) ui.radio(who, text);
    storyStep(S.step + 1);
  };
  if (st.term) openTerm(st.term, next); else next();
}

function chapterDone() {
  const ch = chapter();
  S.active = false; S.cur = null;
  beacon.visible = false;
  ui.timer(null); ui.bossBar(null);
  if (map.setAlarm) map.setAlarm(false);
  ui.objective(`${ch.num} // ${ch.title}`, 'Chapter complete', '');
  ui.objProgress(null);
  const bonus = ch.tutorial ? 300 : 800 + S.ch * 300;
  G.credits += bonus; G.earned += bonus;
  G.bonus = bonus;
  if (S.ch + 1 > S.unlocked) { S.unlocked = Math.min(CHAPTERS.length - 1, S.ch + 1); store.set('nullwave.story', S.unlocked); }
  if (S.ch === CHAPTERS.length - 1) { S.done = true; store.set('nullwave.storyDone', true); }
  const nl = (ch.logs || []).length;
  const found = (ch.logs || []).filter((L) => S.logs.has(L.id)).length;
  ui.banner('Chapter complete', `${ch.title}  //  +${bonus} credits${nl ? `  //  logs ${found}/${nl}` : ''}`, true, 2.6);
  sound.waveClear();
  S.outroT = 3.2; S.outro = true;
}

function outroPages(ch) {
  if (S.ch !== CHAPTERS.length - 1) return ch.outro;
  const shells = S.prints - 24;
  const all = CHAPTERS.reduce((n, c) => n + (c.logs || []).length, 0);
  return [...ch.outro, { black: true, text: `END OF CAMPAIGN\nSHELLS PRINTED: ${shells}\nHUSKS RECLAIMED: ${G.kills}  /  HEADSHOTS: ${G.heads}\nLOGS RECOVERED: ${S.logs.size} / ${all}` }];
}

function afterOutro() {
  const k = S.ch;
  resetStoryWorld();
  if (k === CHAPTERS.length - 1) { toMenu(); ui.notice('Campaign complete. Endless mode is always open.', 4); return; }
  if (chapter().tutorial) { beginChapter(k + 1); return; }
  S.next = k + 1;
  S.fromCh = true;
  openShop();
}

function storyShopText() {
  const n = CHAPTERS[S.next];
  const prev = CHAPTERS[S.next - 1];
  const head = S.fromCh && prev ? `Chapter ${prev.num} complete. +${G.bonus} credits. ` : 'Requisition before deployment. ';
  return { sub: `${head}Spend now, then continue to chapter ${n.num}: ${n.title}.`, deploy: `Continue to chapter ${n.num}` };
}

// count what the tutorial asks for
function countActs(dt) {
  const ev = player.events, c = S.cnt;
  const add = (k, v = 1) => { c[k] = (c[k] || 0) + v; };
  add('move', Math.hypot(player.pos.x - S.lastPos.x, player.pos.z - S.lastPos.z) * (player.grounded ? 1 : 0));
  S.lastPos.copy(player.pos);
  let dy = player.yaw - S.lastYaw; S.lastYaw = player.yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  add('look', Math.abs(THREE.MathUtils.radToDeg(dy)) + Math.abs(player.pitch - (S.lastPitch ?? player.pitch)) * 57.3);
  S.lastPitch = player.pitch;
  if (player.sprinting && player.speed > 6) add('sprint', dt);
  if (ev.jumped || ev.wallJump) add('jump');
  if (ev.double) add('double');
  if (ev.slide) add('slide');
  if (ev.dash) add('dash');
  if (ev.pad) add('pad');
  if (ev.slam) add('slam');
  if (player.wallRun) add('wallrun', dt);
  const hooked = !!player.hook;
  if (hooked && !S.hooked) add('grapple');
  S.hooked = hooked;
  if (arsenal.shotN !== S.shots) { add('shoot', arsenal.shotN - S.shots); S.shots = arsenal.shotN; }
  if (arsenal.reloading) c.reload = 1;
}

// ---------- spawning ----------
function roster() { return waveRoster(chapter().diff); }
function spawnStory(type) {
  const r = roster();
  return zombies.spawn(type, pickSpawn(), r.hpScale, r.speedScale);
}
// a walkable spot near (x, z): ground level unless y says otherwise
const _sp = new THREE.Vector3();
function spotNear(x, z, spread = 2.5, y = 0) {
  for (let k = 0; k < 14; k++) {
    const a = Math.random() * Math.PI * 2, r = k ? Math.sqrt(Math.random()) * spread : 0;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (y < 0.5 && world.isBlockedAt(px, pz)) continue;
    const g = world.groundAt(px, pz, 0.3, y + 0.6);
    if (Math.abs(g - y) > 0.8) continue;
    return _sp.set(px, g, pz);
  }
  return null;
}
function spawnAt(type, x, z, spread, y = 0, opts) {
  const p = spotNear(x, z, spread, y);
  const r = roster();
  return zombies.spawn(type, p ? p.clone() : pickSpawn(), r.hpScale, r.speedScale, opts);
}
// husks rising out of the ground at a set spot, one after another
function ambush(a) {
  a.types.forEach((type, i) => S.pend.push({ t: (a.delay || 0) + i * 0.32 + Math.random() * 0.2, type, x: a.at[0], z: a.at[1], y: a.y || 0, spread: a.spread || 2.5 }));
}
// rows of husks standing at a dispenser, heads bowed, waiting to be fed
function spawnSleepers(sl) {
  const d = (map.dispensers || [])[sl.disp];
  if (!d) return;
  const fx_ = Math.round(Math.sin(d.rot)), fz = Math.round(Math.cos(d.rot));
  const half = Math.abs(fx_) ? 0.65 : 0.45;
  const r = roster();
  for (let i = 0; i < sl.n; i++) {
    const row = Math.floor(i / 4), col = i % 4;
    const out = half + 1.1 + row * 1.15 + Math.random() * 0.3;
    const side = (col - 1.5) * 1.1 + (row % 2 ? 0.5 : 0) + (Math.random() - 0.5) * 0.3;
    const x = d.x + fx_ * out + fz * side, z = d.z + fz * out - fx_ * side;
    if (world.isBlockedAt(x, z)) continue;
    const zz = zombies.spawn(pickMix(sl.mix || { walker: 1 }), new THREE.Vector3(x, 0, z), r.hpScale, r.speedScale, { dormant: { r: sl.r || 7, face: [d.x, d.z] }, quiet: true });
    S.sleepers.push(zz);
  }
}
function awakeCount() { let n = 0; for (const z of zombies.list) if (!z.dead && !z.dormant) n++; return n; }
// a group of husks standing about. They turn on you when you get close, shoot near them or hit one.
// awake: they're already coming. y: on a roof or a tier.
function spawnPack(pk) {
  const r = roster();
  for (let i = 0; i < pk.n; i++) {
    const p = spotNear(pk.at[0], pk.at[1], pk.spread || 3.2, pk.y || 0);
    if (!p) continue;
    const opts = pk.awake ? { standing: true, quiet: true } : { dormant: { r: pk.r || 15, face: [p.x + Math.random() * 2 - 1, p.z + Math.random() * 2 - 1] }, quiet: true };
    zombies.spawn(pickMix(pk.mix || { walker: 1 }), p.clone(), r.hpScale, r.speedScale, opts);
  }
}
function pickMix(mix) {
  let sum = 0;
  for (const k in mix) sum += mix[k];
  let r = Math.random() * sum;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return 'walker';
}

// ---------- collect: data cores ----------
function makeCores(st) {
  clearCores();
  st.items.forEach((it, i) => {
    if (S.got.has(i)) return;
    const g = new THREE.Group();
    const core = new THREE.Mesh(coreGeo, coreMat);
    const shell = new THREE.Mesh(shellGeo, shellMat);
    const col = new THREE.Mesh(colGeo, coreColMat);
    core.position.y = shell.position.y = 1.15;
    g.add(core, shell, col);
    g.position.set(it.at[0], it.at[1], it.at[2]);
    scene.add(g);
    S.cores.push({ i, g, core, shell, at: it.at });
  });
}
function clearCores() { for (const c of S.cores) scene.remove(c.g); S.cores.length = 0; }
function takeCore(st, c) {
  const it = st.items[c.i];
  S.got.add(c.i);
  scene.remove(c.g);
  S.cores.splice(S.cores.indexOf(c), 1);
  fx.burst(_p.set(c.at[0], c.at[1] + 1.15, c.at[2]), 40, [2.4, 3.2, 0.3], { speed: 4, life: 0.5, size: 0.05, gravity: 0 });
  fx.ring(_p.set(c.at[0], c.at[1] + 0.1, c.at[2]), [2.4, 3.2, 0.3], 3, 0.5);
  sound.pickup();
  ui.objective(stepHead(), stepLabel(st), '', true);
  updateMark();
  const after = () => {
    if (it.radio) for (const [who, text] of it.radio) ui.radio(who, text);
    if (it.ambush) for (const a of it.ambush) ambush(a);
    if (S.got.size >= st.items.length && S.cur === st) stepDone();
  };
  if (it.term) openTerm(it.term, after); else after();
}

// ---------- hidden logs ----------
let logPackMat = null;
function makeLogs(ch) {
  clearLogs();
  if (!logPackMat) logPackMat = new THREE.MeshStandardMaterial({ map: rationTex(), emissive: 0xff1f7a, emissiveIntensity: 0.9, roughness: 0.3 });
  for (const L of ch.logs || []) {
    if (S.logs.has(L.id)) continue;
    const g = new THREE.Group();
    const pack = new THREE.Mesh(packGeo, logPackMat);
    pack.position.y = 0.95;
    const halo = new THREE.Mesh(haloGeo, logHaloMat);
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05;
    const col = new THREE.Mesh(colGeo, logColMat);
    col.scale.y = 0.45;
    g.add(pack, halo, col);
    g.position.set(L.at[0], L.at[1], L.at[2]);
    scene.add(g);
    S.logMeshes.push({ g, pack, L });
  }
}
function clearLogs() { for (const l of S.logMeshes) scene.remove(l.g); S.logMeshes.length = 0; }
function updateLogs(dt) {
  for (let i = S.logMeshes.length - 1; i >= 0; i--) {
    const l = S.logMeshes[i];
    l.pack.rotation.y += dt * 1.6;
    l.pack.position.y = 0.95 + Math.sin(t * 2.2 + i) * 0.08;
    const d = Math.hypot(l.L.at[0] - player.pos.x, l.L.at[2] - player.pos.z);
    if (d < 1.5 && Math.abs(player.pos.y - l.L.at[1]) < 1.6) {
      scene.remove(l.g);
      S.logMeshes.splice(i, 1);
      S.logs.add(l.L.id);
      store.set('nullwave.logs', [...S.logs]);
      const all = chapter().logs || [];
      ui.notice(`Log recovered  ${all.filter((L) => S.logs.has(L.id)).length}/${all.length}`, 2.4);
      ui.radio(l.L.who, l.L.text);
      sound.pickup();
      fx.burst(_p.set(l.L.at[0], l.L.at[1] + 0.95, l.L.at[2]), 30, [4, 0.3, 1.4], { speed: 3, size: 0.05, life: 0.5 });
    }
  }
}

// ---------- destroy: feeders ----------
const _tc = new THREE.Vector3(), _tp = new THREE.Vector3();
function hitTarget(ro, rd, maxT, dmg) {
  if (!S.targets.length) return null;
  let best = null, bt = maxT;
  for (const T of S.targets) {
    if (T.dead) continue;
    _tc.set(T.d.x, 1.3, T.d.z).sub(ro);
    const b = _tc.dot(rd), c2 = _tc.lengthSq() - b * b, r2 = 0.95 * 0.95;
    if (c2 > r2) continue;
    const tt = b - Math.sqrt(r2 - c2);
    if (tt > 0 && tt < bt) { bt = tt; best = T; }
  }
  if (!best) return null;
  hurtTarget(best, dmg, _tp.copy(ro).addScaledVector(rd, bt));
  return bt;
}
function hurtTarget(T, dmg, at) {
  T.hp -= dmg;
  T.flash = 0.1;
  fx.burst(at, 7, [4, 0.4, 1.6], { speed: 5, life: 0.25, size: 0.03, gravity: -10 });
  sound.impact(at);
  ui.hitmarker(T.hp <= 0, false);
  if (T.hp > 0) return;
  T.dead = true;
  const d = T.d;
  d.scr.visible = false;
  d.top.material.color.setRGB(0.12, 0.02, 0.05);
  _p.set(d.x, 1.4, d.z);
  fx.burst(_p, 90, [4, 0.35, 1.5], { speed: 9, up: 3, life: 0.9, size: 0.07, gravity: -9 });
  fx.burst(_p, 40, [3, 3, 2.8], { speed: 6, life: 0.4, size: 0.05, gravity: 0 });
  fx.ring(_p.setY(0.1), [4, 0.4, 1.6], 6, 0.6);
  sound.explode(_p);
  const near = Math.hypot(player.pos.x - d.x, player.pos.z - d.z);
  player.shake = Math.min(1, player.shake + Math.max(0.15, 0.7 - near * 0.03));
  kick = Math.min(1, kick + 0.5); kickCol.setRGB(4, 0.3, 1.4);
  // the blast knocks over whatever was feeding at it
  for (const z of zombies.list) if (!z.dead && Math.hypot(z.pos.x - d.x, z.pos.z - d.z) < 4) blastHusk(z, d.x, d.z, 400);
  const left = S.targets.filter((x) => !x.dead).length;
  ui.notice(left ? `Feeder destroyed  //  ${left} left` : 'Feeding tone silenced', 2);
  if (S.cur) ui.objective(stepHead(), stepLabel(S.cur), '', true);
  updateMark();
}

function blastHusk(z, x, zz, amt) {
  const dir = new THREE.Vector3(z.pos.x - x, 0.4, z.pos.z - zz).normalize();
  zombies.damage(z, amt, false, dir, z.torsoPos.clone(), { weapon: 'slam' });
}

// ---------- boss ----------
function startBoss(st, quiet) {
  const at = new THREE.Vector3(st.at[0], 0, st.at[2]);
  const z = zombies.spawn('brute', at, 1, 1, { boss: st.boss, standing: true, quiet: true });
  // face the player, or the camera if there's an intro
  const look = !quiet && st.intro ? (st.intro.find((pg) => pg.who && pg.cam) || st.intro[0]).cam : [player.pos.x, 0, player.pos.z];
  z.yaw = Math.atan2(look[0] - at.x, look[2] - at.z);
  z.model.root.rotation.y = z.yaw;
  z.boss.cd = 2.5;
  S.boss = z; S.bossT = 0;
  ui.bossBar(st.boss.name, st.boss.sub);
  ui.bossHp(1);
  const go = () => {
    fx.burst(_p.set(at.x, 0.3, at.z), 120, [0.6, 0.55, 0.5], { speed: 9, up: 1.5, life: 1, size: 0.08, gravity: -8 });
    fx.ring(_p.set(at.x, 0.1, at.z), [4, 1.6, 0.3], 9, 0.7);
    sound.bossRoar(z.headPos);
    player.shake = Math.min(1, player.shake + 0.6);
    if (!quiet && st.radio) for (const [who, text] of st.radio) ui.radio(who, text);
  };
  if (quiet || !st.intro) { go(); return; }
  S.active = false;
  fx.burst(_p.set(at.x, 0.3, at.z), 90, [0.6, 0.55, 0.5], { speed: 7, up: 2, life: 1.2, size: 0.08, gravity: -6 });
  playCine(chapter(), st.intro, () => { resumePlay(); S.active = true; go(); });
}

zombies.onBoss = (ev, z) => {
  if (G.mode !== 'story' || !S.cur || S.cur.k !== 'boss') return;
  const st = S.cur;
  const d = Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z);
  if (ev === 'windup') { ui.bossCue('JUMP', true); }
  else if (ev === 'aim') { ui.bossCue('DODGE', false); }
  else if (ev === 'slam') {
    sound.slam(10);
    player.shake = Math.min(1, player.shake + Math.max(0.2, 0.9 - d * 0.04));
  } else if (ev === 'charge') { sound.bossRoar(z.headPos, 1.4); }
  else if (ev === 'stun') {
    ui.bossCue('STUNNED  //  HIT IT', false, 2.2);
    player.shake = Math.min(1, player.shake + 0.4);
  } else if (ev === 'roar') {
    sound.bossRoar(z.headPos);
    if (st.roar) for (const [who, text] of st.roar) ui.radio(who, text);
    if (st.adds) st.adds.forEach((type, i) => S.pend.push({ t: 0.6 + i * 0.35, type, x: z.pos.x, z: z.pos.z, y: 0, spread: 7 }));
  } else if (ev === 'phase2') {
    if (st.phase2) for (const [who, text] of st.phase2) ui.radio(who, text);
    kick = Math.min(1, kick + 0.6); kickCol.setRGB(4, 1.4, 0.3);
  }
};
// a shockwave caught you on the ground: big hit, thrown back and up
zombies.onShock = (s) => {
  if (state !== 'playing') return;
  player.damage(s.dmg, { x: s.x, z: s.z });
  const dx = player.pos.x - s.x, dz = player.pos.z - s.z, l = Math.hypot(dx, dz) || 1;
  player.knock(dx / l * 9, 6.5, dz / l * 9);
  sound.hurt();
  dmgFlash = 1;
  const bearing = THREE.MathUtils.radToDeg(Math.atan2(s.x - player.pos.x, -(s.z - player.pos.z)));
  ui.hurt(bearing - heading());
  if (!player.alive) gameOver();
};

// ---------- escape: the purge ----------
const _fogBase = new THREE.Color(), _fogRed = new THREE.Color(0.42, 0.05, 0.04);
function setPurge(k) {
  if (!map || !scene.fog) return;
  _fogBase.set(map.fog.color);
  if (k > 0.001) _fogBase.lerp(_fogRed, k * (0.75 + Math.sin(t * 5) * 0.25));
  scene.fog.color.copy(_fogBase);
  pipe.u.uFogColor.value.copy(_fogBase);
}
function purgeTick(dt) {
  if (S.purge === 0 && S.purgeK === 0) return;
  S.purgeK += Math.sign(S.purge - S.purgeK) * Math.min(Math.abs(S.purge - S.purgeK), dt * 0.8);
  setPurge(S.purgeK);
  if (S.purge > 0) {
    if (Math.random() < dt * 0.5 && map.onLightning) map.onLightning();
    S.sirenT -= dt;
    if (S.sirenT <= 0) { S.sirenT = 2.2; sound.siren(); }
  }
}

function updateStory(dt) {
  purgeTick(dt);
  if (S.outro) {
    S.outroT -= dt;
    // let the last radio line finish, but never hold the outro for long
    if (S.outroT < 0 && (!ui.radioBusy() || S.outroT < -6)) { S.outro = false; ui.clearRadio(); const ch = chapter(); playCine(ch, outroPages(ch), afterOutro); }
    return;
  }
  updateLogs(dt);
  const st = S.cur;
  if (!S.active || !st) return;
  const ch = chapter();
  // queued ambush spawns
  for (let i = S.pend.length - 1; i >= 0; i--) {
    const p = S.pend[i];
    p.t -= dt;
    if (p.t <= 0) { S.pend.splice(i, 1); spawnAt(p.type, p.x, p.z, p.spread, p.y); }
  }
  // director: the step's trickle, or its surge
  const sg = st.surge;
  const cap = sg ? sg.cap : st.cap ?? (st.k === 'boss' ? 0 : ch.cap);
  const every = sg ? sg.every : st.every ?? ch.every;
  S.trickleT -= dt;
  if (st.k !== 'clear' && cap > 0 && S.trickleT <= 0 && awakeCount() < cap) {
    S.trickleT = every * (0.6 + Math.random() * 0.8);
    spawnStory(pickMix(sg ? sg.mix : st.mix || ch.mix));
  }
  for (const pk of S.packs) {
    if (!pk.up && Math.hypot(pk.at[0] - player.pos.x, pk.at[1] - player.pos.z) < (pk.near || 45)) { pk.up = true; spawnPack(pk); }
  }
  S.markT -= dt;
  if (S.markT <= 0 && (st.k === 'collect' || st.k === 'destroy')) { S.markT = 0.5; updateMark(); }

  if (st.k === 'clear') {
    S.clearT -= dt;
    if (S.clearQ.length && S.clearT <= 0) { S.clearT = 0.45; spawnStory(S.clearQ.shift()); }
    if (!S.clearQ.length && !S.pend.length && zombies.aliveCount === 0 && S.clearT < 0) stepDone();
    return;
  }
  if (st.k === 'do') {
    countActs(dt);
    if (st.act === 'kill') {
      S.cnt.kill = S.cnt.kill || 0;
      ui.objProgress(S.cnt.kill / st.n);
      if (S.cnt.kill >= st.n) stepDone();
      return;
    }
    const v = S.cnt[st.act] || 0;
    ui.objProgress(v / st.n);
    if (v >= st.n) stepDone();
    return;
  }
  if (st.k === 'run') {
    const p = st.path[S.wp];
    const dy = player.pos.y - p[1];
    if (Math.hypot(player.pos.x - p[0], player.pos.z - p[2]) < (st.r || 4) && dy > -1.5 && dy < 4) {
      if (p[1] < 0.5) S.cp = [p[0], p[2]];
      S.wp++;
      for (const [i, who, text] of st.lines || []) if (i === S.wp) ui.radio(who, text);
      if (S.wp >= st.path.length) { stepDone(); return; }
      sound.blip(true);
      fx.ring(_p.set(p[0], p[1] + 0.1, p[2]), [2.4, 3.2, 0.3], 4, 0.4);
      ui.objProgress(S.wp / st.path.length);
      updateMark();
    }
    return;
  }
  if (st.k === 'collect') {
    for (const c of S.cores) {
      c.core.rotation.y += dt * 2; c.shell.rotation.y -= dt * 1.2; c.shell.rotation.x += dt * 0.7;
      c.core.position.y = c.shell.position.y = 1.15 + Math.sin(t * 2.4 + c.i) * 0.1;
    }
    for (const c of S.cores) {
      const d = Math.hypot(c.at[0] - player.pos.x, c.at[2] - player.pos.z);
      if (d < 1.8 && player.pos.y - c.at[1] > -1 && player.pos.y - c.at[1] < 2.6) { takeCore(st, c); break; }
    }
    return;
  }
  if (st.k === 'destroy') {
    for (const T of S.targets) {
      if (T.dead) continue;
      T.flash = Math.max(0, T.flash - dt);
      T.d.scrMat.color.setScalar(T.flash > 0 ? 4 : 1.4 + Math.sin(t * 9 + T.d.x) * 0.3);
    }
    S.callT -= dt;
    if (S.callT <= 0) {
      S.callT = st.call.every;
      for (const T of S.targets) {
        if (T.dead || awakeCount() >= st.call.max) continue;
        // they climb out of the ground at the feeder's feet, lit pink by its screen
        const z = spawnAt(pickMix(st.call.mix), T.d.front[0], T.d.front[1], 2.2, 0, { quiet: true });
        fx.burst(_p.set(z.pos.x, 0.2, z.pos.z), 24, [4, 0.3, 1.4], { speed: 3, up: 2, life: 0.7, size: 0.05 });
        sound.groan(z.pos, 0.8);
      }
    }
    if (S.targets.every((T) => T.dead)) stepDone();
    return;
  }
  if (st.k === 'boss') {
    const z = S.boss;
    if (z) {
      ui.bossHp(Math.max(0, z.hp / z.maxHp));
      if (z.dead) {
        S.boss = null; S.bossT = 2.2;
        hitstop = Math.max(hitstop, 0.25);
        player.shake = 1;
        sound.bossRoar(z.headPos, 0.6);
        ui.bossCue(`${st.boss.name.split(' ').pop()} DOWN`, false, 2);
        // the cohort drops with him
        for (const o of zombies.list) if (!o.dead && o !== z) blastHusk(o, z.pos.x, z.pos.z, 999);
      }
    } else if (S.bossT > 0) {
      S.bossT -= dt;
      if (S.bossT <= 0) { ui.bossBar(null); stepDone(); }
    }
    return;
  }
  const dx = player.pos.x - st.at[0], dz = player.pos.z - st.at[2], dy = player.pos.y - st.at[1];
  const r = S.mark ? S.mark.r : st.r || 2.2;
  const inZone = Math.hypot(dx, dz) < r && dy > -1.2 && dy < 4;
  if (st.k === 'reach') {
    // sleepers waking early count as arriving: the fight has started either way
    if (inZone || (st.sleepers && S.sleepers.some((z) => !z.dormant))) stepDone();
    return;
  }
  if (st.k === 'escape') {
    S.timer -= dt;
    const frac = 1 - S.timer / st.time;
    ui.timer(S.timer, S.timer < 10);
    while (st.mid && S.midI < st.mid.length && frac >= st.mid[S.midI][0]) { const [, who, text] = st.mid[S.midI++]; ui.radio(who, text); }
    if (inZone) { S.purge = 0; ui.timer(null); stepDone(); return; }
    if (S.timer <= 0) {
      ui.timer(null);
      player.hp = 0; player.alive = false;
      dmgFlash = 1;
      sound.explode(player.pos);
      gameOver();
    }
    return;
  }
  // hold
  if (inZone) S.holdT += dt;
  if (inZone !== S.inZone) {
    S.inZone = inZone;
    ui.objective(stepHead(), inZone ? st.label : 'Get back in the zone', '');
  }
  ui.objProgress(S.holdT / st.time, !inZone);
  const f = S.holdT / st.time;
  while (st.mid && S.midI < st.mid.length && f >= st.mid[S.midI][0]) { const [, who, text] = st.mid[S.midI++]; ui.radio(who, text); }
  while (st.waves && S.waveI < st.waves.length && f >= st.waves[S.waveI][0]) ambush(st.waves[S.waveI++][1]);
  if (S.holdT >= st.time) { S.inZone = false; stepDone(); }
}

function storyHud() {
  const m = S.mark;
  if (!m || !beacon.visible) { ui.objMarker(false); ui.compassObj(null); return; }
  _p.set(m.at[0], m.at[1] + (m.tall || 0) + 1.8, m.at[2]);
  const d = Math.hypot(_p.x - player.pos.x, _p.z - player.pos.z);
  if (d < 2.5 && Math.abs(player.pos.y - m.at[1]) < 3) { ui.objMarker(false); ui.compassObj(null); return; }
  const bearing = ((THREE.MathUtils.radToDeg(Math.atan2(_p.x - player.pos.x, -(_p.z - player.pos.z))) % 360) + 360) % 360;
  ui.compassObj(bearing, heading());
  _p.project(camera);
  const W = window.innerWidth, H = window.innerHeight;
  let x = (_p.x * 0.5 + 0.5) * W, y = (-_p.y * 0.5 + 0.5) * H;
  const behind = _p.z > 1;
  if (behind) { x = W - x; y = H - y; }
  const mg = 48;
  const off = behind || x < mg || x > W - mg || y < mg || y > H - mg;
  if (off) {
    // pin to the screen edge in the direction of the objective
    const cx = W / 2, cy = H / 2;
    let vx = x - cx, vy = y - cy;
    if (behind && Math.abs(vy) < 1) vy = 1;
    const s = Math.min((cx - mg) / Math.max(1e-3, Math.abs(vx)), (cy - mg) / Math.max(1e-3, Math.abs(vy)));
    x = cx + vx * s; y = cy + vy * s;
  }
  ui.objMarker(true, x, y, `${Math.round(d)} m`, off);
}

// ---------- cutscenes ----------
const _cf = new THREE.Vector3(), _ct = new THREE.Vector3();
function playCine(ch, pages, done) {
  state = 'cine';
  releaseMouse();
  arsenal.root.visible = false;
  ui.only('cine');
  S.cine = { ch, pages, i: -1, t: 0, done, cam: null };
  sound.cine();
  cineNext();
}
function cineNext() {
  const c = S.cine;
  if (!c) return;
  if (c.i >= 0 && ui.typing('cine-txt')) { ui.finishType('cine-txt'); return; }
  c.i++;
  if (c.i >= c.pages.length) { endCine(); return; }
  const pg = c.pages[c.i];
  c.t = 0;
  if (pg.cam) c.cam = pg.cam;
  ui.cinePage(c.ch, pg);
  if (pg.who) sound.radio(pg.who); else sound.blip();
}
function cineSkip() { endCine(); }
// close the letterbox before handing over: whatever comes next (HUD, shop, menu) must not sit under it
function endCine() {
  const c = S.cine;
  if (!c) return;
  S.cine = null;
  ui.show('cine', false);
  $('cine-black').classList.remove('on');
  spaceGuard = performance.now() + 600; // the key that ended the cutscene shouldn't also buy something
  c.done();
}
function updateCine(dt) {
  const c = S.cine;
  if (!c) return;
  c.t += dt;
  const pg = c.pages[c.i];
  // auto-advance once the text has been up for a while
  if (pg && !ui.typing('cine-txt') && c.t > 4 + pg.text.length / 22) cineNext();
  const cam = c.cam || [map.menuCam.pos.x, map.menuCam.pos.y, map.menuCam.pos.z, map.menuCam.target.x, map.menuCam.target.y, map.menuCam.target.z];
  _cf.set(cam[0], cam[1], cam[2]); _ct.set(cam[3], cam[4], cam[5]);
  // slow push in with a little drift
  const k = Math.min(1, c.t / 14) * 0.12;
  camera.position.lerpVectors(_cf, _ct, k);
  camera.position.x += Math.sin(t * 0.13) * 0.6;
  camera.position.y += Math.sin(t * 0.19) * 0.2;
  camera.lookAt(_ct);
  player.flash.intensity = 0;
}

// ---------- terminals ----------
function openTerm(term, done) {
  state = 'term';
  spaceGuard = performance.now() + 600;
  releaseMouse();
  const fill = (s) => s.replace(/\{PRINT\}/g, printTag()).replace(/\{LOST\}/g, printName(S.prints - 1));
  S.term = { term: { ...term, pages: term.pages.map(fill) }, i: 0, done };
  ui.termPage(S.term.term, 0);
  ui.show('term', true);
  sound.termOpen();
}
function termNext(close = false) {
  const tm = S.term;
  if (!tm) return;
  if (!close && ui.typing('term-txt')) { ui.finishType('term-txt'); return; }
  tm.i++;
  if (close || tm.i >= tm.term.pages.length) {
    S.term = null;
    ui.show('term', false);
    state = 'playing';
    grabMouse();
    sound.blip(true);
    tm.done();
    return;
  }
  ui.termPage(tm.term, tm.i);
  sound.termPage();
}

// ---------- death ----------
function storyRespawn() {
  S.prints++;
  zombies.clear(); clearPickups();
  S.pend.length = 0; S.sleepers.length = 0; S.boss = null;
  ui.show('over', false);
  ui.clearRadio();
  const cp = S.cp || [map.playerStart.x, map.playerStart.z];
  player.reset(new THREE.Vector3(cp[0], 0, cp[1]), map.playerYaw);
  applyLevels();
  arsenal.refill();
  camera.rotation.z = 0;
  world.updateFlow(player.pos.x, player.pos.z);
  resumePlay();
  S.active = true; S.trickleT = 4; S.inZone = false;
  storyStep(S.step, true);
  // face whatever you're meant to be doing
  const m = S.mark ? S.mark.at : S.boss ? [S.boss.pos.x, 0, S.boss.pos.z] : null;
  if (m) player.yaw = Math.atan2(-(m[0] - cp[0]), -(m[2] - cp[1]));
  ui.banner(`Print 26-${printTag()}`, 'Continuity restored. Try to keep this one.', true, 2.8);
  ui.radio('ORIEL', [
    'Welcome back, Shell. You will not remember the last one. That is a mercy.',
    'Reprinted. The stock is plentiful.',
    'Another print. KALO bills these to your account.',
    'Back again. Some of you is new, some of you is the queue.',
  ][S.prints % 4]);
}

// ---------------------------------------------------------------- grapple
const HOOK_RANGE = 42;
const rope = (() => {
  const g = new THREE.CylinderGeometry(0.016, 0.016, 1, 6, 1, true);
  g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); // base at origin, along +z
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 3, 0.35), toneMapped: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m);
  return m;
})();
const hookHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 0.5), toneMapped: false }));
hookHead.visible = false; scene.add(hookHead);
let hookTarget = null, ropeT = 1, yankRope = null;
const _e = new THREE.Vector3(), _hd = new THREE.Vector3(), _hp = new THREE.Vector3(), _rs = new THREE.Vector3(), _re = new THREE.Vector3();

// What Q would grab right now: an anchor near the crosshair, then a husk, then any wall or underside.
function findHook() {
  camera.getWorldPosition(_e); camera.getWorldDirection(_hd);
  let best = null, bestCos = Math.cos(THREE.MathUtils.degToRad(12));
  for (const a of map.anchors || []) {
    _hp.subVectors(a.p, _e);
    const d = _hp.length();
    if (d > 55 || d < 2) continue;
    const c = _hp.dot(_hd) / d;
    if (c < bestCos) continue;
    _hp.divideScalar(d);
    if (world.raycast(_e, _hp, d - 0.6)) continue;
    bestCos = c; best = { kind: 'anchor', p: a.p, a };
  }
  if (best) return best;
  bestCos = Math.cos(THREE.MathUtils.degToRad(6));
  for (const z of zombies.list) {
    if (z.dead || z.state === 'rise' || z.yank) continue;
    _hp.subVectors(z.torsoPos, _e);
    const d = _hp.length();
    if (d > 35 || d < 2.5) continue;
    const c = _hp.dot(_hd) / d;
    if (c < bestCos) continue;
    _hp.divideScalar(d);
    if (world.raycast(_e, _hp, d - 0.5)) continue;
    bestCos = c; best = { kind: 'foe', p: z.torsoPos, z };
  }
  if (best) return best;
  const h = world.raycast(_e, _hd, HOOK_RANGE);
  if (h && h.normal.y < 0.7) return { kind: 'wall', p: _e.clone().addScaledVector(_hd, h.t).addScaledVector(h.normal, 0.25) };
  return null;
}

function fireHook() {
  const h = hookTarget;
  sound.hookFire();
  ropeT = 0;
  if (!h) { sound.hookMiss(); return; }
  if (h.kind === 'foe' && h.z.type !== 'brute') {
    // light husks get reeled in to point-blank range
    const z = h.z;
    const fx0 = -Math.sin(player.yaw), fz0 = -Math.cos(player.yaw);
    const yx = player.pos.x + fx0 * 1.7, yz = player.pos.z + fz0 * 1.7;
    z.yank = { t: 0, from: z.pos.clone(), to: new THREE.Vector3(yx, world.groundAt(yx, yz, 0.25, player.pos.y + 0.3), yz) };
    yankRope = z;
    sound.hookHit(z.torsoPos);
    fx.burst(z.torsoPos, 14, [2.4, 3, 0.3], { speed: 3, life: 0.3, size: 0.04, gravity: 0 });
    return;
  }
  player.attachHook(h.p, h.kind === 'foe' ? h.z : null);
  sound.hookHit(h.p);
  fx.burst(h.p, 16, [2.4, 3, 0.3], { speed: 4, life: 0.35, size: 0.04, gravity: -4 });
}

function updateHookVisuals(dt, live) {
  for (const a of map.anchors || []) a.m.scale.setScalar(hookTarget && hookTarget.a === a ? 1.7 : 1);
  const mark = $('hookmark');
  if (live && hookTarget && !player.hook) {
    _hp.copy(hookTarget.p).project(camera);
    if (_hp.z < 1) {
      mark.style.transform = `translate(${((_hp.x + 1) / 2) * window.innerWidth}px, ${((1 - _hp.y) / 2) * window.innerHeight}px)`;
      mark.className = `hookmark on ${hookTarget.kind}`;
    } else mark.className = 'hookmark';
  } else mark.className = 'hookmark';
  let end = null;
  if (live && player.hook) end = player.hook.p;
  else if (live && yankRope && yankRope.yank && !yankRope.dead) end = yankRope.torsoPos;
  else yankRope = null;
  if (!end) { rope.visible = false; hookHead.visible = false; return; }
  ropeT = Math.min(1, ropeT + dt / 0.06);
  camera.localToWorld(_rs.set(-0.22, -0.22, -0.35));
  _re.copy(_rs).lerp(end, ropeT);
  rope.position.copy(_rs);
  rope.lookAt(_re);
  rope.scale.set(1, 1, Math.max(0.01, _rs.distanceTo(_re)));
  hookHead.position.copy(_re);
  hookHead.rotation.y += dt * 12;
  rope.visible = true; hookHead.visible = true;
}

// ---------------------------------------------------------------- movement events
function movementFx(ev) {
  if (ev.slamStart) { sound.slamStart(); player.fovKick = Math.max(player.fovKick, 6); }
  if (ev.slam) {
    const h = ev.slam, r = Math.min(8, 2.6 + h * 0.45);
    sound.slam(h);
    player.shake = Math.min(1, player.shake + 0.3 + Math.min(0.5, h * 0.04));
    kick = Math.min(1, kick + 0.55); kickCol.setRGB(0.8, 1, 0.25);
    hitstop = Math.max(hitstop, 0.045);
    _p.copy(player.pos);
    fx.ring(_p, [2.4, 3, 0.4], r, 0.5);
    fx.ring(_p, [1.5, 1.5, 1.5], r * 0.55, 0.3);
    fx.burst(_p.setY(player.pos.y + 0.1), 46, [0.7, 0.7, 0.65], { speed: 7, up: 0.35, life: 0.6, size: 0.05, gravity: -8 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      fx.smoke(_hp.set(player.pos.x + Math.cos(a) * 0.8, player.pos.y + 0.2, player.pos.z + Math.sin(a) * 0.8), { size: [0.3, 1.4], life: 0.9, alpha: 0.22, rise: 0.3, drift: new THREE.Vector3(Math.cos(a) * 5, 0.4, Math.sin(a) * 5) });
    }
    for (const z of zombies.list) {
      if (z.dead || z.state === 'rise') continue;
      const dx = z.pos.x - player.pos.x, dz = z.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d > r || Math.abs(player.pos.y - z.pos.y) > 2) continue;
      const dir = new THREE.Vector3(dx / (d || 1), 0.7, dz / (d || 1)).normalize();
      const killed = zombies.damage(z, 50 + h * 8, false, dir, z.torsoPos.clone(), { weapon: 'slam', dist: d });
      if (!killed && z.type !== 'brute') { z.pos.x += dir.x * 1.6 * (1 - d / r); z.pos.z += dir.z * 1.6 * (1 - d / r); z.stagger = 0.3; }
      ui.hitmarker(killed, false);
    }
  }
  if (ev.slamBounce) { sound.slamBounce(); fx.burst(_p.copy(player.pos).setY(player.pos.y + 0.1), 24, [2.4, 3, 0.4], { speed: 4, up: 1.5, life: 0.4, size: 0.04, gravity: -2 }); }
  if (ev.pad) {
    sound.pad();
    const pd = ev.pad;
    fx.ring(_p.set(pd.x, 0.1, pd.z), [2.4, 3, 0.4], 3, 0.4);
    fx.burst(_p.set(pd.x, 0.3, pd.z), 40, [2, 2.8, 0.3], { speed: 6, up: 3, life: 0.6, size: 0.05, gravity: 2 });
  }
  if (ev.boost) { sound.boost(); fx.burst(_p.copy(player.pos).setY(player.pos.y + 0.1), 16, [0.6, 0.7, 4], { speed: 4, up: 0.2, life: 0.3, size: 0.03, gravity: 0 }); }
  if (ev.dashJump) { sound.jump(); sound.doubleJump(); }
  if (ev.hookReq) fireHook();
}

// ---------------------------------------------------------------- test field
const dummySlots = [];
const course = { i: 0, t: 0, running: false, last: null, best: store.get('nullwave.course', null) };
let testHurt = 0;

function testHud(on) {
  $('course').classList.toggle('on', on);
  $('testkeys').classList.toggle('on', on);
  $('hud').classList.toggle('test', on);
}

function spawnDummies() {
  dummySlots.length = 0;
  (map.dummies || []).forEach((p, i) => dummySlots.push({ p, type: i === 3 ? 'brute' : 'walker', z: null, t: 99 }));
}

function updateDummies(dt) {
  for (const s of dummySlots) {
    if (s.z && !s.z.dead) continue;
    s.t += dt;
    if (s.t > 2.2) {
      s.z = zombies.spawn(s.type, s.p, 1, 0.0001);
      s.z.yaw = Math.PI; s.t = 0;
    }
  }
}

function testSpawn() {
  const types = ['walker', 'walker', 'runner', 'runner', 'glitch', 'walker'];
  for (const ty of types) zombies.spawn(ty, pickSpawn(), 1, 1);
  if (Math.random() < 0.5) zombies.spawn('brute', pickSpawn(), 1, 1);
  ui.notice('Husks inbound');
}

function paintRings() {
  (map.rings || []).forEach((r, k) => {
    const m = r.material;
    if (k === course.i) { m.color.setRGB(2.4, 3.2, 0.3); m.opacity = 1; }
    else if (k === course.i + 1) { m.color.setRGB(0.6, 0.6, 2.6); m.opacity = 0.7; }
    else { m.color.setRGB(0.45, 0.45, 0.45); m.opacity = 0.22; }
    r.scale.setScalar(1);
  });
}

function courseReset() { course.i = 0; course.t = 0; course.running = false; paintRings(); }

function updateCourse(dt) {
  const rings = map.rings;
  if (!rings || !rings.length) return;
  if (course.running) course.t += dt;
  const r = rings[course.i];
  r.scale.setScalar(1 + Math.sin(t * 7) * 0.06);
  _p.copy(player.pos); _p.y += 1;
  if (_p.distanceTo(r.position) < 2.2) {
    if (course.i === 0) { course.running = true; course.t = 0; }
    course.i++;
    sound.ring(course.i, course.i === rings.length);
    fx.burst(r.position, 30, [2.4, 3.2, 0.3], { speed: 5, life: 0.5, size: 0.05, gravity: 0 });
    player.fovKick = Math.max(player.fovKick, 4);
    if (course.i === rings.length) {
      const time = course.t, prev = course.best, nb = prev == null || time < prev;
      if (nb) { course.best = time; store.set('nullwave.course', time); }
      ui.banner(`${time.toFixed(2)}s`, nb ? 'New best' : `Best ${prev.toFixed(2)}s`, true, 3);
      course.last = time; course.i = 0; course.running = false;
    }
    paintRings();
  }
  const el = $('c-time');
  el.textContent = course.running ? course.t.toFixed(2) : (course.last != null ? course.last.toFixed(2) : '--.--');
  el.classList.toggle('run', course.running);
  $('c-info').textContent = `${course.running ? `Ring ${course.i + 1} / ${rings.length}` : 'Fly through the lime ring'}${course.best != null ? `  //  best ${course.best.toFixed(2)}` : ''}`;
}

function testReset() {
  player.reset(map.playerStart, map.playerYaw);
  courseReset();
  ui.notice('Reset');
}

function startTest() {
  const go = () => {
    loadMap('proving');
    G.mode = 'test';
    ui.setStoryHud(false);
    zombies.clear(); clearPickups(); fx.clear();
    player.reset(map.playerStart, map.playerYaw);
    arsenal.reset();
    for (const w of WEAPONS) arsenal.owned[w.id] = true;
    arsenal.root.visible = true;
    player.flashOn = true;
    Object.assign(G, { wave: 0, credits: 0, kills: 0, heads: 0, earned: 0, levels: {}, spawnQ: [], phase: 'test' });
    world.updateFlow(player.pos.x, player.pos.z);
    spawnDummies();
    courseReset();
    ui.only('hud');
    testHud(true);
    state = 'playing';
    grabMouse();
    ui.banner('Proving ground', 'All weapons. Infinite ammo. Go fast.', true, 3);
  };
  if (!mapCache.proving) {
    ui.setBoot('Compiling proving ground…', 0.6);
    ui.show('boot', true);
    setTimeout(() => { go(); ui.show('boot', false); }, 30);
  } else go();
}

function updateTest(dt) {
  const st = arsenal.stats();
  if (!arsenal.reloading) arsenal.ammo[arsenal.current] = st.mag;
  testHurt += dt;
  if (testHurt > 1.5) player.hp = Math.min(player.maxHp, player.hp + dt * 45);
  updateDummies(dt);
  updateCourse(dt);
}

// ---------------------------------------------------------------- mouse look
// Browsers only grant pointer lock from a click or key press, so a lock asked for at any other moment
// (after a map finishes loading, a cutscene ending on its own) is refused: that just means "click to aim".
// Only a page framed without pointer-lock permission is truly blocked; there, mouse movement over the
// window still turns the view.
let mouseFire = false, mouseAim = false, locked = false, lockFailed = false, everLocked = false;
let lockAsk = false, clickCapOn = false; // the last request came during a click or key press
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
function lookOpts() { return { look: settings.look, mouseSens: settings.mouseSens, invertY: settings.invertY }; }
function wantMouse() { return settings.look === 'mouse' && state === 'playing'; }
function userGesture() { const ua = navigator.userActivation; return !ua || ua.isActive; }
function grabMouse() {
  if (settings.look !== 'mouse' || locked || lockFailed) return;
  if (!userGesture()) return; // it would be refused; the "click to aim" prompt asks for the click instead
  lockAsk = true;
  const c = $('gl');
  try {
    const p = c.requestPointerLock && c.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* the pointerlockerror event handles it */ }
}
function releaseMouse() { if (document.pointerLockElement) document.exitPointerLock(); mouseFire = false; mouseAim = false; }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === $('gl');
  if (locked) { everLocked = true; lockFailed = false; }
  if (!locked) { mouseFire = false; mouseAim = false; }
  if (!locked && state === 'playing' && settings.look === 'mouse' && !lockFailed) pause();
});
document.addEventListener('pointerlockerror', () => {
  if (inFrame && !everLocked && lockAsk) {
    lockFailed = true;
    ui.notice('This frame blocks mouse capture: keep the pointer inside the window', 3);
  }
  lockAsk = false;
});
window.addEventListener('mousemove', (e) => {
  if (!wantMouse()) return;
  if (!locked && !lockFailed) return;
  player.mouseDX += e.movementX || 0;
  player.mouseDY += e.movementY || 0;
});
window.addEventListener('mousedown', (e) => {
  if (settings.look !== 'mouse' || state !== 'playing') return;
  if (!locked && !lockFailed) { grabMouse(); return; }
  if (e.button === 0) mouseFire = true;
  if (e.button === 2) mouseAim = true;
});
// mouse wheel / two-finger scroll: next or previous weapon
let wheelAcc = 0, wheelT = 0;
window.addEventListener('wheel', (e) => {
  if (state !== 'playing') return;
  e.preventDefault();
  wheelAcc += e.deltaY;
  const now = performance.now();
  if (Math.abs(wheelAcc) < 40 || now - wheelT < 180) return;
  arsenal.cycle(wheelAcc > 0 ? 1 : -1);
  wheelAcc = 0; wheelT = now;
}, { passive: false });
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseFire = false; if (e.button === 2) mouseAim = false; });
window.addEventListener('contextmenu', (e) => { if (state === 'playing') e.preventDefault(); });

// ---------------------------------------------------------------- frame
let last = performance.now();
let t = 0;
const _fwd = new THREE.Vector3(), _p = new THREE.Vector3();

function updateRTLights() {
  const u = pipe.u;
  const lights = map.builder.rtLights;
  if (lights.length > MAX_RT_LIGHTS - 1) {
    // big maps: only the lights nearest the camera feed the ray tracer
    for (const L of lights) { L.light.getWorldPosition(_p); L._d = _p.distanceToSquared(camera.position) / (L.range * L.range); }
    lights.sort((a, b) => a._d - b._d);
  }
  let n = 0;
  for (const L of lights) {
    if (n >= MAX_RT_LIGHTS - 1) break;
    L.light.getWorldPosition(_p);
    u.uLightPos.value[n].set(_p.x, _p.y, _p.z, L.range);
    const k = L.light.intensity * L.scale / Math.PI;
    u.uLightCol.value[n].set(L.light.color.r * k, L.light.color.g * k, L.light.color.b * k, 0);
    n++;
  }
  if (arsenal.muzzleLight.intensity > 0 && state === 'playing') {
    arsenal.muzzleLight.getWorldPosition(_p);
    u.uLightPos.value[n].set(_p.x, _p.y, _p.z, 7);
    const k = arsenal.muzzleLight.intensity * 0.6 / Math.PI;
    const c = arsenal.muzzleLight.color;
    u.uLightCol.value[n].set(c.r * k, c.g * k, c.b * k, 0);
    n++;
  }
  u.uLightCount.value = n;
  const f = player.flash;
  f.getWorldPosition(u.uFlashPos.value);
  f.target.getWorldPosition(_p);
  u.uFlashDir.value.copy(_p).sub(u.uFlashPos.value).normalize();
  const fk = f.intensity / Math.PI;
  u.uFlashCol.value.set(f.color.r * fk, f.color.g * fk, f.color.b * fk, Math.cos(f.angle));
}

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  const rdt = Math.min(0.1, (now - last) / 1000);
  // hitstop: a few frames of near-freeze on kills sell the impact
  hitstop = Math.max(0, hitstop - rdt);
  const dt = hitstop > 0 ? rdt * 0.06 : rdt;
  last = now;
  t += dt;
  if (state === 'boot') return;
  handlePresses();

  const live = state === 'playing';
  if (state === 'menu' || state === 'controls' && returnTo === 'menu' || state === 'settings' && returnTo === 'menu') {
    const mc = map.menuCam;
    camera.position.set(mc.pos.x + Math.sin(t * 0.11) * 2.5, mc.pos.y + Math.sin(t * 0.17) * 0.25, mc.pos.z + Math.cos(t * 0.09) * 1.2);
    camera.lookAt(mc.target);
    player.flash.intensity = 0;
  } else if (live) {
    player.update(dt, keys, world, settings.sens, true, lookOpts());
    const ev = player.events;
    if (ev.jumped) sound.jump();
    if (ev.double) { sound.doubleJump(); fx.burst(_p.copy(player.pos).setY(player.pos.y + 0.1), 14, [0.6, 0.9, 3], { speed: 3, up: 0.2, life: 0.35, size: 0.035, gravity: 0 }); }
    if (ev.wallJump) { sound.wallJump(); fx.burst(_p.copy(player.pos).setY(player.pos.y + 1), 10, [2.4, 2.8, 0.3], { speed: 3, life: 0.3, size: 0.03, gravity: -6 }); }
    if (ev.slide) sound.slide();
    if (ev.dash) { sound.dash(); fx.burst(_p.copy(player.pos).setY(player.pos.y + 1), 18, [0.7, 0.9, 3.5], { speed: 5, life: 0.25, size: 0.03, gravity: 0 }); }
    if (ev.mantle) sound.mantle();
    if (ev.landed > 9) { player.shake = Math.min(1, player.shake + 0.15); fx.burst(_p.copy(player.pos).setY(player.pos.y + 0.05), 12, [0.5, 0.5, 0.5], { speed: 3, up: 0.3, life: 0.4, size: 0.03, gravity: -4 }); }
    if (ev.step) sound.step(ev.step === 2);
    if (player.events.landed > 2) sound.land(player.events.landed);
    movementFx(ev);
    shotCtx.world = world;
    shotCtx.aimAssist = settings.aimAssist;
    arsenal.update(dt, keys.has('KeyE') || (settings.look === 'mouse' && mouseFire), shotCtx, { aim: keys.has('ShiftRight') || (settings.look === 'mouse' && mouseAim) });
    G.flowT -= dt;
    if (G.flowT <= 0) { G.flowT = 0.25; world.updateFlow(player.pos.x, player.pos.z); }
    zombies.update(dt, t, player, world, pipe.rtEnabled ? pipe : null);
    updatePickups(dt);
    hookTarget = findHook();
    if (G.mode === 'test') updateTest(dt);
    if (G.mode === 'story') { updateStory(dt); ui.radioTick(dt); }
    if (G.phase === 'combat') {
      G.spawnT -= dt;
      if (G.spawnQ.length && G.spawnT <= 0 && zombies.aliveCount < G.roster.maxAlive) {
        G.spawnT = G.roster.interval * (0.6 + Math.random() * 0.8);
        zombies.spawn(G.spawnQ.shift(), pickSpawn(), G.roster.hpScale, G.roster.speedScale);
      }
      if (!G.spawnQ.length && zombies.aliveCount === 0 && G.spawnT < 0) waveCleared();
    } else if (G.phase === 'cleared') {
      G.interT -= dt;
      if (G.interT <= 0 && zombies.list.length === 0) openShop();
    }
  } else if (state === 'cine') {
    updateCine(rdt);
  } else if (state === 'over') {
    deathT += dt;
    const k = Math.min(1, deathT / 1.2);
    camera.position.y = THREE.MathUtils.lerp(1.65, 0.35, k * k);
    camera.rotation.z = k * 0.6;
    camera.rotation.x = player.pitch * (1 - k) + k * 0.25;
    zombies.update(dt, t, { pos: player.pos, alive: false }, world, pipe.rtEnabled ? pipe : null);
  } else if (state === 'shop') {
    player.update(dt, new Set(), world, settings.sens, false, lookOpts());
    arsenal.update(dt, false, shotCtx);
  }
  const wantClick = wantMouse() && !locked && !lockFailed;
  if (wantClick !== clickCapOn) { clickCapOn = wantClick; $('clickcap').classList.toggle('on', wantClick); }
  if (pipe.rtEnabled && !live && state !== 'over') { pipe.beginSpheres(); pipe.endSpheres(); }

  for (const f of map.builder.updaters) f(dt, t);
  if (beacon.visible) {
    diamond.rotation.y = t * 2; diamond.position.y = (S.mark && S.mark.tall ? S.mark.tall + 0.8 : 1.6) + Math.sin(t * 2.4) * 0.15;
    // fade the column out as you walk into it, or the screen goes lime
    const bd = Math.hypot(player.pos.x - beacon.position.x, player.pos.z - beacon.position.z);
    beamMat.opacity = (0.16 + Math.sin(t * 3) * 0.06) * THREE.MathUtils.clamp((bd - 1.5) / 7, 0, 1);
    beam.visible = beamMat.opacity > 0.005;
    diamond.visible = bd > 2.5;
    zoneMat.opacity = S.inZone ? 1 : 0.55 + Math.sin(t * 5) * 0.25;
  }
  camera.updateMatrixWorld();
  camera.getWorldDirection(_fwd);
  updateHookVisuals(rdt, live);
  fx.update(dt, t, camera.position, pipe.u.uFlashPos.value, pipe.u.uFlashDir.value);
  if (lightning > 0) lightning = Math.max(0, lightning - dt * 2.5);
  rain.material.uniforms.uLightning.value = lightning;

  sound.setListener(camera.position, _fwd);
  sound.update(live && (G.phase === 'combat' || (G.mode === 'story' && S.cur && ['hold', 'clear', 'destroy', 'boss', 'escape'].includes(S.cur.k))) ? 1 : 0);

  if (pipe.rtEnabled) { updateRTLights(); pipe.updateBoxes(camera.position); }
  followSun();
  dmgFlash = Math.max(0, dmgFlash - dt * 2.2);
  const fu = pipe.finalMat.uniforms;
  fu.uDamage.value = dmgFlash;
  fu.uLowHealth.value = (live || state === 'paused') && player.hp / player.maxHp < 0.3 ? 1 : 0;
  fu.uGlitch.value = state === 'over' ? Math.min(1, deathT) * 0.6 : lightning * 0.15 + kick * 0.25;
  const spd = live ? player.speed : 0;
  fu.uSpeed.value += (Math.max(0, Math.min(1, (spd - 11) / 9)) - fu.uSpeed.value) * Math.min(1, rdt * 8);
  kick = Math.max(0, kick - rdt * 4);
  fu.uKick.value = kick;
  fu.uKickCol.value.copy(kickCol);
  sound.setWind(live ? spd : 0);

  pipe.render(scene, camera, dt, t);

  ui.tick(dt);
  if (live || state === 'paused' || state === 'shop') {
    const st = arsenal.stats();
    ui.hud({
      wave: G.mode === 'story' ? S.ch : G.wave,
      left: G.mode === 'story' ? zombies.aliveCount + (S.cur && S.cur.k === 'clear' ? S.clearQ.length : 0) : G.spawnQ.length + zombies.aliveCount,
      credits: G.credits, kills: G.kills,
      mapShort: map.id === 'proving' ? 'PROVING' : map.name ? map.name.split(' ')[0] : MAPS.find((m) => m.id === map.id).name.split(' ')[0],
      hp: player.hp, maxHp: player.maxHp,
      gunName: st.name, ammo: arsenal.ammo[arsenal.current], mag: st.mag,
      reload: arsenal.reloading ? 1 - arsenal.reloadT / arsenal.reloadMax : 0,
      owned: arsenal.owned, current: arsenal.current,
      spread: arsenal.spreadNow(st, player) + arsenal.kick * 0.03, aim: arsenal.aim,
    });
    ui.movement(player.dashCharges, player.dashCharges < 2 ? player.dashRefill / 1.1 : 0, settings.speedo ? player.speed : -1, player.airJumps, player.wallRun);
    if (live) {
      const bearings = [];
      for (const z of zombies.list) {
        if (z.dead) continue;
        bearings.push(((THREE.MathUtils.radToDeg(Math.atan2(z.pos.x - player.pos.x, -(z.pos.z - player.pos.z))) % 360) + 360) % 360);
      }
      ui.compass(heading(), bearings);
      if (G.mode === 'story') storyHud();
    }
  }
  $('focus-hint').classList.toggle('show', !document.hasFocus() && state !== 'boot');
}

// ---------------------------------------------------------------- boot
async function boot() {
  ui.only('boot');
  ui.setBoot('Loading fonts…', 0.1);
  const fonts = ['900 40px "Big Shoulders Display"', '800 40px "Big Shoulders Display"', '400 20px "Space Mono"', '700 20px "Space Mono"', '400 20px "Silkscreen"'];
  try {
    await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]);
  } catch (e) { /* fonts optional */ }
  ui.setBoot(`Compiling ${MAPS[mapIndex].name}…`, 0.4);
  await new Promise((r) => setTimeout(r, 30));
  loadMap(MAPS[mapIndex].id);
  ui.setBoot('Warming up shaders…', 0.8);
  await new Promise((r) => setTimeout(r, 30));
  onResize();
  // warm up both pipelines so the first toggle doesn't stall
  const was = pipe.rtEnabled;
  pipe.rtEnabled = true; pipe.render(scene, camera, 0.016, 0);
  pipe.rtEnabled = was; pipe.render(scene, camera, 0.016, 0);
  ui.setBoot('Ready', 1);
  toMenu();
  last = performance.now();
}

window.__game = { get state() { return state; }, set state(v) { state = v; }, get world() { return world; }, G, player, zombies, arsenal, settings, pipe, startRun, selectMap, applyGraphics, openShop, nextWave, camera, get map() { return map; }, menuAction,
  S, storyPick, beginChapter, cineNext, cineSkip, termNext, storyStep, stepDone, CHAPTERS, hurtTarget, ui };

requestAnimationFrame(frame);
boot();
