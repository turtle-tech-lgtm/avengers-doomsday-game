import { drawPixelText, drawWrappedPixelText, measurePixelText } from './pixelFont.js';
import { audio } from './audio.js';
import { getSprite, getPortrait, drawPickupSprite } from './sprites.js';
import { drawStageBackground } from './backgrounds.js';
import { HEROES, getHeroRoster, CAMPAIGNS } from './content.js';

const W = 384;
const H = 216;
const FLOOR_MIN_Y = 122;
const FLOOR_MAX_Y = 204;
const GRAVITY = 0.34;

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const cabinet = document.getElementById('cabinet');
const modeBadge = document.getElementById('modeBadge');
const btnPad = document.getElementById('btnPad');
const btnPause = document.getElementById('btnPause');
const btnSound = document.getElementById('btnSound');
const btnCrt = document.getElementById('btnCrt');
const btnControls = document.getElementById('btnControls');
const btnMenu = document.getElementById('btnMenu');
const btnUlt = document.getElementById('btnUlt');
const vstick = document.getElementById('vstick');
const vstickNub = document.getElementById('vstickNub');
const screenBezel = document.getElementById('screenBezel');
const spoilerDialog = document.getElementById('spoilerDialog');
const controlsDialog = document.getElementById('controlsDialog');
const btnChooseSafe = document.getElementById('btnChooseSafe');
const btnConfirmSpoilers = document.getElementById('btnConfirmSpoilers');
const btnCloseControls = document.getElementById('btnCloseControls');

// Input State (Shared by Keyboard + Native Multi-Touch Virtual Gamepad!)
const keys = new Set();
const justPressed = new Set();
const stickDirs = new Set(); // active virtual stick directions ('ArrowLeft' etc.)
const stickVec = { x: 0, y: 0 }; // smooth analog vector from virtual stick (-1..1)

function isAction(codeList) {
  return codeList.some(c => keys.has(c) || stickDirs.has(c));
}
function wasAction(codeList) {
  return codeList.some(c => justPressed.has(c));
}

const KEYS_LEFT = ['ArrowLeft', 'KeyA'];
const KEYS_RIGHT = ['ArrowRight', 'KeyD'];
const KEYS_UP = ['ArrowUp', 'KeyW'];
const KEYS_DOWN = ['ArrowDown', 'KeyS'];
const KEYS_ATK = ['KeyZ', 'KeyJ'];
const KEYS_SPC = ['KeyX', 'KeyK'];
const KEYS_JMP = ['Space', 'KeyC'];
const KEYS_DASH = ['ShiftLeft', 'ShiftRight', 'KeyL'];
const KEYS_ULT = ['KeyE', 'KeyV', 'KeyU'];
const KEYS_TAG = ['KeyQ', 'Tab'];
const KEYS_CONFIRM = ['Enter', 'Space', 'KeyZ', 'KeyJ'];

// Game State
const state = {
  screen: 'title', // title | select | cutscene | play | stage_clear | victory | gameover
  paused: false,
  tick: 0,
  mode: 'safe', // 'safe' | 'normal'
  titleCursor: 0, // 0 = No Spoilers, 1 = Normal Mode
  selectCursor: 0,
  squadIds: ['sam', 'thor', 'cyclops'],
  campaign: null,
  stageIndex: 0,
  stage: null,
  bgOverride: null,
  waveIndex: 0,
  waveSpawnDelay: 0,

  // Cutscene state
  cutsceneQueue: [],
  cutsceneIndex: 0,
  cutsceneChar: 0,
  cutsceneAfter: null, // 'play' | 'next_stage' | 'victory'

  // Combat entities
  squad: [], // 3 hero objects
  activeSlot: 0,
  enemies: [],
  projectiles: [],
  hazards: [], // telegraphed ground AoEs (e.g. World Heart beams)
  pickups: [],
  particles: [],
  popups: [], // floating damage / callout text
  afterimages: [],

  // Juice & Scoring
  score: 0,
  kos: 0,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  shake: 0,
  hitStop: 0,
  flashAlpha: 0,
  flashColor: '#ffffff',
  ultBanner: null, // { text, color, timer }
  stageBanner: null, // { title, sub, timer }
  bossDialogBanner: null, // { text, timer }
  goArrowTimer: 0,
};

function getHighScore(mode) {
  try {
    return Number(localStorage.getItem(`doomsday_hi_${mode}`) || 0);
  } catch {
    return 0;
  }
}

function saveHighScore(mode, val) {
  try {
    const prev = getHighScore(mode);
    if (val > prev) localStorage.setItem(`doomsday_hi_${mode}`, String(val));
  } catch {
    // ignore storage errors
  }
}

function updateModeBadge() {
  if (state.screen === 'title') {
    modeBadge.textContent = 'TITLE SCREEN';
    modeBadge.className = 'mode-pill';
  } else if (state.mode === 'safe') {
    modeBadge.textContent = 'NO SPOILERS';
    modeBadge.className = 'mode-pill safe';
  } else {
    modeBadge.textContent = 'FULL MOVIE';
    modeBadge.className = 'mode-pill spoiler';
  }
}

// === ENTITY FACTORIES ===
function createHeroEntity(heroId) {
  const def = HEROES[heroId];
  return {
    id: def.id,
    def,
    x: 68,
    y: 162,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    ult: 25, // start with 25% charge
    specialCd: 0,
    attackTimer: 0,
    attackCooldown: 0,
    comboStep: 0,
    comboReset: 0,
    dashTimer: 0,
    dashCd: 0,
    invuln: 0,
    hurtTimer: 0,
    regenTick: 0,
    animTick: 0,
    alive: true,
    hitIds: new Set(),
  };
}

const ENEMY_STATS = {
  riftdrone: { name: 'RIFT DRONE', hp: 42, speed: 1.05, dmg: 8, score: 120, ranged: true, range: 130, cd: 105 },
  doombot: { name: 'DOOMBOT', hp: 62, speed: 0.92, dmg: 10, score: 160, ranged: true, range: 115, cd: 120 },
  latguard: { name: 'LATVERIAN GUARD', hp: 82, speed: 1.08, dmg: 13, score: 220, ranged: false, range: 32, cd: 65 },
  incursionbeast: { name: 'INCURSION BEAST', hp: 74, speed: 1.38, dmg: 12, score: 210, ranged: false, range: 28, cd: 54 },
  sentinel: { name: 'SENTINEL', hp: 125, speed: 0.72, dmg: 16, score: 340, ranged: true, range: 155, cd: 115, big: true },
  boss_cyclops: { name: 'CYCLOPS (CLASH!)', hp: 230, speed: 1.3, dmg: 13, score: 750, boss: true, ranged: true },
  boss_doombot_prime: { name: 'DOOMBOT PRIME', hp: 320, speed: 0.95, dmg: 16, score: 1000, boss: true, ranged: true, big: true },
  boss_doom: { name: 'DOCTOR DOOM', hp: 380, speed: 1.12, dmg: 17, score: 2500, boss: true, ranged: true, big: true },
  boss_stark_variant: { name: 'STARK VARIANT', hp: 360, speed: 1.45, dmg: 16, score: 2800, boss: true, ranged: true, big: true },
};

function createEnemy(spec) {
  const base = ENEMY_STATS[spec.type] || ENEMY_STATS.doombot;
  const maxHp = spec.fullMovieBoss ? 540 : (spec.trailerCut ? 360 : base.hp);
  return {
    uid: Math.random().toString(36).slice(2),
    type: spec.type,
    spriteId: spec.type === 'boss_cyclops' ? 'cyclops' : spec.type,
    name: spec.fullMovieBoss ? 'DOCTOR DOOM' : base.name,
    x: spec.x,
    y: spec.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: -1,
    hp: maxHp,
    maxHp,
    speed: base.speed,
    dmg: base.dmg,
    score: base.score,
    big: !!base.big,
    isBoss: !!spec.isBoss || !!spec.isMiniBoss,
    trailerCut: !!spec.trailerCut,
    fullMovieBoss: !!spec.fullMovieBoss,
    phase: 1,
    shieldTimer: 0,
    aiTimer: 40 + Math.floor(Math.random() * 45),
    attackTimer: 0,
    hurtTimer: 0,
    stunTimer: 0,
    animTick: 0,
  };
}

// === PARTICLES & POPUPS ===
function spawnParticles(x, y, z, color, count = 8, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.4 + Math.random() * 0.9) * speed;
    state.particles.push({
      x,
      y,
      z: z + Math.random() * 8,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.4,
      vz: 0.8 + Math.random() * 1.8,
      life: 14 + Math.floor(Math.random() * 14),
      maxLife: 28,
      size: Math.random() < 0.4 ? 3 : 2,
      color,
    });
  }
}

function spawnPopup(x, y, z, text, color = '#ffffff') {
  const str = String(text);
  const halfW = Math.ceil(measurePixelText(str, 1) / 2) + 4;
  const clampedX = Math.max(halfW, Math.min(W - halfW, x));
  state.popups.push({
    x: clampedX,
    y: Math.max(42, y - z - 24),
    text: str,
    color,
    life: 36,
  });
}

// === MODE & CAMPAIGN FLOW ===
function enterSelectMode(mode) {
  state.mode = mode;
  state.screen = 'select';
  state.selectCursor = 0;
  // Default 3-hero squad for chosen mode
  state.squadIds = mode === 'safe'
    ? ['sam', 'thor', 'cyclops']
    : ['steve', 'sentry', 'wolverine'];
  updateModeBadge();
  audio.sfxSelect();
  audio.playMusic('title');
}

function startCampaign() {
  state.campaign = CAMPAIGNS[state.mode];
  state.stageIndex = 0;
  state.score = 0;
  state.kos = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.squad = state.squadIds.map(id => createHeroEntity(id));
  state.activeSlot = 0;
  loadStage(0);
}

function loadStage(idx) {
  state.stageIndex = idx;
  state.stage = state.campaign.stages[idx];
  state.bgOverride = null;
  state.waveIndex = 0;
  state.waveSpawnDelay = 24;
  state.enemies = [];
  state.projectiles = [];
  state.hazards = [];
  state.pickups = [];
  state.particles = [];
  state.popups = [];
  state.afterimages = [];
  state.bossDialogBanner = null;
  state.ultBanner = null;
  state.stageBanner = {
    title: `STAGE ${state.stage.num}: ${state.stage.title}`,
    sub: state.stage.subtitle,
    timer: 130,
  };

  // Heal squad partially between stages & revive fallen teammates with 45% HP!
  state.squad.forEach((h, i) => {
    if (!h.alive) {
      h.alive = true;
      h.hp = Math.round(h.maxHp * 0.45);
    } else {
      h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.35));
    }
    h.x = 64;
    h.y = 162;
    h.z = 0;
    h.vx = 0;
    h.vy = 0;
    h.vz = 0;
    h.facing = 1;
    h.hurtTimer = 0;
    h.invuln = 30;
    if (i === 0 && !state.squad[state.activeSlot]?.alive) state.activeSlot = 0;
  });

  audio.playMusic(state.stage.music || 'action');
  if (state.stage.intro && state.stage.intro.length > 0) {
    startCutscene(state.stage.intro, 'play');
  } else {
    state.screen = 'play';
    spawnCurrentWave();
  }
}

function startCutscene(lines, afterAction) {
  state.screen = 'cutscene';
  state.cutsceneQueue = lines;
  state.cutsceneIndex = 0;
  state.cutsceneChar = 0;
  state.cutsceneAfter = afterAction;
}

