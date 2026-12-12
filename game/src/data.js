// EMBER LEDGER — game data
// Countable scope (cover line must match this file):
//   36 distinct cards · 10 foes (incl. boss) · 8 relics · 12 floors · 4 potions · 3 events
// Card effect fields understood by the engine in main.js:
//   dmg, hits, aoe, block, draw, energy, heal, selfDmg, selfWeak,
//   vuln, weak, poison, str, thorns, regen, energyPerTurn, exhaust
// `up` holds the upgraded (+) version's changed fields.

export const CARDS = [
  // ---- 18 commons ----
  { id:'ember_strike', name:'Ember Strike', cost:1, type:'Attack', rarity:'common', glyph:'✦',
    dmg:6, desc:'Deal <b>6</b> damage.', up:{ dmg:9, desc:'Deal <b>9</b> damage.' } },
  { id:'heavy_ledger', name:'Heavy Ledger', cost:2, type:'Attack', rarity:'common', glyph:'▣',
    dmg:14, desc:'Deal <b>14</b> damage.', up:{ dmg:19, desc:'Deal <b>19</b> damage.' } },
  { id:'quick_quill', name:'Quick Quill', cost:0, type:'Attack', rarity:'common', glyph:'✎',
    dmg:3, draw:1, desc:'Deal <b>3</b> damage. Draw <b>1</b> card.',
    up:{ dmg:5, desc:'Deal <b>5</b> damage. Draw <b>1</b> card.' } },
  { id:'twin_sparks', name:'Twin Sparks', cost:1, type:'Attack', rarity:'common', glyph:'✧',
    dmg:4, hits:2, desc:'Deal <b>4</b> damage <b>twice</b>.',
    up:{ dmg:6, desc:'Deal <b>6</b> damage <b>twice</b>.' } },
  { id:'sweeping_ash', name:'Sweeping Ash', cost:1, type:'Attack', rarity:'common', glyph:'≋',
    dmg:5, aoe:true, desc:'Deal <b>5</b> damage to <b>ALL</b> enemies.',
    up:{ dmg:8, desc:'Deal <b>8</b> damage to <b>ALL</b> enemies.' } },
  { id:'piercing_note', name:'Piercing Note', cost:1, type:'Attack', rarity:'common', glyph:'➤',
    dmg:7, vuln:1, desc:'Deal <b>7</b> damage. Apply <b>1 Vulnerable</b>.',
    up:{ dmg:9, vuln:2, desc:'Deal <b>9</b> damage. Apply <b>2 Vulnerable</b>.' } },
  { id:'cinder_jab', name:'Cinder Jab', cost:1, type:'Attack', rarity:'common', glyph:'♨',
    dmg:5, poison:2, desc:'Deal <b>5</b> damage. Apply <b>2 Poison</b>.',
    up:{ dmg:7, poison:3, desc:'Deal <b>7</b> damage. Apply <b>3 Poison</b>.' } },
  { id:'reckless_audit', name:'Reckless Audit', cost:1, type:'Attack', rarity:'common', glyph:'⚠',
    dmg:11, selfDmg:2, desc:'Deal <b>11</b> damage. Lose <b>2</b> HP.',
    up:{ dmg:16, desc:'Deal <b>16</b> damage. Lose <b>2</b> HP.' } },
  { id:'iron_cover', name:'Iron Cover', cost:1, type:'Skill', rarity:'common', glyph:'⛨',
    block:8, desc:'Gain <b>8 Block</b>.', up:{ block:12, desc:'Gain <b>12 Block</b>.' } },
  { id:'brace', name:'Brace', cost:1, type:'Skill', rarity:'common', glyph:'◈',
    block:5, draw:1, desc:'Gain <b>5 Block</b>. Draw <b>1</b> card.',
    up:{ block:8, desc:'Gain <b>8 Block</b>. Draw <b>1</b> card.' } },
  { id:'ash_veil', name:'Ash Veil', cost:1, type:'Skill', rarity:'common', glyph:'☁',
    block:6, weak:1, desc:'Gain <b>6 Block</b>. Apply <b>1 Weak</b>.',
    up:{ block:9, weak:2, desc:'Gain <b>9 Block</b>. Apply <b>2 Weak</b>.' } },
  { id:'deep_breath', name:'Deep Breath', cost:1, type:'Skill', rarity:'common', glyph:'❋',
    draw:2, desc:'Draw <b>2</b> cards.', up:{ draw:3, desc:'Draw <b>3</b> cards.' } },
  { id:'guarded_entry', name:'Guarded Entry', cost:2, type:'Skill', rarity:'common', glyph:'▤',
    block:15, desc:'Gain <b>15 Block</b>.', up:{ block:20, desc:'Gain <b>20 Block</b>.' } },
  { id:'tripwire', name:'Tripwire', cost:1, type:'Skill', rarity:'common', glyph:'⌁',
    weak:2, draw:1, desc:'Apply <b>2 Weak</b>. Draw <b>1</b> card.',
    up:{ weak:3, desc:'Apply <b>3 Weak</b>. Draw <b>1</b> card.' } },
  { id:'loose_spark', name:'Loose Spark', cost:0, type:'Attack', rarity:'common', glyph:'✺',
    dmg:5, exhaust:true, desc:'Deal <b>5</b> damage. <b>Exhaust</b>.',
    up:{ dmg:8, desc:'Deal <b>8</b> damage. <b>Exhaust</b>.' } },
  { id:'mending_ink', name:'Mending Ink', cost:1, type:'Skill', rarity:'common', glyph:'✚',
    heal:5, exhaust:true, desc:'Heal <b>5</b> HP. <b>Exhaust</b>.',
    up:{ heal:9, desc:'Heal <b>9</b> HP. <b>Exhaust</b>.' } },
  { id:'paper_shield', name:'Paper Shield', cost:0, type:'Skill', rarity:'common', glyph:'◇',
    block:4, desc:'Gain <b>4 Block</b>.', up:{ block:7, desc:'Gain <b>7 Block</b>.' } },
  { id:'brand', name:"Ledgerkeeper's Brand", cost:1, type:'Attack', rarity:'common', glyph:'♜',
    dmg:6, poison:3, desc:'<i>Signature.</i> Deal <b>6</b> damage. Apply <b>3 Poison</b>.',
    up:{ dmg:9, poison:4, desc:'<i>Signature.</i> Deal <b>9</b> damage. Apply <b>4 Poison</b>.' } },

  // ---- 12 uncommons ----
  { id:'guillotine', name:'Guillotine Clause', cost:2, type:'Attack', rarity:'uncommon', glyph:'⚔',
    dmg:10, vuln:2, desc:'Deal <b>10</b> damage. Apply <b>2 Vulnerable</b>.',
    up:{ dmg:14, vuln:3, desc:'Deal <b>14</b> damage. Apply <b>3 Vulnerable</b>.' } },
  { id:'venom_margin', name:'Venom Margin', cost:1, type:'Skill', rarity:'uncommon', glyph:'☣',
    poison:6, desc:'Apply <b>6 Poison</b>.', up:{ poison:9, desc:'Apply <b>9 Poison</b>.' } },
  { id:'blazing_arc', name:'Blazing Arc', cost:2, type:'Attack', rarity:'uncommon', glyph:'☀',
    dmg:9, aoe:true, vuln:1, desc:'Deal <b>9</b> damage to <b>ALL</b> enemies. Apply <b>1 Vulnerable</b> to all.',
    up:{ dmg:13, desc:'Deal <b>13</b> damage to <b>ALL</b> enemies. Apply <b>1 Vulnerable</b> to all.' } },
  { id:'flurry', name:'Flurry of Seals', cost:1, type:'Attack', rarity:'uncommon', glyph:'❖',
    dmg:3, hits:3, desc:'Deal <b>3</b> damage <b>3 times</b>.',
    up:{ dmg:4, desc:'Deal <b>4</b> damage <b>3 times</b>.' } },
  { id:'blood_price', name:'Blood Price', cost:0, type:'Attack', rarity:'uncommon', glyph:'♥',
    dmg:8, selfDmg:3, draw:1, desc:'Deal <b>8</b> damage. Draw <b>1</b>. Lose <b>3</b> HP.',
    up:{ dmg:12, desc:'Deal <b>12</b> damage. Draw <b>1</b>. Lose <b>3</b> HP.' } },
  { id:'fortify', name:'Fortify', cost:2, type:'Skill', rarity:'uncommon', glyph:'♖',
    block:12, draw:1, desc:'Gain <b>12 Block</b>. Draw <b>1</b> card.',
    up:{ block:16, draw:2, desc:'Gain <b>16 Block</b>. Draw <b>2</b> cards.' } },
  { id:'battle_focus', name:'Battle Focus', cost:1, type:'Power', rarity:'uncommon', glyph:'♞',
    str:2, desc:'Gain <b>2 Strength</b> for this fight.',
    up:{ str:3, desc:'Gain <b>3 Strength</b> for this fight.' } },
  { id:'ember_heart', name:'Ember Heart', cost:2, type:'Power', rarity:'uncommon', glyph:'♨',
    energyPerTurn:1, desc:'Gain <b>+1 Energy</b> every turn this fight.',
    up:{ cost:1, desc:'Gain <b>+1 Energy</b> every turn this fight.' } },
  { id:'thorn_binding', name:'Thorn Binding', cost:1, type:'Power', rarity:'uncommon', glyph:'♣',
    thorns:3, desc:'Attackers take <b>3</b> damage when they hit you.',
    up:{ thorns:5, desc:'Attackers take <b>5</b> damage when they hit you.' } },
  { id:'regeneration', name:'Regeneration', cost:1, type:'Power', rarity:'uncommon', glyph:'❀',
    regen:3, desc:'Heal <b>3</b> HP at the start of your turn.',
    up:{ regen:5, desc:'Heal <b>5</b> HP at the start of your turn.' } },
  { id:'calc_risk', name:'Calculated Risk', cost:1, type:'Skill', rarity:'uncommon', glyph:'⚖',
    draw:3, selfWeak:1, desc:'Draw <b>3</b> cards. Gain <b>1 Weak</b>.',
    up:{ draw:4, desc:'Draw <b>4</b> cards. Gain <b>1 Weak</b>.' } },
  { id:'siphon', name:'Siphon', cost:1, type:'Attack', rarity:'uncommon', glyph:'☾',
    dmg:6, heal:4, desc:'Deal <b>6</b> damage. Heal <b>4</b> HP.',
    up:{ dmg:9, heal:6, desc:'Deal <b>9</b> damage. Heal <b>6</b> HP.' } },

  // ---- 6 rares ----
  { id:'final_reckoning', name:'Final Reckoning', cost:3, type:'Attack', rarity:'rare', glyph:'⚖',
    dmg:30, desc:'Deal <b>30</b> damage.', up:{ dmg:42, desc:'Deal <b>42</b> damage.' } },
  { id:'pyre_nova', name:'Pyre Nova', cost:2, type:'Attack', rarity:'rare', glyph:'✹',
    dmg:14, aoe:true, poison:3, exhaust:true,
    desc:'Deal <b>14</b> damage to <b>ALL</b> enemies. Apply <b>3 Poison</b> to all. <b>Exhaust</b>.',
    up:{ dmg:19, poison:4, desc:'Deal <b>19</b> damage to <b>ALL</b> enemies. Apply <b>4 Poison</b> to all. <b>Exhaust</b>.' } },
  { id:'phoenix', name:'Phoenix Clause', cost:3, type:'Power', rarity:'rare', glyph:'♛',
    str:4, regen:2, desc:'Gain <b>4 Strength</b>. Heal <b>2</b> HP each turn.',
    up:{ cost:2, desc:'Gain <b>4 Strength</b>. Heal <b>2</b> HP each turn.' } },
  { id:'time_ledger', name:'Time Ledger', cost:0, type:'Skill', rarity:'rare', glyph:'◷',
    draw:3, energy:2, exhaust:true, desc:'Draw <b>3</b> cards. Gain <b>2 Energy</b>. <b>Exhaust</b>.',
    up:{ draw:4, desc:'Draw <b>4</b> cards. Gain <b>2 Energy</b>. <b>Exhaust</b>.' } },
  { id:'aegis', name:'Aegis of Ash', cost:2, type:'Skill', rarity:'rare', glyph:'⛨',
    block:22, draw:1, desc:'Gain <b>22 Block</b>. Draw <b>1</b> card.',
    up:{ block:30, desc:'Gain <b>30 Block</b>. Draw <b>1</b> card.' } },
  { id:'exec_mark', name:"Executioner's Mark", cost:1, type:'Skill', rarity:'rare', glyph:'✠',
    vuln:3, weak:2, draw:1, desc:'Apply <b>3 Vulnerable</b> and <b>2 Weak</b>. Draw <b>1</b>.',
    up:{ vuln:4, weak:3, desc:'Apply <b>4 Vulnerable</b> and <b>3 Weak</b>. Draw <b>1</b>.' } },
];

