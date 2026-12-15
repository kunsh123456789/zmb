// DOM overlay: menus, HUD, shop. Everything navigable by keyboard (mouse works too).
import { MAPS, WEAPONS, UPGRADES, upgradeCost } from './config.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class ListNav {
  constructor(el, onPick) {
    this.el = el; this.i = 0; this.onPick = onPick;
    el.addEventListener('click', (e) => {
      const li = e.target.closest('li');
      if (!li) return;
      const idx = this.items().indexOf(li);
      if (idx >= 0) { this.set(idx); if (this.onPick) this.onPick(li, e); }
    });
  }
  items() { return [...this.el.children]; }
  set(i) {
    const it = this.items();
    if (!it.length) return;
    this.i = ((i % it.length) + it.length) % it.length;
    it.forEach((li, k) => li.classList.toggle('sel', k === this.i));
    const cur = it[this.i];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }
  move(d) { this.set(this.i + d); }
  get current() { return this.items()[this.i]; }
}

export class UI {
  constructor() {
    this.screens = ['boot', 'menu', 'settings', 'controls', 'hud', 'shop', 'pause', 'over'];
    // HP segments
    const hb = $('h-hpbar');
    hb.innerHTML = Array.from({ length: 20 }, () => '<i></i>').join('');
    this.hpSegs = [...hb.children];
    // map cards
    $('maps').innerHTML = MAPS.map((m) => `<div class="map" data-id="${m.id}"><div class="code">${m.code}</div><div class="nm">${esc(m.name)}</div><div class="sb">${esc(m.sub)}</div><div class="wx">${esc(m.weather)}</div></div>`).join('');
    // compass labels
    const strip = $('c-strip');
    const labels = [];
    for (let d = 0; d < 360; d += 15) {
      const card = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[d];
      labels.push(`<span class="${card ? 'card' : ''}" data-d="${d}">${card || (d % 30 === 0 ? d : '·')}</span>`);
    }
    strip.innerHTML = labels.join('');
    this.compassLabels = [...strip.children].map((el) => ({ el, d: +el.dataset.d }));
    this.blips = [];
    this.bannerT = 0;
    this.noticeT = 0;
    this.hurtT = 0;
    this.cache = {};
  }

  show(id, on = true) { $(id).classList.toggle('show', on); }
  only(...ids) { for (const s of this.screens) this.show(s, ids.includes(s)); }
  isShown(id) { return $(id).classList.contains('show'); }

  setBoot(msg, p) { $('boot-msg').textContent = msg; $('boot-bar').style.width = `${Math.round(p * 100)}%`; }

  setMapSel(i) {
    [...$('maps').children].forEach((el, k) => el.classList.toggle('sel', k === i));
  }

  setGfx(mode) {
    const t = mode === 'rt' ? 'Ray traced' : 'Standard';
    $('gfx-val').textContent = t; $('gfx-val2').textContent = t;
    $('h-rt').classList.toggle('on', mode === 'rt');
    $('h-rt').textContent = mode === 'rt' ? 'RAY TRACING ON' : '';
  }

  setBest(best) {
    $('best').textContent = best ? `Best: wave ${best.wave} on ${best.map} / ${best.kills} kills` : 'No runs recorded yet.';
  }

  // ---------- settings ----------
  renderSettings(rows, sel) {
    $('settings-items').innerHTML = rows.map((r) => `<li data-k="${r.k}"><span>${esc(r.label)}</span><span class="val"><i class="dec">&larr;</i>${esc(r.value)}<i class="inc">&rarr;</i></span></li>`).join('');
  }

  // ---------- HUD ----------
  setText(id, v) {
    if (this.cache[id] === v) return;
    this.cache[id] = v;
    $(id).textContent = v;
  }

  hud(s) {
    this.setText('h-wave', String(s.wave).padStart(2, '0'));
    this.setText('h-left', String(s.left).padStart(2, '0'));
    this.setText('h-cred', s.credits.toLocaleString('en-US'));
    this.setText('h-kills', String(s.kills));
    this.setText('h-map', s.mapShort);
    const hp = Math.ceil(s.hp);
    this.setText('h-hp', String(hp));
    const segs = Math.ceil((s.hp / s.maxHp) * 20);
    if (this.cache.segs !== segs) {
      this.cache.segs = segs;
      this.hpSegs.forEach((el, i) => el.classList.toggle('off', i >= segs));
    }
    $('h-hpbar').parentElement.classList.toggle('low', s.hp / s.maxHp < 0.3);
    this.setText('h-gun', s.gunName);
    this.setText('h-ammo', String(s.ammo));
    this.setText('h-mag', `/ ${s.mag}`);
    $('h-ammo').parentElement.classList.toggle('low', s.ammo <= Math.ceil(s.mag * 0.2));
    $('h-reload').classList.toggle('on', s.reload > 0);
    $('h-reloadbar').style.width = `${Math.round(s.reload * 100)}%`;
    const slotKey = WEAPONS.map((w) => (s.owned[w.id] ? 1 : 0) + (w.id === s.current ? 2 : 0)).join('');
    if (this.cache.slots !== slotKey) {
      this.cache.slots = slotKey;
      // owned weapons first, numbered by the key that selects them; locked ones after, unnumbered
      const own = WEAPONS.filter((w) => s.owned[w.id]), locked = WEAPONS.filter((w) => !s.owned[w.id]);
      $('h-slots').innerHTML = own.map((w, i) => `<div class="own ${w.id === s.current ? 'cur' : ''}">${i + 1} ${esc(w.short)}</div>`).join('')
        + locked.map((w) => `<div>&#9632; ${esc(w.short)}</div>`).join('');
    }
    $('cross').style.setProperty('--g', `${Math.round(6 + s.spread * 500)}px`);
    $('cross').style.opacity = String(Math.max(0, 1 - (s.aim || 0) * 2.5));
  }

