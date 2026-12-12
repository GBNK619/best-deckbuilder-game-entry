// EMBER LEDGER — engine and rendering
// Systems in this file:
//   1. Seeded RNG (mulberry32) — same seed, same map / drafts / foes
//   2. Run state + branching 12-floor map generation
//   3. Inline-SVG creatures, hero, and map (no external assets)
//   4. Combat: energy, hand, block, statuses, honest enemy intents
//   5. Rooms: draft, rest, shop, event, elite, boss, win / lose
//   6. Deterministic screenshot poses (?shot=start|play|return|end&seed=N)
import { CARDS, ENEMIES, RELICS, POTIONS, EVENTS, STARTING_DECK, STATUS_INFO } from './data.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $app = document.getElementById('app');
const cardById = Object.fromEntries(CARDS.map(c => [c.id, c]));
const enemyById = Object.fromEntries(ENEMIES.map(e => [e.id, e]));
const relicById = Object.fromEntries(RELICS.map(r => [r.id, r]));
const potionById = Object.fromEntries(POTIONS.map(p => [p.id, p]));

// ---------- 1. seeded RNG ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(7);
const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)); // inclusive int
const pick = arr => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- 2. run state + map ----------
let uidSeq = 1;
const newCard = id => ({ uid: uidSeq++, id, up: false });
function cardDef(inst) {
  const base = cardById[inst.id];
  return inst.up && base.up ? { ...base, ...base.up, name: base.name + '+' } : base;
}

const FLOOR_COUNTS = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 1]; // 12 floors, boss last
function nodeTypesForFloor(floor, count) {
  if (floor === 12) return ['boss'];
  if (floor === 1) return Array(count).fill('battle');
  if (floor === 11) return ['rest', 'battle'].slice(0, count);
  const pool = ['battle', 'battle', 'battle', 'event'];
  if (floor >= 3) pool.push('rest');
  if (floor === 4 || floor === 7 || floor === 10) pool.push('shop', 'shop');
  if (floor === 5 || floor === 8 || floor === 9) pool.push('elite');
  const types = [];
  for (let i = 0; i < count; i++) types.push(pick(pool));
  if (!types.includes('battle')) types[0] = 'battle';
  if ((floor === 5 || floor === 8) && !types.includes('elite')) types[count - 1] = 'elite';
  if ((floor === 4 || floor === 7 || floor === 10) && !types.includes('shop')) types[0] = 'shop';
  return types;
}
function generateMap() {
  const floors = [];
  for (let f = 1; f <= 12; f++) {
    const count = FLOOR_COUNTS[f - 1];
    const types = nodeTypesForFloor(f, count);
    floors.push(types.map((type, i) => ({
      id: `f${f}n${i}`, floor: f, index: i, type, edges: [],
      x: count === 1 ? 0.5 : 0.16 + (0.68 * i) / (count - 1),
    })));
  }
  for (let f = 0; f < 11; f++) {
    const cur = floors[f], next = floors[f + 1];
    for (const node of cur) {
      const sorted = [...next].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.edges.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.edges.push(sorted[1].id);
    }
    // guarantee every next-floor node is reachable
    for (const target of next) {
      if (!cur.some(n => n.edges.includes(target.id))) {
        const nearest = [...cur].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.edges.push(target.id);
      }
    }
  }
  return floors;
}

let S = null; // whole game state
function newRun(seed) {
  rng = mulberry32(seed);
  uidSeq = 1;
  const map = generateMap();
  return {
    seed, screen: 'map', map,
    hp: 75, maxHp: 75, gold: 99,
    deck: STARTING_DECK.map(newCard),
    relics: [], potions: ['fire'],
    currentNode: null, completed: new Set(),
    available: new Set(map[0].map(n => n.id)),
    floor: 0, combat: null, reward: null, room: null,
    selected: -1, pendingPotion: -1, busy: false,
    overlay: null, // 'help' | 'map' | 'deck'
    log: [], banner: '',
    stats: { turns: 0, cardsPlayed: 0, dmgDealt: 0, kills: 0, fightsWon: 0, goldEarned: 0 },
    won: false, transient: {},
  };
}
const nodeById = id => S.map.flat().find(n => n.id === id);
const hasRelic = id => S.relics.includes(id);
function gainGold(n) { S.gold += n; S.stats.goldEarned += n; }
function healPlayer(n) { S.hp = Math.min(S.maxHp, S.hp + n); }
function addLog(html) { S.log.push(html); if (S.log.length > 7) S.log.shift(); }
function score() {
  const st = S.stats;
  return S.floor * 100 + st.kills * 25 + st.fightsWon * 40 + S.gold + S.hp * 2
    + S.deck.length * 10 + S.relics.length * 60 + (S.won ? 500 : 0);
}