export const STARTING_DECK = [
  'ember_strike','ember_strike','ember_strike','ember_strike','ember_strike',
  'iron_cover','iron_cover','iron_cover','iron_cover','brand',
];

// 10 foes. `kind` selects the inline-SVG creature drawn by the engine.
// Intents cycle in order and are honest: the foe does exactly what the badge says.
// kind: attack (dmg, optional hits) · defend (block) · buff (str) ·
//       debuff (weak/vuln on player) · poison (poison on player) · heal
export const ENEMIES = [
  { id:'ash_rat', name:'Ash Rat', kind:'rat', hp:28, tier:1, body:'#8a6a4a', accent:'#ff7a1a',
    intents:[{kind:'attack',dmg:6},{kind:'attack',dmg:8},{kind:'defend',block:6}] },
  { id:'ink_imp', name:'Ink Imp', kind:'imp', hp:32, tier:1, body:'#5a4a8a', accent:'#c792ff',
    intents:[{kind:'attack',dmg:7},{kind:'debuff',weak:1},{kind:'attack',dmg:9}] },
  { id:'cinder_hound', name:'Cinder Hound', kind:'hound', hp:40, tier:1, body:'#7a3a1e', accent:'#ffb03a',
    intents:[{kind:'attack',dmg:5,hits:2},{kind:'attack',dmg:11},{kind:'buff',str:2}] },
  { id:'hollow_scribe', name:'Hollow Scribe', kind:'scribe', hp:44, tier:2, body:'#c9b48a', accent:'#241a0e',
    intents:[{kind:'poison',poison:3},{kind:'attack',dmg:9},{kind:'defend',block:10},{kind:'attack',dmg:12}] },
  { id:'rust_golem', name:'Rust Golem', kind:'golem', hp:62, tier:2, body:'#7a5a3a', accent:'#e23b2e',
    intents:[{kind:'defend',block:12},{kind:'attack',dmg:14},{kind:'attack',dmg:9},{kind:'buff',str:2}] },
  { id:'venom_acolyte', name:'Venom Acolyte', kind:'acolyte', hp:48, tier:2, body:'#3f6b2a', accent:'#7ee06a',
    intents:[{kind:'poison',poison:4},{kind:'attack',dmg:8},{kind:'heal',heal:8},{kind:'attack',dmg:11}] },
  { id:'mirror_wraith', name:'Mirror Wraith', kind:'wraith', hp:54, tier:2, body:'#9adcf5', accent:'#6fd3ff',
    intents:[{kind:'debuff',vuln:1},{kind:'attack',dmg:12},{kind:'attack',dmg:6,hits:2},{kind:'defend',block:12}] },
  { id:'ember_knight', name:'Ember Knight', kind:'knight', hp:72, tier:3, elite:true, body:'#4a4a55', accent:'#ff7a1a',
    intents:[{kind:'attack',dmg:13},{kind:'defend',block:14},{kind:'attack',dmg:8,hits:2},{kind:'buff',str:2}] },
  { id:'vault_revenant', name:'Vault Revenant', kind:'revenant', hp:82, tier:3, elite:true, body:'#2e4a3a', accent:'#ffc94d',
    intents:[{kind:'attack',dmg:15},{kind:'poison',poison:4},{kind:'attack',dmg:10,hits:2},{kind:'heal',heal:10}] },
  { id:'auditor', name:'THE AUDITOR', kind:'auditor', hp:155, tier:4, boss:true, body:'#1c1410', accent:'#e23b2e',
    intents:[
      {kind:'attack',dmg:14},{kind:'debuff',weak:1,vuln:1},{kind:'attack',dmg:9,hits:2},
      {kind:'defend',block:18},{kind:'buff',str:2},{kind:'attack',dmg:20},
    ] },
];