  movement(charges, refill, speed, airJumps, wallRun) {
    const key = `${charges}|${Math.round(refill * 10)}|${speed < 0 ? -1 : Math.round(speed * 2)}|${wallRun}`;
    if (this.cache.mv === key) return;
    this.cache.mv = key;
    for (let i = 0; i < 2; i++) {
      const el = $('h-d' + i);
      el.classList.toggle('on', i < charges);
      el.firstChild.style.width = i === charges ? `${Math.round(refill * 100)}%` : '0';
    }
    const b = $('h-speed');
    b.textContent = speed < 0.8 ? "" : `${speed.toFixed(1)} m/s`;
    b.classList.toggle('fast', speed > 12);
    $('h-mv').classList.toggle('wr', !!wallRun);
  }

  compass(heading, zombieBearings) {
    const W = $('compass').clientWidth;
    const ppd = W / 180;
    for (const l of this.compassLabels) {
      let r = l.d - heading;
      r = ((r + 540) % 360) - 180;
      l.el.style.left = `${W / 2 + r * ppd}px`;
      l.el.style.display = Math.abs(r) < 95 ? '' : 'none';
    }
    const box = $('c-blips');
    while (this.blips.length < zombieBearings.length) { const i = document.createElement('i'); box.appendChild(i); this.blips.push(i); }
    this.blips.forEach((b, k) => {
      if (k >= zombieBearings.length) { b.style.display = 'none'; return; }
      let r = zombieBearings[k] - heading;
      r = ((r + 540) % 360) - 180;
      b.style.display = Math.abs(r) < 90 ? '' : 'none';
      b.style.left = `${W / 2 + r * ppd}px`;
    });
  }

  hitmarker(kill, head) {
    const h = $('hitm');
    h.classList.remove('on', 'kill', 'head');
    void h.offsetWidth;
    h.classList.add('on');
    if (kill) h.classList.add('kill');
    else if (head) h.classList.add('head');
  }

  hurt(relAngleDeg) {
    const h = $('hurt');
    h.style.transform = `rotate(${relAngleDeg}deg)`;
    h.classList.add('on');
    this.hurtT = 0.15;
  }

  banner(main, sub = '', alt = false, dur = 2.6) {
    const b = $('banner');
    $('b-main').textContent = main;
    $('b-sub').textContent = sub;
    b.classList.toggle('alt', alt);
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    this.bannerT = dur;
  }

  notice(text, dur = 1.6) {
    $('notice').textContent = text;
    $('notice').classList.add('on');
    this.noticeT = dur;
  }

  tick(dt) {
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) $('banner').classList.remove('on'); }
    if (this.noticeT > 0) { this.noticeT -= dt; if (this.noticeT <= 0) $('notice').classList.remove('on'); }
    if (this.hurtT > 0) { this.hurtT -= dt; if (this.hurtT <= 0) $('hurt').classList.remove('on'); }
  }

  // ---------- shop ----------
  renderShop(state, levels, owned) {
    $('s-cred').textContent = state.credits.toLocaleString('en-US');
    $('s-sub').textContent = `Wave ${state.wave} cleared. +${state.bonus} credit bonus. Spend now, then deploy wave ${state.wave + 1}.`;
    const rows = UPGRADES.map((u) => {
      const lvl = levels[u.id] || 0;
      const maxed = u.kind === 'weapon' ? owned[u.weapon] : lvl >= u.max;
      const cost = upgradeCost(u, lvl);
      const can = !maxed && state.credits >= cost && !(u.id === 'heal' && state.hp >= state.maxHp);
      const pips = u.kind ? '' : Array.from({ length: Math.min(u.max, 8) }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
      return `<li data-u="${u.id}" class="${can ? '' : 'na'}"><span><span class="nm">${esc(u.name)}</span><span class="ds">${esc(u.desc)}</span></span><span class="pips">${pips}</span><span class="cost">${maxed ? (u.kind === 'weapon' ? 'OWNED' : 'MAX') : cost}</span></li>`;
    });
    rows.push(`<li data-u="deploy" class="deploy"><span>Deploy wave ${state.wave + 1}</span><span></span><span class="cost">N</span></li>`);
    $('shop-items').innerHTML = rows.join('');
  }

  stats(s) {
    $('stats').innerHTML = [
      ['Wave', s.wave], ['Kills', s.kills], ['Headshots', s.heads], ['Credits', s.earned.toLocaleString('en-US')],
    ].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
  }
}