// ---------- 3. inline-SVG creatures + hero ----------
function creatureSVG(kind, body, accent) {
  const eye = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.48}" fill="#160f08"/>`;
  const extras = {
    rat: `<circle cx="52" cy="52" r="20" fill="${body}"/><circle cx="148" cy="52" r="20" fill="${body}"/>
      <circle cx="52" cy="52" r="10" fill="${accent}"/><circle cx="148" cy="52" r="10" fill="${accent}"/>
      <path d="M168 150 Q196 138 190 108" stroke="${accent}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M82 128 L100 142 L118 128 L112 146 L88 146 Z" fill="#fff"/>`,
    imp: `<path d="M48 62 L22 18 L66 40 Z" fill="${accent}"/><path d="M152 62 L178 18 L134 40 Z" fill="${accent}"/>
      <path d="M30 108 Q4 92 14 64 Q40 76 44 96 Z" fill="${body}" opacity=".75"/>
      <path d="M170 108 Q196 92 186 64 Q160 76 156 96 Z" fill="${body}" opacity=".75"/>
      <path d="M78 126 Q100 142 122 126" stroke="#160f08" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    hound: `<path d="M44 70 L30 24 L72 48 Z" fill="${body}"/><path d="M156 70 L170 24 L128 48 Z" fill="${body}"/>
      <ellipse cx="100" cy="128" rx="34" ry="22" fill="${accent}" opacity=".55"/>
      <path d="M78 132 L88 148 L98 134 L108 148 L118 132" fill="#fff"/>
      <path d="M60 44 Q100 22 140 44" stroke="${accent}" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    scribe: `<path d="M100 14 Q158 44 152 118 L48 118 Q42 44 100 14Z" fill="${body}"/>
      <rect x="58" y="128" width="84" height="54" rx="7" fill="#f3e5c3" stroke="${accent}" stroke-width="4"/>
      <path d="M70 144 H130 M70 158 H130 M70 172 H112" stroke="${accent}" stroke-width="4"/>
      <circle cx="100" cy="92" r="26" fill="#241a0e"/>`,
    golem: `<rect x="42" y="38" width="116" height="104" rx="16" fill="${body}"/>
      <rect x="16" y="84" width="34" height="78" rx="13" fill="${body}"/><rect x="150" y="84" width="34" height="78" rx="13" fill="${body}"/>
      <path d="M58 62 L84 84 L66 104 M138 58 L118 88 L140 112" stroke="${accent}" stroke-width="5" fill="none"/>
      <rect x="72" y="118" width="56" height="12" rx="6" fill="#160f08"/>`,
    acolyte: `<path d="M100 12 Q156 40 150 122 L50 122 Q44 40 100 12Z" fill="${body}"/>
      <circle cx="100" cy="84" r="30" fill="#16240f"/>
      <path d="M138 122 h16 l7 34 a12 12 0 0 1 -12 14 h-6 a12 12 0 0 1 -12 -14 Z" fill="${accent}" opacity=".9"/>
      <circle cx="146" cy="152" r="6" fill="#eaffd8"/>`,
    wraith: `<path d="M46 168 Q36 66 100 30 Q164 66 154 168 L132 146 L112 170 L92 146 L70 170 Z" fill="${body}" opacity=".88"/>
      <ellipse cx="100" cy="112" rx="17" ry="24" fill="#12303f"/>
      <path d="M40 96 Q12 108 22 134 M160 96 Q188 108 178 134" stroke="${accent}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    knight: `<path d="M56 150 L62 58 Q100 30 138 58 L144 150 Z" fill="${body}"/>
      <path d="M100 30 Q126 6 150 16 Q124 30 112 48Z" fill="${accent}"/>
      <rect x="66" y="84" width="68" height="11" rx="5" fill="#160f08"/>
      <path d="M158 60 L176 138 M146 96 H182" stroke="#d9dee6" stroke-width="8" stroke-linecap="round"/>
      <path d="M30 96 L52 88 L52 140 Q41 152 30 140Z" fill="${accent}"/>`,
    revenant: `<path d="M62 52 L74 22 L92 44 L104 16 L118 44 L134 24 L140 56Z" fill="${accent}"/>
      <path d="M52 168 Q46 76 100 56 Q154 76 148 168 L126 148 L104 170 L82 148Z" fill="${body}"/>
      <path d="M74 112 H126 M78 130 H122 M84 148 H116" stroke="${accent}" stroke-width="5"/>
      <circle cx="100" cy="94" r="9" fill="${accent}"/>`,
    auditor: `<rect x="58" y="8" width="84" height="58" rx="8" fill="#0d0a07" stroke="${accent}" stroke-width="4"/>
      <rect x="40" y="62" width="120" height="12" rx="6" fill="#0d0a07" stroke="${accent}" stroke-width="3"/>
      <path d="M52 178 Q48 96 100 82 Q152 96 148 178Z" fill="${body}"/>
      <path d="M100 104 V150 M66 116 H134 M66 116 L52 140 H80Z M134 116 L120 140 H148Z" stroke="${accent}" stroke-width="5" fill="none"/>
      <circle cx="100" cy="96" r="8" fill="${accent}"/>`,
  }[kind] || '';
  const bodyShape = ['golem', 'knight', 'auditor'].includes(kind) ? ''
    : `<ellipse cx="100" cy="112" rx="58" ry="62" fill="${body}"/>
       <ellipse cx="100" cy="136" rx="34" ry="36" fill="${accent}" opacity=".28"/>`;
  const eyes = kind === 'scribe' || kind === 'acolyte'
    ? `<circle cx="88" cy="88" r="6" fill="${accent}"/><circle cx="112" cy="88" r="6" fill="${accent}"/>`
    : kind === 'knight' ? `<circle cx="84" cy="89" r="5" fill="${accent}"/><circle cx="116" cy="89" r="5" fill="${accent}"/>`
    : kind === 'auditor' ? `<circle cx="82" cy="80" r="6" fill="${accent}"/><circle cx="118" cy="80" r="6" fill="${accent}"/>`
    : eye(78, 92) + eye(122, 92);
  return `<svg viewBox="0 0 200 190" role="img" aria-label="${esc(kind)}">${bodyShape}${extras}${eyes}</svg>`;
}
function heroSVG() {
  return `<svg viewBox="0 0 200 190" role="img" aria-label="The Ledgerkeeper">
    <path d="M100 10 Q162 42 154 150 L46 150 Q38 42 100 10Z" fill="#5a3410"/>
    <path d="M100 26 Q146 52 140 140 L60 140 Q54 52 100 26Z" fill="#7a4a1e"/>
    <circle cx="100" cy="82" r="31" fill="#f0c8a0"/>
    <circle cx="88" cy="80" r="5" fill="#241a0e"/><circle cx="112" cy="80" r="5" fill="#241a0e"/>
    <path d="M88 98 Q100 106 112 98" stroke="#8a5a2a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="56" y="122" width="88" height="56" rx="7" fill="#f3e5c3" stroke="#b34a08" stroke-width="5"/>
    <path d="M100 122 V178 M68 138 H90 M68 152 H90 M110 138 H132 M110 152 H132" stroke="#8a6a34" stroke-width="4"/>
    <circle cx="100" cy="40" r="11" fill="#ff7a1a"/><circle cx="100" cy="40" r="5" fill="#ffd28a"/>
  </svg>`;
}

// ---------- rendering helpers ----------
function statusChips(st) {
  const chips = [];
  if (st.str) chips.push(`<span class="chip good" data-tip="${STATUS_INFO.strength}">♞ STR ${st.str}</span>`);
  if (st.vuln) chips.push(`<span class="chip bad" data-tip="${STATUS_INFO.vulnerable}">✠ Vuln ${st.vuln}</span>`);
  if (st.weak) chips.push(`<span class="chip bad" data-tip="${STATUS_INFO.weak}">⌁ Weak ${st.weak}</span>`);
  if (st.poison) chips.push(`<span class="chip poison" data-tip="${STATUS_INFO.poison}">☣ Poison ${st.poison}</span>`);
  if (st.thorns) chips.push(`<span class="chip good" data-tip="${STATUS_INFO.thorns}">♣ Thorns ${st.thorns}</span>`);
  if (st.regen) chips.push(`<span class="chip good" data-tip="${STATUS_INFO.regen}">❀ Regen ${st.regen}</span>`);
  return chips.join('') || '<span class="chip">No statuses</span>';
}
function cardHTML(inst, opts = {}) {
  const c = cardDef(inst);
  const rot = opts.rot ?? 0;
  const classes = ['card', c.rarity, opts.static ? 'static' : '',
    opts.selected ? 'selected' : '', opts.unplayable ? 'unplayable' : ''].join(' ');
  const action = opts.action ? `data-action="${opts.action}" data-arg="${opts.arg ?? ''}"` : '';
  return `<button class="${classes}" style="--rot:${rot}deg" ${action}
      aria-label="${esc(c.name)}, cost ${c.cost}">
    <span class="cost">${c.cost}</span>
    <span class="cname">${esc(c.name)}</span>
    <span class="ctype">${c.type} · ${c.rarity}${c.exhaust ? ' · Exhaust' : ''}</span>
    <span class="cart">${c.glyph}</span>
    <span class="cdesc">${c.desc}</span>
    ${opts.key ? `<span class="ckey">${opts.key}</span>` : ''}
  </button>`;
}
function topbarHTML() {
  const hpPct = Math.max(0, Math.round((S.hp / S.maxHp) * 100));
  const relics = S.relics.map(id => {
    const r = relicById[id];
    return `<span class="relic" data-tip="${esc(r.name)} — ${esc(r.desc)}">${r.glyph}</span>`;
  }).join('');
  const potions = S.potions.map((id, i) => {
    const p = potionById[id];
    const usable = S.screen === 'combat' && !S.busy;
    return `<button class="potion" data-action="potion" data-arg="${i}" ${usable ? '' : 'disabled'}
      data-tip="${esc(p.name)} — ${esc(p.desc)}">${p.glyph}</button>`;
  }).join('');
  return `<div class="topbar">
    <span class="brand">EMBER LEDGER <small>SEED ${S.seed}</small></span>
    <span class="stat">♥ <span class="hpbar"><i style="width:${hpPct}%"></i><b>${S.hp} / ${S.maxHp}</b></span></span>
    <span class="stat" style="color:var(--gold)">● ${S.gold} gold</span>
    <span class="stat">Floor ${Math.max(1, S.floor)} / 12</span>
    <span class="stat">▤ Deck ${S.deck.length}</span>
    <span class="relics">${relics}${potions}</span>
    <button class="iconbtn" data-action="deck">Deck</button>
    <button class="iconbtn" data-action="mapToggle">Map (M)</button>
    <button class="iconbtn" data-action="mute">${isMuted() ? 'Sound: off' : 'Sound: on'}</button>
    <button class="iconbtn" data-action="help">? Help</button>
  </div>`;
}
function minimapHTML() {
  const rows = [...S.map].reverse().map(floorNodes => {
    const dots = floorNodes.map(n => {
      const cls = n.type === 'boss' ? 'boss' : S.completed.has(n.id) ? 'done'
        : (S.currentNode === n.id || S.available.has(n.id)) ? 'now' : '';
      const glyph = { battle: '⚔', elite: '♛', rest: '✚', shop: '$', event: '?', boss: '☠' }[n.type];
      return `<span class="mdot ${cls}">${glyph}</span>`;
    }).join('');
    return `<div class="mrow"><span style="width:26px">F${floorNodes[0].floor}</span>${dots}</div>`;
  }).join('');
  return `<h3>THE VAULT — 12 FLOORS</h3><div class="minimap">${rows}</div>`;
}

// ---------- 4. combat ----------
function makeEnemy(id) {
  const def = enemyById[id];
  const scale = def.boss ? 1 : def.elite ? 1 + S.floor * 0.03 : 1 + (S.floor - 1) * 0.06;
  const hp = Math.round(def.hp * scale);
  return {
    uid: uidSeq++, defId: id, name: def.name, kind: def.kind, body: def.body, accent: def.accent,
    hp, maxHp: hp, block: 0, elite: !!def.elite, boss: !!def.boss, phase2: false,
    st: { vuln: 0, weak: 0, poison: 0, str: 0 }, intentIdx: 0,
  };
}
function encounterFor(node) {
  if (node.type === 'boss') return ['auditor'];
  if (node.type === 'elite') {
    const elite = pick(ENEMIES.filter(e => e.elite)).id;
    return S.floor >= 8 && rng() < 0.5 ? [elite, pick(ENEMIES.filter(e => e.tier === 1)).id] : [elite];
  }
  const tier1 = ENEMIES.filter(e => e.tier === 1).map(e => e.id);
  const tier2 = ENEMIES.filter(e => e.tier === 2).map(e => e.id);
  if (S.floor <= 1) return shuffle(tier1).slice(0, ri(1, 2));
  if (S.floor <= 4) return shuffle([...tier1, ...tier1, ...tier2]).slice(0, 2);
  if (S.floor <= 8) return shuffle([...tier1, ...tier2, ...tier2]).slice(0, ri(2, 3));
  return shuffle([...tier2, ...tier2, ...tier1]).slice(0, ri(2, 3));
}
function intentOf(e) {
  const base = enemyById[e.defId].intents[e.intentIdx % enemyById[e.defId].intents.length];
  const intent = { ...base };
  if (intent.kind === 'attack' && !e.boss) intent.dmg += Math.floor((S.floor - 1) / 3);
  return intent;
}
function intentBadge(e) {
  const it = intentOf(e);
  const c = S.combat;
  if (it.kind === 'attack') {
    let per = it.dmg + e.st.str;
    if (e.st.weak) per = Math.floor(per * 0.75);
    if (c && c.st.vuln) per = Math.floor(per * 1.5);
    return `<span class="intent" data-tip="Intent: will attack for ${per}${it.hits ? ' x ' + it.hits : ''}. Intents are honest.">⚔ ${per}${it.hits ? ' × ' + it.hits : ''}</span>`;
  }
  if (it.kind === 'defend') return `<span class="intent def" data-tip="Intent: will gain ${it.block} Block.">⛨ ${it.block}</span>`;
  if (it.kind === 'buff') return `<span class="intent buff" data-tip="Intent: will gain ${it.str} Strength.">♞ +${it.str} STR</span>`;
  if (it.kind === 'heal') return `<span class="intent buff" data-tip="Intent: will heal ${it.heal} HP.">✚ ${it.heal}</span>`;
  if (it.kind === 'poison') return `<span class="intent debuff" data-tip="Intent: will apply ${it.poison} Poison to you.">☣ ${it.poison}</span>`;
  const parts = [it.weak ? `${it.weak} Weak` : '', it.vuln ? `${it.vuln} Vuln` : ''].filter(Boolean).join(' + ');
  return `<span class="intent debuff" data-tip="Intent: will apply ${parts} to you.">⌁ ${parts}</span>`;
}
function startCombat(node) {
  const enemies = encounterFor(node).map(makeEnemy);
  S.combat = {
    nodeType: node.type, enemies,
    draw: shuffle(S.deck), hand: [], discard: [], exhaust: [],
    energy: 3 + (hasRelic('ember_coil') ? 1 : 0),
    block: hasRelic('aegis_charm') ? 8 : 0,
    st: { vuln: 0, weak: 0, poison: 0, str: hasRelic('iron_quill') ? 1 : 0, thorns: 0, regen: 0, energyPerTurn: 0 },
    turn: 1,
  };
  S.selected = -1; S.pendingPotion = -1; S.screen = 'combat';
  S.banner = node.type === 'boss' ? '☠ THE AUDITOR' : node.type === 'elite' ? '♛ ELITE FIGHT' : `FLOOR ${S.floor} — FIGHT`;
  addLog(`<b>${esc(enemies.map(e => e.name).join(' + '))}</b> block${enemies.length > 1 ? '' : 's'} the way.`);
  drawCards(5 + (hasRelic('wide_satchel') ? 1 : 0));
}
function drawCards(n) {
  const c = S.combat;
  for (let i = 0; i < n; i++) {
    if (!c.draw.length) {
      if (!c.discard.length) return;
      c.draw = shuffle(c.discard); c.discard = [];
      addLog('Discard pile shuffled into the draw pile.');
    }
    if (c.hand.length < 10) c.hand.push(c.draw.pop());
    else c.discard.push(c.draw.pop());
  }
}
const aliveEnemies = () => S.combat.enemies.filter(e => e.hp > 0);
function setFloat(uid, text, cls = '') {
  S.transient[uid] = { text, cls };
  setTimeout(() => { delete S.transient[uid]; if (S && S.screen === 'combat') render(); }, 950);
}
function damageEnemy(e, amount) {
  if (e.hp <= 0) return;
  const blocked = Math.min(e.block, amount);
  e.block -= blocked;
  const dealt = amount - blocked;
  e.hp = Math.max(0, e.hp - dealt);
  S.stats.dmgDealt += dealt;
  setFloat(e.uid, dealt > 0 ? `-${dealt}` : 'BLOCKED', dealt > 0 ? '' : 'blk');
  S.transient.hitUid = e.uid;
  if (amount >= 16) { $app.classList.remove('shake'); void $app.offsetWidth; $app.classList.add('shake'); sfx.bigHit(); }
  else sfx.hit();
  if (e.hp <= 0) { S.stats.kills++; addLog(`<b>${esc(e.name)}</b> is struck from the ledger.`); }
  if (e.boss && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp / 2) {
    e.phase2 = true; e.st.str += 2; S.banner = 'THE AUDITOR — FINAL AUDIT (+2 STR)';
    addLog('<b>THE AUDITOR</b> opens the final ledger: +2 Strength.');
  }
}
function damagePlayer(amount, attacker = null) {
  const c = S.combat;
  const blocked = Math.min(c.block, amount);
  c.block -= blocked;
  const dealt = amount - blocked;
  S.hp = Math.max(0, S.hp - dealt);
  if (dealt > 0) { sfx.hurt(); if (dealt >= 12) { $app.classList.remove('shake'); void $app.offsetWidth; $app.classList.add('shake'); } }
  else sfx.block();
  addLog(dealt > 0 ? `You take <b>${dealt}</b> damage${blocked ? ` (${blocked} blocked)` : ''}.`
    : `Your Block absorbs all <b>${amount}</b> damage.`);
  if (attacker && c.st.thorns && attacker.hp > 0) {
    addLog(`Thorns deal <b>${c.st.thorns}</b> back to ${esc(attacker.name)}.`);
    damageEnemy(attacker, c.st.thorns);
  }
  if (S.hp <= 0) endRun(false);
}
function needsTarget(c) { return !c.aoe && !!(c.dmg || c.vuln || c.weak || c.poison); }
function playCard(index, targetUid = null) {
  const c = S.combat;
  const inst = c.hand[index];
  if (!inst || S.busy) return;
  const def = cardDef(inst);
  if (def.cost > c.energy) { addLog(`Not enough Energy for <b>${esc(def.name)}</b>.`); render(); return; }
  const targets = def.aoe ? aliveEnemies()
    : needsTarget(def) ? [c.enemies.find(e => e.uid === targetUid) || aliveEnemies()[0]] : [];
  c.energy -= def.cost;
  c.hand.splice(index, 1);
  S.selected = -1;
  S.stats.cardsPlayed++;
  sfx.playCard();
  addLog(`You play <b>${esc(def.name)}</b>.`);
  if (def.selfDmg) { S.hp = Math.max(1, S.hp - def.selfDmg); addLog(`You lose <b>${def.selfDmg}</b> HP.`); }
  if (def.block) { c.block += def.block; sfx.block(); }
  if (def.heal) { healPlayer(def.heal); sfx.heal(); }
  if (def.str) c.st.str += def.str;
  if (def.thorns) c.st.thorns += def.thorns;
  if (def.regen) c.st.regen += def.regen;
  if (def.energyPerTurn) c.st.energyPerTurn += def.energyPerTurn;
  if (def.energy) c.energy += def.energy;
  if (def.selfWeak) c.st.weak += def.selfWeak;
  for (const e of targets) {
    if (!e || e.hp <= 0) continue;
    if (def.dmg) {
      let per = def.dmg + c.st.str;
      if (c.st.weak) per = Math.floor(per * 0.75);
      if (e.st.vuln) per = Math.floor(per * 1.5);
      for (let h = 0; h < (def.hits || 1) && e.hp > 0; h++) damageEnemy(e, per);
    }
    if (e.hp > 0) {
      if (def.vuln) e.st.vuln += def.vuln;
      if (def.weak) e.st.weak += def.weak;
      if (def.poison) { e.st.poison += def.poison + (hasRelic('venom_lens') ? 2 : 0); sfx.poison(); }
    }
  }
  if (def.draw) drawCards(def.draw);
  if (def.exhaust || def.type === 'Power') c.exhaust.push(inst); else c.discard.push(inst);
  if (aliveEnemies().length === 0) { combatWon(); return; }
  render();
}
function selectOrPlay(index) {
  const c = S.combat;
  const inst = c.hand[index];
  if (!inst || S.busy) return;
  const def = cardDef(inst);
  if (def.cost > c.energy) { addLog(`Not enough Energy for <b>${esc(def.name)}</b> (cost ${def.cost}).`); render(); return; }
  if (needsTarget(def) && aliveEnemies().length > 1 && S.selected !== index) {
    S.selected = index; S.pendingPotion = -1; sfx.select();
    addLog(`Choose a target for <b>${esc(def.name)}</b> — click a foe.`);
    render(); return;
  }
  playCard(index, aliveEnemies()[0]?.uid);
}
async function endTurn() {
  const c = S.combat;
  if (!c || S.busy || S.screen !== 'combat') return;
  S.busy = true; S.selected = -1; S.pendingPotion = -1;
  c.discard.push(...c.hand); c.hand = [];
  if (c.st.weak) c.st.weak--; // your Weak covered this turn's attacks
  for (const e of aliveEnemies()) if (e.st.vuln) e.st.vuln--;
  S.banner = 'ENEMY TURN';
  render();
  await sleep(420);
  for (const e of c.enemies) {
    if (e.hp <= 0 || S.hp <= 0) continue;
    e.block = 0;
    if (e.st.poison) {
      const tick = e.st.poison;
      e.hp = Math.max(0, e.hp - tick); e.st.poison--;
      setFloat(e.uid, `☣ -${tick}`); sfx.poison();
      addLog(`Poison deals <b>${tick}</b> to ${esc(e.name)}.`);
      if (e.hp <= 0) { S.stats.kills++; addLog(`<b>${esc(e.name)}</b> dissolves.`); render(); await sleep(380); continue; }
      render(); await sleep(380);
    }
    const it = intentOf(e);
    S.transient.lungeUid = e.uid; render(); await sleep(300);
    delete S.transient.lungeUid;
    if (it.kind === 'attack') {
      let per = it.dmg + e.st.str;
      if (e.st.weak) per = Math.floor(per * 0.75);
      if (c.st.vuln) per = Math.floor(per * 1.5);
      for (let h = 0; h < (it.hits || 1) && S.hp > 0 && e.hp > 0; h++) {
        addLog(`<b>${esc(e.name)}</b> attacks for <b>${per}</b>.`);
        damagePlayer(per, e);
        render(); await sleep(360);
      }
    } else if (it.kind === 'defend') {
      e.block += it.block; sfx.block();
      addLog(`<b>${esc(e.name)}</b> gains <b>${it.block} Block</b>.`);
    } else if (it.kind === 'buff') {
      e.st.str += it.str;
      addLog(`<b>${esc(e.name)}</b> gains <b>${it.str} Strength</b>.`);
    } else if (it.kind === 'heal') {
      e.hp = Math.min(e.maxHp, e.hp + it.heal); sfx.heal();
      setFloat(e.uid, `+${it.heal}`, 'heal');
      addLog(`<b>${esc(e.name)}</b> heals <b>${it.heal}</b> HP.`);
    } else if (it.kind === 'poison') {
      c.st.poison += it.poison; sfx.poison();
      addLog(`<b>${esc(e.name)}</b> applies <b>${it.poison} Poison</b> to you.`);
    } else if (it.kind === 'debuff') {
      if (it.weak) c.st.weak += it.weak;
      if (it.vuln) { c.st.vuln += it.vuln; c.st.vulnFresh = true; }
      addLog(`<b>${esc(e.name)}</b> curses you${it.weak ? ` with ${it.weak} Weak` : ''}${it.vuln ? ` and ${it.vuln} Vulnerable` : ''}.`);
    }
    e.intentIdx++;
    if (e.st.weak) e.st.weak--;
    render();
    await sleep(340);
    if (S.hp <= 0) return;
    if (aliveEnemies().length === 0) { S.busy = false; combatWon(); return; }
  }
  // player Vulnerable ticks after a full enemy phase (not the one that applied it)
  if (c.st.vuln) { if (c.st.vulnFresh) c.st.vulnFresh = false; else c.st.vuln--; }
  // ---- start of your next turn ----
  c.turn++; S.stats.turns++;
  c.block = 0;
  c.energy = 3 + c.st.energyPerTurn;
  if (c.st.regen) { healPlayer(c.st.regen); addLog(`Regeneration heals <b>${c.st.regen}</b> HP.`); }
  if (c.st.poison) {
    const tick = c.st.poison;
    S.hp = Math.max(0, S.hp - tick); c.st.poison--; sfx.poison();
    addLog(`Poison deals <b>${tick}</b> to you.`);
    if (S.hp <= 0) { S.busy = false; endRun(false); return; }
  }
  drawCards(5);
  S.banner = `YOUR TURN — ${c.energy} ENERGY`;
  S.busy = false;
  sfx.turn();
  render();
}
function draftChoices(elite) {
  const choices = [];
  const used = new Set();
  while (choices.length < 3) {
    const roll = rng();
    const rarity = elite
      ? (roll < 0.2 ? 'rare' : roll < 0.6 ? 'uncommon' : 'common')
      : (roll < 0.1 ? 'rare' : roll < 0.4 ? 'uncommon' : 'common');
    const pool = CARDS.filter(c => c.rarity === rarity && c.id !== 'brand' && !used.has(c.id));
    const card = pick(pool);
    used.add(card.id);
    choices.push(newCard(card.id));
  }
  return choices;
}
function randomUnownedRelic() {
  const pool = RELICS.filter(r => !S.relics.includes(r.id));
  return pool.length ? pick(pool).id : null;
}
function grantRelic(id) {
  if (!id || S.relics.includes(id)) return;
  S.relics.push(id);
  if (id === 'heartwood') { S.maxHp += 12; healPlayer(12); }
  addLog(`Relic gained: <b>${esc(relicById[id].name)}</b>.`);
}
function completeCurrentNode() {
  if (!S.currentNode) return;
  S.completed.add(S.currentNode);
  S.available = new Set(nodeById(S.currentNode).edges);
}
function combatWon() {
  const c = S.combat;
  S.stats.fightsWon++;
  if (c.nodeType === 'boss') { completeCurrentNode(); endRun(true); return; }
  let gold = ri(15, 30) + S.floor * 2 + (c.nodeType === 'elite' ? 25 : 0);
  if (hasRelic('gilded_seal')) gold = Math.round(gold * 1.25);
  gainGold(gold);
  if (hasRelic('blood_vial')) healPlayer(6);
  const relicOffer = (c.nodeType === 'elite' || rng() < 0.18) ? randomUnownedRelic() : null;
  const potionOffer = S.potions.length < 3 && rng() < 0.35 ? pick(POTIONS).id : null;
  S.reward = {
    gold, choices: draftChoices(c.nodeType === 'elite'),
    relicOffer, potionOffer, drafted: false,
    title: c.nodeType === 'elite' ? '♛ ELITE FELLED' : 'VICTORY',
  };
  completeCurrentNode();
  S.screen = 'draft';
  sfx.draft(); sfx.gold();
  render();
}
function endRun(won) {
  S.won = won;
  S.screen = 'end';
  S.busy = false;
  if (won) sfx.win(); else sfx.lose();
  render();
}

// ---------- rendering: board + hand ----------
function enemyHTML(e) {
  const c = S.combat;
  const targetable = e.hp > 0 && !S.busy && (S.selected >= 0 || S.pendingPotion >= 0);
  const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
  const float = S.transient[e.uid];
  const cls = ['enemy', targetable ? 'targetable' : '', e.hp <= 0 ? 'dead' : '',
    S.transient.hitUid === e.uid ? 'hit' : '', S.transient.lungeUid === e.uid ? 'lunge' : ''].join(' ');
  return `<div class="${cls}" ${targetable ? `data-action="enemy" data-arg="${e.uid}"` : ''}>
    ${e.hp > 0 ? intentBadge(e) : '<span class="intent def">✠ FELLED</span>'}
    ${float ? `<span class="floatnum ${float.cls}">${esc(float.text)}</span>` : ''}
    ${creatureSVG(e.kind, e.body, e.accent)}
    <div class="ename">${e.elite ? '♛ ' : ''}${esc(e.name)}</div>
    <div class="ehp"><i style="width:${pct}%"></i><b>${e.hp} / ${e.maxHp}${e.block ? ` · ⛨ ${e.block}` : ''}</b></div>
    <div class="estatus">${statusChips(e.st)}</div>
  </div>`;
}
function boardHTML() {
  const c = S.combat;
  const logLines = S.log.slice(S.screen === 'cover' ? -1 : -4).map(l => `<div>${l}</div>`).join('');
  return `<div class="board">
    <div class="side left">
      <h3>THE LEDGERKEEPER</h3>
      <div class="herofig">${heroSVG()}</div>
      <div class="bignums">
        <div class="bignum hp"><b>${S.hp}</b><span>HP / ${S.maxHp}</span></div>
        <div class="bignum block"><b>${c.block}</b><span>BLOCK</span></div>
        <div class="bignum energy"><b>${c.energy}</b><span>ENERGY</span></div>
      </div>
      <div class="statusrow">${statusChips(c.st)}</div>
      <div class="piles">
        <div class="pile"><b>${c.draw.length}</b><span>DRAW PILE</span></div>
        <div class="pile"><b>${c.discard.length}</b><span>DISCARD</span></div>
        <div class="pile"><b>${c.exhaust.length}</b><span>EXHAUST</span></div>
      </div>
    </div>
    <div class="arena">
      <div class="turnbanner">${esc(S.banner || `FLOOR ${S.floor}`)}</div>
      ${c.enemies.map(enemyHTML).join('')}
    </div>
    <div class="side right">
      ${minimapHTML()}
      ${S.screen === 'cover' ? '' : `<h3>COMBAT LOG</h3>
      <div class="log">${logLines || '<div>The embers wait.</div>'}</div>`}
    </div>
  </div>`;
}
function handHTML(interactive = true) {
  const c = S.combat;
  const n = c.hand.length;
  const cards = c.hand.map((inst, i) => {
    const def = cardDef(inst);
    return cardHTML(inst, {
      rot: (i - (n - 1) / 2) * 3,
      key: interactive ? i + 1 : '',
      selected: S.selected === i,
      unplayable: interactive && def.cost > c.energy,
      action: interactive ? 'card' : '',
      arg: i,
    });
  }).join('');
  return `<div class="handzone">
    <div style="display:flex;align-items:flex-end;gap:14px">
      <div class="energyorb"><b>${c.energy}</b><span>ENERGY</span></div>
      <div class="hand" style="flex:1">${cards || '<p style="color:var(--muted);font-size:17px;padding-bottom:70px">Hand empty — end your turn.</p>'}</div>
      ${interactive
        ? `<button class="endturn" data-action="endTurn" ${S.busy ? 'disabled' : ''}>END TURN ▸</button>`
        : `<button class="endturn" data-action="begin">BEGIN ▸</button>`}
    </div>
    <div class="hintline">${interactive
      ? 'Click a card to play it · targeted cards then click a foe · keys <b>1–9</b> play · <b>E</b> end turn · <b>M</b> map · <b>?</b> help'
      : 'A seeded roguelike deckbuilder — draft cards, read intents, climb 12 floors, face <b>THE AUDITOR</b>.'}</div>
  </div>`;
}
function coverHTML() {
  return `<div class="cover-head">
      <h1>EMBER <em>LEDGER</em></h1>
      <div class="scope">36 CARDS · 12 FLOORS · 10 FOES · 8 RELICS</div>
      <div class="tagline">Every debt is written in ash. Climb the vault, draft your deck, settle the account.</div>
      <div class="startrow">
        <label class="seedbox">SEED <input id="seedInput" type="number" value="${S.seed}" min="0" max="999999"></label>
        <button class="bigbtn" data-action="begin">▶ BEGIN THE CLIMB</button>
        <button class="ghostbtn" data-action="help">? How to play</button>
        <button class="ghostbtn" data-action="mute">${isMuted() ? 'Sound: off' : 'Sound: on'}</button>
      </div>
    </div>
    ${boardHTML()}
    ${handHTML(false)}`;
}

// ---------- rendering: map + rooms ----------
const NODE_GLYPH = { battle: '⚔', elite: '♛', rest: '✚', shop: '$', event: '?', boss: '☠' };
const NODE_NAME = { battle: 'Battle', elite: 'Elite — relic reward', rest: 'Rest site', shop: 'Shop', event: 'Event', boss: 'THE AUDITOR (boss)' };
function mapSVG(interactive) {
  const W = 640, H = 560;
  const pos = n => ({ x: n.x * W, y: H - 34 - (n.floor - 1) * ((H - 68) / 11) });
  let edges = '', nodes = '';
  for (const floorNodes of S.map) for (const n of floorNodes) {
    const a = pos(n);
    for (const targetId of n.edges) {
      const b = pos(nodeById(targetId));
      const taken = S.completed.has(n.id) && (S.completed.has(targetId) || S.currentNode === targetId || S.available.has(targetId));
      edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        stroke="${taken ? '#ffc94d' : '#5a452a'}" stroke-width="${taken ? 4 : 2.5}" stroke-dasharray="${taken ? '' : '6 5'}"/>`;
    }
  }
  for (const floorNodes of S.map) for (const n of floorNodes) {
    const p = pos(n);
    const avail = interactive && S.available.has(n.id);
    const done = S.completed.has(n.id);
    const current = S.currentNode === n.id;
    const fill = current ? '#ff7a1a' : done ? '#4d3a1c' : avail ? '#3a2410' : '#1a130c';
    const stroke = n.type === 'boss' ? '#e23b2e' : current || avail ? '#ffb03a' : done ? '#ffc94d' : '#5a452a';
    nodes += `<g class="node ${avail ? 'avail' : ''}" ${avail ? `data-action="node" data-arg="${n.id}"` : ''}>
      <title>Floor ${n.floor} — ${NODE_NAME[n.type]}${avail ? ' (click to enter)' : ''}</title>
      <circle cx="${p.x}" cy="${p.y}" r="${n.type === 'boss' ? 27 : 21}" fill="${fill}" stroke="${stroke}" stroke-width="${avail || current ? 4 : 2.5}"/>
      <text x="${p.x}" y="${p.y + 7}" text-anchor="middle" font-size="${n.type === 'boss' ? 24 : 19}"
        fill="${done ? '#ffc94d' : '#f3e5c3'}" font-weight="bold">${NODE_GLYPH[n.type]}</text>
    </g>`;
    if (n.index === 0) nodes += `<text x="14" y="${p.y + 5}" font-size="14" fill="#c9b48a" font-weight="bold">F${n.floor}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vault map, 12 floors">${edges}${nodes}</svg>`;
}
function deckChipsHTML(action = '', filterFn = null) {
  const list = filterFn ? S.deck.filter(filterFn) : S.deck;
  if (!list.length) return '<p class="sub">Nothing here to choose.</p>';
  return `<div class="decklist">${list.map(inst => {
    const c = cardDef(inst);
    const inner = `${c.glyph} ${esc(c.name)} <span style="color:var(--ember2)">(${c.cost})</span>`;
    return action
      ? `<button class="deckchip pickable ${c.rarity}" data-action="${action}" data-arg="${inst.uid}">${inner}</button>`
      : `<span class="deckchip ${c.rarity}">${inner}</span>`;
  }).join('')}</div>`;
}
function mapScreenHTML() {
  return `${topbarHTML()}<div class="screen mapdraft">
    <div class="panel"><h2>Choose your <em>path</em></h2>
      <p class="sub">Floor ${Math.min(12, S.floor + 1)} of 12 — click a glowing room. ⚔ battle · ♛ elite (relic) · ✚ rest · $ shop · ? event · ☠ boss.</p>
      <div class="mapwrap">${mapSVG(true)}</div></div>
    <div class="panel"><h2>Your <em>ledger</em></h2>
      <p class="sub">HP ${S.hp}/${S.maxHp} · ${S.gold} gold · seed ${S.seed} · score so far ${score()}.
      ${S.relics.length ? 'Relics: ' + S.relics.map(id => esc(relicById[id].name)).join(', ') + '.' : 'No relics yet — elites carry them.'}</p>
      <h3 style="letter-spacing:2px;color:var(--muted);margin-bottom:8px">DECK (${S.deck.length} CARDS)</h3>
      ${deckChipsHTML()}
      <p class="sub" style="margin-top:12px">Fights won ${S.stats.fightsWon} · foes felled ${S.stats.kills} · cards played ${S.stats.cardsPlayed}.</p>
    </div></div>`;
}
function draftScreenHTML() {
  const r = S.reward;
  const choices = r.drafted ? '<p class="sub" style="font-size:18px">Draft settled. The vault waits above.</p>'
    : `<div class="draftrow">${r.choices.map((inst, i) => cardHTML(inst, { static: true, action: 'draftPick', arg: i })).join('')}</div>`;
  return `${topbarHTML()}<div class="screen mapdraft">
    <div class="panel"><h2>The vault <em>above</em></h2>
      <p class="sub">You stand on floor ${S.floor}. ${12 - S.floor} floor${12 - S.floor === 1 ? '' : 's'} remain${12 - S.floor === 1 ? 's' : ''} — the Auditor keeps the top room.</p>
      <div class="mapwrap">${mapSVG(false)}</div></div>
    <div class="panel"><h2>${esc(r.title)} <em>+${r.gold} gold</em></h2>
      <p class="sub">${r.drafted ? '' : 'Draft <b>1 of 3</b> cards into your deck — or skip to keep it lean.'}
      ${hasRelic('blood_vial') ? ' Blood Vial healed you for 6.' : ''}</p>
      ${choices}
      <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        ${r.relicOffer ? `<button class="bigbtn" data-action="claimRelic">${relicById[r.relicOffer].glyph} Take relic: ${esc(relicById[r.relicOffer].name)}</button>` : ''}
        ${r.potionOffer ? `<button class="ghostbtn" data-action="claimPotion">${potionById[r.potionOffer].glyph} Take ${esc(potionById[r.potionOffer].name)}</button>` : ''}
        ${r.drafted ? '' : '<button class="ghostbtn" data-action="draftSkip">Skip draft</button>'}
        <button class="bigbtn" data-action="continueMap">Continue ▸</button>
      </div>
      ${r.relicOffer ? `<p class="sub" style="text-align:center;margin-top:8px">${esc(relicById[r.relicOffer].desc)}</p>` : ''}
    </div></div>`;
}
function roomScreenHTML() {
  const room = S.room;
  let body = '';
  if (room.kind === 'rest') {
    const healAmt = Math.floor(S.maxHp * 0.3);
    if (room.done) body = `<p class="sub" style="font-size:18px">${esc(room.doneText)}</p>
      <button class="bigbtn" data-action="leaveRoom">Climb on ▸</button>`;
    else if (room.mode === 'upgrade') body = `<p class="sub">Choose a card to upgrade permanently (+).</p>
      ${deckChipsHTML('upgradePick', inst => !inst.up)}
      <button class="ghostbtn" style="margin-top:14px" data-action="restBack">← Back</button>`;
    else body = `
      <button class="choicebtn" data-action="restHeal"><b>✚ Rest</b><br>Heal ${healAmt} HP (30% of max). You are at ${S.hp}/${S.maxHp}.</button>
      <button class="choicebtn" data-action="restUpgradeMode"><b>⚒ Smith</b><br>Upgrade one card in your deck permanently.</button>
      <button class="ghostbtn" data-action="leaveRoom">Leave without resting</button>`;
  } else if (room.kind === 'shop') {
    const stock = room.stock.map((item, i) => item.sold
      ? `<div class="shopitem"><div class="card static" style="opacity:.3;align-items:center;justify-content:center"><b>SOLD</b></div></div>`
      : `<div class="shopitem">${cardHTML(item.inst, { static: true, action: 'shopCard', arg: i })}
         <div class="price">● ${item.price} gold</div></div>`).join('');
    body = `<div class="shopgrid">${stock}</div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">
        ${room.relic ? `<button class="ghostbtn" data-action="shopRelic" ${S.gold < 140 ? 'disabled' : ''}>${relicById[room.relic].glyph} ${esc(relicById[room.relic].name)} — 140 gold</button>` : ''}
        ${room.potion ? `<button class="ghostbtn" data-action="shopPotion" ${S.gold < 40 || S.potions.length >= 3 ? 'disabled' : ''}>${potionById[room.potion].glyph} ${esc(potionById[room.potion].name)} — 40 gold</button>` : ''}
        <button class="ghostbtn" data-action="shopRemoveMode" ${S.gold < room.removalCost ? 'disabled' : ''}>✂ Remove a card — ${room.removalCost} gold</button>
        <button class="bigbtn" data-action="leaveRoom">Leave shop ▸</button>
      </div>
      ${room.mode === 'remove' ? `<p class="sub" style="margin-top:12px">Choose a card to remove from your deck forever:</p>${deckChipsHTML('removePick')}` : ''}
      <p class="sub" style="text-align:center;margin-top:8px">You carry ● ${S.gold} gold.</p>`;
  } else if (room.kind === 'event') {
    const ev = room.event;
    body = room.done ? `<p class="sub" style="font-size:18px">${esc(room.doneText)}</p>
        <button class="bigbtn" data-action="leaveRoom">Climb on ▸</button>`
      : `<p class="sub" style="font-size:17px">${esc(ev.text)}</p>` + ev.choices.map((ch, i) => {
          const afford = !ch.cost || S.gold >= ch.cost;
          return `<button class="choicebtn" data-action="eventChoice" data-arg="${i}" ${afford ? '' : 'disabled'}>
            <b>${esc(ch.label)}</b>${afford ? '' : ' (not enough gold)'}<br>${esc(ch.detail)}</button>`;
        }).join('');
  }
  const titles = { rest: '✚ Rest <em>site</em>', shop: '$ The ember <em>shop</em>', event: esc(room.event?.title || 'Event') };
  return `${topbarHTML()}<div class="screen" style="grid-template-columns:1fr">
    <div class="panel"><h2>${titles[room.kind]}</h2>
    <p class="sub">Floor ${S.floor} of 12 · seed ${S.seed}</p>${body}</div></div>`;
}
function endScreenHTML() {
  const st = S.stats;
  const cells = [
    [S.floor + ' / 12', 'FLOOR REACHED'], [st.fightsWon, 'FIGHTS WON'],
    [st.kills, 'FOES FELLED'], [st.cardsPlayed, 'CARDS PLAYED'],
    [st.dmgDealt, 'DAMAGE DEALT'], [st.turns, 'TURNS TAKEN'],
    [S.gold, 'GOLD HELD'], [S.deck.length, 'FINAL DECK SIZE'],
  ].map(([v, l]) => `<div class="statcell"><b>${v}</b><span>${l}</span></div>`).join('');
  return `${topbarHTML()}<div class="endscreen">
    <div class="panel">
      <div class="endtitle ${S.won ? 'win' : 'lose'}">${S.won ? 'ACCOUNT<br>SETTLED' : 'WRITTEN<br>OFF'}</div>
      <p class="sub" style="font-size:17px">${S.won
        ? 'THE AUDITOR is struck from the ledger. The vault exhales, and the embers finally cool.'
        : `The ledger closes on floor ${S.floor}. The embers keep your name for the next climb.`}</p>
      <p class="scorebig">SCORE ${score()} · SEED ${S.seed}</p>
      <div class="statgrid">${cells}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="bigbtn" data-action="restartSame">↻ Same seed (${S.seed})</button>
        <button class="ghostbtn" data-action="restartNew">New seed</button>
        <button class="ghostbtn" data-action="toCover">Title</button>
      </div>
    </div>
    <div class="panel"><h2>Final <em>deck</em> (${S.deck.length})</h2>
      <p class="sub">${S.relics.length ? 'Relics: ' + S.relics.map(id => `${relicById[id].glyph} ${esc(relicById[id].name)}`).join(' · ') : 'No relics collected.'}</p>
      ${deckChipsHTML()}
      <div class="mapwrap" style="margin-top:10px">${mapSVG(false)}</div>
    </div></div>`;
}
function overlayHTML() {
  if (!S.overlay) return '';
  if (S.overlay === 'help') return `<div class="overlay"><div class="sheet">
    <h2>How to play</h2>
    <p>Climb <b>12 floors</b> of the ember vault. Each floor, pick a connected room on the map.
    Win fights to <b>draft 1 of 3 cards</b> and grow your deck. Floor 12 holds <b>THE AUDITOR</b>.</p>
    <ul>
      <li><b>Combat:</b> you have <b>3 Energy</b> and draw <b>5 cards</b> each turn. Click a card to play it;
      targeted cards then ask you to click a foe. Keys <span class="kbd">1</span>–<span class="kbd">9</span> play cards,
      <span class="kbd">E</span> ends the turn, <span class="kbd">M</span> shows the map.</li>
      <li><b>Intents are honest:</b> the badge above each foe is exactly what it will do next — plan your Block around it.</li>
      <li><b>Block</b> absorbs damage and fades at the start of your turn. <b>Vulnerable</b> = +50% damage taken.
      <b>Weak</b> = −25% damage dealt. <b>Poison</b> ticks at the start of the victim's turn. <b>Strength</b> adds damage to every hit.</li>
      <li><b>Rooms:</b> ♛ elites drop relics, ✚ rest heals or upgrades a card, $ shops sell cards / relics / potions and card removal, ? events are gambles.</li>
      <li><b>Seeded runs:</b> the same seed always deals the same map, foes and drafts. Share a seed, share the climb.</li>
    </ul>
    <button class="bigbtn close" data-action="closeOverlay">Back to the climb</button></div></div>`;
  if (S.overlay === 'map') return `<div class="overlay"><div class="sheet">
    <h2>The vault — floor ${Math.max(1, S.floor)} of 12</h2>
    <div class="mapwrap" style="height:56vh">${mapSVG(false)}</div>
    <button class="bigbtn close" data-action="closeOverlay">Close (M)</button></div></div>`;
  if (S.overlay === 'deck') return `<div class="overlay"><div class="sheet">
    <h2>Your deck (${S.deck.length} cards)</h2>${deckChipsHTML()}
    <p style="margin-top:10px">Relics: ${S.relics.length ? S.relics.map(id => esc(relicById[id].name)).join(', ') : 'none yet'}.
    Potions: ${S.potions.length ? S.potions.map(id => esc(potionById[id].name)).join(', ') : 'none'}.</p>
    <button class="bigbtn close" data-action="closeOverlay">Close</button></div></div>`;
  return '';
}
function render() {
  let html = '';
  if (S.screen === 'cover') html = coverHTML();
  else if (S.screen === 'combat') html = topbarHTML() + boardHTML() + handHTML(true);
  else if (S.screen === 'map') html = mapScreenHTML();
  else if (S.screen === 'draft') html = draftScreenHTML();
  else if (S.screen === 'room') html = roomScreenHTML();
  else if (S.screen === 'end') html = endScreenHTML();
  $app.innerHTML = html + overlayHTML();
}