// 8 relics with real passive effects (hooks implemented in main.js).
export const RELICS = [
  { id:'ember_coil', name:'Ember Coil', glyph:'◎', desc:'Gain +1 Energy on the first turn of each fight.' },
  { id:'iron_quill', name:'Iron Quill', glyph:'✎', desc:'Start each fight with +1 Strength.' },
  { id:'aegis_charm', name:'Aegis Charm', glyph:'⛨', desc:'Start each fight with 8 Block.' },
  { id:'blood_vial', name:'Blood Vial', glyph:'♥', desc:'Heal 6 HP after every won fight.' },
  { id:'gilded_seal', name:'Gilded Seal', glyph:'♛', desc:'Earn 25% more gold from fights.' },
  { id:'wide_satchel', name:'Wide Satchel', glyph:'▤', desc:'Draw +1 card on the first turn of each fight.' },
  { id:'heartwood', name:'Heartwood Idol', glyph:'♣', desc:'+12 Max HP, and heal 12 now.' },
  { id:'venom_lens', name:'Venom Lens', glyph:'☣', desc:'Your Poison applications apply +2 extra Poison.' },
];

export const POTIONS = [
  { id:'fire', name:'Fire Draught', glyph:'♨', desc:'Deal 20 damage to a chosen enemy.' },
  { id:'stone', name:'Stone Draught', glyph:'⛨', desc:'Gain 15 Block.' },
  { id:'surge', name:'Surge Draught', glyph:'✦', desc:'Gain 2 Energy this turn.' },
  { id:'mending', name:'Mending Draught', glyph:'✚', desc:'Heal 15 HP.' },
];