function finishCutscene() {
  if (state.cutsceneAfter === 'play') {
    state.screen = 'play';
    spawnCurrentWave();
  } else if (state.cutsceneAfter === 'next_stage') {
    if (state.stageIndex + 1 < state.campaign.stages.length) {
      loadStage(state.stageIndex + 1);
    } else {
      triggerVictory();
    }
  } else if (state.cutsceneAfter === 'victory') {
    triggerVictory();
  }
}

function triggerVictory() {
  state.screen = 'victory';
  saveHighScore(state.mode, state.score);
  audio.stopMusic();
  audio.sfxVictory();
}

function spawnCurrentWave() {
  const wave = state.stage.waves[state.waveIndex];
  if (!wave) return;
  wave.forEach(spec => {
    state.enemies.push(createEnemy(spec));
  });
}

function getHeroSpriteId(hero) {
  if (hero.id === 'steve' && state.mode === 'normal' && state.stage?.forceNomad) {
    return 'nomad';
  }
  return hero.id;
}

// === COMBAT HELPERS ===
function getActiveHero() {
  return state.squad[state.activeSlot];
}

function tagSwap(targetIndex = null) {
  const cur = getActiveHero();
  let next = targetIndex;
  if (next === null) {
    for (let offset = 1; offset <= 2; offset++) {
      const idx = (state.activeSlot + offset) % state.squad.length;
      if (state.squad[idx].alive) {
        next = idx;
        break;
      }
    }
  }
  if (next === null || next === state.activeSlot || !state.squad[next]?.alive) return;

  const incoming = state.squad[next];
  incoming.x = cur.x;
  incoming.y = cur.y;
  incoming.z = 12;
  incoming.vz = 1.4;
  incoming.facing = cur.facing;
  incoming.invuln = 36;
  incoming.hurtTimer = 0;
  state.activeSlot = next;

  audio.sfxTag();
  spawnParticles(incoming.x, incoming.y, 12, incoming.def.color, 14, 2.6);
  spawnPopup(incoming.x, incoming.y, 18, `${incoming.def.name}!`, incoming.def.color);
}

function damageEnemy(enemy, amount, knockX = 0, knockZ = 1.2, hitColor = '#ffe66d') {
  // Doctor Doom mystic shield check (blocks projectiles, takes half from melee with clank!)
  if (enemy.shieldTimer > 0) {
    spawnParticles(enemy.x, enemy.y, 14, '#32e875', 8, 2);
    spawnPopup(enemy.x, enemy.y, 14, 'BLOCKED!', '#32e875');
    audio.sfxSpecial('shield');
    return;
  }

  enemy.hp = Math.max(0, enemy.hp - amount);
  enemy.hurtTimer = 10;
  enemy.vx = knockX;
  if (knockZ > 0 && enemy.z <= 1) enemy.vz = knockZ;

  state.combo++;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.comboTimer = 110;
  state.hitStop = enemy.isBoss ? 2 : 3;
  state.shake = Math.max(state.shake, amount >= 24 ? 5 : 2);

  const hero = getActiveHero();
  hero.ult = Math.min(100, hero.ult + (enemy.isBoss ? 4.5 : 6.5));

  audio.sfxHit();
  spawnParticles(enemy.x, enemy.y, enemy.z + 12, hitColor, 8, 2.2);
  spawnPopup(enemy.x + (Math.random() * 10 - 5), enemy.y, enemy.z, `-${amount}`, hitColor);

  // Boss Phase transitions for Full Movie God-Emperor Doom!
  if (enemy.fullMovieBoss) {
    const ratio = enemy.hp / enemy.maxHp;
    if (enemy.phase === 1 && ratio <= 0.65) {
      enemy.phase = 2;
      enemy.shieldTimer = 45;
      state.flashAlpha = 0.7;
      state.flashColor = '#32e875';
      state.shake = 8;
      audio.sfxExplosion();
      state.bossDialogBanner = {
        text: 'DOOM: THE WORLD HEART SURGES! FEEL THE COLLAPSE OF REALITY!',
        timer: 150,
      };
    } else if (enemy.phase === 2 && ratio <= 0.32) {
      enemy.phase = 3;
      enemy.spriteId = 'boss_doom_god';
      enemy.name = 'GOD-EMPEROR DOOM';
      enemy.shieldTimer = 55;
      state.bgOverride = 'battleworld'; // LIVE ARENA MORPH INTO BATTLEWORLD!
      state.flashAlpha = 0.9;
      state.flashColor = '#ffffff';
      state.shake = 12;
      audio.sfxUltimate();
      state.bossDialogBanner = {
        text: 'GOD-EMPEROR DOOM: THE OLD WORLDS DIE... WELCOME TO BATTLEWORLD!',
        timer: 165,
      };
    }
  }

  if (enemy.hp <= 0) {
    state.score += enemy.score + state.combo * 10;
    state.kos++;
    audio.sfxExplosion();
    spawnParticles(enemy.x, enemy.y, 12, enemy.isBoss ? '#32e875' : '#ff9f1c', enemy.isBoss ? 28 : 14, 3.2);
    // Drop Shawarma or Energy Orb occasionally!
    if (!enemy.isBoss && Math.random() < 0.28) {
      state.pickups.push({
        kind: Math.random() < 0.62 ? 'shawarma' : 'energy',
        x: enemy.x,
        y: enemy.y,
        life: 600,
      });
    }
  }
}

function damageHero(amount, knockX = 0) {
  const hero = getActiveHero();
  if (!hero.alive || hero.invuln > 0 || hero.dashTimer > 0) return;

  hero.hp = Math.max(0, hero.hp - amount);
  hero.hurtTimer = 14;
  hero.invuln = 36;
  hero.vx = knockX;
  state.combo = 0;
  state.shake = 5;
  audio.sfxHurt();
  spawnParticles(hero.x, hero.y, hero.z + 12, '#ff4757', 10, 2.2);
  spawnPopup(hero.x, hero.y, hero.z, `-${amount}`, '#ff4757');

  if (hero.hp <= 0) {
    hero.alive = false;
    spawnPopup(hero.x, hero.y, 20, `${hero.def.name} DOWN!`, '#ff4757');
    const nextAlive = state.squad.findIndex(h => h.alive);
    if (nextAlive >= 0) {
      tagSwap(nextAlive);
    } else {
      state.screen = 'gameover';
      saveHighScore(state.mode, state.score);
      audio.stopMusic();
    }
  }
}

// === HERO SPECIALS & ULTIMATES ===
function fireHeroSpecial(hero) {
  const def = hero.def;
  hero.specialCd = def.specialCd;
  hero.attackTimer = 14;
  audio.sfxSpecial(def.sfx);

  const dir = hero.facing;
  const dmg = Math.round(def.damage * 1.45);

  if (def.specialType === 'shield' || def.specialType === 'mjolnir') {
    state.projectiles.push({
      owner: 'hero',
      kind: def.specialType,
      x: hero.x + dir * 12,
      y: hero.y,
      z: hero.z + 10,
      vx: dir * 4.4,
      vy: 0,
      dmg,
      color: def.color,
      life: 54,
      boomerang: true,
      returned: false,
      pierce: true,
      hitIds: new Set(),
    });
  } else if (def.specialType === 'beam' || def.specialType === 'solar') {
    // Instant piercing beam across the whole lane!
    const isSolar = def.specialType === 'solar';
    state.projectiles.push({
      owner: 'hero',
      kind: 'beam',
      x: hero.x + dir * 14,
      y: hero.y,
      z: hero.z + 12,
      vx: dir * 8.5,
      vy: 0,
      dmg: isSolar ? dmg + 5 : dmg,
      color: isSolar ? '#ffcf40' : '#ff2a4b',
      life: 24,
      pierce: true,
      width: 28,
      hitIds: new Set(),
    });
    state.shake = 4;
  } else if (def.specialType === 'lightning') {
    // Thor's Stormbreaker lightning: strikes up to 3 enemies with sky bolts!
    const targets = state.enemies.slice(0, 3);
    targets.forEach(e => {
      state.hazards.push({
        owner: 'hero',
        kind: 'thunder_bolt',
        x: e.x,
        y: e.y,
        timer: 1,
        maxTimer: 16,
        radius: 26,
        dmg: dmg + 4,
        color: '#70e4ff',
        struck: false,
      });
    });
    if (targets.length === 0) {
      state.hazards.push({
        owner: 'hero',
        kind: 'thunder_bolt',
        x: Math.min(360, Math.max(24, hero.x + dir * 60)),
        y: hero.y,
        timer: 1,
        maxTimer: 16,
        radius: 26,
        dmg,
        color: '#70e4ff',
        struck: false,
      });
    }
  } else if (def.specialType === 'shockwave' || def.specialType === 'kinetic') {
    // AoE radial blast around the hero!
    const radius = def.specialType === 'shockwave' ? 62 : 56;
    spawnParticles(hero.x, hero.y, 4, def.color, 20, 3.4);
    state.shake = 6;
    state.enemies.forEach(e => {
      const dx = e.x - hero.x;
      const dy = (e.y - hero.y) * 1.6;
      if (Math.hypot(dx, dy) <= radius) {
        damageEnemy(e, dmg + 4, Math.sign(dx || dir) * 3.2, 2.6, def.color);
      }
    });
  } else if (def.specialType === 'shrapnel') {
    // Magneto 3-way fan!
    [-0.9, 0, 0.9].forEach(vy => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * 10,
        y: hero.y,
        z: hero.z + 10,
        vx: dir * 4.5,
        vy,
        dmg: Math.round(dmg * 0.78),
        color: '#d8b4fe',
        life: 52,
        hitIds: new Set(),
      });
    });
  } else if (def.specialType === 'web') {
    // Spider-Man twin stun webs!
    [-1, 1].forEach((offset, idx) => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'web',
        x: hero.x + dir * (10 + idx * 6),
        y: hero.y + offset * 4,
        z: hero.z + 10,
        vx: dir * 5.2,
        vy: 0,
        dmg: Math.round(dmg * 0.65),
        stun: 55,
        color: '#e2e8f0',
        life: 45,
        hitIds: new Set(),
      });
    });
  } else if (def.specialType === 'clawdash') {
    // Wolverine Berserker Slash forward!
    hero.vx = dir * 6.5;
    hero.dashTimer = 14;
    hero.invuln = 18;
    state.enemies.forEach(e => {
      const dx = (e.x - hero.x) * dir;
      if (dx >= -10 && dx <= 76 && Math.abs(e.y - hero.y) <= 22) {
        damageEnemy(e, dmg + 5, dir * 2.4, 1.8, '#f6bd20');
      }
    });
    spawnParticles(hero.x + dir * 26, hero.y, 10, '#f6bd20', 16, 3);
  } else if (def.specialType === 'stretch') {
    // Mr. Fantastic long elastic mega-punch piercing the whole lane!
    state.projectiles.push({
      owner: 'hero',
      kind: 'beam',
      x: hero.x + dir * 18,
      y: hero.y,
      z: hero.z + 10,
      vx: dir * 7.2,
      vy: 0,
      dmg: dmg + 3,
      color: '#38bdf8',
      life: 24,
      pierce: true,
      width: 34,
      hitIds: new Set(),
    });
  } else if (def.specialType === 'forcefield') {
    // Invisible Woman psychic dome blast + 45 frames invulnerable shield!
    hero.invuln = Math.max(hero.invuln, 48);
    spawnParticles(hero.x, hero.y, 10, '#7dd3fc', 22, 3.2);
    spawnPopup(hero.x, hero.y, 18, 'SHIELD UP!', '#7dd3fc');
    state.enemies.forEach(e => {
      const dx = e.x - hero.x;
      const dy = (e.y - hero.y) * 1.5;
      if (Math.hypot(dx, dy) <= 68) {
        damageEnemy(e, dmg + 2, Math.sign(dx || dir) * 4.2, 2.2, '#7dd3fc');
      }
    });
  } else if (def.specialType === 'fireball') {
    // Human Torch 3-fireball blazing stream!
    [-0.5, 0, 0.5].forEach((vy, idx) => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * (10 + idx * 5),
        y: hero.y,
        z: hero.z + 10,
        vx: dir * 5.0,
        vy,
        dmg: Math.round(dmg * 0.72),
        color: idx === 1 ? '#fde047' : '#f97316',
        life: 52,
        hitIds: new Set(),
      });
    });
  } else if (def.specialType === 'pymdisc') {
    // Ant-Man exploding Pym Particle Disc!
    state.projectiles.push({
      owner: 'hero',
      kind: 'shield',
      x: hero.x + dir * 12,
      y: hero.y,
      z: hero.z + 10,
      vx: dir * 4.6,
      vy: 0,
      dmg: dmg + 4,
      color: '#ff6b6b',
      life: 50,
      pierce: true,
      hitIds: new Set(),
    });
  } else if (def.specialType === 'eldritch') {
    // Doctor Strange piercing orange Eldritch Mandala rings!
    [-0.4, 0.4].forEach(vy => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * 12,
        y: hero.y,
        z: hero.z + 11,
        vx: dir * 4.4,
        vy,
        dmg: Math.round(dmg * 0.9),
        color: '#fb923c',
        life: 58,
        pierce: true,
        hitIds: new Set(),
      });
    });
  } else if (def.specialType === 'timeline') {
    // Loki green magic blink + 3-way emerald/gold dagger fan!
    hero.x = Math.max(20, Math.min(W - 20, hero.x + dir * 24));
    hero.invuln = Math.max(hero.invuln, 16);
    spawnParticles(hero.x, hero.y, 10, '#32e875', 14, 2.4);
    [-0.85, 0, 0.85].forEach(vy => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * 10,
        y: hero.y,
        z: hero.z + 10,
        vx: dir * 4.8,
        vy,
        dmg: Math.round(dmg * 0.78),
        color: '#32e875',
        life: 52,
        hitIds: new Set(),
      });
    });
  } else if (def.specialType === 'katanaburst') {
    // Deadpool dual blaster shots + forward katana slash!
    hero.vx = dir * 4.5;
    hero.dashTimer = 9;
    [-0.35, 0.35].forEach(vy => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * 12,
        y: hero.y,
        z: hero.z + 10,
        vx: dir * 5.6,
        vy,
        dmg: Math.round(dmg * 0.75),
        color: '#ef4444',
        life: 44,
        hitIds: new Set(),
      });
    });
    state.enemies.forEach(e => {
      const dx = (e.x - hero.x) * dir;
      if (dx >= -8 && dx <= 52 && Math.abs(e.y - hero.y) <= 20) {
        damageEnemy(e, dmg, dir * 2.2, 1.4, '#ef4444');
      }
    });
  } else if (def.specialType === 'cards') {
    // Gambit 4-card pink kinetic fan!
    [-1.1, -0.36, 0.36, 1.1].forEach(vy => {
      state.projectiles.push({
        owner: 'hero',
        kind: 'orb',
        x: hero.x + dir * 10,
        y: hero.y,
        z: hero.z + 10,
        vx: dir * 4.8,
        vy,
        dmg: Math.round(dmg * 0.65),
        color: '#f72585',
        life: 50,
        hitIds: new Set(),
      });
    });
  }
}

