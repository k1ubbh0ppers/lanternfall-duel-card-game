// Lanternfall Duel — HTML builders for cards, minions and panels.
// Pure string builders: main.js owns state and event wiring (via data-act
// attributes and one delegated click handler), this file owns how things look.
// Keywords are always double-coded — a coloured shape chip plus the word —
// so the board stays readable for colour-blind players and in thumbnails.

import { GUILDS, KEYWORDS, RARITY_COLOR, RARITY_GEM } from './cards.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function keywordChips(kwList, small = false) {
  if (!kwList?.length) return '';
  return `<span class="kw-row${small ? ' kw-small' : ''}">` + kwList.map((kw) => {
    const def = KEYWORDS[kw];
    if (!def) return '';
    return `<span class="kw" style="--kw:${def.color}" title="${esc(kw)}: ${esc(def.blurb)}">` +
      `<i>${def.shape}</i>${small ? '' : esc(kw)}</span>`;
  }).join('') + '</span>';
}

export function manaPips(mana, maxMana) {
  let pips = '';
  for (let i = 0; i < 10; i++) {
    const cls = i < mana ? 'pip on' : i < maxMana ? 'pip spent' : 'pip locked';
    pips += `<span class="${cls}"></span>`;
  }
  return `<span class="pips" title="Mana ${mana}/${maxMana}">${pips}</span>`;
}

// A full hand card. opts: playable, selected, costOverride, index (hotkey),
// locked (collection silhouette), fresh (just drawn, plays slide-in).
export function handCardHtml(card, opts = {}) {
  const g = GUILDS[card.guild];
  const cost = opts.costOverride ?? card.cost;
  const discounted = cost < card.cost;
  const cls = ['card', `guild-${card.guild}`,
    opts.playable ? 'playable' : 'unplayable',
    opts.selected ? 'selected' : '', opts.fresh ? 'fresh' : '',
    opts.locked ? 'locked-card' : ''].join(' ');
  const stats = card.type === 'minion'
    ? `<span class="stat atk" title="Attack">${card.atk}</span>
       <span class="stat hp" title="Health">${card.hp}</span>`
    : `<span class="stat spell-tag">SPELL</span>`;
  return `<button type="button" class="${cls}" style="--gc:${g.color};--gd:${g.deep};--glow:${g.glow}"
      data-act="${opts.act || 'hand'}" data-i="${opts.index ?? ''}" data-id="${card.id}"
      aria-label="${esc(card.name)}, cost ${cost}${card.type === 'minion' ? `, ${card.atk} attack, ${card.hp} health` : ', spell'}. ${esc(card.text)}">
    <span class="card-top">
      <span class="cost${discounted ? ' discounted' : ''}">${cost}</span>
      <span class="card-name">${opts.locked ? '???' : esc(card.name)}</span>
      <span class="rarity" style="color:${RARITY_COLOR[card.rarity]}" title="${card.rarity}">${RARITY_GEM[card.rarity]}</span>
    </span>
    <span class="card-art"><span class="card-glyph">${opts.locked ? '☾' : card.glyph}</span>
      <span class="card-guild">${g.glyph} ${esc(g.short)}</span></span>
    ${keywordChips(card.kw)}
    <span class="card-text">${opts.locked ? 'Locked — clear ladder stalls to reveal this card.' : esc(card.text)}</span>
    <span class="card-foot">${stats}${opts.hotkey ? `<span class="hotkey">${opts.hotkey}</span>` : ''}</span>
  </button>`;
}

// A minion on the table. opts: ready, selected, targetable, side, index, hit.
export function minionHtml(m, opts = {}) {
  const g = GUILDS[m.guild];
  const hurt = m.hp < m.maxHp;
  const cls = ['minion', `guild-${m.guild}`,
    opts.ready ? 'ready' : '', opts.selected ? 'selected' : '',
    opts.targetable ? 'targetable' : '', m.frozen ? 'frozen' : '',
    opts.hit ? 'just-hit' : '', opts.fresh ? 'fresh' : ''].join(' ');
  return `<button type="button" class="${cls}" style="--gc:${g.color};--gd:${g.deep};--glow:${g.glow}"
      data-act="minion" data-side="${opts.side}" data-i="${opts.index}"
      aria-label="${esc(m.name)}, ${m.atk} attack, ${m.hp} of ${m.maxHp} health${m.frozen ? ', frozen' : ''}">
    ${m.kw.includes('Ward') && m.wardUp ? '<span class="ward-ring" title="Ward: ignores first damage">◎</span>' : ''}
    ${m.frozen ? '<span class="frozen-tag">❄ FROZEN</span>' : ''}
    <span class="minion-glyph">${m.glyph}</span>
    <span class="minion-name">${esc(m.name)}</span>
    ${keywordChips(m.kw, true)}
    <span class="minion-stats">
      <span class="stat atk">${m.atk}</span>
      <span class="stat hp${hurt ? ' hurt' : ''}">${m.hp}</span>
    </span>
  </button>`;
}