// 3 event rooms, each with 3 real choices (effects applied by the engine).
export const EVENTS = [
  { id:'shrine', title:'The Ember Shrine',
    text:'A shrine of banked coals hums in the dark. An offering bowl waits, blackened by a thousand hands.',
    choices:[
      { label:'Offer 30 gold', detail:'Gain a random relic.', effect:'buyRelic', cost:30 },
      { label:'Kneel and pray', detail:'Heal 18 HP.', effect:'heal', amount:18 },
      { label:'Take the coals', detail:'Gain 45 gold. Lose 6 HP.', effect:'goldForHp', gold:45, hp:6 },
    ] },
  { id:'scribe_ghost', title:'The Ghost Scribe',
    text:'A translucent scribe offers to rewrite one page of your ledger — for a price written in red.',
    choices:[
      { label:'Rewrite a page', detail:'Upgrade a random card in your deck.', effect:'upgradeRandom' },
      { label:'Sell a memory', detail:'Remove a random card. Gain 40 gold.', effect:'removeRandom', gold:40 },
      { label:'Refuse politely', detail:'Nothing happens. The scribe bows.', effect:'nothing' },
    ] },
  { id:'vault_door', title:'The Sealed Vault',
    text:'A vault door stands ajar. Something inside is breathing slowly, in time with the embers.',
    choices:[
      { label:'Force it open', detail:'Fight an elite. Win a relic.', effect:'eliteFight' },
      { label:'Slip a hand inside', detail:'Gain a potion and 25 gold. Lose 4 HP.', effect:'loot', gold:25, hp:4 },
      { label:'Walk away', detail:'Heal 8 HP as the warmth fades.', effect:'heal', amount:8 },
    ] },
];

export const STATUS_INFO = {
  vulnerable:'Vulnerable: takes 50% more damage from attacks.',
  weak:'Weak: deals 25% less attack damage.',
  strength:'Strength: attacks deal +N damage.',
  poison:'Poison: loses N HP at the start of its turn, then Poison drops by 1.',
  block:'Block: absorbs damage. Removed at the start of your turn.',
  thorns:'Thorns: attackers take N damage.',
  regen:'Regeneration: heals N HP at the start of your turn.',
};