// ---------- 5. rooms + player actions ----------
function enterNode(id) {
  const node = nodeById(id);
  if (!node || !S.available.has(id)) return;
  S.floor = node.floor;
  S.currentNode = id;
  S.available = new Set();
  sfx.select();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node);
  } else if (node.type === 'rest') {
    S.room = { kind: 'rest', mode: null, done: false, doneText: '' };
    S.screen = 'room';
  } else if (node.type === 'shop') {
    const prices = { common: 45, uncommon: 70, rare: 115 };
    S.room = {
      kind: 'shop', mode: null, removalCost: S.removalCost ?? 75,
      stock: draftChoices(false).map(inst => ({
        inst, sold: false, price: prices[cardDef(inst).rarity] + ri(0, 12),
      })),
      relic: randomUnownedRelic(), potion: pick(POTIONS).id,
    };
    S.screen = 'room';
  } else if (node.type === 'event') {
    S.room = { kind: 'event', event: pick(EVENTS), done: false, doneText: '' };
    S.screen = 'room';
  }
  render();
}
function usePotion(index, targetUid = null) {
  const id = S.potions[index];
  if (!id || S.screen !== 'combat' || S.busy) return;
  const c = S.combat;
  if (id === 'fire' && !targetUid && aliveEnemies().length > 1) {
    S.pendingPotion = index; S.selected = -1;
    addLog('Choose a foe for the <b>Fire Draught</b> (20 damage).');
    render(); return;
  }
  S.potions.splice(index, 1);
  S.pendingPotion = -1;
  if (id === 'fire') {
    const target = c.enemies.find(e => e.uid === targetUid) || aliveEnemies()[0];
    addLog(`Fire Draught deals <b>20</b> to ${esc(target.name)}.`);
    damageEnemy(target, 20);
    if (aliveEnemies().length === 0) { combatWon(); return; }
  } else if (id === 'stone') { c.block += 15; sfx.block(); addLog('Stone Draught: <b>+15 Block</b>.'); }
  else if (id === 'surge') { c.energy += 2; sfx.draft(); addLog('Surge Draught: <b>+2 Energy</b>.'); }
  else if (id === 'mending') { healPlayer(15); sfx.heal(); addLog('Mending Draught: heal <b>15</b> HP.'); }
  render();
}
function eventEffect(choice) {
  const room = S.room;
  if (choice.cost) S.gold -= choice.cost;
  let text = '';
  switch (choice.effect) {
    case 'buyRelic': {
      const id = randomUnownedRelic();
      if (id) { grantRelic(id); text = `The coals flare. You gain the ${relicById[id].name}: ${relicById[id].desc}`; }
      else text = 'The shrine is silent. You already carry every relic it knows.';
      break;
    }
    case 'heal': healPlayer(choice.amount); sfx.heal(); text = `Warmth returns to your hands. Healed ${choice.amount} HP.`; break;
    case 'goldForHp':
      gainGold(choice.gold); S.hp -= choice.hp; sfx.gold();
      text = `You pocket ${choice.gold} gold and burn your fingers for ${choice.hp} HP.`; break;
    case 'upgradeRandom': {
      const pool = S.deck.filter(i => !i.up);
      if (pool.length) { const inst = pick(pool); inst.up = true; text = `The scribe rewrites ${cardById[inst.id].name} into ${cardById[inst.id].name}+.`; }
      else text = 'Every page is already rewritten. The scribe shrugs.';
      break;
    }
    case 'removeRandom': {
      if (S.deck.length > 5) {
        const idx = ri(0, S.deck.length - 1);
        const [gone] = S.deck.splice(idx, 1);
        gainGold(choice.gold);
        text = `A memory of ${cardById[gone.id].name} fades. You gain ${choice.gold} gold.`;
      } else text = 'Your ledger is too thin to sell a page.';
      break;
    }
    case 'loot':
      gainGold(choice.gold); S.hp -= choice.hp;
      if (S.potions.length < 3) S.potions.push(pick(POTIONS).id);
      text = `Your hand finds ${choice.gold} gold and a potion — and something with teeth (${choice.hp} HP).`; break;
    case 'eliteFight':
      room.done = true;
      startCombat({ type: 'elite', floor: S.floor });
      render();
      return;
    default: text = 'Nothing happens. The vault respects a polite refusal.';
  }
  room.done = true;
  room.doneText = text;
  if (S.hp <= 0) { S.hp = 0; endRun(false); return; }
  render();
}
const ACTIONS = {
  begin() {
    const input = document.getElementById('seedInput');
    const seed = input ? Math.abs(parseInt(input.value, 10) || 0) : S.seed;
    S = newRun(seed);
    S.screen = 'map';
    addLog(`A new climb begins. Seed <b>${seed}</b>.`);
    sfx.draft();
    render();
  },
  toCover() { setupPose(S.seed, 'start'); },
  restartSame() { const seed = S.seed; S = newRun(seed); S.screen = 'map'; render(); },
  restartNew() { S = newRun(ri(1, 99999) + Math.floor(Math.random() * 1000)); S.screen = 'map'; render(); },
  help() { S.overlay = 'help'; render(); },
  deck() { S.overlay = 'deck'; render(); },
  mapToggle() { S.overlay = S.overlay === 'map' ? null : 'map'; render(); },
  closeOverlay() { S.overlay = null; render(); },
  mute() { setMuted(!isMuted()); render(); },
  card(arg) { selectOrPlay(Number(arg)); },
  enemy(arg) {
    const uid = Number(arg);
    if (S.pendingPotion >= 0) usePotion(S.pendingPotion, uid);
    else if (S.selected >= 0) playCard(S.selected, uid);
  },
  potion(arg) { usePotion(Number(arg)); },
  endTurn() { endTurn(); },
  node(arg) { enterNode(arg); },
  draftPick(arg) {
    const inst = S.reward.choices[Number(arg)];
    S.deck.push(inst);
    S.reward.drafted = true;
    addLog(`Drafted <b>${esc(cardDef(inst).name)}</b>.`);
    sfx.draft();
    render();
  },
  draftSkip() { S.reward.drafted = true; render(); },
  claimRelic() { grantRelic(S.reward.relicOffer); S.reward.relicOffer = null; sfx.draft(); render(); },
  claimPotion() {
    if (S.potions.length < 3) S.potions.push(S.reward.potionOffer);
    S.reward.potionOffer = null; render();
  },
  continueMap() { S.combat = null; S.reward = null; S.screen = 'map'; render(); },
  restHeal() {
    const amt = Math.floor(S.maxHp * 0.3);
    healPlayer(amt); sfx.heal();
    S.room.done = true; S.room.doneText = `You rest by the embers and heal ${amt} HP. Now at ${S.hp}/${S.maxHp}.`;
    render();
  },
  restUpgradeMode() { S.room.mode = 'upgrade'; render(); },
  restBack() { S.room.mode = null; render(); },
  upgradePick(arg) {
    const inst = S.deck.find(i => i.uid === Number(arg));
    if (!inst || inst.up) return;
    inst.up = true; sfx.draft();
    S.room.done = true;
    S.room.doneText = `The smith reforges ${cardById[inst.id].name} into ${cardById[inst.id].name}+.`;
    render();
  },
  shopCard(arg) {
    const item = S.room.stock[Number(arg)];
    if (!item || item.sold || S.gold < item.price) return;
    S.gold -= item.price; item.sold = true;
    S.deck.push(item.inst); sfx.gold();
    render();
  },
  shopRelic() {
    if (!S.room.relic || S.gold < 140) return;
    S.gold -= 140; grantRelic(S.room.relic); S.room.relic = null; sfx.draft();
    render();
  },
  shopPotion() {
    if (!S.room.potion || S.gold < 40 || S.potions.length >= 3) return;
    S.gold -= 40; S.potions.push(S.room.potion); S.room.potion = null; sfx.gold();
    render();
  },
  shopRemoveMode() { S.room.mode = S.room.mode === 'remove' ? null : 'remove'; render(); },
  removePick(arg) {
    if (S.gold < S.room.removalCost || S.deck.length <= 5) return;
    const idx = S.deck.findIndex(i => i.uid === Number(arg));
    if (idx < 0) return;
    S.gold -= S.room.removalCost;
    S.deck.splice(idx, 1);
    S.room.removalCost += 25;
    S.removalCost = S.room.removalCost;
    S.room.mode = null; sfx.gold();
    render();
  },
  leaveRoom() { completeCurrentNode(); S.room = null; S.screen = 'map'; render(); },
  eventChoice(arg) { eventEffect(S.room.event.choices[Number(arg)]); },
};
$app.addEventListener('click', ev => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el.dataset.arg);
});
document.addEventListener('keydown', ev => {
  if (!S) return;
  const typing = ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA');
  if (typing) { if (ev.key === 'Enter') ACTIONS.begin(); return; }
  if (ev.key === '?' ) { S.overlay = S.overlay === 'help' ? null : 'help'; render(); return; }
  if (ev.key === 'Escape') { S.overlay = null; S.selected = -1; S.pendingPotion = -1; render(); return; }
  if (ev.key.toLowerCase() === 'm') { ACTIONS.mapToggle(); return; }
  if (S.screen !== 'combat' || S.overlay) return;
  if (ev.key.toLowerCase() === 'e' || ev.code === 'Space') { ev.preventDefault(); endTurn(); return; }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 9) selectOrPlay(n - 1);
});