function fireHeroUltimate(hero) {
  if (hero.ult < 100) return;
  hero.ult = 0;
  hero.invuln = 48;
  state.flashAlpha = 0.85;
  state.flashColor = hero.def.ultColor;
  state.shake = 10;
  state.ultBanner = {
    text: `${hero.def.name}: ${hero.def.ultName}!`,
    color: hero.def.ultColor,
    timer: 85,
  };
  audio.sfxUltimate();

  const ultDmg = Math.round(hero.def.damage * 3.1);
  state.enemies.forEach(e => {
    // Ultimate breaks Doom's mystic shield too!
    e.shieldTimer = 0;
    damageEnemy(e, ultDmg, Math.sign(e.x - hero.x || hero.facing) * 3.5, 3.0, hero.def.ultColor);
  });
  spawnParticles(hero.x, hero.y, 12, hero.def.ultColor, 34, 4.2);
}

// === UPDATE LOOP ===
function updateTitle() {
  if (wasAction(KEYS_UP) || wasAction(KEYS_DOWN)) {
    state.titleCursor = state.titleCursor === 0 ? 1 : 0;
    audio.sfxMove();
  }
  if (wasAction(KEYS_CONFIRM)) {
    selectTitleOption(state.titleCursor);
  }
}

function selectTitleOption(index) {
  audio.ensureContext();
  if (index === 0) {
    enterSelectMode('safe');
  } else {
    audio.sfxSelect();
    if (!spoilerDialog.open) spoilerDialog.showModal();
  }
}

function updateSelect() {
  const roster = getHeroRoster(state.mode);
  const cols = 6;
  if (wasAction(KEYS_RIGHT)) {
    state.selectCursor = (state.selectCursor + 1) % roster.length;
    audio.sfxMove();
  } else if (wasAction(KEYS_LEFT)) {
    state.selectCursor = (state.selectCursor - 1 + roster.length) % roster.length;
    audio.sfxMove();
  } else if (wasAction(KEYS_DOWN)) {
    state.selectCursor = (state.selectCursor + cols) % roster.length;
    audio.sfxMove();
  } else if (wasAction(KEYS_UP)) {
    state.selectCursor = (state.selectCursor - cols + roster.length) % roster.length;
    audio.sfxMove();
  }

  if (wasAction(KEYS_ATK) || wasAction(['Space'])) {
    toggleSquadHero(roster[state.selectCursor].id);
  }
  if (wasAction(['Enter']) || wasAction(KEYS_SPC) || wasAction(KEYS_ULT)) {
    if (state.squadIds.length === 3) {
      audio.sfxSelect();
      startCampaign();
    } else {
      toggleSquadHero(roster[state.selectCursor].id);
    }
  }
  if (wasAction(['Escape'])) {
    state.screen = 'title';
    updateModeBadge();
    audio.sfxMove();
  }
}

function toggleSquadHero(heroId) {
  const idx = state.squadIds.indexOf(heroId);
  if (idx >= 0) {
    if (state.squadIds.length > 1) {
      state.squadIds.splice(idx, 1);
      audio.sfxMove();
    }
  } else {
    if (state.squadIds.length < 3) {
      state.squadIds.push(heroId);
    } else {
      state.squadIds[2] = heroId;
    }
    audio.sfxSelect();
  }
}

function updateCutscene() {
  const line = state.cutsceneQueue[state.cutsceneIndex];
  if (!line) {
    finishCutscene();
    return;
  }
  if (state.cutsceneChar < line.text.length) {
    state.cutsceneChar += 1.5;
  }

  if (wasAction(['Escape'])) {
    audio.sfxSelect();
    finishCutscene();
    return;
  }

  if (wasAction(KEYS_CONFIRM)) {
    audio.sfxMove();
    if (state.cutsceneChar < line.text.length) {
      state.cutsceneChar = line.text.length;
    } else {
      state.cutsceneIndex++;
      state.cutsceneChar = 0;
      if (state.cutsceneIndex >= state.cutsceneQueue.length) {
        finishCutscene();
      }
    }
  }
}

