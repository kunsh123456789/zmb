// NULL//WAVE: keyboard-only first-person zombie wave survival.
import * as THREE from 'three';
import { Pipeline, MAX_RT_LIGHTS } from './renderer.js';
import { setMaxAniso } from './textures.js';
import { buildOutpost } from './maps/outpost.js';
import { buildCity } from './maps/city.js';
import { buildStation } from './maps/station.js';
import { buildPlant } from './maps/plant.js';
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

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
};

const settings = { ...DEFAULT_SETTINGS, ...store.get('nullwave.settings', {}) };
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

const BUILDERS = { outpost: buildOutpost, city: buildCity, station: buildStation, plant: buildPlant };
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
  wave: 0, credits: 0, kills: 0, heads: 0, earned: 0,
  spawnQ: [], roster: null, spawnT: 0, phase: 'combat', interT: 0, levels: {}, flowT: 0, bonus: 0, startDelay: 0,
};
let dmgFlash = 0;
let hitstop = 0, kick = 0;
const kickCol = new THREE.Color(1, 1, 1);
let deathT = 0;

const menuNav = new ListNav($('menu-items'), (li) => menuAction(li.dataset.act));
const pauseNav = new ListNav($('pause-items'), (li) => pauseAction(li.dataset.act));
const overNav = new ListNav($('over-items'), (li) => overAction(li.dataset.act));
const shopNav = new ListNav($('shop-items'), (li) => shopBuy(li.dataset.u));
const setNav = new ListNav($('settings-items'), () => changeSetting(1));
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
  if (act === 'start') startRun();
  else if (act === 'gfx') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); saveSettings(); }
  else if (act === 'settings') openSettings('menu');
  else if (act === 'controls') { returnTo = state; state = 'controls'; ui.show('controls', true); }
}

function pauseAction(act) {
  sound.blip(true);
  if (act === 'resume') resume();
  else if (act === 'gfx') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); saveSettings(); }
  else if (act === 'settings') openSettings('paused');
  else if (act === 'controls') { returnTo = 'paused'; state = 'controls'; ui.show('controls', true); }
  else if (act === 'quit') toMenu();
}

function overAction(act) {
  sound.blip(true);
  if (act === 'retry') startRun();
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
  ui.show('settings', true);
}
function changeSetting(d) {
  const k = settingRows()[setNav.i].k;
  if (k === 'graphics') { settings.graphics = settings.graphics === 'rt' ? 'standard' : 'rt'; applyGraphics(); }
  else if (k === 'scale') { const i = SCALES.indexOf(settings.scale); settings.scale = SCALES[Math.max(0, Math.min(2, (i < 0 ? 2 : i) + d))]; pipe.setScale(settings.scale); onResize(); }
  else if (k === 'sens') settings.sens = Math.round(Math.max(0.4, Math.min(2.5, settings.sens + d * 0.1)) * 10) / 10;
  else if (k === 'look') { settings.look = settings.look === 'mouse' ? 'keys' : 'mouse'; if (settings.look === 'keys') releaseMouse(); }
  else if (k === 'mouseSens') settings.mouseSens = Math.round(Math.max(0.2, Math.min(4, settings.mouseSens + d * 0.1)) * 10) / 10;
  else if (k === 'invertY') settings.invertY = !settings.invertY;
  else if (k === 'speedo') settings.speedo = !settings.speedo;
  else if (k === 'aimAssist') settings.aimAssist = !settings.aimAssist;
  else if (k === 'volume') { settings.volume = Math.round(Math.max(0, Math.min(1, settings.volume + d * 0.1)) * 10) / 10; sound.setVolume(settings.volume); }
  else if (k === 'music') { settings.music = !settings.music; sound.musicOn = settings.music; }
  sound.blip();
  saveSettings();
  const i = setNav.i;
  ui.renderSettings(settingRows());
  setNav.set(i);
}
function closeOverlay() {
  ui.show('settings', false);
  ui.show('controls', false);
  state = returnTo;
}