// ---------- 6. deterministic poses (cover / play / return / end) ----------
function demoPath(uptoFloor) {
  let node = S.map[0][1] || S.map[0][0];
  for (let f = 1; f < uptoFloor; f++) {
    S.completed.add(node.id);
    node = nodeById(node.edges[0]);
  }
  S.currentNode = node.id;
  S.floor = uptoFloor;
  S.available = new Set();
  return node;
}
function demoDeck() {
  for (const id of ['guillotine', 'venom_margin', 'battle_focus', 'flurry', 'fortify', 'blazing_arc'])
    S.deck.push(newCard(id));
  S.deck[S.deck.length - 1].up = true;
}
function setupPose(seed, pose) {
  S = newRun(seed);
  if (pose === 'return') {
    demoDeck();
    S.relics = ['ember_coil', 'iron_quill', 'blood_vial'];
    S.hp = 49; S.gold = 168;
    S.stats = { turns: 21, cardsPlayed: 54, dmgDealt: 341, kills: 9, fightsWon: 6, goldEarned: 296 };
    demoPath(6);
    completeCurrentNode();
    S.reward = {
      gold: 42, drafted: false, title: 'VICTORY',
      choices: [newCard('final_reckoning'), newCard('blazing_arc'), newCard('fortify')],
      relicOffer: 'venom_lens', potionOffer: 'surge',
    };
    S.screen = 'draft';
    render();
    return;
  }
  if (pose === 'end') {
    demoDeck();
    S.deck.push(newCard('pyre_nova'), newCard('aegis'));
    S.relics = ['ember_coil', 'iron_quill', 'blood_vial', 'gilded_seal', 'venom_lens'];
    S.hp = 34; S.gold = 212; S.won = true;
    S.stats = { turns: 38, cardsPlayed: 96, dmgDealt: 612, kills: 17, fightsWon: 11, goldEarned: 540 };
    demoPath(12);
    S.completed.add(S.currentNode);
    S.screen = 'end';
    render();
    return;
  }
  // start (cover) and play share one live mid-combat board on floor 5
  demoDeck();
  S.relics = ['ember_coil', 'iron_quill', 'blood_vial'];
  S.potions = ['fire', 'mending'];
  S.hp = 58; S.gold = 137;
  S.stats = { turns: 14, cardsPlayed: 37, dmgDealt: 228, kills: 6, fightsWon: 4, goldEarned: 188 };
  const node = demoPath(5);
  startCombat({ ...node, type: 'battle' });
  const c = S.combat;
  c.enemies = ['cinder_hound', 'hollow_scribe', 'ink_imp'].map(makeEnemy);
  c.enemies[0].hp = Math.round(c.enemies[0].maxHp * 0.68);
  c.enemies[1].hp = Math.round(c.enemies[1].maxHp * 0.82);
  c.enemies[1].st.poison = 4; c.enemies[1].st.vuln = 2;
  c.enemies[2].st.weak = 1; c.enemies[2].intentIdx = 1;
  c.block = 12; c.energy = 3;
  c.st.str = 2; c.st.regen = 0;
  c.hand = ['pyre_nova', 'guillotine', 'iron_cover', 'brand', 'quick_quill'].map(newCard);
  c.draw = S.deck.slice(0, 7);
  c.discard = S.deck.slice(7, 11);
  c.exhaust = [newCard('loose_spark')];
  S.log = [
    'You play <b>Venom Margin</b> — Hollow Scribe gains 4 Poison.',
    '<b>Cinder Hound</b> attacks for 10. Your Block absorbs 10.',
    'Blood Vial will heal you after this fight.',
    'Intents are honest — plan around the badges.',
  ];
  S.banner = 'FLOOR 5 — YOUR TURN · 3 ENERGY';
  S.screen = pose === 'play' ? 'combat' : 'cover';
  render();
}

// ---------- boot ----------
const params = new URLSearchParams(location.search);
const bootSeed = Math.abs(parseInt(params.get('seed'), 10) || 7);
const shot = params.get('shot');
setupPose(bootSeed, ['start', 'play', 'return', 'end'].includes(shot) ? shot : 'start');