function updatePlay() {
  if (state.hitStop > 0) {
    state.hitStop--;
    return;
  }

  const hero = getActiveHero();

  // Passive slow heal for benched alive heroes + Wolverine's healing factor!
  state.squad.forEach((h, i) => {
    if (!h.alive) return;
    if (i !== state.activeSlot && state.tick % 90 === 0 && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + 1);
    }
    if (h.def.regen && state.tick % 75 === 0 && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + 1);
    }
  });

  // Hero Tag Swapping
  if (wasAction(KEYS_TAG)) tagSwap();
  if (wasAction(['Digit1'])) tagSwap(0);
  if (wasAction(['Digit2'])) tagSwap(1);
  if (wasAction(['Digit3'])) tagSwap(2);

  // Cooldowns
  if (hero.specialCd > 0) hero.specialCd--;
  if (hero.attackCooldown > 0) hero.attackCooldown--;
  if (hero.attackTimer > 0) hero.attackTimer--;
  if (hero.comboReset > 0) hero.comboReset--;
  else hero.comboStep = 0;
  if (hero.dashTimer > 0) hero.dashTimer--;
  if (hero.dashCd > 0) hero.dashCd--;
  if (hero.invuln > 0) hero.invuln--;
  if (hero.hurtTimer > 0) hero.hurtTimer--;

  // Movement (Keyboard + Smooth Analog Virtual Stick!)
  let mx = 0;
  let my = 0;
  if (Math.abs(stickVec.x) > 0.1 || Math.abs(stickVec.y) > 0.1) {
    mx = stickVec.x;
    my = stickVec.y;
  } else {
    if (isAction(KEYS_LEFT)) mx -= 1;
    if (isAction(KEYS_RIGHT)) mx += 1;
    if (isAction(KEYS_UP)) my -= 1;
    if (isAction(KEYS_DOWN)) my += 1;
  }

  if (hero.dashTimer > 0) {
    state.afterimages.push({
      spriteId: getHeroSpriteId(hero),
      x: hero.x,
      y: hero.y,
      z: hero.z,
      facing: hero.facing,
      life: 8,
      color: hero.def.color,
    });
  } else if (hero.hurtTimer <= 0) {
    const spd = hero.def.speed;
    if (mx !== 0) hero.facing = mx > 0 ? 1 : -1;
    hero.vx = mx * spd;
    hero.vy = my * (spd * 0.72);
    if (mx !== 0 || my !== 0) hero.animTick++;
  } else {
    hero.vx *= 0.85;
    hero.vy = 0;
  }

  // Jump
  if (wasAction(KEYS_JMP) && hero.z <= 0 && hero.hurtTimer <= 0) {
    hero.vz = 4.6;
    audio.sfxJump();
  }

  // Dodge Dash
  if (wasAction(KEYS_DASH) && hero.dashCd <= 0 && hero.hurtTimer <= 0) {
    hero.dashTimer = 11;
    hero.dashCd = 34;
    hero.vx = (mx !== 0 ? mx : hero.facing) * 4.8;
    hero.vy = my * 2.2;
    audio.sfxDash();
  }

  // Melee Attack (3-hit combo or Jump Kick — supports tap OR hold on mobile & keyboard!)
  if ((wasAction(KEYS_ATK) || isAction(KEYS_ATK)) && hero.attackCooldown <= 0 && hero.hurtTimer <= 0) {
    hero.comboStep = (hero.comboStep % 3) + 1;
    hero.comboReset = 34;
    hero.attackTimer = 11;
    hero.attackCooldown = hero.comboStep === 3 ? 18 : 11;
    hero.hitIds.clear();
    audio.sfxPunch();

    // Check melee hits immediately
    const reach = hero.z > 4 ? 32 : (hero.comboStep === 3 ? 34 : 28);
    const baseDmg = hero.def.damage + (hero.comboStep === 3 ? 6 : 0) + (hero.z > 4 ? 4 : 0);
    state.enemies.forEach(e => {
      const dx = (e.x - hero.x) * hero.facing;
      const dy = Math.abs(e.y - hero.y);
      if (dx >= -6 && dx <= reach && dy <= 18 && Math.abs(e.z - hero.z) <= 22) {
        const knock = hero.comboStep === 3 ? hero.facing * 3.4 : hero.facing * 1.2;
        const lift = hero.comboStep === 3 ? 2.4 : 0.6;
        damageEnemy(e, baseDmg, knock, lift, hero.def.color);
      }
    });
  }

  // Special Ability
  if (wasAction(KEYS_SPC) && hero.specialCd <= 0 && hero.hurtTimer <= 0) {
    fireHeroSpecial(hero);
  }

  // Avengers Ultimate
  if (wasAction(KEYS_ULT) && hero.ult >= 100 && hero.hurtTimer <= 0) {
    fireHeroUltimate(hero);
  }

  // Physics integration for Hero
  hero.x = Math.max(16, Math.min(W - 16, hero.x + hero.vx));
  hero.y = Math.max(FLOOR_MIN_Y, Math.min(FLOOR_MAX_Y, hero.y + hero.vy));
  if (hero.z > 0 || hero.vz !== 0) {
    hero.z += hero.vz;
    hero.vz -= GRAVITY;
    if (hero.z <= 0) {
      hero.z = 0;
      hero.vz = 0;
    }
  }

  // Update Enemies & Boss AI
  state.enemies.forEach(e => {
    if (e.hurtTimer > 0) e.hurtTimer--;
    if (e.attackTimer > 0) e.attackTimer--;
    if (e.shieldTimer > 0) e.shieldTimer--;
    if (e.stunTimer > 0) {
      e.stunTimer--;
      e.vx *= 0.8;
    } else if (e.hurtTimer <= 0) {
      updateEnemyAI(e, hero);
    } else {
      e.vx *= 0.82;
      e.vy = 0;
    }

    e.x = Math.max(18, Math.min(W - 18, e.x + e.vx));
    e.y = Math.max(FLOOR_MIN_Y, Math.min(FLOOR_MAX_Y, e.y + e.vy));
    if (e.z > 0 || e.vz !== 0) {
      e.z += e.vz;
      e.vz -= GRAVITY;
      if (e.z <= 0) {
        e.z = 0;
        e.vz = 0;
      }
    }
  });
  state.enemies = state.enemies.filter(e => e.hp > 0);

  // Update Projectiles
  state.projectiles.forEach(p => {
    p.life--;
    if (p.boomerang && p.life === 28) {
      p.returned = true;
      p.hitIds.clear();
    }
    if (p.returned && p.owner === 'hero') {
      const dx = hero.x - p.x;
      const dy = hero.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      p.vx = (dx / dist) * 5.2;
      p.vy = (dy / dist) * 3.5;
      if (dist < 14) p.life = 0;
    }

    p.x += p.vx;
    p.y += p.vy;

    if (p.owner === 'hero') {
      state.enemies.forEach(e => {
        if (p.hitIds.has(e.uid)) return;
        const hitW = p.width || 16;
        if (Math.abs(p.x - e.x) <= hitW && Math.abs(p.y - e.y) <= 18) {
          p.hitIds.add(e.uid);
          damageEnemy(e, p.dmg, Math.sign(p.vx) * 1.8, 1.0, p.color);
          if (p.stun && e.shieldTimer <= 0) {
            e.stunTimer = e.isBoss ? Math.round(p.stun * 0.45) : p.stun;
            spawnPopup(e.x, e.y, 18, 'WEBBED!', '#e2e8f0');
          }
          if (!p.pierce) p.life = 0;
        }
      });
    } else {
      // Enemy projectile hitting hero
      if (Math.abs(p.x - hero.x) <= 13 && Math.abs(p.y - hero.y) <= 14 && hero.z < 14) {
        damageHero(p.dmg, Math.sign(p.vx) * 2.2);
        p.life = 0;
      }
    }
  });
  state.projectiles = state.projectiles.filter(p => p.life > 0 && p.x > -30 && p.x < W + 30);

  // Update Telegraphed Hazards (Thor Thunder Bolts & Doom World Heart Beams!)
  state.hazards.forEach(hz => {
    hz.timer++;
    if (!hz.struck && hz.timer >= hz.maxTimer) {
      hz.struck = true;
      audio.sfxSpecial(hz.owner === 'hero' ? 'thunder' : 'doom');
      state.shake = Math.max(state.shake, 5);
      spawnParticles(hz.x, hz.y, 6, hz.color, 18, 3.0);

      if (hz.owner === 'hero') {
        state.enemies.forEach(e => {
          if (Math.hypot(e.x - hz.x, (e.y - hz.y) * 1.5) <= hz.radius) {
            damageEnemy(e, hz.dmg, 0, 2.2, hz.color);
          }
        });
      } else {
        if (Math.hypot(hero.x - hz.x, (hero.y - hz.y) * 1.5) <= hz.radius && hero.z < 16) {
          damageHero(hz.dmg, Math.sign(hero.x - hz.x || 1) * 2.5);
        }
      }
    }
  });
  state.hazards = state.hazards.filter(hz => hz.timer < hz.maxTimer + 12);

  // Pickups
  state.pickups.forEach(pk => {
    pk.life--;
    if (Math.abs(pk.x - hero.x) <= 16 && Math.abs(pk.y - hero.y) <= 16) {
      pk.life = 0;
      audio.sfxPickup();
      if (pk.kind === 'shawarma') {
        hero.hp = Math.min(hero.maxHp, hero.hp + 38);
        spawnPopup(hero.x, hero.y, 14, '+38 SHAWARMA!', '#f4d35e');
      } else {
        hero.ult = Math.min(100, hero.ult + 35);
        spawnPopup(hero.x, hero.y, 14, '+35% ULT!', '#38bdf8');
      }
    }
  });
  state.pickups = state.pickups.filter(pk => pk.life > 0);

  // Wave & Stage progression
  if (state.enemies.length === 0) {
    state.waveSpawnDelay--;
    if (state.waveSpawnDelay <= 0) {
      state.waveIndex++;
      if (state.waveIndex < state.stage.waves.length) {
        state.goArrowTimer = 50;
        spawnCurrentWave();
        state.waveSpawnDelay = 30;
      } else {
        // Stage Complete!
        state.score += 500;
        audio.sfxVictory();
        const isLastStage = state.stageIndex + 1 >= state.campaign.stages.length;
        if (state.stage.outro && state.stage.outro.length > 0) {
          startCutscene(state.stage.outro, isLastStage ? 'victory' : 'next_stage');
        } else if (isLastStage) {
          triggerVictory();
        } else {
          loadStage(state.stageIndex + 1);
        }
      }
    }
  }

  // Timers & FX decay
  if (state.comboTimer > 0) state.comboTimer--;
  else state.combo = 0;
  if (state.shake > 0) state.shake *= 0.82;
  if (state.shake < 0.3) state.shake = 0;
  if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - 0.045);
  if (state.ultBanner) {
    state.ultBanner.timer--;
    if (state.ultBanner.timer <= 0) state.ultBanner = null;
  }
  if (state.stageBanner) {
    state.stageBanner.timer--;
    if (state.stageBanner.timer <= 0) state.stageBanner = null;
  }
  if (state.bossDialogBanner) {
    state.bossDialogBanner.timer--;
    if (state.bossDialogBanner.timer <= 0) state.bossDialogBanner = null;
  }
  if (state.goArrowTimer > 0) state.goArrowTimer--;

  state.particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.z = Math.max(0, p.z + p.vz);
    p.vz -= 0.16;
    p.life--;
  });
  state.particles = state.particles.filter(p => p.life > 0);

  state.popups.forEach(pp => {
    pp.y -= 0.45;
    pp.life--;
  });
  state.popups = state.popups.filter(pp => pp.life > 0);

  state.afterimages.forEach(a => a.life--);
  state.afterimages = state.afterimages.filter(a => a.life > 0);
}

