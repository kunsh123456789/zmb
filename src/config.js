// Game tuning data. Everything balance-related lives here.

export const PAL = {
  lime: '#c8ff00',
  cobalt: '#2a2cff',
  black: '#0b0b0c',
  white: '#f1f1ec',
  red: '#ff3b1f',
  magenta: '#ff2fd0',
  cyan: '#38f0ff',
  orange: '#ff8a1f',
  pink: '#ff1f7a',
};

export const WEAPONS = [
  {
    id: 'rifle', slot: 1, name: 'VX-9 CARBINE', short: 'VX-9',
    dmg: 26, rpm: 620, mag: 30, reload: 1.55, spread: 0.008, moveSpread: 0.018,
    pellets: 1, range: 150, recoil: 0.010, kick: 0.05, sound: 'rifle',
    tracer: [2.2, 3.2, 0.2], price: 0,
    // feel: camera kick (rad) up / sideways, viewmodel punch, hip bloom per shot, ADS zoom
    rv: 0.0105, rh: 0.0045, vk: 0.05, vr: 0.07, bloom: 0.004, bloomMax: 0.028, adsFov: 52, adsTime: 0.17, adsZ: -0.37, fovPunch: 0.5, reloadKind: 'mag',
  },
  {
    id: 'shotgun', slot: 2, name: 'BRK-12 SCATTER', short: 'BRK-12',
    dmg: 15, rpm: 85, mag: 7, reload: 2.1, spread: 0.07, moveSpread: 0.02,
    pellets: 10, range: 40, recoil: 0.045, kick: 0.15, sound: 'shotgun',
    tracer: [3, 3, 3], price: 650,
    rv: 0.055, rh: 0.012, vk: 0.13, vr: 0.3, bloom: 0, bloomMax: 0, adsFov: 62, adsTime: 0.2, adsZ: -0.4, fovPunch: 3, reloadKind: 'shell', adsSpread: 0.65,
  },
  {
    id: 'smg', slot: 3, name: 'HX PULSE SMG', short: 'HX',
    dmg: 15, rpm: 950, mag: 45, reload: 1.8, spread: 0.022, moveSpread: 0.02,
    pellets: 1, range: 90, recoil: 0.006, kick: 0.03, sound: 'smg',
    tracer: [0.4, 2.8, 3.2], price: 950,
    rv: 0.0062, rh: 0.0055, vk: 0.03, vr: 0.04, bloom: 0.003, bloomMax: 0.03, adsFov: 58, adsTime: 0.13, adsZ: -0.35, fovPunch: 0.3, reloadKind: 'mag',
  },
  {
    id: 'rail', slot: 4, name: 'LANCE-0 RAILGUN', short: 'LANCE',
    dmg: 260, rpm: 50, mag: 4, reload: 2.6, spread: 0, moveSpread: 0.004,
    pellets: 1, range: 220, pierce: true, recoil: 0.05, kick: 0.22, sound: 'rail',
    tracer: [0.8, 0.9, 6], price: 2000,
    rv: 0.075, rh: 0.01, vk: 0.17, vr: 0.32, bloom: 0, bloomMax: 0, adsFov: 30, adsTime: 0.26, adsZ: -0.2, fovPunch: 4, reloadKind: 'mag',
  },
];

export const ZTYPES = {
  walker: { name: 'HUSK', hp: 70, speed: 1.45, dmg: 12, rate: 1.2, reach: 1.4, scale: 1, reward: 40, radius: 0.38 },
  runner: { name: 'SPRINTER', hp: 40, speed: 4.4, dmg: 8, rate: 0.8, reach: 1.35, scale: 0.93, reward: 60, radius: 0.34 },
  glitch: { name: 'CORRUPT', hp: 110, speed: 2.3, dmg: 14, rate: 1.0, reach: 1.4, scale: 1.0, reward: 120, radius: 0.38, teleport: true },
  brute: { name: 'BRUTE', hp: 520, speed: 1.2, dmg: 30, rate: 1.8, reach: 2.0, scale: 1.45, reward: 260, radius: 0.6, armor: 0.55 },
};

