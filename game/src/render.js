// Lanternfall Duel v2 — background canvas + HTML builders for cards/minions.
// Keywords are double-coded (coloured shape chip + word) so the board stays
// readable in thumbnails and for colour-blind players.

import { GUILDS, KEYWORDS, RARITY_LABEL } from './cards.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

export function kwChips(kwList, compact = false) {
  if (!kwList || !kwList.length) return '';
  return `<span class="kw-row">${kwList.map((k) => {
    const def = KEYWORDS[k];
    if (!def) return '';
    return `<span class="kw-chip" style="--kw:${def.color}" title="${esc(def.help)}">${def.shape}${compact ? '' : ` ${def.label}`}</span>`;
  }).join('')}</span>`;
}

export function cardHtml(card, opts = {}) {
  const g = GUILDS[card.guild];
  const cost = opts.costOverride != null ? opts.costOverride : card.cost;
  const classes = ['card', `guild-${card.guild}`, `rarity-${card.rarity}`];
  if (opts.playable) classes.push('playable');
  if (opts.selected) classes.push('selected');
  if (opts.dim) classes.push('dim');
  if (opts.fresh) classes.push('fresh');
  if (opts.locked) classes.push('locked');
  const style = `--g1:${g.colors[0]};--g2:${g.colors[1]};--deep:${g.deep}` +
    (opts.rotate != null ? `;--rot:${opts.rotate}deg;--lift:${opts.lift || 0}px;z-index:${opts.z || 1}` : '');
  const attrs = opts.attrs || '';
  const tag = opts.button ? 'button' : 'article';
  const typeLine = card.type === 'minion' ? `${g.icon} ${g.name} Minion` : `${g.icon} ${g.name} Spell`;
  return `<${tag} class="${classes.join(' ')}" style="${style}" ${attrs} aria-label="${esc(card.name)}, cost ${cost}">
    <span class="cost-gem" title="Mana cost">${cost}</span>
    <span class="rarity-gem rarity-${card.rarity}" title="${RARITY_LABEL[card.rarity]}"></span>
    <span class="card-art"><span class="card-glyph">${card.glyph}</span><span class="card-guild-mark">${g.icon}</span></span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-type">${typeLine} · ${RARITY_LABEL[card.rarity]}</span>
    ${kwChips(card.kw)}
    <span class="card-text">${esc(card.text)}</span>
    ${card.type === 'minion' ? `<span class="badge atk-badge" title="Attack">⚔ ${card.atk}</span><span class="badge hp-badge" title="Health">♥ ${card.hp}</span>` : '<span class="spell-seal">✦</span>'}
    ${opts.copies != null ? `<span class="copies">×${opts.copies}</span>` : ''}
    ${opts.locked ? '<span class="lock-veil">🔒</span>' : ''}
  </${tag}>`;
}

export function minionHtml(m, opts = {}) {
  const g = GUILDS[m.guild] || GUILDS.neutral;
  const classes = ['minion', `rarity-${m.rarity || 'common'}`];
  if (opts.ready) classes.push('ready');
  if (opts.selected) classes.push('selected');
  if (opts.targetable) classes.push('targetable');
  if (m.frozen) classes.push('frozen');
  if (opts.fresh) classes.push('fresh');
  if (opts.lunging) classes.push('lunging');
  if (opts.enemy) classes.push('from-enemy');
  const hurt = m.hp < m.maxHp;
  const buffed = m.atk > m.baseAtk;
  const style = `--g1:${g.colors[0]};--g2:${g.colors[1]};--deep:${g.deep}`;
  const tag = opts.button ? 'button' : 'article';
  return `<${tag} class="${classes.join(' ')}" style="${style}" ${opts.attrs || ''}
      aria-label="${esc(m.name)}, ${m.atk} attack, ${m.hp} health">
    ${m.shield ? '<span class="shield-ring" title="Shield"></span>' : ''}
    <span class="minion-art">${m.glyph}</span>
    <span class="minion-name">${esc(m.name)}</span>
    ${kwChips(m.kw, true)}
    ${m.frozen ? '<span class="status-tag frozen-tag">❄ Frozen</span>' : ''}
    ${m.kw.includes('rebirth') && !m.reborn ? '<span class="status-tag rebirth-tag">☾ Rebirth</span>' : ''}
    <span class="badge atk-badge ${buffed ? 'buffed' : ''}">⚔ ${m.atk}</span>
    <span class="badge hp-badge ${hurt ? 'hurt' : ''}">♥ ${m.hp}</span>
  </${tag}>`;
}