function updateEnemyAI(e, hero) {
  const dx = hero.x - e.x;
  const dy = hero.y - e.y;
  const dist = Math.hypot(dx, dy);
  e.facing = dx >= 0 ? 1 : -1;
  e.aiTimer--;

  // === BOSS AI ===
  if (e.isBoss) {
    // Move to comfortable spacing
    const idealDist = e.type === 'boss_doom' ? 95 : (e.type === 'boss_stark_variant' ? 115 : 80);
    if (dist > idealDist + 12) {
      e.vx = Math.sign(dx) * e.speed;
      e.vy = Math.sign(dy) * e.speed * 0.65;
      e.animTick++;
    } else if (dist < 42) {
      e.vx = -Math.sign(dx) * e.speed * 0.7;
      e.vy = Math.sign(dy) * e.speed * 0.5;
      e.animTick++;
    } else {
      e.vx *= 0.7;
      e.vy = Math.abs(dy) > 8 ? Math.sign(dy) * e.speed * 0.6 : 0;
    }

    if (e.aiTimer <= 0) {
      e.attackTimer = 18;
      if (e.type === 'boss_doom') {
        const roll = Math.random();
        if (roll < 0.28) {
          // Iconic Trailer Move: Mystic Shield + Teleport!
          e.shieldTimer = 50;
          e.x = hero.x > W / 2 ? 64 : W - 64;
          e.y = FLOOR_MIN_Y + 15 + Math.random() * 55;
          spawnParticles(e.x, e.y, 12, '#32e875', 16, 2.8);
          audio.sfxSpecial('doom');
          e.aiTimer = 68;
        } else if (roll < 0.65 || e.phase === 1) {
          // Mystic Emerald Rune Fan!
          const spread = e.phase >= 2 ? [-1.1, 0, 1.1] : [-0.6, 0.6];
          spread.forEach(vy => {
            state.projectiles.push({
              owner: 'enemy',
              kind: 'doom_bolt',
              x: e.x + e.facing * 14,
              y: e.y,
              z: 12,
              vx: e.facing * (2.6 + e.phase * 0.3),
              vy,
              dmg: e.dmg,
              color: e.phase === 3 ? '#ffcf40' : '#32e875',
              life: 110,
            });
          });
          audio.sfxSpecial('doom');
          e.aiTimer = e.phase >= 2 ? 65 : 82;
        } else {
          // World Heart / Battleworld Sky Beams!
          const count = e.phase === 3 ? 4 : 3;
          for (let i = 0; i < count; i++) {
            state.hazards.push({
              owner: 'enemy',
              kind: 'world_heart_beam',
              x: i === 0 ? hero.x : 45 + Math.random() * (W - 90),
              y: i === 0 ? hero.y : FLOOR_MIN_Y + 10 + Math.random() * (FLOOR_MAX_Y - FLOOR_MIN_Y - 20),
              timer: 0,
              maxTimer: 48,
              radius: 24,
              dmg: e.dmg + 3,
              color: e.phase === 3 ? '#ffcf40' : '#32e875',
              struck: false,
            });
          }
          e.aiTimer = 86;
        }
      } else if (e.type === 'boss_stark_variant') {
        // Rogue Tony Stark Variant: High-speed Repulsor Sweep & Orbital Arc Strikes!
        if (Math.random() < 0.52) {
          [-0.7, 0, 0.7].forEach(vy => {
            state.projectiles.push({
              owner: 'enemy',
              kind: 'arc_beam',
              x: e.x + e.facing * 14,
              y: e.y,
              z: 12,
              vx: e.facing * 3.8,
              vy,
              dmg: e.dmg,
              color: '#38bdf8',
              life: 90,
            });
          });
          audio.sfxSpecial('laser');
          e.aiTimer = 64;
        } else {
          for (let i = 0; i < 3; i++) {
            state.hazards.push({
              owner: 'enemy',
              kind: 'arc_strike',
              x: i === 0 ? hero.x : 55 + Math.random() * (W - 110),
              y: i === 0 ? hero.y : FLOOR_MIN_Y + 12 + Math.random() * 64,
              timer: 0,
              maxTimer: 44,
              radius: 22,
              dmg: e.dmg + 2,
              color: '#38bdf8',
              struck: false,
            });
          }
          e.aiTimer = 76;
        }
      } else if (e.type === 'boss_cyclops') {
        // Trailer clash sparring Cyclops: Ruby Optic Beam!
        state.projectiles.push({
          owner: 'enemy',
          kind: 'beam',
          x: e.x + e.facing * 14,
          y: e.y,
          z: 12,
          vx: e.facing * 4.2,
          vy: 0,
          dmg: e.dmg,
          color: '#ff2a4b',
          life: 80,
          width: 18,
        });
        audio.sfxSpecial('laser');
        e.aiTimer = 74;
      } else {
        // Doombot Prime: Plasma Volley + Stomp!
        [-0.8, 0, 0.8].forEach(vy => {
          state.projectiles.push({
            owner: 'enemy',
            kind: 'doom_bolt',
            x: e.x + e.facing * 14,
            y: e.y,
            z: 12,
            vx: e.facing * 2.8,
            vy,
            dmg: e.dmg,
            color: '#ff4757',
            life: 100,
          });
        });
        audio.sfxSpecial('doom');
        e.aiTimer = 78;
      }
    }
    return;
  }

  // === REGULAR ENEMY AI ===
  const base = ENEMY_STATS[e.type];
  const stopDist = base.ranged ? Math.min(base.range, 115) : base.range;

  if (Math.abs(dx) > stopDist || Math.abs(dy) > 12) {
    e.vx = Math.abs(dx) > stopDist - 6 ? Math.sign(dx) * e.speed : 0;
    e.vy = Math.abs(dy) > 8 ? Math.sign(dy) * e.speed * 0.65 : 0;
    e.animTick++;
  } else {
    e.vx = 0;
    e.vy = 0;
    if (e.aiTimer <= 0) {
      e.attackTimer = 14;
      e.aiTimer = base.cd + Math.floor(Math.random() * 25);
      if (base.ranged) {
        state.projectiles.push({
          owner: 'enemy',
          kind: e.type === 'sentinel' ? 'beam' : 'orb',
          x: e.x + e.facing * 12,
          y: e.y,
          z: 12,
          vx: e.facing * (e.type === 'sentinel' ? 3.2 : 2.5),
          vy: 0,
          dmg: e.dmg,
          color: e.type === 'sentinel' ? '#ffe66d' : (e.type === 'riftdrone' ? '#f72585' : '#32e875'),
          life: 105,
        });
        audio.sfxSpecial(e.type === 'sentinel' ? 'laser' : 'energy');
      } else {
        // Melee strike
        if (Math.abs(dx) <= 34 && Math.abs(dy) <= 16) {
          damageHero(e.dmg, e.facing * 2.2);
        }
      }
    }
  }
}

// === RENDERING ===
function render() {
  ctx.save();
  if (state.shake > 0) {
    const sx = Math.round((Math.random() - 0.5) * state.shake * 2);
    const sy = Math.round((Math.random() - 0.5) * state.shake * 2);
    ctx.translate(sx, sy);
  }

  if (state.screen === 'title') {
    renderTitle();
  } else if (state.screen === 'select') {
    renderSelect();
  } else if (state.screen === 'cutscene' || state.screen === 'play') {
    renderBattlefield();
    if (state.screen === 'cutscene') renderCutsceneOverlay();
    if (state.paused && state.screen === 'play') renderPauseOverlay();
  } else if (state.screen === 'victory') {
    renderVictory();
  } else if (state.screen === 'gameover') {
    renderGameOver();
  }

  ctx.restore();
}

function renderTitle() {
  drawStageBackground(ctx, 'nyc_incursion', state.tick, 0);
  // Dark cinematic vignette over the colliding planets
  ctx.fillStyle = 'rgba(6, 10, 16, 0.52)';
  ctx.fillRect(0, 0, W, H);

  // Doctor Doom & Cap floating pixel sprites on title screen!
  const doomSpr = getSprite('boss_doom', 'idle', state.tick >> 4);
  ctx.drawImage(doomSpr, 326, 16 + Math.round(Math.sin(state.tick * 0.06) * 3));
  const capSpr = getSprite('sam', 'idle', state.tick >> 4);
  ctx.drawImage(capSpr, 28, 24 + Math.round(Math.cos(state.tick * 0.06) * 3));

  // Big Pixel Title Logo!
  drawPixelText(ctx, 'AVENGERS:', W / 2, 18, {
    color: '#eaf4ff', scale: 2, align: 'center', shadow: '#0d1b2a', outline: '#090c12',
  });
  drawPixelText(ctx, 'DOOMSDAY', W / 2, 38, {
    color: '#32e875', scale: 3, align: 'center', shadow: '#0a2e1a', outline: '#090c12',
  });
  drawPixelText(ctx, '16-BIT MULTIVERSE PIXEL ARCADE', W / 2, 66, {
    color: '#ffcf40', scale: 1, align: 'center', shadow: '#090c12',
  });

  // Mode Selector Cards (clickable & keyboard navigable!)
  const cards = [
    {
      y: 84,
      title: 'NO SPOILERS MODE (TRAILER CUT)',
      sub: 'TRAILER SCENES & 12 HEROES - ZERO SPOILERS!',
      border: '#44b4ff',
      fill: '#0c243b',
      hiScore: getHighScore('safe'),
    },
    {
      y: 132,
      title: 'NORMAL MODE (FULL MOVIE)',
      sub: 'ALL 18 HEROES - FULL PLOT & BATTLEWORLD!',
      border: '#32e875',
      fill: '#0c2b1a',
      hiScore: getHighScore('normal'),
    },
  ];

  cards.forEach((card, idx) => {
    const selected = state.titleCursor === idx;
    const x = 26;
    const w = W - 52;
    const h = 40;

    ctx.fillStyle = selected ? card.fill : 'rgba(12, 18, 28, 0.9)';
    ctx.fillRect(x, card.y, w, h);
    ctx.strokeStyle = selected ? card.border : '#334155';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 0.5, card.y + 0.5, w - 1, h - 1);

    if (selected) {
      const pulse = (state.tick >> 3) % 2 === 0 ? '>' : ' ';
      drawPixelText(ctx, pulse, x + 6, card.y + 7, { color: '#ffcf40', scale: 1 });
    }
    drawPixelText(ctx, card.title, x + 15, card.y + 7, {
      color: selected ? '#ffffff' : '#94a3b8', scale: 1, shadow: '#090c12',
    });
    drawPixelText(ctx, card.sub, x + 15, card.y + 19, {
      color: selected ? card.border : '#64748b', scale: 1,
    });
    const tagText = idx === 0 ? '[TRAILER SAFE]' : '[SPOILERS!]';
    drawPixelText(ctx, tagText, x + w - 8, card.y + 7, {
      color: idx === 0 ? '#7dd3fc' : '#86efac', scale: 1, align: 'right',
    });
    if (card.hiScore > 0) {
      drawPixelText(ctx, `HI:${card.hiScore}`, x + w - 8, card.y + 29, {
        color: '#ffcf40', scale: 1, align: 'right',
      });
    }
  });

  const blink = (state.tick >> 4) % 2 === 0;
  drawPixelText(ctx, blink ? 'TAP / CLICK A MODE OR PRESS ENTER!' : 'CHOOSE YOUR MODE ABOVE!', W / 2, 186, {
    color: '#ffcf40', scale: 1, align: 'center', shadow: '#090c12',
  });
  drawPixelText(ctx, 'PICK A 3-HERO SQUAD - PRESS Q OR TAG TO SWAP!', W / 2, 200, {
    color: '#94a3b8', scale: 1, align: 'center',
  });
}

function renderSelect() {
  ctx.fillStyle = '#0b1019';
  ctx.fillRect(0, 0, W, H);
  // Subtle grid background
  ctx.fillStyle = '#121b2b';
  for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 16) ctx.fillRect(0, y, W, 1);

  const isSafe = state.mode === 'safe';
  const accent = isSafe ? '#44b4ff' : '#32e875';
  const roster = getHeroRoster(state.mode);
  const cols = 6;

  drawPixelText(ctx, isSafe ? 'ASSEMBLE 3 TRAILER HEROES (12)' : 'ASSEMBLE 3 MOVIE HEROES (18)', W / 2, 7, {
    color: accent, scale: 1, align: 'center', shadow: '#000',
  });

  // Hero Grid (6x2 for 12 Trailer Heroes | 6x3 compact side-by-side for 18 Movie Heroes!)
  const cardW = 58;
  const cardH = isSafe ? 38 : 26;
  const gapX = 4;
  const gapY = isSafe ? 6 : 3;
  const gridW = cols * cardW + (cols - 1) * gapX;
  const startX = Math.round((W - gridW) / 2);
  const startY = isSafe ? 24 : 21;

  roster.forEach((hero, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    const focused = state.selectCursor === i;
    const squadSlot = state.squadIds.indexOf(hero.id);

    ctx.fillStyle = squadSlot >= 0 ? '#182c44' : '#121926';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = focused ? '#ffcf40' : (squadSlot >= 0 ? hero.color : '#2d3b50');
    ctx.lineWidth = focused ? 2 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);

    const port = getPortrait(hero.id);
    const shortName = hero.shortName || hero.name.split(' ')[0];

    if (isSafe) {
      ctx.drawImage(port, x + Math.floor((cardW - 16) / 2), y + 5);
      drawPixelText(ctx, shortName, x + cardW / 2, y + 25, {
        color: focused ? '#ffffff' : '#cbd5e1', scale: 1, align: 'center',
      });
      if (squadSlot >= 0) {
        ctx.fillStyle = hero.color;
        ctx.fillRect(x + 2, y + 2, 11, 9);
        drawPixelText(ctx, `P${squadSlot + 1}`, x + 3, y + 3, { color: '#090c12', scale: 1 });
      }
    } else {
      ctx.drawImage(port, x + 2, y + 5);
      drawPixelText(ctx, shortName, x + 20, y + 11, {
        color: focused ? '#ffffff' : '#cbd5e1', scale: 1,
      });
      if (squadSlot >= 0) {
        ctx.fillStyle = hero.color;
        ctx.fillRect(x + cardW - 13, y + 1, 12, 8);
        drawPixelText(ctx, `P${squadSlot + 1}`, x + cardW - 12, y + 2, { color: '#090c12', scale: 1 });
      }
      if (!hero.trailerSafe) {
        ctx.fillStyle = '#32e875';
        ctx.fillRect(x + 2, y + 2, 3, 3);
      }
    }
  });

  // Highlighted Hero Info Panel
  const focusHero = roster[state.selectCursor];
  const infoY = 114;
  ctx.fillStyle = '#111a28';
  ctx.fillRect(14, infoY, W - 28, 66);
  ctx.strokeStyle = focusHero.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(14.5, infoY + 0.5, W - 29, 65);

  // Live animated chibi sprite preview (crisp integer 2x or centered!)
  const spr = getSprite(focusHero.id, (state.tick >> 5) % 2 === 0 ? 'idle' : 'attack', state.tick >> 4);
  const scale = spr.width <= 28 ? 2 : 1.5;
  const dw = Math.round(spr.width * scale);
  const dh = Math.round(spr.height * scale);
  ctx.drawImage(spr, 46 - Math.floor(dw / 2), infoY + 33 - Math.floor(dh / 2), dw, dh);

  drawPixelText(ctx, `${focusHero.name} [${focusHero.team}]`, 78, infoY + 6, {
    color: focusHero.color, scale: 1,
  });
  drawPixelText(ctx, `HP:${focusHero.maxHp} ATK:${focusHero.damage}`, W - 20, infoY + 6, {
    color: '#94a3b8', scale: 1, align: 'right',
  });
  drawPixelText(ctx, `SPC: ${focusHero.specialName}`, 78, infoY + 17, {
    color: '#ffcf40', scale: 1,
  });
  drawPixelText(ctx, `ULT: ${focusHero.ultName}`, 78, infoY + 27, {
    color: '#7dd3fc', scale: 1,
  });
  drawWrappedPixelText(ctx, focusHero.desc, 78, infoY + 38, 282, 9, {
    color: '#dbeafe', scale: 1,
  });

  // Squad bar + Launch button
  const ready = state.squadIds.length === 3;
  ctx.fillStyle = ready ? '#134e2a' : '#1e293b';
  ctx.fillRect(14, 186, W - 28, 22);
  ctx.strokeStyle = ready ? '#32e875' : '#475569';
  ctx.strokeRect(14.5, 186.5, W - 29, 21);

  const squadNames = state.squadIds.map((id, i) => `${i + 1}:${HEROES[id].shortName}`).join(' ');
  drawPixelText(ctx, squadNames, 20, 194, { color: '#eaf4ff', scale: 1 });
  drawPixelText(ctx, ready ? '[TAP / ENTER: PLAY!]' : `PICK ${3 - state.squadIds.length} MORE`, W - 20, 194, {
    color: ready ? '#ffcf40' : '#94a3b8', scale: 1, align: 'right',
  });
}