// How many of each zombie type a wave contains.
export function waveRoster(w) {
  const total = Math.round(6 + w * 3.2 + w * w * 0.15);
  const weights = {
    walker: 1,
    runner: w >= 2 ? 0.25 + w * 0.04 : 0,
    glitch: w >= 3 ? 0.12 + w * 0.025 : 0,
    brute: w >= 4 ? 0.04 + w * 0.012 : 0,
  };
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  const list = [];
  for (let i = 0; i < total; i++) {
    let r = Math.random() * sum;
    for (const [k, v] of Object.entries(weights)) {
      r -= v;
      if (r <= 0) { list.push(k); break; }
    }
  }
  // Boss waves: extra brutes every 5th wave.
  if (w % 5 === 0) for (let i = 0; i < 1 + Math.floor(w / 5); i++) list.push('brute');
  // Shuffle, but keep the first few as walkers so the wave ramps up.
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return {
    list,
    hpScale: 1 + (w - 1) * 0.09,
    speedScale: 1 + Math.min(0.25, (w - 1) * 0.015),
    maxAlive: Math.min(14 + w * 2, 36),
    interval: Math.max(0.35, 1.5 - w * 0.08),
  };
}

export const UPGRADES = [
  { id: 'w_shotgun', name: 'BRK-12 SCATTER', desc: 'Unlock: 10-pellet close-range shotgun', kind: 'weapon', weapon: 'shotgun', base: 650, max: 1 },
  { id: 'w_smg', name: 'HX PULSE SMG', desc: 'Unlock: 950 rpm pulse SMG', kind: 'weapon', weapon: 'smg', base: 950, max: 1 },
  { id: 'w_rail', name: 'LANCE-0 RAILGUN', desc: 'Unlock: piercing rail lance', kind: 'weapon', weapon: 'rail', base: 2000, max: 1 },
  { id: 'dmg', name: 'HOLLOW-POINT ROUNDS', desc: '+15% damage, all weapons', base: 400, step: 250, max: 8 },
  { id: 'rof', name: 'CYCLE ACCELERATOR', desc: '+10% fire rate', base: 350, step: 250, max: 6 },
  { id: 'mag', name: 'EXTENDED MAGS', desc: '+25% magazine size', base: 300, step: 200, max: 4 },
  { id: 'reload', name: 'AUTOLOADER', desc: '-15% reload time', base: 300, step: 200, max: 4 },
  { id: 'hp', name: 'SHELL PLATING', desc: '+25 max integrity', base: 450, step: 300, max: 6 },
  { id: 'armor', name: 'KINETIC WEAVE', desc: '-10% damage taken', base: 500, step: 350, max: 4 },
  { id: 'speed', name: 'SERVO TUNING', desc: '+8% move speed', base: 300, step: 200, max: 4 },
  { id: 'heal', name: 'FIELD REPAIR', desc: 'Restore full integrity', base: 200, step: 0, max: Infinity, kind: 'consumable' },
];

export function upgradeCost(u, level) {
  return u.base + (u.step || 0) * level;
}

export const MAPS = [
  { id: 'outpost', name: 'OUTPOST TAU-7', sub: 'Jungle compound: ruin, labs, crane yard', code: '809', weather: 'Heavy rain / lightning' },
  { id: 'city', name: 'SECTOR 9', sub: 'Neon district: rooftops, rail line, garage', code: '465', weather: 'Rain / neon haze' },
  { id: 'station', name: 'DECK 03', sub: 'Orbital hangar: catwalks, freighter', code: '772', weather: 'Vacuum / alarm lights' },
  { id: 'plant', name: 'PLANT 26', sub: 'Ration plant: conveyors, vats, crane', code: '026', weather: 'Sterile / pink light' },
];

export const DEFAULT_SETTINGS = {
  graphics: 'standard', // 'standard' | 'rt'
  scale: 1, // render scale
  sens: 1, // arrow-key look sensitivity
  v: 2, // settings version: saves from before v2 get mouse look, the new default
  look: 'mouse', // 'mouse' (mouse / touchpad with pointer lock) | 'keys' (arrow keys)
  mouseSens: 1,
  invertY: false,
  speedo: true, // speedometer under the crosshair
  aimAssist: true,
  volume: 0.8,
  music: true,
};