// ---------------------------------------------------------------- run / waves
function startRun() {
  zombies.clear();
  clearPickups();
  fx.clear();
  player.reset(map.playerStart, map.playerYaw);
  arsenal.reset();
  arsenal.root.visible = true;
  player.flashOn = true;
  Object.assign(G, { wave: 0, credits: 0, kills: 0, heads: 0, earned: 0, levels: {}, spawnQ: [], phase: 'combat' });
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

function pickSpawn() {
  const far = map.spawns.filter((s) => s.distanceTo(player.pos) > 14);
  const list = far.length ? far : map.spawns;
  for (let k = 0; k < 8; k++) {
    const s = list[Math.floor(Math.random() * list.length)].clone();
    s.x += (Math.random() - 0.5) * 2; s.z += (Math.random() - 0.5) * 2;
    if (!world.isBlockedAt(s.x, s.z)) return s;
  }
  return list[0].clone();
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

function openShop() {
  state = 'shop';
  releaseMouse();
  arsenal.refill();
  ui.renderShop({ ...G, hp: player.hp, maxHp: player.maxHp }, G.levels, arsenal.owned);
  ui.show('shop', true);
  shopNav.set(shopNav.i || 0);
}

function shopBuy(id) {
  if (id === 'deploy') { ui.show('shop', false); sound.blip(true); nextWave(); return; }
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
  ui.renderShop({ ...G, hp: player.hp, maxHp: player.maxHp }, G.levels, arsenal.owned);
  shopNav.set(i);
}

function gameOver() {
  state = 'over';
  releaseMouse();
  deathT = 0;
  sound.gameOver();
  if (map.setAlarm) map.setAlarm(false);
  const best = store.get('nullwave.best', null);
  if (!best || G.wave > best.wave || (G.wave === best.wave && G.kills > best.kills)) {
    store.set('nullwave.best', { wave: G.wave, kills: G.kills, map: MAPS[mapIndex].name });
  }
  ui.stats(G);
  setTimeout(() => { if (state === 'over') { ui.show('over', true); overNav.set(0); } }, 1400);
}

function pause() { state = 'paused'; releaseMouse(); ui.show('pause', true); pauseNav.set(0); }
function resume() { ui.show('pause', false); state = 'playing'; grabMouse(); }

zombies.onKill = (z, head) => {
  const r = z.def.reward + (head ? 25 : 0);
  G.credits += r; G.earned += r; G.kills++;
  if (head) G.heads++;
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
};
zombies.onPlayerHit = (z) => {
  if (state !== 'playing') return;
  player.damage(z.def.dmg * (1 + (G.wave - 1) * 0.03), z.pos);
  sound.hurt();
  dmgFlash = 1;
  const bearing = THREE.MathUtils.radToDeg(Math.atan2(z.pos.x - player.pos.x, -(z.pos.z - player.pos.z)));
  ui.hurt(bearing - heading());
  if (!player.alive) gameOver();
};
const shotCtx = {
  world: null, zombies, player, aimAssist: true,
  onHit: (z, killed, head) => ui.hitmarker(killed, head),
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
      else if (code === 'KeyQ') arsenal.cycle(-1);
      else if (code === 'KeyE') arsenal.cycle(1);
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
      else if ((code === 'Enter' || code === 'Space') && !repeat) shopBuy(shopNav.current.dataset.u);
      else if (code === 'KeyN' && !repeat) shopBuy('deploy');
    } else if (state === 'over' && ui.isShown('over')) {
      if (code === 'ArrowUp' || code === 'KeyW') overNav.move(-1);
      else if (code === 'ArrowDown' || code === 'KeyS') overNav.move(1);
      else if ((code === 'Enter' || code === 'Space') && !repeat) overAction(overNav.current.dataset.act);
    }
  }
}

onAnyKey(() => sound.init());
window.addEventListener('pointerdown', () => { sound.init(); window.focus(); });