export function heroHtml(side, opts = {}) {
  const g = GUILDS[side.guild] || GUILDS.neutral;
  const classes = ['hero'];
  if (opts.targetable) classes.push('targetable');
  if (opts.active) classes.push('active-turn');
  const pct = Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100));
  const tag = opts.button ? 'button' : 'div';
  return `<${tag} class="${classes.join(' ')}" style="--g1:${g.colors[0]};--g2:${g.colors[1]}" ${opts.attrs || ''}
      aria-label="${esc(side.name)}, ${side.hp} health${side.armor ? `, ${side.armor} armor` : ''}">
    <span class="hero-portrait">${opts.glyph || g.icon}</span>
    <span class="hero-meta">
      <span class="hero-name">${esc(side.name)}</span>
      <span class="hero-sub">${g.icon} ${g.name}${opts.sub ? ` · ${esc(opts.sub)}` : ''}</span>
      <span class="hp-bar"><span class="hp-fill" style="width:${pct}%"></span></span>
    </span>
    <span class="hero-hp">♥ ${side.hp}${side.armor ? `<span class="armor-pip">🛡 ${side.armor}</span>` : ''}</span>
  </${tag}>`;
}

export function manaHtml(side) {
  let gems = '';
  for (let i = 0; i < side.maxMana; i++) {
    gems += `<span class="mana-gem ${i < side.mana ? 'full' : 'spent'}"></span>`;
  }
  return `<span class="mana-row" title="Mana ${side.mana}/${side.maxMana}"><span class="mana-num">${side.mana}/${side.maxMana}</span>${gems}</span>`;
}

// ---------------- animated night-market background ----------------
export function startBackground(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0; let raf = 0;
  const stars = Array.from({ length: 130 }, () => ({
    x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.6 + 0.4,
    tw: Math.random() * Math.PI * 2,
  }));
  const lanterns = Array.from({ length: 26 }, (_, i) => ({
    x: (i + 0.5) / 26 + (Math.random() - 0.5) * 0.02,
    row: i % 3, phase: Math.random() * Math.PI * 2,
    hue: [18, 38, 330, 168, 265][i % 5], size: 9 + Math.random() * 9,
  }));
  const sparks = Array.from({ length: 46 }, () => ({
    x: Math.random(), y: Math.random(), s: Math.random() * 2 + 0.6,
    v: 0.00012 + Math.random() * 0.0003, drift: Math.random() * Math.PI * 2,
  }));

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0d0b2e');
    sky.addColorStop(0.45, '#1d1450');
    sky.addColorStop(0.78, '#3a1c5e');
    sky.addColorStop(1, '#57204a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // moon with halo
    const mx = w * 0.86; const my = h * 0.14;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 130);
    halo.addColorStop(0, 'rgba(220,232,255,.55)');
    halo.addColorStop(1, 'rgba(220,232,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, 130, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef3ff';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,205,240,.5)';
    ctx.beginPath(); ctx.arc(mx - 11, my - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 13, my + 12, 5, 0, Math.PI * 2); ctx.fill();

    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + s.tw));
      ctx.fillStyle = `rgba(255,246,220,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // lantern strings (catenary-ish sag), swaying
    for (let row = 0; row < 3; row++) {
      const baseY = h * (0.05 + row * 0.085);
      ctx.strokeStyle = 'rgba(20,12,40,.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const sag = Math.sin((x / w) * Math.PI) * 26;
        const y = baseY + sag;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const L of lanterns) {
      const sag = Math.sin(L.x * Math.PI) * 26;
      const sway = Math.sin(t / 1400 + L.phase) * 5;
      const x = L.x * w + sway;
      const y = h * (0.05 + L.row * 0.085) + sag + 16;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, L.size * 3.4);
      glow.addColorStop(0, `hsla(${L.hue},95%,68%,.75)`);
      glow.addColorStop(1, `hsla(${L.hue},95%,60%,0)`);
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, L.size * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `hsl(${L.hue},88%,62%)`;
      ctx.beginPath(); ctx.ellipse(x, y, L.size * 0.82, L.size, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,.9)';
      ctx.beginPath(); ctx.ellipse(x, y, L.size * 0.34, L.size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,30,10,.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y - L.size); ctx.lineTo(x - sway * 0.4, y - L.size - 13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + L.size); ctx.lineTo(x, y + L.size + 9); ctx.stroke();
    }

    // stall rooftops silhouette along the bottom
    ctx.fillStyle = 'rgba(10,7,30,.88)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    const roofs = 9;
    for (let i = 0; i < roofs; i++) {
      const x0 = (i / roofs) * w;
      const x1 = ((i + 1) / roofs) * w;
      const peak = h * (0.9 - (i % 3) * 0.022);
      ctx.lineTo(x0, h * 0.955);
      ctx.lineTo((x0 + x1) / 2, peak);
      ctx.lineTo(x1, h * 0.955);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // warm windows
    ctx.fillStyle = 'rgba(255,190,90,.5)';
    for (let i = 0; i < 26; i++) {
      const x = ((i * 173) % 997) / 997 * w;
      const y = h * (0.955 + ((i * 37) % 30) / 1000);
      ctx.fillRect(x, y, 7, 5);
    }

    for (const p of sparks) {
      p.y -= p.v;
      if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      const x = (p.x + Math.sin(t / 1600 + p.drift) * 0.006) * w;
      ctx.fillStyle = 'rgba(255,205,120,.75)';
      ctx.beginPath(); ctx.arc(x, p.y * h, p.s, 0, Math.PI * 2); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
}