export function emptySlotHtml(label) {
  return `<span class="empty-slot" aria-hidden="true"><span>${label}</span></span>`;
}

// Hero portrait block: face glyph, health orb, armor, deck/hand counts.
export function heroHtml(side, opts = {}) {
  const g = GUILDS[side.guild];
  const low = side.hp <= 8;
  return `<button type="button" class="hero ${opts.targetable ? 'targetable' : ''} ${low ? 'low-hp' : ''}"
      style="--gc:${g.color};--gd:${g.deep};--glow:${g.glow}"
      data-act="hero" data-side="${opts.sideKey}"
      aria-label="${esc(opts.name)}, ${side.hp} health${side.armor ? `, ${side.armor} armor` : ''}">
    <span class="hero-face">${g.glyph}</span>
    <span class="hero-meta">
      <span class="hero-name">${esc(opts.name)}</span>
      <span class="hero-sub">${esc(g.name)} · ${esc(opts.subtitle || '')}</span>
    </span>
    ${side.armor > 0 ? `<span class="armor-badge" title="Armor absorbs damage first">🛡 ${side.armor}</span>` : ''}
    <span class="hp-orb${low ? ' low' : ''}" title="Health">${side.hp}</span>
  </button>`;
}

export function cardBackHtml(guildId, count) {
  const g = GUILDS[guildId] || GUILDS.neutral;
  let backs = '';
  for (let i = 0; i < count; i++) {
    backs += `<span class="card-back" style="--gc:${g.color};--gd:${g.deep};transform:rotate(${(i - (count - 1) / 2) * 4}deg) translateY(${Math.abs(i - (count - 1) / 2) * 3}px)">
      <span class="back-glyph">${g.glyph}</span></span>`;
  }
  return `<span class="opp-hand" aria-label="Opponent holds ${count} cards">${backs}
    <span class="opp-hand-count">${count} in hand</span></span>`;
}

export function logHtml(entries) {
  const rows = entries.slice(-9).map((e) =>
    `<div class="log-row log-${e.kind || 'info'}">${esc(e.text)}</div>`).join('');
  return `<div class="battle-log" aria-live="polite"><div class="log-title">📜 Battle Log</div>${rows || '<div class="log-row">The lanterns are lit…</div>'}</div>`;
}

export function floatersHtml(floaters) {
  return floaters.map((f) =>
    `<span class="floater floater-${f.kind}" style="left:${f.x}%;top:${f.y}%">${esc(f.text)}</span>`).join('');
}

export function progressBar(value, goal, label) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, goal)) * 100)));
  return `<span class="progress" role="progressbar" aria-valuenow="${value}" aria-valuemax="${goal}" aria-label="${esc(label)}">
    <span class="progress-fill" style="width:${pct}%"></span>
    <span class="progress-text">${esc(label)} · ${value}/${goal}</span></span>`;
}

export function statTile(label, value, glyph) {
  return `<span class="stat-tile"><span class="stat-tile-glyph">${glyph}</span>
    <span class="stat-tile-value">${value}</span><span class="stat-tile-label">${esc(label)}</span></span>`;
}

// The little "how to play" strip reused on the title screen and pause menu.
export function howToPlayHtml() {
  return `<div class="howto">
    <div><b>1 · Play cards</b><span>Click a glowing card (or press 1–9). Spells and Surge effects then ask for a target.</span></div>
    <div><b>2 · Attack</b><span>Click a ready minion (green ring), then an enemy. ◆ Guard must be attacked first.</span></div>
    <div><b>3 · Hero power</b><span>2 mana, once per turn. Each guild bends the rules differently.</span></div>
    <div><b>4 · End turn</b><span>Space or the big button. Mana grows by 1 each round, up to 10.</span></div>
    <div><b>Keywords</b><span>◆ Guard · » Swift attacks at once · ☠ Venom destroys · ◎ Ward blocks one hit · ✦ Surge triggers on play · ♥ Drain heals you.</span></div>
    <div><b>Win</b><span>Drop the rival hero to 0 Health. Empty deck? Fatigue bites harder every draw.</span></div>
  </div>`;
}