function renderBattlefield() {
  const theme = state.bgOverride || state.stage.bg;
  drawStageBackground(ctx, theme, state.tick, 0);

  // Telegraphed ground hazards (warning rings & striking beams!)
  state.hazards.forEach(hz => {
    const progress = Math.min(1, hz.timer / hz.maxTimer);
    if (!hz.struck) {
      // Flashing pixel target ellipse on floor
      ctx.strokeStyle = hz.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, hz.radius, hz.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hz.color;
      ctx.globalAlpha = 0.2 + progress * 0.35;
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y, hz.radius * progress, hz.radius * 0.45 * progress, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Sky beam strike!
      ctx.fillStyle = hz.color;
      ctx.fillRect(Math.round(hz.x - hz.radius * 0.45), 0, Math.round(hz.radius * 0.9), Math.round(hz.y + 4));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(hz.x - hz.radius * 0.2), 0, Math.round(hz.radius * 0.4), Math.round(hz.y + 2));
    }
  });

  // Collect all drawable entities for crisp 2.5D Y-depth sorting!
  const drawables = [];

  state.pickups.forEach(pk => {
    drawables.push({
      y: pk.y,
      draw: () => {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(Math.round(pk.x - 5), Math.round(pk.y - 1), 10, 3);
        drawPickupSprite(ctx, pk.kind, pk.x, pk.y - 6, state.tick);
      },
    });
  });

  // Dash afterimages
  state.afterimages.forEach(a => {
    drawables.push({
      y: a.y - 0.1,
      draw: () => {
        ctx.save();
        ctx.globalAlpha = (a.life / 8) * 0.45;
        const spr = getSprite(a.spriteId, 'walk', 0);
        ctx.translate(Math.round(a.x), Math.round(a.y - a.z));
        ctx.scale(a.facing, 1);
        ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height + 2);
        ctx.restore();
      },
    });
  });

  // Active Hero
  const hero = getActiveHero();
  if (hero) {
    drawables.push({
      y: hero.y,
      draw: () => {
        // Cute layered pixel ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(Math.round(hero.x - 10), Math.round(hero.y - 2), 20, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(Math.round(hero.x - 7), Math.round(hero.y - 1), 14, 2);

        // Blink when invulnerable
        if (hero.invuln > 0 && (state.tick >> 1) % 2 === 0 && hero.hurtTimer <= 0) return;

        let frame = 'idle';
        if (hero.hurtTimer > 0) frame = 'hurt';
        else if (hero.attackTimer > 0) frame = 'attack';
        else if (Math.abs(hero.vx) > 0.2 || Math.abs(hero.vy) > 0.2) frame = 'walk';

        const spr = getSprite(getHeroSpriteId(hero), frame, hero.animTick >> 3);
        ctx.save();
        ctx.translate(Math.round(hero.x), Math.round(hero.y - hero.z));
        ctx.scale(hero.facing, 1);
        ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height + 2);
        ctx.restore();
      },
    });
  }

  // Enemies & Bosses
  state.enemies.forEach(e => {
    drawables.push({
      y: e.y,
      draw: () => {
        // Cute layered pixel ground shadow
        const sw = e.big ? 24 : 18;
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(Math.round(e.x - sw / 2), Math.round(e.y - 2), sw, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fillRect(Math.round(e.x - (sw - 6) / 2), Math.round(e.y - 1), sw - 6, 2);

        let frame = 'idle';
        if (e.hurtTimer > 0) frame = 'hurt';
        else if (e.attackTimer > 0) frame = 'attack';
        else if (Math.abs(e.vx) > 0.15 || Math.abs(e.vy) > 0.15) frame = 'walk';

        const spr = getSprite(e.spriteId, frame, e.animTick >> 3);
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y - e.z));
        ctx.scale(e.facing, 1);
        ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height + 2);
        ctx.restore();

        // Doom Mystic Shield Aura!
        if (e.shieldTimer > 0) {
          ctx.strokeStyle = '#32e875';
          ctx.lineWidth = 2;
          ctx.strokeRect(Math.round(e.x - 16), Math.round(e.y - e.z - 32), 32, 34);
        }
        // Web stun visual
        if (e.stunTimer > 0) {
          ctx.fillStyle = 'rgba(241, 245, 249, 0.75)';
          ctx.fillRect(Math.round(e.x - 7), Math.round(e.y - 14), 14, 3);
          ctx.fillRect(Math.round(e.x - 6), Math.round(e.y - 8), 12, 2);
        }

        // Mini HP bar above non-boss enemies when damaged
        if (!e.isBoss && e.hp < e.maxHp) {
          const bw = 20;
          const bx = Math.round(e.x - bw / 2);
          const by = Math.round(e.y - e.z - spr.height - 3);
          ctx.fillStyle = '#090c12';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
          ctx.fillStyle = '#ff4757';
          ctx.fillRect(bx, by, Math.ceil((e.hp / e.maxHp) * bw), 2);
        }
      },
    });
  });

  // Projectiles
  state.projectiles.forEach(p => {
    drawables.push({
      y: p.y + 1,
      draw: () => {
        const px0 = Math.round(p.x);
        const py0 = Math.round(p.y - p.z);
        if (p.kind === 'shield') {
          ctx.fillStyle = '#e63946';
          ctx.fillRect(px0 - 5, py0 - 3, 10, 6);
          ctx.fillStyle = '#f1faee';
          ctx.fillRect(px0 - 3, py0 - 2, 6, 4);
          ctx.fillStyle = '#1d6ce0';
          ctx.fillRect(px0 - 1, py0 - 1, 2, 2);
        } else if (p.kind === 'mjolnir') {
          ctx.fillStyle = '#cfd8dc';
          ctx.fillRect(px0 - 5, py0 - 3, 10, 6);
          ctx.fillStyle = '#70e4ff';
          ctx.fillRect(px0 - 6, py0 - 1, 12, 2);
        } else if (p.kind === 'beam' || p.kind === 'arc_beam') {
          const bw = p.width || 22;
          ctx.fillStyle = p.color;
          ctx.fillRect(px0 - bw / 2, py0 - 3, bw, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px0 - bw / 2, py0 - 1, bw, 2);
        } else if (p.kind === 'web') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px0 - 5, py0 - 2, 10, 4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px0 - 3, py0 - 1, 6, 2);
        } else {
          ctx.fillStyle = '#090c12';
          ctx.fillRect(px0 - 4, py0 - 4, 8, 8);
          ctx.fillStyle = p.color;
          ctx.fillRect(px0 - 3, py0 - 3, 6, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px0 - 1, py0 - 1, 2, 2);
        }
      },
    });
  });

  drawables.sort((a, b) => a.y - b.y);
  drawables.forEach(d => d.draw());

  // Particles
  state.particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.size, p.size);
  });

  // Floating damage numbers & callouts
  state.popups.forEach(pp => {
    drawPixelText(ctx, pp.text, pp.x, pp.y, {
      color: pp.color, scale: 1, align: 'center', shadow: '#090c12',
    });
  });

  // Screen flash (Ultimates / Boss Phase shifts)
  if (state.flashAlpha > 0) {
    ctx.fillStyle = state.flashColor;
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // HUD
  renderHUD();
}