// ---------------------------------------------------------------- mouse look
// Pointer lock when allowed; if the page is sandboxed without it, mouse movement over the window still turns.
let mouseFire = false, locked = false, lockFailed = false, everLocked = false;
function lookOpts() { return { look: settings.look, mouseSens: settings.mouseSens, invertY: settings.invertY }; }
function wantMouse() { return settings.look === 'mouse' && state === 'playing'; }
function grabMouse() {
  if (settings.look !== 'mouse' || locked) return;
  const c = $('gl');
  try {
    const p = c.requestPointerLock && c.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { lockFailed = !everLocked; }
}
function releaseMouse() { if (document.pointerLockElement) document.exitPointerLock(); mouseFire = false; }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === $('gl');
  if (locked) { everLocked = true; lockFailed = false; }
  if (!locked) mouseFire = false;
  if (!locked && state === 'playing' && settings.look === 'mouse' && !lockFailed) pause();
});
document.addEventListener('pointerlockerror', () => {
  // a sandboxed page can never lock: fall back to plain mouse movement. Otherwise (e.g. right after Esc) a click retries.
  if (!everLocked) { lockFailed = true; ui.notice('Mouse capture is blocked here: keep the pointer inside the window', 3); }
  else if (state === 'playing') ui.notice('Click to capture the mouse', 2);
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
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseFire = false; });
window.addEventListener('contextmenu', (e) => { if (state === 'playing') e.preventDefault(); });

// ---------------------------------------------------------------- frame
let last = performance.now();
let t = 0;
const _fwd = new THREE.Vector3(), _p = new THREE.Vector3();

function updateRTLights() {
  const u = pipe.u;
  const lights = map.builder.rtLights;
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
    shotCtx.world = world;
    shotCtx.aimAssist = settings.aimAssist;
    arsenal.update(dt, keys.has('Space') || (settings.look === 'mouse' && mouseFire), shotCtx);
    G.flowT -= dt;
    if (G.flowT <= 0) { G.flowT = 0.25; world.updateFlow(player.pos.x, player.pos.z); }
    zombies.update(dt, t, player, world, pipe.rtEnabled ? pipe : null);
    updatePickups(dt);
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
  if (pipe.rtEnabled && !live && state !== 'over') { pipe.beginSpheres(); pipe.endSpheres(); }

  for (const f of map.builder.updaters) f(dt, t);
  camera.updateMatrixWorld();
  camera.getWorldDirection(_fwd);
  fx.update(dt, t, camera.position, pipe.u.uFlashPos.value, pipe.u.uFlashDir.value);
  if (lightning > 0) lightning = Math.max(0, lightning - dt * 2.5);
  rain.material.uniforms.uLightning.value = lightning;

  sound.setListener(camera.position, _fwd);
  sound.update(live && G.phase === 'combat' ? 1 : 0);

  if (pipe.rtEnabled) updateRTLights();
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
      wave: G.wave, left: G.spawnQ.length + zombies.aliveCount, credits: G.credits, kills: G.kills,
      mapShort: MAPS[mapIndex].name.split(' ')[0],
      hp: player.hp, maxHp: player.maxHp,
      gunName: st.name, ammo: arsenal.ammo[arsenal.current], mag: st.mag,
      reload: arsenal.reloading ? 1 - arsenal.reloadT / arsenal.reloadMax : 0,
      owned: arsenal.owned, current: arsenal.current,
      spread: st.spread + st.moveSpread * player.moveAmount + arsenal.kick * 0.05,
    });
    ui.movement(player.dashCharges, player.dashCharges < 2 ? player.dashRefill / 1.1 : 0, settings.speedo ? player.speed : -1, player.airJumps, player.wallRun);
    if (live) {
      const bearings = [];
      for (const z of zombies.list) {
        if (z.dead) continue;
        bearings.push(((THREE.MathUtils.radToDeg(Math.atan2(z.pos.x - player.pos.x, -(z.pos.z - player.pos.z))) % 360) + 360) % 360);
      }
      ui.compass(heading(), bearings);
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

window.__game = { get state() { return state; }, set state(v) { state = v; }, get world() { return world; }, G, player, zombies, arsenal, settings, pipe, startRun, selectMap, applyGraphics, openShop, nextWave, camera, get map() { return map; }, menuAction };

requestAnimationFrame(frame);
boot();