function renderHUD() {
  const hero = getActiveHero();
  if (!hero) return;

  // Top-left Active Hero HUD (solid backing so sky beams stay cleanly underneath)
  ctx.fillStyle = 'rgba(8, 12, 20, 0.96)';
  ctx.fillRect(6, 5, 146, 32);
  ctx.strokeStyle = hero.def.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(6.5, 5.5, 145, 31);

  const port = getPortrait(getHeroSpriteId(hero));
  ctx.drawImage(port, 10, 9);

  const heroTitle = (hero.id === 'steve' && state.mode === 'normal' && state.stage?.forceNomad)
    ? 'NOMAD'
    : hero.def.name;
  drawPixelText(ctx, heroTitle, 30, 8, { color: '#ffffff', scale: 1 });

  // HP bar
  const hpW = 88;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(30, 17, hpW, 6);
  const hpPct = hero.hp / hero.maxHp;
  ctx.fillStyle = hpPct > 0.35 ? '#32e875' : '#ff4757';
  ctx.fillRect(30, 17, Math.ceil(hpPct * hpW), 6);
  drawPixelText(ctx, `${hero.hp}`, 121, 17, { color: '#eaf4ff', scale: 1 });

  // Ultimate Meter
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(30, 26, hpW, 5);
  const ultReady = hero.ult >= 100;
  ctx.fillStyle = ultReady ? ((state.tick >> 2) % 2 === 0 ? '#ffcf40' : '#ffffff') : '#38bdf8';
  ctx.fillRect(30, 26, Math.ceil((hero.ult / 100) * hpW), 5);
  drawPixelText(ctx, ultReady ? 'ULT!' : 'PWR', 121, 25, {
    color: ultReady ? '#ffcf40' : '#7dd3fc', scale: 1,
  });

  // Benched Squad Mini-Portraits (below HUD)
  state.squad.forEach((h, i) => {
    const bx = 6 + i * 24;
    const by = 40;
    ctx.fillStyle = i === state.activeSlot ? h.def.color : '#111827';
    ctx.fillRect(bx, by, 20, 20);
    ctx.globalAlpha = h.alive ? 1 : 0.35;
    ctx.drawImage(getPortrait(getHeroSpriteId(h)), bx + 2, by + 2);
    ctx.globalAlpha = 1;
    drawPixelText(ctx, String(i + 1), bx + 2, by + 13, { color: '#ffcf40', scale: 1, shadow: '#000' });
  });

  // Top-right Score, Wave & Combo
  ctx.fillStyle = 'rgba(8, 12, 20, 0.8)';
  ctx.fillRect(W - 116, 5, 110, 26);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(W - 115.5, 5.5, 109, 25);
  drawPixelText(ctx, `SCORE:${String(state.score).padStart(6, '0')}`, W - 10, 9, {
    color: '#ffcf40', scale: 1, align: 'right',
  });
  drawPixelText(ctx, `STG ${state.stage.num}/${state.campaign.stages.length} W${Math.min(state.waveIndex + 1, state.stage.waves.length)}`, W - 10, 19, {
    color: '#94a3b8', scale: 1, align: 'right',
  });

  if (state.combo >= 2) {
    drawPixelText(ctx, `${state.combo} HIT COMBO!`, W - 10, 36, {
      color: '#ffcf40', scale: 1, align: 'right', shadow: '#090c12',
    });
  }

  // Boss Health Bar at Bottom Center!
  const boss = state.enemies.find(e => e.isBoss);
  if (boss && state.screen === 'play') {
    const bw = 240;
    const bx = Math.round((W - bw) / 2);
    const by = H - 22;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.88)';
    ctx.fillRect(bx - 4, by - 11, bw + 8, 22);
    ctx.strokeStyle = boss.phase === 3 ? '#ffcf40' : '#32e875';
    ctx.strokeRect(bx - 3.5, by - 10.5, bw + 7, 21);

    drawPixelText(ctx, boss.name, bx, by - 8, { color: '#ffffff', scale: 1 });
    if (boss.fullMovieBoss) {
      drawPixelText(ctx, `PHASE ${boss.phase}/3`, bx + bw, by - 8, {
        color: '#ffcf40', scale: 1, align: 'right',
      });
    }
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(bx, by + 2, bw, 6);
    ctx.fillStyle = boss.phase === 3 ? '#ffcf40' : (boss.type === 'boss_stark_variant' ? '#38bdf8' : '#32e875');
    ctx.fillRect(bx, by + 2, Math.ceil((boss.hp / boss.maxHp) * bw), 6);
  }

  // Stage Title Banner
  if (state.stageBanner && state.screen === 'play') {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
    ctx.fillRect(48, 72, W - 96, 36);
    ctx.strokeStyle = '#ffcf40';
    ctx.strokeRect(48.5, 72.5, W - 97, 35);
    drawPixelText(ctx, state.stageBanner.title, W / 2, 80, {
      color: '#ffcf40', scale: 1, align: 'center',
    });
    drawPixelText(ctx, state.stageBanner.sub, W / 2, 93, {
      color: '#eaf4ff', scale: 1, align: 'center',
    });
  }

  // Ultimate Callout Banner
  if (state.ultBanner) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.9)';
    ctx.fillRect(0, 86, W, 24);
    ctx.fillStyle = state.ultBanner.color;
    ctx.fillRect(0, 86, W, 2);
    ctx.fillRect(0, 108, W, 2);
    drawPixelText(ctx, state.ultBanner.text, W / 2, 94, {
      color: '#ffffff', scale: 1, align: 'center', shadow: '#000',
    });
  }

  // Boss Mid-Fight Dramatic Callout
  if (state.bossDialogBanner) {
    ctx.fillStyle = 'rgba(9, 14, 18, 0.92)';
    ctx.fillRect(16, 44, W - 32, 22);
    ctx.strokeStyle = '#32e875';
    ctx.strokeRect(16.5, 44.5, W - 33, 21);
    drawWrappedPixelText(ctx, state.bossDialogBanner.text, 22, 48, W - 44, 8, {
      color: '#98ffbe', scale: 1,
    });
  }

  // Next Wave indicator
  if (state.goArrowTimer > 0 && (state.tick >> 3) % 2 === 0) {
    drawPixelText(ctx, 'NEXT WAVE >>>', W - 16, 68, {
      color: '#ffcf40', scale: 1, align: 'right', shadow: '#090c12',
    });
  }
}

function renderCutsceneOverlay() {
  const line = state.cutsceneQueue[state.cutsceneIndex];
  if (!line) return;

  const boxY = 148;
  ctx.fillStyle = 'rgba(8, 12, 20, 0.94)';
  ctx.fillRect(10, boxY, W - 20, 58);
  ctx.strokeStyle = state.mode === 'safe' ? '#44b4ff' : '#32e875';
  ctx.lineWidth = 2;
  ctx.strokeRect(11, boxY + 1, W - 22, 56);

  // Portrait scaled 2x cleanly
  const port = getPortrait(line.portrait);
  ctx.drawImage(port, 18, boxY + 12, 32, 32);

  drawPixelText(ctx, line.speaker, 58, boxY + 8, { color: '#ffcf40', scale: 1 });
  const shown = line.text.slice(0, Math.floor(state.cutsceneChar));
  drawWrappedPixelText(ctx, shown, 58, boxY + 20, W - 78, 9, { color: '#eaf4ff', scale: 1 });

  const done = state.cutsceneChar >= line.text.length;
  if (done && (state.tick >> 4) % 2 === 0) {
    drawPixelText(ctx, '[TAP / SPACE / ATK]', W - 18, boxY + 46, {
      color: '#94a3b8', scale: 1, align: 'right',
    });
  }
}

function renderPauseOverlay() {
  ctx.fillStyle = 'rgba(4, 8, 14, 0.72)';
  ctx.fillRect(0, 0, W, H);
  drawPixelText(ctx, 'PAUSED', W / 2, 86, { color: '#ffcf40', scale: 2, align: 'center', shadow: '#000' });
  drawPixelText(ctx, 'PRESS P OR TAP PAUSE TO RESUME', W / 2, 114, { color: '#eaf4ff', scale: 1, align: 'center' });
}

function renderVictory() {
  const ending = state.campaign.ending;
  drawStageBackground(ctx, state.mode === 'safe' ? 'latverion_throne' : 'battleworld', state.tick, 0);
  ctx.fillStyle = 'rgba(6, 10, 16, 0.78)';
  ctx.fillRect(0, 0, W, H);

  drawPixelText(ctx, ending.headline, W / 2, 18, {
    color: ending.themeColor, scale: 2, align: 'center', outline: '#090c12',
  });
  drawPixelText(ctx, ending.subline, W / 2, 38, {
    color: '#ffcf40', scale: 1, align: 'center', shadow: '#090c12',
  });

  // Squad Victory Lineup
  state.squad.forEach((h, i) => {
    const spr = getSprite(getHeroSpriteId(h), 'idle', state.tick >> 4);
    ctx.drawImage(spr, 134 + i * 44, 50);
  });

  // Ending story lines
  ctx.fillStyle = 'rgba(12, 18, 28, 0.9)';
  ctx.fillRect(20, 86, W - 40, 82);
  ctx.strokeStyle = ending.themeColor;
  ctx.strokeRect(20.5, 86.5, W - 41, 81);

  let ty = 94;
  ending.body.forEach(line => {
    const lines = drawWrappedPixelText(ctx, line, 28, ty, W - 56, 8, { color: '#eaf4ff', scale: 1 });
    ty += lines * 8 + 4;
  });

  drawPixelText(ctx, `FINAL SCORE: ${state.score}   MAX COMBO: ${state.maxCombo}   KOS: ${state.kos}`, W / 2, 176, {
    color: '#ffcf40', scale: 1, align: 'center',
  });
  drawPixelText(ctx, 'PRESS ENTER OR CLICK TO RETURN TO TITLE', W / 2, 196, {
    color: '#94a3b8', scale: 1, align: 'center',
  });
}

function renderGameOver() {
  ctx.fillStyle = '#09070d';
  ctx.fillRect(0, 0, W, H);
  drawPixelText(ctx, 'SQUAD DEFEATED', W / 2, 46, {
    color: '#ff4757', scale: 2, align: 'center', outline: '#000',
  });
  drawPixelText(ctx, 'DOCTOR DOOM CLAIMS THIS TIMELINE...', W / 2, 74, {
    color: '#94a3b8', scale: 1, align: 'center',
  });
  drawPixelText(ctx, `SCORE: ${state.score}   STAGE: ${state.stage?.title || ''}`, W / 2, 98, {
    color: '#ffcf40', scale: 1, align: 'center',
  });

  // Retry & Title buttons
  ctx.fillStyle = '#124426';
  ctx.fillRect(92, 126, 200, 24);
  ctx.strokeStyle = '#32e875';
  ctx.strokeRect(92.5, 126.5, 199, 23);
  drawPixelText(ctx, '[ENTER / CLICK] RETRY STAGE', W / 2, 134, {
    color: '#ffffff', scale: 1, align: 'center',
  });

  drawPixelText(ctx, '[ESC] RETURN TO TITLE SCREEN', W / 2, 166, {
    color: '#94a3b8', scale: 1, align: 'center',
  });
}

// === INPUT EVENTS ===
window.addEventListener('keydown', e => {
  if (spoilerDialog.open || controlsDialog.open) return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }
  if (!keys.has(e.code)) justPressed.add(e.code);
  keys.add(e.code);

  if (e.code === 'KeyP' && state.screen === 'play') {
    togglePause();
  } else if (e.code === 'KeyM') {
    toggleAudio();
  }
});

window.addEventListener('keyup', e => {
  keys.delete(e.code);
});

// Unified Canvas Input (Native Touch for Mobile + Mouse for Laptop, zero double-fire!)
let lastCanvasTouchTime = 0;

function handleCanvasTap(clientX, clientY, isRightClick = false, isTouch = false) {
  canvas.focus();
  audio.ensureContext();
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const cx = ((clientX - rect.left) / rect.width) * W;
  const cy = ((clientY - rect.top) / rect.height) * H;

  if (state.screen === 'title') {
    if (cy >= 80 && cy <= 128) {
      state.titleCursor = 0;
      selectTitleOption(0);
    } else if (cy >= 129 && cy <= 178) {
      state.titleCursor = 1;
      selectTitleOption(1);
    }
  } else if (state.screen === 'select') {
    const isSafe = state.mode === 'safe';
    const roster = getHeroRoster(state.mode);
    const cols = 6;
    const cardW = 58;
    const cardH = isSafe ? 38 : 26;
    const gapX = 4;
    const gapY = isSafe ? 6 : 3;
    const gridW = cols * cardW + (cols - 1) * gapX;
    const startX = Math.round((W - gridW) / 2);
    const startY = isSafe ? 24 : 21;

    let hitHero = false;
    roster.forEach((hero, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      if (cx >= x && cx <= x + cardW && cy >= y && cy <= y + cardH) {
        state.selectCursor = i;
        toggleSquadHero(hero.id);
        hitHero = true;
      }
    });

    if (!hitHero && cy >= 176 && state.squadIds.length === 3) {
      audio.sfxSelect();
      startCampaign();
    }
  } else if (state.screen === 'cutscene') {
    justPressed.add('Space');
  } else if (state.screen === 'play' && !state.paused) {
    if (!isTouch && isRightClick) justPressed.add('KeyX');
    else justPressed.add('KeyZ');
  } else if (state.screen === 'play' && state.paused) {
    togglePause();
  } else if (state.screen === 'victory') {
    goToTitle();
  } else if (state.screen === 'gameover') {
    loadStage(state.stageIndex);
  }
}

canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  lastCanvasTouchTime = Date.now();
  const t = e.changedTouches[0];
  if (t) handleCanvasTap(t.clientX, t.clientY, false, true);
}, { passive: false });

canvas.addEventListener('mousedown', e => {
  if (Date.now() - lastCanvasTouchTime < 500) return;
  e.preventDefault();
  handleCanvasTap(e.clientX, e.clientY, e.button === 2, false);
});

canvas.addEventListener('contextmenu', e => e.preventDefault());

// Unlock iOS Safari WebAudio reliably on first touch anywhere
const unlockAudioOnce = () => {
  audio.ensureContext();
};
document.addEventListener('touchstart', unlockAudioOnce, { passive: true });
document.addEventListener('touchend', unlockAudioOnce, { passive: true });

// ============================================================
// ROCK-SOLID NATIVE MULTI-TOUCH VIRTUAL JOYSTICK & ARCADE PAD
// Uses TouchEvents (by touch.identifier) on phones + Mouse fallback on laptops!
// ============================================================
const mobileGamepad = document.getElementById('mobileGamepad');
const padLeftZone = document.querySelector('.pad-left');

if (mobileGamepad) {
  // Prevent Safari bounce/scroll/zoom anywhere on the controller deck
  mobileGamepad.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  mobileGamepad.addEventListener('contextmenu', e => e.preventDefault());
}

let stickTouchId = null;
let stickMouseActive = false;

function updateStickAt(clientX, clientY) {
  const rect = vstick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxDist = Math.max(24, rect.width * 0.36);
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxDist) {
    dx = (dx / dist) * maxDist;
    dy = (dy / dist) * maxDist;
  }
  vstickNub.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

  const dead = rect.width * 0.1;
  if (dist > dead) {
    stickVec.x = Math.max(-1, Math.min(1, dx / maxDist));
    stickVec.y = Math.max(-1, Math.min(1, dy / maxDist));
  } else {
    stickVec.x = 0;
    stickVec.y = 0;
  }

  const nextDirs = new Set();
  if (dx < -dead) nextDirs.add('ArrowLeft');
  if (dx > dead) nextDirs.add('ArrowRight');
  if (dy < -dead) nextDirs.add('ArrowUp');
  if (dy > dead) nextDirs.add('ArrowDown');

  // Fire single-tap edge events on menus when flicking the stick!
  nextDirs.forEach(dir => {
    if (!stickDirs.has(dir)) justPressed.add(dir);
  });
  stickDirs.clear();
  nextDirs.forEach(dir => stickDirs.add(dir));
}

function resetStick() {
  stickTouchId = null;
  stickMouseActive = false;
  stickDirs.clear();
  stickVec.x = 0;
  stickVec.y = 0;
  vstick.classList.remove('active');
  vstickNub.style.transform = 'translate3d(0px, 0px, 0)';
}

const stickTarget = padLeftZone || vstick;
if (stickTarget && vstick) {
  // Native Multi-Touch Joystick (iOS Safari & Android Chrome!)
  stickTarget.addEventListener('touchstart', e => {
    e.preventDefault();
    audio.ensureContext();
    if (stickTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    stickTouchId = t.identifier;
    vstick.classList.add('active');
    updateStickAt(t.clientX, t.clientY);
  }, { passive: false });

  window.addEventListener('touchmove', e => {
    if (stickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId) {
        updateStickAt(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: true });

  const endStickTouch = e => {
    if (stickTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId) {
        resetStick();
        break;
      }
    }
  };
  window.addEventListener('touchend', endStickTouch, { passive: true });
  window.addEventListener('touchcancel', endStickTouch, { passive: true });

  // Desktop / Laptop Mouse testing fallback for the virtual stick
  stickTarget.addEventListener('mousedown', e => {
    e.preventDefault();
    audio.ensureContext();
    stickMouseActive = true;
    vstick.classList.add('active');
    updateStickAt(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', e => {
    if (!stickMouseActive) return;
    updateStickAt(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', () => {
    if (stickMouseActive) resetStick();
  });
}

// Native Multi-Touch Arcade Action Buttons (ATK, SPC, JMP, DASH, TAG, ULT)
// Supports simultaneous presses AND sliding thumb between right-hand buttons!
const padButtons = Array.from(document.querySelectorAll('[data-code]'));
const touchToBtn = new Map(); // touch.identifier -> button element
const btnPressCounts = new Map(); // button -> number of active touches/mouse

function pressPadBtn(btn) {
  const code = btn.dataset.code;
  const prev = btnPressCounts.get(btn) || 0;
  btnPressCounts.set(btn, prev + 1);
  if (prev === 0) {
    btn.classList.add('is-pressed');
    keys.add(code);
    justPressed.add(code);
  }
}

function releasePadBtn(btn) {
  const code = btn.dataset.code;
  const prev = btnPressCounts.get(btn) || 0;
  const next = Math.max(0, prev - 1);
  btnPressCounts.set(btn, next);
  if (next === 0) {
    btn.classList.remove('is-pressed');
    keys.delete(code);
  }
}

padButtons.forEach(btn => {
  let mouseDown = false;

  btn.addEventListener('touchstart', e => {
    e.preventDefault();
    audio.ensureContext();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (!touchToBtn.has(t.identifier)) {
        touchToBtn.set(t.identifier, btn);
        pressPadBtn(btn);
      }
    }
  }, { passive: false });

  btn.addEventListener('mousedown', e => {
    e.preventDefault();
    audio.ensureContext();
    if (!mouseDown) {
      mouseDown = true;
      pressPadBtn(btn);
    }
  });

  const endMouse = () => {
    if (mouseDown) {
      mouseDown = false;
      releasePadBtn(btn);
    }
  };
  window.addEventListener('mouseup', endMouse);
  btn.addEventListener('mouseleave', endMouse);
});

// Track releasing / sliding fingers off any action button globally so buttons NEVER stick!
window.addEventListener('touchmove', e => {
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (!touchToBtn.has(t.identifier)) continue;
    const prevBtn = touchToBtn.get(t.identifier);
    const el = document.elementFromPoint(t.clientX, t.clientY);
    const nextBtn = el?.closest?.('[data-code]') || null;
    if (nextBtn !== prevBtn) {
      releasePadBtn(prevBtn);
      if (nextBtn) {
        touchToBtn.set(t.identifier, nextBtn);
        pressPadBtn(nextBtn);
      } else {
        touchToBtn.delete(t.identifier);
      }
    }
  }
}, { passive: true });

const releaseButtonTouches = e => {
  for (let i = 0; i < e.changedTouches.length; i++) {
    const id = e.changedTouches[i].identifier;
    if (touchToBtn.has(id)) {
      releasePadBtn(touchToBtn.get(id));
      touchToBtn.delete(id);
    }
  }
};
window.addEventListener('touchend', releaseButtonTouches, { passive: true });
window.addEventListener('touchcancel', releaseButtonTouches, { passive: true });

window.addEventListener('blur', () => {
  resetStick();
  keys.clear();
  padButtons.forEach(b => {
    btnPressCounts.set(b, 0);
    b.classList.remove('is-pressed');
  });
  touchToBtn.clear();
});

// Auto-detect Touch / Mobile viewport for Virtual Pad, with manual override button!
function setPadVisible(visible) {
  cabinet.classList.toggle('pad-on', visible);
  btnPad.textContent = visible ? 'PAD: ON' : 'PAD: OFF';
  btnPad.setAttribute('aria-pressed', String(visible));
}

function detectTouchOrSmallScreen() {
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 820 ||
    window.innerHeight <= 520
  );
}

let userToggledPad = false;
setPadVisible(detectTouchOrSmallScreen());
window.addEventListener('resize', () => {
  if (!userToggledPad) setPadVisible(detectTouchOrSmallScreen());
});

// Toolbar & Dialog bindings
function togglePause() {
  if (state.screen !== 'play') return;
  state.paused = !state.paused;
  btnPause.textContent = state.paused ? 'RESUME' : 'PAUSE';
  btnPause.setAttribute('aria-pressed', String(state.paused));
  audio.sfxMove();
}

function toggleAudio() {
  audio.setEnabled(!audio.enabled);
  btnSound.textContent = audio.enabled ? 'SFX: ON' : 'SFX: OFF';
  btnSound.setAttribute('aria-pressed', String(audio.enabled));
}

function goToTitle() {
  state.screen = 'title';
  state.paused = false;
  btnPause.textContent = 'PAUSE';
  btnPause.setAttribute('aria-pressed', 'false');
  updateModeBadge();
  audio.playMusic('title');
}

btnPad.addEventListener('click', () => {
  userToggledPad = true;
  setPadVisible(!cabinet.classList.contains('pad-on'));
});
btnPause.addEventListener('click', togglePause);
btnSound.addEventListener('click', toggleAudio);
btnCrt.addEventListener('click', () => {
  const on = screenBezel.classList.toggle('crt-on');
  btnCrt.textContent = on ? 'CRT: ON' : 'CRT: OFF';
  btnCrt.setAttribute('aria-pressed', String(on));
});
btnControls.addEventListener('click', () => controlsDialog.showModal());
btnCloseControls.addEventListener('click', () => controlsDialog.close());
btnMenu.addEventListener('click', goToTitle);

btnChooseSafe.addEventListener('click', () => {
  spoilerDialog.close();
  enterSelectMode('safe');
});
btnConfirmSpoilers.addEventListener('click', () => {
  spoilerDialog.close();
  enterSelectMode('normal');
});

// === MAIN 60FPS FIXED-STEP LOOP ===
let lastTime = performance.now();
let accumulator = 0;
const STEP = 1000 / 60;

function tick() {
  state.tick++;

  const wasHitStop = state.screen === 'play' && !state.paused && state.hitStop > 0;
  if (state.screen === 'title') updateTitle();
  else if (state.screen === 'select') updateSelect();
  else if (state.screen === 'cutscene') updateCutscene();
  else if (state.screen === 'play' && !state.paused) updatePlay();
  else if (state.screen === 'victory') {
    if (wasAction(KEYS_CONFIRM) || wasAction(['Escape'])) goToTitle();
  } else if (state.screen === 'gameover') {
    if (wasAction(KEYS_CONFIRM)) loadStage(state.stageIndex);
    else if (wasAction(['Escape'])) goToTitle();
  }

  // Highlight mobile ULT button when active hero reaches 100% power!
  if (btnUlt) {
    const active = state.screen === 'play' ? getActiveHero() : null;
    btnUlt.classList.toggle('ult-ready', !!(active && active.ult >= 100));
  }

  // Keep taps buffered during hitStop so rapid mobile taps are NEVER dropped!
  if (!wasHitStop) justPressed.clear();
}

function frame(now) {
  const dt = Math.min(64, now - lastTime);
  lastTime = now;
  accumulator += dt;
  while (accumulator >= STEP) {
    tick();
    accumulator -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}

updateModeBadge();
requestAnimationFrame(frame);
