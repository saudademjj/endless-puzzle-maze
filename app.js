(function () {
  'use strict';

  const Engine = window.MazeEngine;
  const Audio = new window.MazeAudio();
  const T = Engine.T;

  const STORAGE_KEY = 'labyrinth_sanctum_v7';
  const LEGACY_KEYS = ['labyrinth_sanctum_v6', 'labyrinth_sanctum_v5', 'labyrinth_sanctum_v4', 'labyrinth_sanctum_v3'];

  const STAR_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';

  const MODE_META = [
    { id: 'endless',  name: '无尽迷塔', tag: '16 秘室与模组深塔',     sprite: 'exit_0',       desc: '12 重序章引路、16 座手工圣殿秘室与四室模组拼构深塔，隐藏可选星核。' },
    { id: 'blitz',    name: '极速连破', tag: '180 秒动态加时',       sprite: 'spring_0',     desc: '限时连闯动态加时；12 秒内无撤回破关触发「疾行」额外奖励。' },
    { id: 'ironman',  name: '铁人深渊', tag: '明棋精算 · 圣殿祝福',   sprite: 'torch_lit_0',  desc: '全局明棋敞开视野，步数配额一命深入，每连破 2 层择一圣殿祝福构筑流派。' },
    { id: 'daily',    name: '每日圣殿', tag: '每日三座定种试炼',     sprite: 'portal_a_0',   desc: '每日按日期生成三座主题迷局，角逐九星战绩并支持战报分享。' },
    { id: 'custom',   name: '自由定制', tag: '六套流派与挑战链接',   sprite: 'switch_a',     desc: '自由组合尺寸、影偶共步与十一重机关，并一键生成可直达挑战链接。' },
    { id: 'workshop', name: '迷宫工坊', tag: '30 枚像素画笔与分享',  sprite: 'crate_normal', desc: '30 枚像素画笔含影偶与星核，支持一键验通、亲自试玩与直达链接分享。' }
  ];

  const MODE_LABELS = {
    endless: '无尽迷塔',
    blitz: '极速连破',
    ironman: '铁人深渊',
    daily: '每日圣殿',
    custom: '自由定制',
    workshop: '迷宫工坊'
  };

  const BADGE_DEFS = [
    { id: 'first_clear',    name: '初试锋芒',   sprite: 'key_0',            desc: '成功通关任意 1 座迷宫' },
    { id: 'flawless_3',     name: '无瑕行者',   sprite: 'lantern_lit_0',    desc: '累计 3 次无撤回无重来破局' },
    { id: 'prologue_done',  name: '序章破晓',   sprite: 'exit_0',           desc: '通关主线圣殿序章第 12 层' },
    { id: 'star_collector', name: '星辉满阶',   sprite: 'solar_closed',     desc: '主线累计收集 24 颗星辉' },
    { id: 'relic_hunter',   name: '星核猎手',   sprite: 'relic_0',          desc: '累计收集 3 枚可选圣殿星核' },
    { id: 'echo_master',    name: '影偶契约',   sprite: 'echo_0',           desc: '通关任意含影偶共步的关卡' },
    { id: 'vault_seeker',   name: '秘室行者',   sprite: 'portal_b_0',       desc: '通关任意 4 座手工圣殿秘室' },
    { id: 'vault_master',   name: '巧思宗师',   sprite: 'explorer_flame_0', desc: '通关第 60 层「圣殿终章 · 万象归一」' },
    { id: 'blitz_5',        name: '疾风连破',   sprite: 'spring_0',         desc: '极速连破单局连破 5 关' },
    { id: 'ironman_3',      name: '深渊行者',   sprite: 'torch_lit_0',      desc: '铁人深渊单局突破 3 层' },
    { id: 'daily_sweep',    name: '圣殿巡礼',   sprite: 'portal_a_0',       desc: '单日完成全部 3 座每日圣殿' },
    { id: 'architect',      name: '迷宫筑造师', sprite: 'crate_normal',     desc: '在迷宫工坊成功验通自建关卡' }
  ];

  const BLESSING_POOL = [
    { id: 'feather',   name: '轻羽步',   sprite: 'crumble_intact', desc: '每层首块裂木桥踏过后免于坍塌' },
    { id: 'hourglass', name: '时光砂',   sprite: 'solar_closed',   desc: '每层可按 Space 原位调拍 1 次，翻转日月石门' },
    { id: 'boots',     name: '疾风靴',   sprite: 'spring_0',       desc: '此后每层步数配额永久额外增加 3 步' },
    { id: 'rewind',    name: '秘银怀表', sprite: 'portal_a_0',     desc: '立即获得 2 次破例撤回机会（本轮远征通用）' },
    { id: 'flame',     name: '引火石',   sprite: 'torch_lit_0',    desc: '此后每层开局自带圣火附魔，可直接融化 1 格冰面' },
    { id: 'magnet',    name: '寻钥罗盘', sprite: 'key_0',          desc: '此后每层若存在金钥匙，开局直接收入囊中' }
  ];

  const $ = (id) => document.getElementById(id);
  const els = {
    // Title Screen
    screenTitle: $('screenTitle'),
    screenGame: $('screenGame'),
    titleDiorama: $('titleDiorama'),
    titleBrandMark: $('titleBrandMark'),
    titleBtnAtlas: $('titleBtnAtlas'),
    titleBtnBadges: $('titleBtnBadges'),
    titleBtnFog: $('titleBtnFog'),
    titleBtnMute: $('titleBtnMute'),
    titleBtnTheme: $('titleBtnTheme'),
    titleBtnControls: $('titleBtnControls'),
    btnStartCampaign: $('btnStartCampaign'),
    btnQuickBlitz: $('btnQuickBlitz'),
    btnQuickIronman: $('btnQuickIronman'),
    recHighest: $('recHighest'),
    recStars: $('recStars'),
    recBlitz: $('recBlitz'),
    recIronman: $('recIronman'),
    modeCardGrid: $('modeCardGrid'),

    // Game Topbar
    btnOpenPause: $('btnOpenPause'),
    btnBackTitle: $('btnBackTitle'),
    brandMark: $('brandMark'),
    tabEndless: $('tabEndless'),
    tabBlitz: $('tabBlitz'),
    tabIronman: $('tabIronman'),
    tabDaily: $('tabDaily'),
    tabCustom: $('tabCustom'),
    tabWorkshop: $('tabWorkshop'),
    btnFog: $('btnFog'),
    btnTrail: $('btnTrail'),
    btnMute: $('btnMute'),
    btnTheme: $('btnTheme'),

    // Stage HUD & Overlays
    canvas: $('mazeCanvas'),
    tierBadge: $('tierBadge'),
    floorBadge: $('floorBadge'),
    floorName: $('floorName'),
    worldStateBar: $('worldStateBar'),
    blitzTimerPill: $('blitzTimerPill'),
    blitzBonusPill: $('blitzBonusPill'),
    ironmanLeftPill: $('ironmanLeftPill'),
    stepReadout: $('stepReadout'),
    starCountText: $('starCountText'),
    winOverlay: $('winOverlay'),
    winStars: $('winStars'),
    winTitle: $('winTitle'),
    winStamps: $('winStamps'),
    winSteps: $('winSteps'),
    btnReplaySolution: $('btnReplaySolution'),
    btnNextFloor: $('btnNextFloor'),
    btnReplayFloor: $('btnReplayFloor'),
    runOverOverlay: $('runOverOverlay'),
    runOverIcon: $('runOverIcon'),
    runOverTitle: $('runOverTitle'),
    runOverSub: $('runOverSub'),
    runOverScore: $('runOverScore'),
    runOverBest: $('runOverBest'),
    btnRunRetry: $('btnRunRetry'),
    btnRunHome: $('btnRunHome'),
    pauseOverlay: $('pauseOverlay'),
    pauseModeLabel: $('pauseModeLabel'),
    btnPauseResume: $('btnPauseResume'),
    btnPauseRestart: $('btnPauseRestart'),
    btnPauseControls: $('btnPauseControls'),
    btnPauseHome: $('btnPauseHome'),
    controlsModal: $('controlsModal'),
    btnCloseControls: $('btnCloseControls'),
    atlasModal: $('atlasModal'),
    atlasSubtitle: $('atlasSubtitle'),
    atlasPrologueGrid: $('atlasPrologueGrid'),
    atlasDeepGrid: $('atlasDeepGrid'),
    btnCloseAtlas: $('btnCloseAtlas'),
    badgesModal: $('badgesModal'),
    badgesSubtitle: $('badgesSubtitle'),
    badgesGrid: $('badgesGrid'),
    btnCloseBadges: $('btnCloseBadges'),
    blessingModal: $('blessingModal'),
    blessingSubtitle: $('blessingSubtitle'),
    blessingGrid: $('blessingGrid'),
    badgeToast: $('badgeToast'),
    badgeToastIcon: $('badgeToastIcon'),
    badgeToastName: $('badgeToastName'),
    btnUndo: $('btnUndo'),
    btnReset: $('btnReset'),
    btnHint: $('btnHint'),
    btnWaitTurn: $('btnWaitTurn'),
    hintBanner: $('hintBanner'),
    hintBannerIcon: $('hintBannerIcon'),
    hintBannerText: $('hintBannerText'),
    btnHintRollback: $('btnHintRollback'),
    btnHintClose: $('btnHintClose'),

    // Sidebar panels
    inventoryCard: $('inventoryCard'),
    keySlots: $('keySlots'),
    panelEndless: $('panelEndless'),
    panelBlitz: $('panelBlitz'),
    panelIronman: $('panelIronman'),
    panelDaily: $('panelDaily'),
    panelCustom: $('panelCustom'),
    panelWorkshop: $('panelWorkshop'),

    // Endless
    tierGrid: $('tierGrid'),
    btnOpenAtlas: $('btnOpenAtlas'),
    seedInput: $('seedInput'),
    btnApplySeed: $('btnApplySeed'),
    btnRandSeed: $('btnRandSeed'),
    btnBackCampaign: $('btnBackCampaign'),
    floorJumpInput: $('floorJumpInput'),
    btnFloorPrev: $('btnFloorPrev'),
    btnFloorNext: $('btnFloorNext'),
    btnFloorJump: $('btnFloorJump'),
    highestReadout: $('highestReadout'),

    // Blitz & Ironman sidebar
    blitzBestReadout: $('blitzBestReadout'),
    blitzStreakVal: $('blitzStreakVal'),
    blitzTimeVal: $('blitzTimeVal'),
    btnRestartBlitz: $('btnRestartBlitz'),
    ironmanBestReadout: $('ironmanBestReadout'),
    ironmanFloorVal: $('ironmanFloorVal'),
    ironmanBudgetVal: $('ironmanBudgetVal'),
    ironmanBlessingsRow: $('ironmanBlessingsRow'),
    btnRestartIronman: $('btnRestartIronman'),
    btnGiveUpIronman: $('btnGiveUpIronman'),

    // Daily
    dailyDateLabel: $('dailyDateLabel'),
    dailySlotList: $('dailySlotList'),
    btnCopyDaily: $('btnCopyDaily'),
    dailyShareStatus: $('dailyShareStatus'),

    // Custom
    custPresetGrid: $('custPresetGrid'),
    custSize: $('custSize'),
    custKeys: $('custKeys'),
    custCrumble: $('custCrumble'),
    custTorches: $('custTorches'),
    custBlocks: $('custBlocks'),
    custPhase: $('custPhase'),
    custOneway: $('custOneway'),
    custPortals: $('custPortals'),
    custSpring: $('custSpring'),
    custIce: $('custIce'),
    custParity: $('custParity'),
    custEcho: $('custEcho'),
    custSeed: $('custSeed'),
    btnCustRandSeed: $('btnCustRandSeed'),
    btnGenCustom: $('btnGenCustom'),
    btnCopyCustomLink: $('btnCopyCustomLink'),

    // Workshop
    wsTitleInput: $('wsTitleInput'),
    wsPalette: $('wsPalette'),
    wsSize: $('wsSize'),
    btnWsVerify: $('btnWsVerify'),
    btnWsPlay: $('btnWsPlay'),
    btnWsEdit: $('btnWsEdit'),
    btnWsRandom: $('btnWsRandom'),
    btnWsClear: $('btnWsClear'),
    btnWsCopy: $('btnWsCopy'),
    btnWsShareLink: $('btnWsShareLink'),
    btnWsImport: $('btnWsImport'),
    wsCodeInput: $('wsCodeInput'),
    wsStatus: $('wsStatus')
  };

  function todayDateString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function cloneState(st) {
    return {
      p: st.p, keys: st.keys, phase: st.phase, parity: st.parity,
      crumbleMask: st.crumbleMask, filledMask: st.filledMask || 0,
      torchMask: st.torchMask, flame: st.flame || 0,
      melted: (st.melted || []).slice(),
      echo: st.echo !== undefined ? st.echo : -1,
      relic: st.relic || 0,
      blocks: (st.blocks || []).slice()
    };
  }

  function loadSave() {
    const defaults = {
      seed: 'SANCTUM', floor: 1, highestCleared: 0,
      stars: {}, bestSteps: {}, relics: {}, vaultClears: {}, clearedFinale60: false,
      daily: {}, muted: false, theme: 'dark',
      blitzBest: 0, ironmanBest: 0, flawlessCount: 0, totalClears: 0, echoClears: 0, badges: {}
    };
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        for (const k of LEGACY_KEYS) {
          raw = localStorage.getItem(k);
          if (raw) break;
        }
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        const stars = {};
        if (parsed.stars && typeof parsed.stars === 'object') {
          for (const [k, v] of Object.entries(parsed.stars)) stars[k] = typeof v === 'number' ? v : (v ? 3 : 0);
        }
        return Object.assign(defaults, parsed, {
          stars,
          bestSteps: parsed.bestSteps && typeof parsed.bestSteps === 'object' ? parsed.bestSteps : {},
          relics: parsed.relics && typeof parsed.relics === 'object' ? parsed.relics : {},
          vaultClears: parsed.vaultClears && typeof parsed.vaultClears === 'object' ? parsed.vaultClears : {},
          clearedFinale60: !!parsed.clearedFinale60,
          badges: parsed.badges && typeof parsed.badges === 'object' ? parsed.badges : {},
          echoClears: parsed.echoClears || 0
        });
      }
    } catch (_) {}
    return defaults;
  }

  function writeSave(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
  }

  const save = loadSave();
  const renderer = new window.MazeRenderer(els.canvas, Engine);
  const diorama = new window.MazeRenderer.PixelDiorama(els.titleDiorama, renderer);

  let screen = 'title';
  let mode = 'endless';
  let userFogPref = true; // Always boot with Default Fog ON!
  let currentLevel = null;
  let state = null;
  let history = [];
  let moveDirs = [];
  let playerTrail = [];
  let lastWinDirs = [];
  let winInitialState = null;
  let won = false;
  let runOver = false;
  let isPaused = false;
  let isGenerating = false;
  let isReplaying = false;
  let genTicket = 0;
  let lastCustomCfg = null;
  let activeCustomTierIndex = null;
  let lastMovePauseRepeat = false;
  let usedAssistThisFloor = false;
  let autoWalkTimer = null;
  let replayTimer = null;
  let winDelayTimer = null;
  let toastTimer = null;
  let hintTier = 0;
  let lastHintRes = null;
  let pendingRollbackSteps = 0;

  const blitz = {
    timeLeft: 180, streak: 0, totalSteps: 0, seed: '',
    timerId: null, lastTs: 0, lastIntSec: 180,
    stageStartTs: 0, stageClean: true,
    bonusTimeout: null, advanceTimeout: null
  };

  const ironman = {
    floor: 1, cleared: 0, totalSteps: 0, stepBudget: 20, seed: '',
    blessings: [], budgetBonus: 0, undoTokens: 0,
    featherLeft: 0, waitLeft: 0, hasFlame: false, hasMagnet: false,
    pendingBlessing: false
  };

  const dailyDate = todayDateString();
  const dailyPlans = Engine.getDailyPlans(dailyDate);
  let activeDailySlot = 0;

  let wsEditing = true;
  let wsTool = 'WALL';
  let wsGrid = null;
  let wsW = 11, wsH = 11;
  let wsBlocks = [];
  let wsPainting = false;

  const WS_TOOLS = [
    { id: 'WALL', label: '砖墙', tile: T.WALL, sprite: 'wall_0' },
    { id: 'FLOOR', label: '石板', tile: T.FLOOR, sprite: 'floor_a0' },
    { id: 'START', label: '石阶起点', tile: T.START, sprite: 'start' },
    { id: 'EXIT', label: '拱形大门', tile: T.EXIT, sprite: 'exit_0' },
    { id: 'KEY_0', label: '金钥匙', tile: T.KEY_0, sprite: 'key_0' },
    { id: 'DOOR_0', label: '金锁门', tile: T.DOOR_0, sprite: 'door_0_closed' },
    { id: 'KEY_1', label: '青钥匙', tile: T.KEY_1, sprite: 'key_1' },
    { id: 'DOOR_1', label: '青锁门', tile: T.DOOR_1, sprite: 'door_1_closed' },
    { id: 'SWITCH', label: '拉杆开关', tile: T.SWITCH, sprite: 'switch_a' },
    { id: 'PHASE_A', label: '蓝铁栅', tile: T.PHASE_A, sprite: 'phase_a_closed' },
    { id: 'PHASE_B', label: '橙铁栅', tile: T.PHASE_B, sprite: 'phase_b_closed' },
    { id: 'ONEWAY_R', label: '传送带 →', tile: T.ONEWAY_R, sprite: 'conv_1_0' },
    { id: 'ONEWAY_L', label: '传送带 ←', tile: T.ONEWAY_L, sprite: 'conv_3_0' },
    { id: 'ONEWAY_U', label: '传送带 ↑', tile: T.ONEWAY_U, sprite: 'conv_0_0' },
    { id: 'ONEWAY_D', label: '传送带 ↓', tile: T.ONEWAY_D, sprite: 'conv_2_0' },
    { id: 'CRUMBLE', label: '裂木桥', tile: T.CRUMBLE, sprite: 'crumble_intact' },
    { id: 'SPRING', label: '弹簧板', tile: T.SPRING, sprite: 'spring_0' },
    { id: 'PORTAL_A', label: '紫魔镜', tile: T.PORTAL_A, sprite: 'portal_a_0' },
    { id: 'PORTAL_B', label: '绿魔镜', tile: T.PORTAL_B, sprite: 'portal_b_0' },
    { id: 'ICE', label: '冰面', tile: T.ICE, sprite: 'ice' },
    { id: 'SOLAR_GATE', label: '日轮门', tile: T.SOLAR_GATE, sprite: 'solar_closed' },
    { id: 'LUNAR_GATE', label: '月轮门', tile: T.LUNAR_GATE, sprite: 'lunar_closed' },
    { id: 'TORCH', label: '青铜火盆', tile: T.TORCH, sprite: 'torch_lit_0' },
    { id: 'TORCH_GATE', label: '火纹门', tile: T.TORCH_GATE, sprite: 'torch_gate_closed' },
    { id: 'BLOCK', label: '木箱', tile: -1, sprite: 'crate_normal' },
    { id: 'PLATE', label: '地秤按钮', tile: T.PLATE, sprite: 'plate_up' },
    { id: 'PLATE_GATE', label: '齿轮铁门', tile: T.PLATE_GATE, sprite: 'plate_gate_closed' },
    { id: 'LANTERN', label: '街灯柱', tile: T.LANTERN, sprite: 'lantern_lit_0' },
    { id: 'ECHO_START', label: '影偶起点', tile: T.ECHO_START, sprite: 'echo_0' },
    { id: 'RELIC', label: '圣殿星核', tile: T.RELIC, sprite: 'relic_0' }
  ];

  const CUSTOM_PRESETS = [
    { label: '初探', size: 9,  keys: 1, blocks: 0, torches: 0, crumble: 0, phase: true,  oneway: false, portals: false, spring: false, ice: false, parity: false, echo: false, tierIndex: 0 },
    { label: '破境', size: 11, keys: 1, blocks: 0, torches: 0, crumble: 4, phase: false, oneway: true,  portals: false, spring: true,  ice: false, parity: false, echo: false, tierIndex: 1 },
    { label: '联动', size: 11, keys: 1, blocks: 0, torches: 2, crumble: 0, phase: true,  oneway: false, portals: false, spring: false, ice: true,  parity: false, echo: false, tierIndex: 2 },
    { label: '织阵', size: 13, keys: 2, blocks: 0, torches: 0, crumble: 4, phase: true,  oneway: false, portals: true,  spring: false, ice: false, parity: true,  echo: false, tierIndex: 3 },
    { label: '秘殿', size: 13, keys: 1, blocks: 1, torches: 2, crumble: 0, phase: true,  oneway: true,  portals: false, spring: true,  ice: true,  parity: false, echo: false, tierIndex: 4 },
    { label: '影偶', size: 11, keys: 1, blocks: 0, torches: 1, crumble: 0, phase: true,  oneway: false, portals: false, spring: false, ice: false, parity: false, echo: true,  tierIndex: 3 }
  ];

  function randomSeedString() {
    const words = ['AETHER', 'OBSIDIAN', 'SOLSTICE', 'LABYRINTH', 'RUNIC', 'CITADEL', 'ZENITH', 'STARLIGHT'];
    return `${words[Math.floor(Math.random() * words.length)]}-${Math.floor(100 + Math.random() * 900)}`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function totalStarsEarned() {
    let sum = 0;
    for (const v of Object.values(save.stars || {})) sum += (typeof v === 'number' ? v : 0);
    return sum;
  }

  function earnedBadgeCount() {
    let n = 0;
    for (const b of BADGE_DEFS) if (save.badges && save.badges[b.id]) n++;
    return n;
  }

  function buildChallengeUrl(levelObj, titleText) {
    const code = Engine.encodeCustomLevel(levelObj, titleText);
    const base = (window.location.origin && window.location.origin !== 'null')
      ? `${window.location.origin}${window.location.pathname}`
      : window.location.href.split('#')[0];
    return `${base}#play=${encodeURIComponent(code)}`;
  }

  function showBadgeToast(def) {
    const bgHex = save.theme === 'light' ? '#e6decb' : '#0a0e15';
    els.badgeToastIcon.innerHTML = `<img class="px-icon" width="24" height="24" alt="" src="${renderer.getSpriteIconDataUrl(def.sprite, bgHex)}" />`;
    els.badgeToastName.textContent = def.name;
    els.badgeToast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.badgeToast.classList.add('hidden'); }, 3200);
  }

  function unlockBadge(id) {
    if (!save.badges) save.badges = {};
    if (save.badges[id]) return false;
    const def = BADGE_DEFS.find((b) => b.id === id);
    if (!def) return false;
    save.badges[id] = Date.now();
    writeSave(save);
    Audio.badgeUnlock();
    showBadgeToast(def);
    updateBadgeCounter();
    return true;
  }

  function evaluateBadges() {
    if ((save.totalClears || 0) >= 1 || (save.highestCleared || 0) >= 1) unlockBadge('first_clear');
    if ((save.flawlessCount || 0) >= 3) unlockBadge('flawless_3');
    if ((save.highestCleared || 0) >= 12) unlockBadge('prologue_done');
    if (totalStarsEarned() >= 24) unlockBadge('star_collector');
    if (Object.keys(save.relics || {}).length >= 3) unlockBadge('relic_hunter');
    if ((save.echoClears || 0) >= 1) unlockBadge('echo_master');
    if (Object.keys(save.vaultClears || {}).length >= 4) unlockBadge('vault_seeker');
    if (save.clearedFinale60) unlockBadge('vault_master');
    if ((save.blitzBest || 0) >= 5) unlockBadge('blitz_5');
    if ((save.ironmanBest || 0) >= 3) unlockBadge('ironman_3');
    const todayRec = (save.daily && save.daily[dailyDate]) || {};
    if (dailyPlans.every((p) => todayRec[p.slot] && todayRec[p.slot].stars > 0)) unlockBadge('daily_sweep');
  }

  function updateBadgeCounter() {
    if (els.titleBtnBadges) els.titleBtnBadges.textContent = `勋章 ${earnedBadgeCount()}/${BADGE_DEFS.length}`;
  }

  function getModeRecordText(modeId) {
    if (modeId === 'endless') return save.highestCleared > 0 ? `最高第 ${save.highestCleared} 层` : '主线第 1 层起';
    if (modeId === 'blitz') return save.blitzBest > 0 ? `纪录 ${save.blitzBest} 关` : '等待首次挑战';
    if (modeId === 'ironman') return save.ironmanBest > 0 ? `最深 ${save.ironmanBest} 层` : '等待首次远征';
    if (modeId === 'daily') {
      const rec = (save.daily && save.daily[dailyDate]) || {};
      let sum = 0;
      for (const p of dailyPlans) if (rec[p.slot]) sum += rec[p.slot].stars || 0;
      return `今日 ${sum} / 9 星`;
    }
    if (modeId === 'custom') return '6 套精选预设';
    return '30 枚像素画笔';
  }

  function renderPixelUiIcons() {
    const isLight = save.theme === 'light';
    const bgHex = isLight ? '#e6decb' : '#0a0e15';
    const tileHex = isLight ? '#e4dac3' : '#1d2738';
    const lanternUrl = renderer.getSpriteIconDataUrl('lantern_lit_0', bgHex);
    if (els.brandMark) els.brandMark.innerHTML = `<img class="px-icon" width="24" height="24" alt="" src="${lanternUrl}" />`;
    if (els.titleBrandMark) els.titleBrandMark.innerHTML = `<img class="px-icon" width="32" height="32" alt="" src="${lanternUrl}" />`;
    if (els.wsPalette) {
      els.wsPalette.innerHTML = WS_TOOLS.map((t) => {
        const url = renderer.getSpriteIconDataUrl(t.sprite, tileHex);
        return `<button type="button" class="pal-btn ${t.id === wsTool ? 'active' : ''}" data-tool="${t.id}"><img class="px-icon" width="16" height="16" alt="" src="${url}" /><span>${t.label}</span></button>`;
      }).join('');
    }
    renderModeCards();
    renderIronmanBlessings();
  }

  function renderModeCards() {
    if (!els.modeCardGrid) return;
    const isLight = save.theme === 'light';
    const bgHex = isLight ? '#e6decb' : '#0a0e15';
    els.modeCardGrid.innerHTML = MODE_META.map((m) => {
      const url = renderer.getSpriteIconDataUrl(m.sprite, bgHex);
      return `<button type="button" class="mode-card" data-launch-mode="${m.id}">
        <div class="mode-card-head">
          <div class="mode-icon-box"><img class="px-icon" width="32" height="32" alt="" src="${url}" /></div>
          <div class="mode-card-titles">
            <span class="mode-card-name">${m.name}</span>
            <span class="mode-card-tag">${m.tag}</span>
          </div>
        </div>
        <div class="mode-card-desc">${m.desc}</div>
        <div class="mode-card-foot">
          <span>${getModeRecordText(m.id)}</span>
          <span class="mode-card-enter">进入 →</span>
        </div>
      </button>`;
    }).join('');
  }

  function refreshTitleScreen() {
    const curFloor = Math.max(1, save.floor || 1);
    els.btnStartCampaign.textContent = (save.highestCleared > 0 || curFloor > 1)
      ? `继续攀登 · 第 ${curFloor} 层`
      : '开始冒险 · 第 1 层';
    els.recHighest.textContent = save.highestCleared > 0 ? `第 ${save.highestCleared} 层` : '尚未破层';
    els.recStars.textContent = String(totalStarsEarned());
    els.recBlitz.textContent = `${save.blitzBest || 0} 关`;
    els.recIronman.textContent = `${save.ironmanBest || 0} 层`;
    updateBadgeCounter();
    renderModeCards();
  }

  // ==================== SANCTUM STAR ATLAS & PIXEL BADGES MODALS ====================
  function renderAtlasModal() {
    const seed = save.seed || 'SANCTUM';
    const curF = save.floor || 1;
    const isLight = save.theme === 'light';
    const relicCnt = Object.keys(save.relics || {}).length;
    els.atlasSubtitle.textContent = `当前种子 ${seed} · ${totalStarsEarned()} 星辉 · ${relicCnt} 枚星核 · 最高第 ${save.highestCleared || 0} 层`;

    const buildCell = (f, showName) => {
      const key = `${seed}:${f}`;
      const stars = (save.stars && save.stars[key]) || 0;
      const hasRelic = !!(save.relics && save.relics[key]);
      const plan = Engine.getFloorPlan(f);
      const isVault = Engine.isVaultFloor(f);
      const starHtml = [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">${STAR_SVG}</span>`).join('');
      const cls = f === curF && mode === 'endless' ? 'current' : (stars > 0 ? 'cleared' : (isVault ? 'vault' : ''));
      const cellBg = cls === 'current'
        ? (isLight ? '#c9820e' : '#f5b951')
        : (cls === 'cleared' ? (isLight ? '#d2ece0' : '#102a21') : (cls === 'vault' ? (isLight ? '#eeddb8' : '#2b2213') : (isLight ? '#e4dac3' : '#1d2738')));
      const relicHtml = hasRelic
        ? `<img class="px-icon" width="12" height="12" alt="" src="${renderer.getSpriteIconDataUrl('relic_0', cellBg)}" />`
        : '';
      const shortTitle = isVault ? plan.title.replace('圣殿秘室 · ', '').replace('圣殿终章 · ', '') : plan.title;
      const nameHtml = (showName || isVault) ? `<span class="atlas-name">${shortTitle}</span>` : '';
      return `<button type="button" class="atlas-cell ${cls}" data-atlas-floor="${f}">
        <span class="atlas-floor-row"><span class="atlas-floor">第 ${f} 层</span>${relicHtml}</span>
        ${nameHtml}
        <span class="atlas-stars">${starHtml}</span>
      </button>`;
    };

    let pHtml = '';
    for (let f = 1; f <= 12; f++) pHtml += buildCell(f, true);
    els.atlasPrologueGrid.innerHTML = pHtml;

    const maxDeep = Math.max(60, (save.highestCleared || 0) + 6);
    let dHtml = '';
    for (let f = 13; f <= maxDeep; f++) dHtml += buildCell(f, false);
    els.atlasDeepGrid.innerHTML = dHtml;
  }

  function openAtlasModal() {
    renderAtlasModal();
    els.atlasModal.classList.remove('hidden');
  }

  function renderBadgesModal() {
    const unlockedCnt = earnedBadgeCount();
    els.badgesSubtitle.textContent = `已解锁 ${unlockedCnt} / ${BADGE_DEFS.length} 枚纯实色像素勋章`;
    const isLight = save.theme === 'light';
    const bgHex = isLight ? '#e6decb' : '#0a0e15';
    els.badgesGrid.innerHTML = BADGE_DEFS.map((b) => {
      const earned = !!(save.badges && save.badges[b.id]);
      const url = renderer.getSpriteIconDataUrl(b.sprite, bgHex, !earned);
      return `<div class="badge-card ${earned ? 'unlocked' : ''}">
        <div class="badge-icon-wrap"><img class="px-icon" width="28" height="28" alt="" src="${url}" /></div>
        <div class="badge-meta">
          <div class="badge-name">${b.name}</div>
          <div class="badge-desc">${b.desc}</div>
          <div class="badge-tag">${earned ? '已解锁' : '未解锁'}</div>
        </div>
      </div>`;
    }).join('');
  }

  function openBadgesModal() {
    renderBadgesModal();
    els.badgesModal.classList.remove('hidden');
  }

  // ==================== IRONMAN BLESSING DRAFT ====================
  function renderIronmanBlessings() {
    if (!els.ironmanBlessingsRow) return;
    if (!ironman.blessings.length) {
      els.ironmanBlessingsRow.classList.add('hidden');
      els.ironmanBlessingsRow.innerHTML = '';
      return;
    }
    const isLight = save.theme === 'light';
    const chipBg = isLight ? '#eeddb8' : '#2b2213';
    const counts = {};
    for (const id of ironman.blessings) counts[id] = (counts[id] || 0) + 1;
    els.ironmanBlessingsRow.innerHTML = Object.keys(counts).map((id) => {
      const def = BLESSING_POOL.find((b) => b.id === id);
      if (!def) return '';
      const url = renderer.getSpriteIconDataUrl(def.sprite, chipBg);
      const cntTxt = counts[id] > 1 ? ` ×${counts[id]}` : '';
      return `<span class="blessing-chip"><img class="px-icon" width="14" height="14" alt="" src="${url}" /><span>${def.name}${cntTxt}</span></span>`;
    }).join('');
    els.ironmanBlessingsRow.classList.remove('hidden');
  }

  function openBlessingDraft() {
    const isLight = save.theme === 'light';
    const boxBg = isLight ? '#e6decb' : '#0a0e15';
    const unowned = BLESSING_POOL.filter((b) => !ironman.blessings.includes(b.id));
    const pool = unowned.slice();
    const repeatable = BLESSING_POOL.filter((b) => b.id === 'boots' || b.id === 'rewind');
    while (pool.length < 3) {
      for (const r of repeatable) {
        if (!pool.includes(r) && pool.length < 3) pool.push(r);
      }
      if (pool.length < 3) pool.push(BLESSING_POOL[pool.length]);
    }
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const choices = pool.slice(0, 3);
    els.blessingSubtitle.textContent = `已突破深渊第 ${ironman.cleared} 层 · 择一赐福携入第 ${ironman.floor + 1} 层`;
    els.blessingGrid.innerHTML = choices.map((b) => {
      const url = renderer.getSpriteIconDataUrl(b.sprite, boxBg);
      return `<button type="button" class="blessing-card" data-blessing-id="${b.id}">
        <div class="blessing-icon-box"><img class="px-icon" width="32" height="32" alt="" src="${url}" /></div>
        <span class="blessing-name">${b.name}</span>
        <span class="blessing-desc">${b.desc}</span>
      </button>`;
    }).join('');
    els.blessingModal.classList.remove('hidden');
  }

  function applyIronmanBlessing(id) {
    const def = BLESSING_POOL.find((b) => b.id === id);
    if (!def) return;
    ironman.blessings.push(id);
    if (id === 'boots') ironman.budgetBonus += 3;
    else if (id === 'rewind') ironman.undoTokens += 2;
    else if (id === 'flame') ironman.hasFlame = true;
    else if (id === 'magnet') ironman.hasMagnet = true;
    ironman.pendingBlessing = false;
    Audio.blessing();
    els.blessingModal.classList.add('hidden');
    renderIronmanBlessings();
    ironman.floor += 1;
    loadIronmanFloor();
  }

  function applyTheme(t) {
    save.theme = t === 'light' ? 'light' : 'dark';
    document.body.classList.toggle('light', save.theme === 'light');
    renderer.setTheme(save.theme);
    diorama.setTheme(save.theme);
    const label = save.theme === 'light' ? '夜幕' : '白昼';
    els.btnTheme.textContent = label;
    els.titleBtnTheme.textContent = label;
    writeSave(save);
    renderPixelUiIcons();
    if (els.hintBanner && !els.hintBanner.classList.contains('hidden')) {
      const iconBg = save.theme === 'light' ? '#e6decb' : '#0a0e15';
      const sp = els.hintBanner.classList.contains('deadend') ? 'crumble_broken' : 'lantern_lit_0';
      els.hintBannerIcon.innerHTML = `<img class="px-icon" width="16" height="16" alt="" src="${renderer.getSpriteIconDataUrl(sp, iconBg)}" />`;
    }
    if (currentLevel) updateHud();
  }

  function syncFogEffective() {
    if (screen === 'game' && mode === 'ironman') {
      renderer.fogEnabled = false;
      els.btnFog.textContent = '明棋：开';
      els.btnFog.disabled = true;
    } else {
      renderer.fogEnabled = !!userFogPref;
      const label = userFogPref ? '迷雾：开' : '迷雾：关';
      els.btnFog.textContent = label;
      els.btnFog.disabled = false;
      els.titleBtnFog.textContent = label;
    }
  }

  function setFogState(enabled) {
    userFogPref = !!enabled;
    els.titleBtnFog.textContent = userFogPref ? '迷雾：开' : '迷雾：关';
    syncFogEffective();
  }

  function setMutedState(muted) {
    save.muted = !!muted;
    Audio.setMuted(save.muted);
    const label = save.muted ? '静音' : '音效';
    els.btnMute.textContent = label;
    els.titleBtnMute.textContent = label;
    writeSave(save);
  }

  function showControlsModal(show) {
    els.controlsModal.classList.toggle('hidden', !show);
  }

  function cancelAutoWalk() {
    if (autoWalkTimer) { clearTimeout(autoWalkTimer); autoWalkTimer = null; }
  }

  function cancelReplay() {
    if (replayTimer) { clearTimeout(replayTimer); replayTimer = null; }
    isReplaying = false;
  }

  function clearWinDelay() {
    if (winDelayTimer) { clearTimeout(winDelayTimer); winDelayTimer = null; }
  }

  function clearHintUi() {
    hintTier = 0;
    lastHintRes = null;
    pendingRollbackSteps = 0;
    renderer.clearHint();
    if (els.hintBanner) {
      els.hintBanner.classList.add('hidden');
      els.hintBanner.classList.remove('deadend');
    }
    if (els.btnHintRollback) els.btnHintRollback.classList.add('hidden');
  }

  function requestHint() {
    cancelAutoWalk();
    if (screen !== 'game' || isPaused || isGenerating || isReplaying || !currentLevel || !state || won || runOver) return;
    if (mode === 'ironman' || (mode === 'workshop' && wsEditing)) return;

    usedAssistThisFloor = true;
    if (mode === 'blitz') blitz.stageClean = false;

    const iconBg = save.theme === 'light' ? '#e6decb' : '#0a0e15';
    if (hintTier === 1 && lastHintRes && lastHintRes.status === 'solvable' && lastHintRes.intent) {
      hintTier = 2;
      const intent = lastHintRes.intent;
      const arrowMap = ['↑', '→', '↓', '←'];
      const arrowStr = intent.previewDirs.map((d) => arrowMap[d] || '·').join(' ');
      els.hintBannerText.textContent = `路线：${arrowStr}（距出口约 ${lastHintRes.stepsLeft} 步）· ${intent.text}`;
      renderer.setHint({
        tier: 2,
        nextDir: intent.nextDir,
        nextTile: intent.nextTile,
        previewTiles: intent.previewTiles,
        targetIdx: intent.targetIdx,
        isDeadend: false
      });
      Audio.hint();
      return;
    }

    const hRes = Engine.computeHint(currentLevel, state, history, 95000);
    lastHintRes = hRes;

    if (!hRes || hRes.status === 'deadend') {
      hintTier = 1;
      const back = hRes ? hRes.rollbackSteps : -1;
      pendingRollbackSteps = back > 0 ? back : 0;
      els.hintBanner.classList.add('deadend');
      els.hintBannerIcon.innerHTML = `<img class="px-icon" width="16" height="16" alt="" src="${renderer.getSpriteIconDataUrl('crumble_broken', iconBg)}" />`;
      els.hintBannerText.textContent = back > 0
        ? `当前局势已成死局：撤回 ${back} 步即可恢复可解状态`
        : '当前局势已成死局：建议按 R 重来本层';
      els.btnHintRollback.classList.toggle('hidden', !(back > 0));
      if (back > 0) els.btnHintRollback.textContent = `撤回 ${back} 步`;
      els.hintBanner.classList.remove('hidden');
      renderer.setHint({ tier: 1, isDeadend: true });
      Audio.deadend();
      return;
    }

    hintTier = 1;
    pendingRollbackSteps = 0;
    const intent = hRes.intent;
    const dirLabel = ['上', '右', '下', '左'][intent.nextDir] || '';
    els.hintBanner.classList.remove('deadend');
    els.btnHintRollback.classList.add('hidden');
    els.hintBannerIcon.innerHTML = `<img class="px-icon" width="16" height="16" alt="" src="${renderer.getSpriteIconDataUrl('lantern_lit_0', iconBg)}" />`;
    els.hintBannerText.textContent = `下一步向「${dirLabel}」· ${intent.text}（再按 H 看 3 步路线）`;
    els.hintBanner.classList.remove('hidden');
    renderer.setHint({
      tier: 1,
      nextDir: intent.nextDir,
      nextTile: intent.nextTile,
      previewTiles: intent.previewTiles,
      targetIdx: intent.targetIdx,
      isDeadend: false
    });
    Audio.hint();
  }

  function rollbackToSolvable() {
    cancelAutoWalk();
    if (pendingRollbackSteps <= 0 || !history.length || mode === 'ironman') return;
    const steps = Math.min(pendingRollbackSteps, history.length);
    let prev = null;
    for (let i = 0; i < steps; i++) {
      prev = history.pop();
      moveDirs.pop();
    }
    if (!prev) return;
    state = prev.state;
    if (typeof prev.trailLen === 'number') playerTrail.length = prev.trailLen;
    won = false;
    clearHintUi();
    renderer.updateState(state, null);
    Audio.undo();
    updateHud();
  }

  function setPaused(paused) {
    if (screen !== 'game' || runOver) return;
    cancelAutoWalk();
    cancelReplay();
    isPaused = !!paused;
    els.pauseModeLabel.textContent = MODE_LABELS[mode] || '无尽迷塔';
    els.pauseOverlay.classList.toggle('show', isPaused);
    if (!isPaused && mode === 'blitz') blitz.lastTs = performance.now();
  }

  function showTitleScreen() {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    clearHintUi();
    stopBlitzTimer();
    clearBlitzTimers();
    genTicket++;
    isGenerating = false;
    isPaused = false;
    runOver = false;
    won = false;
    screen = 'title';
    els.winOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    els.pauseOverlay.classList.remove('show');
    els.blessingModal.classList.add('hidden');
    els.screenGame.classList.add('hidden');
    els.screenTitle.classList.remove('hidden');
    renderer.stop();
    syncFogEffective();
    refreshTitleScreen();
    diorama.start();
  }

  function enterGameMode(targetMode) {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    Audio.startRun();
    diorama.stop();
    screen = 'game';
    isPaused = false;
    els.pauseOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    els.winOverlay.classList.remove('show');
    els.atlasModal.classList.add('hidden');
    els.badgesModal.classList.add('hidden');
    els.blessingModal.classList.add('hidden');
    els.screenTitle.classList.add('hidden');
    els.screenGame.classList.remove('hidden');
    renderer.start();
    switchMode(targetMode);
    requestAnimationFrame(() => renderer.resize());
  }

  function loadLevelObject(lvl) {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    clearHintUi();
    currentLevel = lvl;
    state = Engine.initialState(lvl);
    history = [];
    moveDirs = [];
    won = false;
    runOver = false;
    usedAssistThisFloor = false;
    lastMovePauseRepeat = false;
    els.winOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    els.blessingModal.classList.add('hidden');
    renderer.workshopMode = false;
    syncFogEffective();
    Audio.setBiome(lvl.tier ? lvl.tier.id : 'novice');

    if (mode === 'ironman') {
      const par = Math.max(8, lvl.parSteps || 12);
      ironman.stepBudget = par + Math.max(4, Math.ceil(par * 0.25)) + ironman.budgetBonus;
      ironman.featherLeft = ironman.blessings.includes('feather') ? 1 : 0;
      ironman.waitLeft = ironman.blessings.includes('hourglass') ? 1 : 0;
      if (ironman.hasFlame) state.flame = 1;
      if (ironman.hasMagnet && lvl.grid.includes(T.KEY_0)) state.keys |= 1;
    }
    if (mode === 'blitz') {
      blitz.stageStartTs = performance.now();
      blitz.stageClean = true;
    }

    winInitialState = cloneState(state);
    playerTrail = [state.p];
    renderer.setLevel(lvl, state);
    updateHud();
  }

  function runAsyncLevelGeneration(options, onLoaded) {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    const ticket = ++genTicket;
    isGenerating = true;
    Engine.generateLevelAsync(options, {
      sliceMs: 12,
      isCancelled: () => ticket !== genTicket,
      onYield: () => {},
      onDone: (lvl) => {
        if (ticket !== genTicket) return;
        isGenerating = false;
        onLoaded(lvl);
      }
    });
  }

  // ==================== MODE 1: ENDLESS TOWER ====================
  function startEndlessFloor(floor) {
    const f = Math.max(1, Math.floor(floor));
    save.floor = f;
    writeSave(save);
    els.floorJumpInput.value = String(f);
    els.seedInput.value = save.seed;
    els.btnBackCampaign.classList.toggle('hidden', save.seed === 'SANCTUM');
    els.highestReadout.textContent = save.highestCleared > 0 ? `最高第 ${save.highestCleared} 层` : '尚未破层';
    runAsyncLevelGeneration({ floor: f, seed: save.seed }, (lvl) => {
      loadLevelObject(lvl);
      highlightTierButton(lvl.tier);
    });
  }

  // ==================== MODE 2: BLITZ TIME ATTACK ====================
  function clearBlitzTimers() {
    if (blitz.bonusTimeout) { clearTimeout(blitz.bonusTimeout); blitz.bonusTimeout = null; }
    if (blitz.advanceTimeout) { clearTimeout(blitz.advanceTimeout); blitz.advanceTimeout = null; }
    els.blitzBonusPill.classList.add('hidden');
  }

  function stopBlitzTimer() {
    if (blitz.timerId) { clearInterval(blitz.timerId); blitz.timerId = null; }
  }

  function getBlitzConfig(streak) {
    if (streak <= 1) return { size: 7, tierIndex: 0, keys: 1, phase: streak === 1, lantern: 0 };
    if (streak <= 3) return { size: 9, tierIndex: 1, keys: 1, phase: true, spring: streak === 3, crumble: streak === 2 ? 3 : 0, lantern: 0 };
    if (streak <= 6) return { size: 9, tierIndex: 2, keys: 1, phase: true, portals: streak % 2 === 0, ice: streak % 2 === 1, oneway: true, lantern: 1 };
    if (streak <= 9) return { size: 11, tierIndex: 3, keys: 2, phase: true, crumble: 3, torches: streak === 9 ? 2 : 0, spring: true, lantern: 1 };
    return { size: 11, tierIndex: 4, keys: 2, phase: true, portals: true, ice: true, parity: streak % 2 === 0, spring: true, lantern: 1 };
  }

  function updateBlitzHud() {
    const txt = formatClock(blitz.timeLeft);
    els.blitzTimerPill.textContent = txt;
    els.blitzTimerPill.classList.toggle('urgent', blitz.timeLeft <= 15);
    els.blitzTimeVal.textContent = txt;
    els.blitzStreakVal.textContent = `${blitz.streak} 关`;
    els.blitzBestReadout.textContent = `纪录 ${save.blitzBest || 0} 关`;
  }

  function loadNextBlitzStage() {
    const cfg = getBlitzConfig(blitz.streak);
    const stageSeed = `${blitz.seed}-S${blitz.streak + 1}`;
    runAsyncLevelGeneration({ floor: blitz.streak + 1, seed: stageSeed, customCfg: cfg }, (lvl) => {
      lvl.title = `极速第 ${blitz.streak + 1} 关`;
      loadLevelObject(lvl);
      blitz.lastTs = performance.now();
      updateBlitzHud();
    });
  }

  function startBlitzRun() {
    stopBlitzTimer();
    clearBlitzTimers();
    blitz.timeLeft = 180;
    blitz.streak = 0;
    blitz.totalSteps = 0;
    blitz.seed = `BLITZ-${Math.floor(1000 + Math.random() * 9000)}`;
    blitz.lastTs = performance.now();
    blitz.lastIntSec = 180;
    blitz.stageStartTs = performance.now();
    blitz.stageClean = true;
    runOver = false;
    won = false;
    isPaused = false;
    els.pauseOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    updateBlitzHud();

    blitz.timerId = setInterval(() => {
      const now = performance.now();
      const dt = Math.max(0, (now - blitz.lastTs) / 1000);
      blitz.lastTs = now;
      if (screen !== 'game' || mode !== 'blitz' || isPaused || isGenerating || won || runOver) return;
      blitz.timeLeft = Math.max(0, blitz.timeLeft - dt);
      const curInt = Math.ceil(blitz.timeLeft);
      if (curInt < blitz.lastIntSec && curInt > 0 && curInt <= 10) Audio.tick();
      blitz.lastIntSec = curInt;
      updateBlitzHud();
      if (blitz.timeLeft <= 0) onBlitzTimeUp();
    }, 100);

    loadNextBlitzStage();
  }

  function onBlitzTimeUp() {
    cancelAutoWalk();
    clearHintUi();
    runOver = true;
    stopBlitzTimer();
    clearBlitzTimers();
    if (blitz.streak > (save.blitzBest || 0)) {
      save.blitzBest = blitz.streak;
      writeSave(save);
    }
    evaluateBadges();
    Audio.gameOver();
    const bgHex = save.theme === 'light' ? '#f5d4da' : '#33131c';
    els.runOverIcon.innerHTML = `<img class="px-icon" width="32" height="32" alt="" src="${renderer.getSpriteIconDataUrl('spring_0', bgHex)}" />`;
    els.runOverTitle.textContent = '时间耗尽 · 极速终局';
    els.runOverSub.textContent = `本局累计行进 ${blitz.totalSteps + history.length} 步`;
    els.runOverScore.textContent = `${blitz.streak} 关`;
    els.runOverBest.textContent = `${save.blitzBest || 0} 关`;
    els.runOverOverlay.classList.add('show');
    updateBlitzHud();
  }

  // ==================== MODE 3: IRONMAN ABYSS (OPEN-BOARD + BLESSINGS) ====================
  function getIronmanConfig(floor) {
    if (floor === 1) return { size: 9, tierIndex: 1, keys: 1, phase: true, crumble: 3, lantern: 0 };
    if (floor === 2) return { size: 9, tierIndex: 2, keys: 1, spring: true, portals: true, lantern: 0 };
    if (floor === 3) return { size: 11, tierIndex: 2, keys: 1, torches: 2, ice: true, phase: true, lantern: 0 };
    if (floor === 4) return { size: 11, tierIndex: 3, keys: 2, crumble: 4, oneway: true, spring: true, lantern: 0 };
    return {
      size: floor >= 7 ? 13 : 11,
      tierIndex: Math.min(5, 2 + Math.floor(floor / 2)),
      keys: 2, phase: true,
      portals: floor % 2 === 1, parity: floor % 2 === 0,
      ice: true, spring: true,
      blocks: floor >= 6 ? 1 : 0,
      echo: floor >= 5 && floor % 3 === 2,
      lantern: 0
    };
  }

  function hasAnyLegalMove(lvl, st) {
    const moveOpts = (mode === 'ironman' && ironman.featherLeft > 0) ? { keepCrumble: true } : null;
    for (let d = 0; d < 4; d++) {
      if (Engine.stepState(lvl, st, d, false, moveOpts)) return true;
    }
    if (mode === 'ironman' && ironman.waitLeft > 0 && lvl.hasParity) {
      if (Engine.stepState(lvl, st, -1, false, moveOpts)) return true;
    }
    return false;
  }

  function loadIronmanFloor() {
    const cfg = getIronmanConfig(ironman.floor);
    const fSeed = `${ironman.seed}-F${ironman.floor}`;
    runAsyncLevelGeneration({ floor: ironman.floor, seed: fSeed, customCfg: cfg }, (lvl) => {
      lvl.title = `深渊第 ${ironman.floor} 层`;
      loadLevelObject(lvl);
    });
  }

  function startIronmanRun() {
    ironman.floor = 1;
    ironman.cleared = 0;
    ironman.totalSteps = 0;
    ironman.stepBudget = 20;
    ironman.seed = `ABYSS-${Math.floor(1000 + Math.random() * 9000)}`;
    ironman.blessings = [];
    ironman.budgetBonus = 0;
    ironman.undoTokens = 0;
    ironman.featherLeft = 0;
    ironman.waitLeft = 0;
    ironman.hasFlame = false;
    ironman.hasMagnet = false;
    ironman.pendingBlessing = false;
    runOver = false;
    won = false;
    isPaused = false;
    els.pauseOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    els.blessingModal.classList.add('hidden');
    renderIronmanBlessings();
    loadIronmanFloor();
  }

  function onIronmanFailed(reasonTitle) {
    cancelAutoWalk();
    cancelReplay();
    runOver = true;
    if (ironman.cleared > (save.ironmanBest || 0)) {
      save.ironmanBest = ironman.cleared;
      writeSave(save);
    }
    evaluateBadges();
    Audio.gameOver();
    const bgHex = save.theme === 'light' ? '#f5d4da' : '#33131c';
    els.runOverIcon.innerHTML = `<img class="px-icon" width="32" height="32" alt="" src="${renderer.getSpriteIconDataUrl('torch_unlit', bgHex)}" />`;
    els.runOverTitle.textContent = reasonTitle || '步数耗尽 · 远征止步';
    els.runOverSub.textContent = `止步于深渊第 ${ironman.floor} 层 · 累计 ${ironman.totalSteps + history.length} 步`;
    els.runOverScore.textContent = `突破 ${ironman.cleared} 层`;
    els.runOverBest.textContent = `${save.ironmanBest || 0} 层`;
    els.runOverOverlay.classList.add('show');
    updateHud();
  }

  // ==================== MODE 4: DAILY SANCTUM ====================
  function renderDailyPanel() {
    els.dailyDateLabel.textContent = dailyDate;
    const todayRec = (save.daily && save.daily[dailyDate]) || {};
    els.dailySlotList.innerHTML = dailyPlans.map((p) => {
      const rec = todayRec[p.slot];
      const stars = rec ? rec.stars : 0;
      const starHtml = [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">${STAR_SVG}</span>`).join('');
      const metaText = rec ? `${p.label} · ${rec.steps} 步` : `${p.label} · ${p.w}×${p.h}`;
      return `<button type="button" class="daily-card ${p.slot === activeDailySlot && mode === 'daily' ? 'active' : ''}" data-daily-slot="${p.slot}">
        <div class="daily-card-meta"><strong>${p.title}</strong><span>${metaText}</span></div>
        <div class="daily-card-stars">${starHtml}</div>
      </button>`;
    }).join('');
  }

  function startDailySlot(slotIdx) {
    activeDailySlot = Math.max(0, Math.min(2, slotIdx));
    const p = dailyPlans[activeDailySlot];
    renderDailyPanel();
    const cfg = Object.assign({ size: p.w, tierIndex: Engine.DIFFICULTY_TIERS.indexOf(p.tier), presetTitle: p.title, presetSubtitle: '' }, p.cfg);
    runAsyncLevelGeneration({ floor: 1, seed: p.seed, customCfg: cfg }, (lvl) => {
      lvl.dailySlot = activeDailySlot;
      loadLevelObject(lvl);
    });
  }

  function highlightTierButton(tier) {
    if (!tier) return;
    els.tierGrid.querySelectorAll('[data-tier-floor]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tierId === tier.id);
    });
  }

  // ==================== MODE 5: CUSTOM LAB ====================
  function readCustomCfg() {
    const size = parseInt(els.custSize.value, 10) || 11;
    const tierIndex = activeCustomTierIndex !== null
      ? activeCustomTierIndex
      : (size <= 9 ? 0 : size === 11 ? 2 : size === 13 ? 3 : 4);
    return {
      size, tierIndex,
      keys: parseInt(els.custKeys.value, 10) || 0,
      blocks: parseInt(els.custBlocks.value, 10) || 0,
      torches: parseInt(els.custTorches.value, 10) || 0,
      crumble: parseInt(els.custCrumble.value, 10) || 0,
      phase: els.custPhase.checked,
      oneway: els.custOneway.checked,
      portals: els.custPortals.checked,
      spring: els.custSpring.checked,
      ice: els.custIce.checked,
      parity: els.custParity.checked,
      echo: els.custEcho ? els.custEcho.checked : false,
      lantern: size >= 11 ? 1 : 0
    };
  }

  function generateCustomPuzzle() {
    const seed = els.custSeed.value.trim() || randomSeedString();
    els.custSeed.value = seed;
    const cfg = readCustomCfg();
    lastCustomCfg = { seed, cfgKey: JSON.stringify(cfg) };
    runAsyncLevelGeneration({ floor: 1, seed, customCfg: cfg }, (lvl) => loadLevelObject(lvl));
  }

  // ==================== PURE-PIXEL WORLD-STATE STRIP (ZERO TEXT HINTS!) ====================
  function renderWorldStateBar() {
    if (!currentLevel || !state || (mode === 'workshop' && wsEditing)) {
      els.worldStateBar.classList.add('hidden');
      return;
    }
    const isLight = save.theme === 'light';
    const bgHex = isLight ? '#e4dac3' : '#1d2738';
    const groups = [];

    if (currentLevel.hasParity) {
      const sp = state.parity === 0 ? 'solar_closed' : 'lunar_closed';
      groups.push(`<span class="ws-group"><img class="px-icon" width="16" height="16" alt="" src="${renderer.getSpriteIconDataUrl(sp, bgHex)}" /></span>`);
    }
    if (currentLevel.mechanics && currentLevel.mechanics.includes('phase')) {
      const sp = state.phase === 1 ? 'phase_a_closed' : 'phase_b_closed';
      groups.push(`<span class="ws-group"><img class="px-icon" width="16" height="16" alt="" src="${renderer.getSpriteIconDataUrl(sp, bgHex)}" /></span>`);
    }
    if (state.flame) {
      groups.push(`<span class="ws-group"><img class="px-icon" width="15" height="15" alt="" src="${renderer.getSpriteIconDataUrl('explorer_flame_0', bgHex)}" /></span>`);
    }
    if (currentLevel.initEcho >= 0) {
      groups.push(`<span class="ws-group"><img class="px-icon" width="15" height="15" alt="" src="${renderer.getSpriteIconDataUrl('echo_0', bgHex)}" /></span>`);
    }
    if (currentLevel.torches && currentLevel.torches.length > 0) {
      let lit = 0;
      for (let i = 0; i < currentLevel.torches.length; i++) if (state.torchMask & (1 << i)) lit++;
      let icons = '';
      for (let i = 0; i < currentLevel.torches.length; i++) {
        const sp = i < lit ? 'torch_lit_0' : 'torch_unlit';
        icons += `<img class="px-icon" width="14" height="14" alt="" src="${renderer.getSpriteIconDataUrl(sp, bgHex)}" />`;
      }
      groups.push(`<span class="ws-group">${icons}</span>`);
    }
    if (currentLevel.plates && currentLevel.plates.length > 0) {
      const cov = currentLevel.plates.filter((pl) => state.blocks.includes(pl) || state.echo === pl).length;
      let icons = '';
      for (let i = 0; i < currentLevel.plates.length; i++) {
        const sp = i < cov ? 'plate_down' : 'plate_up';
        icons += `<img class="px-icon" width="14" height="14" alt="" src="${renderer.getSpriteIconDataUrl(sp, bgHex)}" />`;
      }
      groups.push(`<span class="ws-group">${icons}</span>`);
    }
    if (currentLevel.relicTile >= 0) {
      const url = renderer.getSpriteIconDataUrl('relic_0', bgHex, !state.relic);
      groups.push(`<span class="ws-group"><img class="px-icon" width="15" height="15" alt="" src="${url}" /></span>`);
    }

    if (!groups.length) {
      els.worldStateBar.classList.add('hidden');
      els.worldStateBar.innerHTML = '';
    } else {
      els.worldStateBar.classList.remove('hidden');
      els.worldStateBar.innerHTML = groups.join('');
    }
  }

  // ==================== HUD UPDATE ====================
  function updateHud() {
    if (!currentLevel || !state) return;
    const tier = currentLevel.tier || Engine.getDifficultyTier(currentLevel.floor || 1);
    els.tierBadge.textContent = tier.rank;
    els.tierBadge.style.color = tier.color;

    if (mode === 'endless') els.floorBadge.textContent = `第 ${currentLevel.floor} 层`;
    else if (mode === 'blitz') els.floorBadge.textContent = `连破 ${blitz.streak} 关`;
    else if (mode === 'ironman') els.floorBadge.textContent = `深渊第 ${ironman.floor} 层`;
    else if (mode === 'daily') els.floorBadge.textContent = `今日试炼 ${activeDailySlot + 1} / 3`;
    else if (mode === 'custom') els.floorBadge.textContent = '自由定制';
    else els.floorBadge.textContent = wsEditing ? '工坊绘制' : '工坊试玩';

    els.starCountText.textContent = String(totalStarsEarned());
    els.floorName.textContent = currentLevel.title;
    els.stepReadout.textContent = `步数 ${history.length}`;

    renderWorldStateBar();

    els.blitzTimerPill.classList.toggle('hidden', mode !== 'blitz');
    els.ironmanLeftPill.classList.toggle('hidden', mode !== 'ironman');
    const isWsEdit = mode === 'workshop' && wsEditing;
    if (mode === 'ironman') {
      const canRewind = ironman.undoTokens > 0 && history.length > 0 && !won && !runOver;
      els.btnUndo.disabled = !canRewind;
      const undoSpan = els.btnUndo.querySelector('span');
      if (undoSpan) undoSpan.textContent = ironman.undoTokens > 0 ? `怀表撤回 (${ironman.undoTokens})` : '撤回 (Z)';
      els.btnReset.disabled = true;
      const showWait = ironman.waitLeft > 0 && !won && !runOver;
      els.btnWaitTurn.classList.toggle('hidden', !showWait);
      if (showWait) els.btnWaitTurn.textContent = `调拍 (${ironman.waitLeft}) [Space]`;
    } else {
      els.btnUndo.disabled = isWsEdit;
      const undoSpan = els.btnUndo.querySelector('span');
      if (undoSpan) undoSpan.textContent = '撤回 (Z)';
      els.btnReset.disabled = isWsEdit;
      els.btnWaitTurn.classList.add('hidden');
    }
    if (els.btnHint) els.btnHint.disabled = (mode === 'ironman') || isWsEdit || won || runOver;

    if (mode === 'blitz') {
      updateBlitzHud();
    } else if (mode === 'ironman') {
      const left = Math.max(0, ironman.stepBudget - history.length);
      els.ironmanLeftPill.textContent = `剩余 ${left} 步`;
      els.ironmanFloorVal.textContent = `第 ${ironman.floor} 层`;
      els.ironmanBudgetVal.textContent = `${left} 步`;
      els.ironmanBestReadout.textContent = `纪录 ${save.ironmanBest || 0} 层`;
      renderIronmanBlessings();
    }

    const isLight = save.theme === 'light';
    const keyDefs = [
      { bit: 1, sprite: 'key_0', name: '金钥匙', color: isLight ? '#b45309' : '#f5b951', bg: isLight ? '#f5e3be' : '#2d2416' },
      { bit: 2, sprite: 'key_1', name: '青钥匙', color: isLight ? '#0f766e' : '#2dd4bf', bg: isLight ? '#cdebe6' : '#132a2c' },
      { bit: 4, sprite: 'key_2', name: '绯钥匙', color: isLight ? '#be123c' : '#f45b69', bg: isLight ? '#f7d4d8' : '#2e1620' }
    ];
    let keyHtml = '';
    for (const k of keyDefs) {
      if ((state.keys & k.bit) !== 0) {
        const iconUrl = renderer.getSpriteIconDataUrl(k.sprite, k.bg);
        keyHtml += `<span class="key-chip" style="color:${k.color};background:${k.bg}"><img class="px-icon" width="16" height="16" alt="" src="${iconUrl}" /><span>${k.name}</span></span>`;
      }
    }
    els.inventoryCard.classList.toggle('hidden', !keyHtml);
    els.keySlots.innerHTML = keyHtml;
  }

  function countOpenWalkNeighbors(lvl, idx) {
    const w = lvl.w, h = lvl.h;
    const x = idx % w, y = (idx - x) / w;
    let open = 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + Engine.DX[d], ny = y + Engine.DY[d];
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      if (lvl.grid[ny * w + nx] !== T.WALL) open++;
    }
    return open;
  }

  // Explored safe-corridor click-to-walk (NEVER crosses unexplored fog or active mechanics!)
  function findSafeExploredPath(targetIdx) {
    if (!currentLevel || !state || targetIdx === state.p) return null;
    if (state.echo >= 0) return null; // Disable auto-walk on Echo Twin floors for precision
    const w = currentLevel.w, h = currentLevel.h, grid = currentLevel.grid;
    const isVisibleOrExplored = (idx) => !renderer.fogEnabled || renderer.exploredFog.has(idx) || renderer.isTileLitNow(idx);
    if (!isVisibleOrExplored(targetIdx)) return null;
    const isSafeStep = (idx) => {
      if (!isVisibleOrExplored(idx)) return false;
      if (state.blocks.includes(idx)) return false;
      const t = grid[idx];
      return t === T.FLOOR || t === T.START;
    };
    if (!isSafeStep(targetIdx)) return null;

    const prev = new Int32Array(w * h).fill(-1);
    const prevDir = new Int8Array(w * h).fill(-1);
    const q = [state.p];
    prev[state.p] = state.p;
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      if (cur === targetIdx) break;
      const cx = cur % w, cy = (cur - cx) / w;
      for (let d = 0; d < 4; d++) {
        const nx = cx + Engine.DX[d], ny = cy + Engine.DY[d];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const ni = ny * w + nx;
        if (prev[ni] !== -1 || !isSafeStep(ni)) continue;
        prev[ni] = cur;
        prevDir[ni] = d;
        q.push(ni);
      }
    }
    if (prev[targetIdx] === -1) return null;
    const dirs = [];
    let cur = targetIdx;
    while (cur !== state.p) {
      dirs.push(prevDir[cur]);
      cur = prev[cur];
    }
    dirs.reverse();
    return dirs;
  }

  function startAutoWalk(dirs) {
    cancelAutoWalk();
    if (!dirs || !dirs.length) return;
    let idx = 0;
    const stepNext = () => {
      if (idx >= dirs.length || screen !== 'game' || isPaused || won || runOver || isGenerating || isReplaying) {
        autoWalkTimer = null;
        return;
      }
      const ok = attemptMove(dirs[idx++], false);
      if (!ok || idx >= dirs.length || won || runOver) {
        autoWalkTimer = null;
        return;
      }
      autoWalkTimer = setTimeout(stepNext, 55);
    };
    stepNext();
  }

  function playMoveSfx(events) {
    let playedSpecial = false;
    let sawEcho = false;
    for (const ev of events) {
      if (ev.type === 'win') { Audio.win(); playedSpecial = true; }
      else if (ev.type === 'relic') { Audio.relic(); playedSpecial = true; }
      else if (ev.type === 'bridge_fill') { Audio.bridgeFill(); playedSpecial = true; }
      else if (ev.type === 'melt_ice') { Audio.meltIce(); playedSpecial = true; }
      else if (ev.type === 'key') { Audio.key(); playedSpecial = true; }
      else if (ev.type === 'switch') { Audio.phaseSwitch(ev.phase); playedSpecial = true; }
      else if (ev.type === 'portal') { Audio.portal(); playedSpecial = true; }
      else if (ev.type === 'spring') { Audio.spring(); playedSpecial = true; }
      else if (ev.type === 'torch' || ev.type === 'flame_charge') { Audio.torch(); playedSpecial = true; }
      else if (ev.type === 'lantern' || ev.type === 'feather_save') { Audio.lantern(); playedSpecial = true; }
      else if (ev.type === 'crumble') { Audio.crumble(); playedSpecial = true; }
      else if (ev.type === 'plate_seat' || ev.type === 'plates_open') { Audio.plateSeat(); playedSpecial = true; }
      else if (ev.type === 'push') { Audio.push(); playedSpecial = true; }
      else if (ev.type === 'ice') { Audio.ice(); playedSpecial = true; }
      else if (ev.type === 'wait') { Audio.phaseSwitch(state.parity); playedSpecial = true; }
      else if (ev.type === 'echo_move') { sawEcho = true; }
    }
    if (!playedSpecial) {
      if (sawEcho) Audio.echoStep();
      else Audio.step();
    }
  }

  function attemptMove(dir, isKeyRepeat) {
    if (screen !== 'game' || isPaused || isGenerating || isReplaying || !currentLevel || !state || won || runOver) return false;
    if (mode === 'workshop' && wsEditing) return false;
    if (dir === -1 && !(mode === 'ironman' && ironman.waitLeft > 0)) return false;
    if (isKeyRepeat && lastMovePauseRepeat) return false;

    const moveOpts = (mode === 'ironman' && ironman.featherLeft > 0) ? { keepCrumble: true } : null;
    const res = Engine.stepState(currentLevel, state, dir, true, moveOpts);
    if (!res) {
      lastMovePauseRepeat = true;
      if (isKeyRepeat) return false;
      Audio.bump();
      if (dir >= 0) renderer.triggerBump(dir);
      return false;
    }

    history.push({
      state,
      featherLeft: ironman.featherLeft,
      waitLeft: ironman.waitLeft,
      trailLen: playerTrail.length
    });
    moveDirs.push(dir);
    clearHintUi();
    state = res.state;
    if (res.playerPath && res.playerPath.length > 1) {
      for (let i = 1; i < res.playerPath.length; i++) playerTrail.push(res.playerPath[i]);
    } else if (playerTrail[playerTrail.length - 1] !== state.p) {
      playerTrail.push(state.p);
    }

    if (mode === 'ironman') {
      for (const ev of res.events) {
        if (ev.type === 'feather_save') ironman.featherLeft = Math.max(0, ironman.featherLeft - 1);
        else if (ev.type === 'wait') ironman.waitLeft = Math.max(0, ironman.waitLeft - 1);
      }
    }

    renderer.updateState(state, res);
    updateHud();

    const deg = countOpenWalkNeighbors(currentLevel, state.p);
    const landT = currentLevel.grid[state.p];
    lastMovePauseRepeat = dir === -1 || res.events.length > 0 || res.slid || res.jumped || deg >= 3 || (landT !== T.FLOOR && landT !== T.START);

    playMoveSfx(res.events);

    if (state.p === currentLevel.exit) {
      onVictory();
    } else if (mode === 'ironman') {
      if (history.length >= ironman.stepBudget) onIronmanFailed('步数耗尽 · 远征止步');
      else if (!hasAnyLegalMove(currentLevel, state)) onIronmanFailed('陷入绝境 · 远征止步');
    }
    return true;
  }

  function replayLastSolution() {
    if (!currentLevel || !winInitialState || !lastWinDirs.length) return;
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    els.winOverlay.classList.remove('show');
    isReplaying = true;
    won = false;
    let rState = cloneState(winInitialState);
    let rFeather = (mode === 'ironman' && ironman.blessings.includes('feather')) ? 1 : 0;
    renderer.setLevel(currentLevel, rState, { preserveFog: true });

    let idx = 0;
    const stepReplay = () => {
      if (!isReplaying || screen !== 'game') return;
      if (idx >= lastWinDirs.length) {
        isReplaying = false;
        won = true;
        replayTimer = setTimeout(() => {
          replayTimer = null;
          if (screen === 'game' && won) els.winOverlay.classList.add('show');
        }, 320);
        return;
      }
      const d = lastWinDirs[idx++];
      const opts = rFeather > 0 ? { keepCrumble: true } : null;
      const res = Engine.stepState(currentLevel, rState, d, true, opts);
      if (!res) {
        isReplaying = false;
        won = true;
        els.winOverlay.classList.add('show');
        return;
      }
      rState = res.state;
      for (const ev of res.events) if (ev.type === 'feather_save') rFeather = Math.max(0, rFeather - 1);
      renderer.updateState(rState, res);
      playMoveSfx(res.events);
      replayTimer = setTimeout(stepReplay, 135);
    };
    replayTimer = setTimeout(stepReplay, 160);
  }

  function onVictory() {
    cancelAutoWalk();
    cancelReplay();
    clearHintUi();
    won = true;
    const steps = history.length;
    const par = currentLevel.parSteps;
    const stars = Engine.computeStars(steps, par);
    const isFlawless = !usedAssistThisFloor;
    const gotRelic = currentLevel.relicTile >= 0 && state.relic === 1;
    lastWinDirs = moveDirs.slice();

    save.totalClears = (save.totalClears || 0) + 1;
    if (isFlawless) save.flawlessCount = (save.flawlessCount || 0) + 1;
    if (currentLevel.initEcho >= 0) save.echoClears = (save.echoClears || 0) + 1;

    if (mode === 'blitz') {
      blitz.streak += 1;
      blitz.totalSteps += steps;
      const baseBonus = blitz.streak <= 3 ? 12 : blitz.streak <= 7 ? 15 : 18;
      const elapsedSec = (performance.now() - blitz.stageStartTs) / 1000;
      const swift = blitz.stageClean && elapsedSec <= 12;
      const totalBonus = baseBonus + (swift ? 4 : 0);
      blitz.timeLeft += totalBonus;
      if (blitz.streak > (save.blitzBest || 0)) save.blitzBest = blitz.streak;
      writeSave(save);
      evaluateBadges();
      Audio.timeBonus(blitz.streak);
      updateHud();
      els.blitzBonusPill.textContent = swift ? `+${totalBonus}秒 · 疾行` : `+${totalBonus}秒`;
      els.blitzBonusPill.classList.remove('hidden');
      if (blitz.bonusTimeout) clearTimeout(blitz.bonusTimeout);
      blitz.bonusTimeout = setTimeout(() => { els.blitzBonusPill.classList.add('hidden'); }, 1400);
      if (blitz.advanceTimeout) clearTimeout(blitz.advanceTimeout);
      blitz.advanceTimeout = setTimeout(() => {
        if (screen === 'game' && mode === 'blitz' && !runOver) loadNextBlitzStage();
      }, 280);
      return;
    }

    let isNewRecord = false;
    els.btnReplayFloor.classList.toggle('hidden', mode === 'ironman');
    els.btnReplaySolution.classList.toggle('hidden', lastWinDirs.length === 0);

    if (mode === 'endless') {
      const key = `${save.seed}:${currentLevel.floor}`;
      const prevBest = save.bestSteps[key];
      if (prevBest === undefined || steps < prevBest) {
        if (prevBest !== undefined) isNewRecord = true;
        save.bestSteps[key] = steps;
      }
      save.stars[key] = Math.max(save.stars[key] || 0, stars);
      if (gotRelic) {
        if (!save.relics) save.relics = {};
        save.relics[key] = true;
      }
      if (currentLevel.isVault) {
        if (!save.vaultClears) save.vaultClears = {};
        save.vaultClears[currentLevel.archetype || String(currentLevel.floor)] = true;
      }
      if (currentLevel.floor === 60 || currentLevel.archetype === 'vault_grand_finale') {
        save.clearedFinale60 = true;
      }
      if (currentLevel.floor > (save.highestCleared || 0)) save.highestCleared = currentLevel.floor;
      writeSave(save);
      els.highestReadout.textContent = `最高第 ${save.highestCleared} 层`;
      els.btnNextFloor.textContent = `第 ${currentLevel.floor + 1} 层 →`;
      els.winTitle.textContent = '抵达出口';
    } else if (mode === 'ironman') {
      ironman.cleared += 1;
      ironman.totalSteps += steps;
      if (gotRelic) {
        if (!save.relics) save.relics = {};
        save.relics[`ironman:${ironman.seed}:${ironman.floor}`] = true;
      }
      if (ironman.cleared > (save.ironmanBest || 0)) save.ironmanBest = ironman.cleared;
      writeSave(save);
      ironman.pendingBlessing = (ironman.cleared % 2 === 0);
      els.btnNextFloor.textContent = ironman.pendingBlessing ? '领取圣殿祝福 →' : `深入第 ${ironman.floor + 1} 层 →`;
      els.winTitle.textContent = `深渊第 ${ironman.floor} 层突破`;
    } else if (mode === 'daily') {
      if (!save.daily) save.daily = {};
      if (!save.daily[dailyDate]) save.daily[dailyDate] = {};
      const prev = save.daily[dailyDate][activeDailySlot];
      if (prev && steps < prev.steps) isNewRecord = true;
      save.daily[dailyDate][activeDailySlot] = {
        stars: Math.max(prev ? prev.stars : 0, stars),
        steps: prev ? Math.min(prev.steps, steps) : steps
      };
      if (gotRelic) {
        if (!save.relics) save.relics = {};
        save.relics[`daily:${dailyDate}:${activeDailySlot}`] = true;
      }
      writeSave(save);
      renderDailyPanel();
      els.btnNextFloor.textContent = activeDailySlot < 2 ? '下一座试炼 →' : '复制战绩';
      els.winTitle.textContent = '试炼达成';
    } else if (mode === 'custom') {
      if (gotRelic) {
        if (!save.relics) save.relics = {};
        save.relics[`custom:${currentLevel.seed}`] = true;
      }
      writeSave(save);
      els.btnNextFloor.textContent = '下一座迷宫 →';
      els.winTitle.textContent = '抵达出口';
    } else {
      writeSave(save);
      els.btnNextFloor.textContent = '返回绘制';
      els.winTitle.textContent = '试玩通关';
    }

    evaluateBadges();

    const stamps = [];
    if (gotRelic) {
      const relicBg = save.theme === 'light' ? '#eeddb8' : '#2b2213';
      stamps.push(`<span class="win-stamp win-stamp-relic"><img class="px-icon" width="12" height="12" alt="" src="${renderer.getSpriteIconDataUrl('relic_0', relicBg)}" />鎏金冠星</span>`);
    }
    if (isNewRecord) stamps.push('<span class="win-stamp win-stamp-gold">新纪录</span>');
    if (isFlawless && mode !== 'workshop') stamps.push('<span class="win-stamp">无瑕破局</span>');
    els.winStamps.innerHTML = stamps.join('');
    els.winStamps.classList.toggle('hidden', stamps.length === 0);

    els.winStars.innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'star-on' : 'star-off'}">${STAR_SVG}</span>`).join('');
    els.winSteps.textContent = `本次 ${steps} 步`;

    // V9.0 Victory Golden Trail Pulse before presenting victory card
    renderer.triggerWinTrail(playerTrail);
    clearWinDelay();
    winDelayTimer = setTimeout(() => {
      winDelayTimer = null;
      if (screen === 'game' && won && !isReplaying) els.winOverlay.classList.add('show');
    }, 420);
    updateHud();
  }

  function undoMove() {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    clearHintUi();
    if (screen !== 'game' || isPaused || isGenerating || runOver || !currentLevel || !history.length) return;
    if (mode === 'workshop' && wsEditing) return;
    if (mode === 'ironman') {
      if (won || ironman.undoTokens <= 0) return;
      ironman.undoTokens -= 1;
    }
    usedAssistThisFloor = true;
    if (mode === 'blitz') blitz.stageClean = false;
    const prev = history.pop();
    moveDirs.pop();
    state = prev.state;
    if (mode === 'ironman') {
      ironman.featherLeft = prev.featherLeft;
      ironman.waitLeft = prev.waitLeft;
    }
    if (typeof prev.trailLen === 'number') playerTrail.length = prev.trailLen;
    won = false;
    els.winOverlay.classList.remove('show');
    renderer.updateState(state, null);
    Audio.undo();
    updateHud();
  }

  function resetLevel() {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    clearHintUi();
    if (screen !== 'game' || isPaused || isGenerating || runOver || !currentLevel) return;
    if (mode === 'ironman' || (mode === 'workshop' && wsEditing)) return;
    usedAssistThisFloor = true;
    if (mode === 'blitz') blitz.stageClean = false;
    won = false;
    lastMovePauseRepeat = false;
    els.winOverlay.classList.remove('show');
    state = Engine.initialState(currentLevel);
    history = [];
    moveDirs = [];
    playerTrail = [state.p];
    winInitialState = cloneState(state);
    renderer.setLevel(currentLevel, state, { preserveFog: true });
    Audio.undo();
    updateHud();
  }

  function copyDailySummary() {
    const rec = (save.daily && save.daily[dailyDate]) || {};
    const lines = [`无尽迷塔 · 每日圣殿 ${dailyDate}`];
    let total = 0;
    for (const p of dailyPlans) {
      const r = rec[p.slot];
      if (r) { total += r.stars; lines.push(`${p.label}「${p.title}」 ${r.stars}/3星 · ${r.steps}步`); }
      else lines.push(`${p.label}「${p.title}」 0/3星`);
    }
    lines.push(`总计：${total} / 9 星`);
    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => { els.dailyShareStatus.textContent = '已复制到剪贴板'; })
        .catch(() => { els.dailyShareStatus.textContent = text; });
    } else els.dailyShareStatus.textContent = text;
  }

  // ==================== MODE 6: WORKSHOP ====================
  function initWorkshopBlank(size) {
    wsW = size; wsH = size; wsGrid = new Uint8Array(size * size);
    for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) wsGrid[y * size + x] = T.FLOOR;
    wsGrid[size + 1] = T.START;
    wsGrid[(size - 2) * size + (size - 2)] = T.EXIT;
    wsBlocks = [];
    syncWorkshopPreview();
  }

  function initWorkshopFromRandom() {
    const size = parseInt(els.wsSize.value, 10) || 11;
    const lvl = Engine.generateLevel({
      floor: 1, seed: randomSeedString(),
      customCfg: { size, keys: 1, phase: true, spring: true, crumble: 3 }
    });
    wsW = lvl.w; wsH = lvl.h; wsGrid = new Uint8Array(lvl.grid); wsBlocks = lvl.initBlocks.slice();
    syncWorkshopPreview();
    els.wsStatus.textContent = '已生成底图';
  }

  function syncWorkshopPreview() {
    clearHintUi();
    const customTitle = (els.wsTitleInput && els.wsTitleInput.value.trim()) || '自建迷宫';
    const meta = Engine.buildLevelMeta({ w: wsW, h: wsH, grid: new Uint8Array(wsGrid), initBlocks: wsBlocks.slice(), baseDist: 1 });
    currentLevel = Object.assign(meta, {
      floor: 0, seed: 'WORKSHOP', archetype: 'workshop', title: customTitle,
      subtitle: '', tip: '', tier: Engine.DIFFICULTY_TIERS[2], fogRadius: 3.4, parSteps: -1, solutionDirs: []
    });
    state = Engine.initialState(currentLevel);
    history = []; moveDirs = []; playerTrail = [state.p]; won = false; runOver = false;
    renderer.workshopMode = wsEditing;
    syncFogEffective();
    renderer.setLevel(currentLevel, state);
    updateHud();
  }

  function paintWorkshopTile(idx) {
    if (!wsEditing || idx < 0 || idx >= wsW * wsH) return;
    const x = idx % wsW, y = (idx - x) / wsW;
    if (x === 0 || y === 0 || x === wsW - 1 || y === wsH - 1) return;
    const td = WS_TOOLS.find((t) => t.id === wsTool);
    if (!td) return;
    if (td.id === 'BLOCK') {
      const ex = wsBlocks.indexOf(idx);
      if (ex !== -1) wsBlocks.splice(ex, 1);
      else if (wsBlocks.length < 2) { if (wsGrid[idx] === T.WALL) wsGrid[idx] = T.FLOOR; wsBlocks.push(idx); }
      else els.wsStatus.textContent = '木箱上限 2 个';
      syncWorkshopPreview();
      return;
    }
    const bIdx = wsBlocks.indexOf(idx);
    if (bIdx !== -1 && (td.tile === T.WALL || td.tile === T.START || td.tile === T.EXIT || td.tile === T.ECHO_START)) wsBlocks.splice(bIdx, 1);
    if (td.tile === T.START || td.tile === T.EXIT || td.tile === T.ECHO_START || td.tile === T.RELIC) {
      for (let i = 0; i < wsGrid.length; i++) if (wsGrid[i] === td.tile) wsGrid[i] = T.FLOOR;
    }
    if (td.tile === T.PORTAL_A || td.tile === T.PORTAL_B) {
      const ex = []; for (let i = 0; i < wsGrid.length; i++) if (wsGrid[i] === td.tile) ex.push(i);
      if (ex.length >= 2 && !ex.includes(idx)) wsGrid[ex[0]] = T.FLOOR;
    }
    if (td.tile === T.CRUMBLE) {
      const ex = []; for (let i = 0; i < wsGrid.length; i++) if (wsGrid[i] === T.CRUMBLE) ex.push(i);
      if (ex.length >= 6 && !ex.includes(idx)) { els.wsStatus.textContent = '裂木桥上限 6 块'; return; }
    }
    if (td.tile === T.TORCH) {
      const ex = []; for (let i = 0; i < wsGrid.length; i++) if (wsGrid[i] === T.TORCH) ex.push(i);
      if (ex.length >= 3 && !ex.includes(idx)) { els.wsStatus.textContent = '青铜火盆上限 3 座'; return; }
    }
    wsGrid[idx] = td.tile;
    syncWorkshopPreview();
  }

  function verifyWorkshop() {
    const meta = Engine.buildLevelMeta({ w: wsW, h: wsH, grid: new Uint8Array(wsGrid), initBlocks: wsBlocks.slice(), baseDist: 1 });
    if (meta.start < 0 || meta.exit < 0) { els.wsStatus.textContent = '缺少起点或出口'; return null; }
    const res = Engine.solveFrom(meta, Engine.initialState(meta), 90000);
    if (res.solvable) {
      els.wsStatus.textContent = '可通达';
      currentLevel.parSteps = res.optimalSteps;
      unlockBadge('architect');
      updateHud();
      return { meta, res };
    }
    els.wsStatus.textContent = '无法通达';
    return null;
  }

  function tryLaunchChallengeFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#play=')) return false;
    let code = '';
    try { code = decodeURIComponent(hash.slice(6)); } catch (_) { return false; }
    const dec = Engine.decodeCustomLevel(code);
    if (!dec) return false;
    wsW = dec.w; wsH = dec.h; wsGrid = new Uint8Array(dec.grid); wsBlocks = dec.initBlocks.slice();
    els.wsSize.value = String(wsW);
    els.wsTitleInput.value = dec.title || '';
    diorama.stop();
    screen = 'game';
    mode = 'workshop';
    wsEditing = false;
    els.screenTitle.classList.add('hidden');
    els.screenGame.classList.remove('hidden');
    els.tabEndless.classList.remove('active');
    els.tabBlitz.classList.remove('active');
    els.tabIronman.classList.remove('active');
    els.tabDaily.classList.remove('active');
    els.tabCustom.classList.remove('active');
    els.tabWorkshop.classList.add('active');
    els.panelEndless.classList.add('hidden');
    els.panelBlitz.classList.add('hidden');
    els.panelIronman.classList.add('hidden');
    els.panelDaily.classList.add('hidden');
    els.panelCustom.classList.add('hidden');
    els.panelWorkshop.classList.remove('hidden');
    els.btnWsPlay.classList.add('hidden');
    els.btnWsEdit.classList.remove('hidden');
    renderer.start();
    loadLevelObject(dec);
    els.wsStatus.textContent = `挑战关卡「${dec.title}」`;
    requestAnimationFrame(() => renderer.resize());
    return true;
  }

  function buildStaticGrids() {
    els.tierGrid.innerHTML = Engine.DIFFICULTY_TIERS.map((t) =>
      `<button type="button" class="tier-btn" data-tier-id="${t.id}" data-tier-floor="${t.minFloor}">${t.rank}<span class="tier-sub">第${t.minFloor}层起</span></button>`
    ).join('');
    els.tierGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tier-floor]');
      if (!btn) return;
      startEndlessFloor(parseInt(btn.dataset.tierFloor, 10));
    });

    els.dailySlotList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-daily-slot]');
      if (!btn) return;
      startDailySlot(parseInt(btn.dataset.dailySlot, 10));
    });

    els.custPresetGrid.innerHTML = CUSTOM_PRESETS.map((p, i) =>
      `<button type="button" class="tier-btn" data-preset="${i}">${p.label}</button>`
    ).join('');
    els.custPresetGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const p = CUSTOM_PRESETS[parseInt(btn.dataset.preset, 10)];
      activeCustomTierIndex = p.tierIndex;
      els.custSize.value = String(p.size);
      els.custKeys.value = String(p.keys);
      els.custBlocks.value = String(p.blocks);
      els.custTorches.value = String(p.torches);
      els.custCrumble.value = String(p.crumble);
      els.custPhase.checked = p.phase;
      els.custOneway.checked = p.oneway;
      els.custPortals.checked = p.portals;
      els.custSpring.checked = p.spring;
      els.custIce.checked = p.ice;
      els.custParity.checked = p.parity;
      if (els.custEcho) els.custEcho.checked = !!p.echo;
      els.custSeed.value = randomSeedString();
      generateCustomPuzzle();
    });

    els.wsPalette.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (!btn) return;
      wsTool = btn.dataset.tool;
      els.wsPalette.querySelectorAll('.pal-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === wsTool));
    });

    els.modeCardGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-launch-mode]');
      if (!card) return;
      enterGameMode(card.dataset.launchMode);
    });

    els.blessingGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-blessing-id]');
      if (!card) return;
      applyIronmanBlessing(card.dataset.blessingId);
    });

    const onAtlasPick = (e) => {
      const cell = e.target.closest('[data-atlas-floor]');
      if (!cell) return;
      const f = parseInt(cell.dataset.atlasFloor, 10);
      els.atlasModal.classList.add('hidden');
      save.floor = f;
      writeSave(save);
      if (screen !== 'game') enterGameMode('endless');
      else if (mode !== 'endless') switchMode('endless');
      else startEndlessFloor(f);
    };
    els.atlasPrologueGrid.addEventListener('click', onAtlasPick);
    els.atlasDeepGrid.addEventListener('click', onAtlasPick);
  }

  function switchMode(newMode) {
    cancelAutoWalk();
    cancelReplay();
    clearWinDelay();
    clearHintUi();
    stopBlitzTimer();
    clearBlitzTimers();
    genTicket++;
    isGenerating = false;
    isPaused = false;
    runOver = false;
    won = false;
    mode = newMode;
    els.pauseOverlay.classList.remove('show');
    els.runOverOverlay.classList.remove('show');
    els.winOverlay.classList.remove('show');
    els.blessingModal.classList.add('hidden');

    els.tabEndless.classList.toggle('active', mode === 'endless');
    els.tabBlitz.classList.toggle('active', mode === 'blitz');
    els.tabIronman.classList.toggle('active', mode === 'ironman');
    els.tabDaily.classList.toggle('active', mode === 'daily');
    els.tabCustom.classList.toggle('active', mode === 'custom');
    els.tabWorkshop.classList.toggle('active', mode === 'workshop');

    els.panelEndless.classList.toggle('hidden', mode !== 'endless');
    els.panelBlitz.classList.toggle('hidden', mode !== 'blitz');
    els.panelIronman.classList.toggle('hidden', mode !== 'ironman');
    els.panelDaily.classList.toggle('hidden', mode !== 'daily');
    els.panelCustom.classList.toggle('hidden', mode !== 'custom');
    els.panelWorkshop.classList.toggle('hidden', mode !== 'workshop');

    syncFogEffective();

    if (mode === 'endless') startEndlessFloor(save.floor);
    else if (mode === 'blitz') startBlitzRun();
    else if (mode === 'ironman') startIronmanRun();
    else if (mode === 'daily') startDailySlot(activeDailySlot);
    else if (mode === 'custom') {
      if (!els.custSeed.value) els.custSeed.value = randomSeedString();
      generateCustomPuzzle();
    } else {
      wsEditing = true;
      els.btnWsEdit.classList.add('hidden');
      els.btnWsPlay.classList.remove('hidden');
      if (!wsGrid) initWorkshopFromRandom();
      else syncWorkshopPreview();
    }
  }

  // ==================== INPUT LISTENERS ====================
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.atlasModal.classList.contains('hidden')) { e.preventDefault(); els.atlasModal.classList.add('hidden'); return; }
      if (!els.badgesModal.classList.contains('hidden')) { e.preventDefault(); els.badgesModal.classList.add('hidden'); return; }
      if (!els.controlsModal.classList.contains('hidden')) { e.preventDefault(); showControlsModal(false); return; }
      if (isReplaying) { e.preventDefault(); cancelReplay(); won = true; els.winOverlay.classList.add('show'); return; }
      if (!els.blessingModal.classList.contains('hidden')) return;
      if (screen === 'game' && !runOver && !won) { e.preventDefault(); setPaused(!isPaused); return; }
    }
    if (screen !== 'game') return;
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (!els.blessingModal.classList.contains('hidden')) return;
    const k = e.key.toLowerCase();
    if (!e.repeat) lastMovePauseRepeat = false;
    if (won && (k === 'enter' || k === ' ')) { e.preventDefault(); els.btnNextFloor.click(); return; }
    if (runOver && (k === 'enter' || k === ' ')) { e.preventDefault(); els.btnRunRetry.click(); return; }
    if (isPaused || isReplaying) return;
    if (k === 'arrowup' || k === 'w') { e.preventDefault(); cancelAutoWalk(); attemptMove(0, e.repeat); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); cancelAutoWalk(); attemptMove(1, e.repeat); }
    else if (k === 'arrowdown' || k === 's') { e.preventDefault(); cancelAutoWalk(); attemptMove(2, e.repeat); }
    else if (k === 'arrowleft' || k === 'a') { e.preventDefault(); cancelAutoWalk(); attemptMove(3, e.repeat); }
    else if (k === ' ' && mode === 'ironman' && ironman.waitLeft > 0) { e.preventDefault(); attemptMove(-1, false); }
    else if (k === 'z' || k === 'backspace') { e.preventDefault(); undoMove(); }
    else if (k === 'r') { e.preventDefault(); resetLevel(); }
    else if (k === 'h') { e.preventDefault(); requestHint(); }
    else if (k === 'f' && mode !== 'ironman') { e.preventDefault(); els.btnFog.click(); }
  });
  window.addEventListener('keyup', () => { lastMovePauseRepeat = false; });

  let pointerDownPos = null;
  els.canvas.addEventListener('pointerdown', (e) => {
    cancelAutoWalk();
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
    Audio.unlock();
    const idx = renderer.pixelToTile(e.clientX, e.clientY);
    if (mode === 'workshop' && wsEditing) { wsPainting = true; paintWorkshopTile(idx); return; }
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  els.canvas.addEventListener('pointermove', (e) => {
    if (mode === 'workshop' && wsEditing && wsPainting) paintWorkshopTile(renderer.pixelToTile(e.clientX, e.clientY));
  });

  window.addEventListener('pointerup', (e) => {
    wsPainting = false;
    if (!pointerDownPos || !currentLevel || !state) return;
    const dx = e.clientX - pointerDownPos.x, dy = e.clientY - pointerDownPos.y;
    pointerDownPos = null;
    if (Math.hypot(dx, dy) > 22) {
      attemptMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), false);
      return;
    }
    const tIdx = renderer.pixelToTile(e.clientX, e.clientY);
    if (tIdx < 0) return;
    const px = state.p % currentLevel.w, py = (state.p - px) / currentLevel.w;
    const tx = tIdx % currentLevel.w, ty = (tIdx - tx) / currentLevel.w;
    const gx = tx - px, gy = ty - py;
    if (Math.abs(gx) + Math.abs(gy) === 1) {
      attemptMove(gy === -1 ? 0 : gx === 1 ? 1 : gy === 1 ? 2 : 3, false);
    } else if (Math.abs(gx) + Math.abs(gy) > 1) {
      const safeDirs = findSafeExploredPath(tIdx);
      if (safeDirs) startAutoWalk(safeDirs);
    }
  });

  // Title & Modal Buttons
  els.btnStartCampaign.addEventListener('click', () => enterGameMode('endless'));
  els.btnQuickBlitz.addEventListener('click', () => enterGameMode('blitz'));
  els.btnQuickIronman.addEventListener('click', () => enterGameMode('ironman'));
  els.titleBtnAtlas.addEventListener('click', () => { Audio.uiClick(); openAtlasModal(); });
  els.btnOpenAtlas.addEventListener('click', () => { Audio.uiClick(); openAtlasModal(); });
  els.btnCloseAtlas.addEventListener('click', () => { Audio.uiClick(); els.atlasModal.classList.add('hidden'); });
  els.atlasModal.addEventListener('click', (e) => { if (e.target === els.atlasModal) els.atlasModal.classList.add('hidden'); });
  els.titleBtnBadges.addEventListener('click', () => { Audio.uiClick(); openBadgesModal(); });
  els.btnCloseBadges.addEventListener('click', () => { Audio.uiClick(); els.badgesModal.classList.add('hidden'); });
  els.badgesModal.addEventListener('click', (e) => { if (e.target === els.badgesModal) els.badgesModal.classList.add('hidden'); });
  els.titleBtnFog.addEventListener('click', () => { Audio.uiClick(); setFogState(!userFogPref); });
  els.titleBtnMute.addEventListener('click', () => { setMutedState(!save.muted); Audio.uiClick(); });
  els.titleBtnTheme.addEventListener('click', () => { Audio.uiClick(); applyTheme(save.theme === 'dark' ? 'light' : 'dark'); });
  els.titleBtnControls.addEventListener('click', () => { Audio.uiClick(); showControlsModal(true); });
  els.btnCloseControls.addEventListener('click', () => { Audio.uiClick(); showControlsModal(false); });
  els.controlsModal.addEventListener('click', (e) => { if (e.target === els.controlsModal) showControlsModal(false); });

  // Pause & Navigation
  els.btnOpenPause.addEventListener('click', () => { Audio.uiClick(); setPaused(!isPaused); });
  els.btnBackTitle.addEventListener('click', () => { Audio.uiClick(); showTitleScreen(); });
  els.btnPauseResume.addEventListener('click', () => { Audio.uiClick(); setPaused(false); });
  els.btnPauseRestart.addEventListener('click', () => {
    Audio.uiClick(); setPaused(false);
    if (mode === 'blitz') startBlitzRun();
    else if (mode === 'ironman') startIronmanRun();
    else resetLevel();
  });
  els.btnPauseControls.addEventListener('click', () => { Audio.uiClick(); showControlsModal(true); });
  els.btnPauseHome.addEventListener('click', () => { Audio.uiClick(); showTitleScreen(); });

  els.btnRunRetry.addEventListener('click', () => {
    Audio.startRun();
    if (mode === 'blitz') startBlitzRun();
    else if (mode === 'ironman') startIronmanRun();
  });
  els.btnRunHome.addEventListener('click', () => { Audio.uiClick(); showTitleScreen(); });

  // Gameplay Buttons
  els.btnUndo.addEventListener('click', undoMove);
  els.btnReset.addEventListener('click', resetLevel);
  els.btnHint.addEventListener('click', requestHint);
  els.btnHintClose.addEventListener('click', () => { Audio.uiClick(); clearHintUi(); });
  els.btnHintRollback.addEventListener('click', rollbackToSolvable);
  els.btnWaitTurn.addEventListener('click', () => { attemptMove(-1, false); });
  els.btnFog.addEventListener('click', () => { if (mode === 'ironman') return; Audio.uiClick(); setFogState(!userFogPref); });
  els.btnTrail.addEventListener('click', () => {
    Audio.uiClick();
    renderer.showTrail = !renderer.showTrail;
    els.btnTrail.textContent = renderer.showTrail ? '足迹：开' : '足迹：关';
  });
  els.btnMute.addEventListener('click', () => { setMutedState(!save.muted); Audio.uiClick(); });
  els.btnTheme.addEventListener('click', () => { Audio.uiClick(); applyTheme(save.theme === 'dark' ? 'light' : 'dark'); });

  els.btnReplaySolution.addEventListener('click', () => { Audio.uiClick(); replayLastSolution(); });
  els.btnReplayFloor.addEventListener('click', resetLevel);
  els.btnNextFloor.addEventListener('click', () => {
    if (mode === 'endless') startEndlessFloor(currentLevel.floor + 1);
    else if (mode === 'ironman') {
      if (ironman.pendingBlessing) {
        els.winOverlay.classList.remove('show');
        openBlessingDraft();
      } else {
        ironman.floor += 1;
        loadIronmanFloor();
      }
    } else if (mode === 'daily') {
      if (activeDailySlot < 2) startDailySlot(activeDailySlot + 1);
      else { els.winOverlay.classList.remove('show'); copyDailySummary(); }
    } else if (mode === 'custom') { els.custSeed.value = randomSeedString(); generateCustomPuzzle(); }
    else { wsEditing = true; els.btnWsEdit.classList.add('hidden'); els.btnWsPlay.classList.remove('hidden'); els.winOverlay.classList.remove('show'); syncWorkshopPreview(); }
  });

  els.tabEndless.addEventListener('click', () => { Audio.uiClick(); switchMode('endless'); });
  els.tabBlitz.addEventListener('click', () => { Audio.uiClick(); switchMode('blitz'); });
  els.tabIronman.addEventListener('click', () => { Audio.uiClick(); switchMode('ironman'); });
  els.tabDaily.addEventListener('click', () => { Audio.uiClick(); switchMode('daily'); });
  els.tabCustom.addEventListener('click', () => { Audio.uiClick(); switchMode('custom'); });
  els.tabWorkshop.addEventListener('click', () => { Audio.uiClick(); switchMode('workshop'); });

  els.btnRestartBlitz.addEventListener('click', () => { Audio.startRun(); startBlitzRun(); });
  els.btnRestartIronman.addEventListener('click', () => { Audio.startRun(); startIronmanRun(); });
  els.btnGiveUpIronman.addEventListener('click', () => { if (mode === 'ironman' && !runOver && !won) onIronmanFailed('主动收兵 · 远征结算'); });

  els.btnApplySeed.addEventListener('click', () => { els.seedInput.blur(); const s = els.seedInput.value.trim(); if (s) { save.seed = s.toUpperCase(); startEndlessFloor(1); } });
  els.btnRandSeed.addEventListener('click', () => { els.seedInput.blur(); save.seed = randomSeedString(); els.seedInput.value = save.seed; startEndlessFloor(1); });
  els.btnBackCampaign.addEventListener('click', () => { save.seed = 'SANCTUM'; els.seedInput.value = 'SANCTUM'; startEndlessFloor(1); });
  els.btnFloorPrev.addEventListener('click', () => { els.floorJumpInput.blur(); startEndlessFloor(Math.max(1, save.floor - 1)); });
  els.btnFloorNext.addEventListener('click', () => { els.floorJumpInput.blur(); startEndlessFloor(save.floor + 1); });
  els.btnFloorJump.addEventListener('click', () => { els.floorJumpInput.blur(); const f = parseInt(els.floorJumpInput.value, 10); if (!Number.isNaN(f) && f >= 1) startEndlessFloor(f); });
  els.btnCopyDaily.addEventListener('click', copyDailySummary);
  els.btnCustRandSeed.addEventListener('click', () => { els.custSeed.value = randomSeedString(); generateCustomPuzzle(); });
  els.custSize.addEventListener('change', () => { activeCustomTierIndex = null; });
  els.btnGenCustom.addEventListener('click', () => {
    const typed = els.custSeed.value.trim();
    const curKey = JSON.stringify(readCustomCfg());
    if (!typed || (lastCustomCfg && typed === lastCustomCfg.seed && curKey === lastCustomCfg.cfgKey)) els.custSeed.value = randomSeedString();
    generateCustomPuzzle();
  });
  els.btnCopyCustomLink.addEventListener('click', () => {
    if (!currentLevel) return;
    const url = buildChallengeUrl(currentLevel, currentLevel.title || '定制迷宫');
    const done = () => {
      els.btnCopyCustomLink.textContent = '已复制';
      setTimeout(() => { els.btnCopyCustomLink.textContent = '复制链接'; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(done);
    else done();
  });

  els.wsTitleInput.addEventListener('input', () => { if (mode === 'workshop' && wsEditing) syncWorkshopPreview(); });
  els.wsSize.addEventListener('change', () => initWorkshopBlank(parseInt(els.wsSize.value, 10) || 11));
  els.btnWsVerify.addEventListener('click', verifyWorkshop);
  els.btnWsPlay.addEventListener('click', () => {
    const v = verifyWorkshop();
    if (!v) return;
    wsEditing = false;
    els.btnWsPlay.classList.add('hidden');
    els.btnWsEdit.classList.remove('hidden');
    const customTitle = els.wsTitleInput.value.trim() || '自建迷宫';
    loadLevelObject(Object.assign(v.meta, {
      floor: 0, seed: 'WORKSHOP', archetype: 'workshop', title: customTitle,
      subtitle: '', tip: '', tier: Engine.DIFFICULTY_TIERS[2],
      fogRadius: 3.4, parSteps: v.res.optimalSteps, solutionDirs: v.res.dirs
    }));
  });
  els.btnWsEdit.addEventListener('click', () => {
    wsEditing = true;
    els.btnWsEdit.classList.add('hidden');
    els.btnWsPlay.classList.remove('hidden');
    syncWorkshopPreview();
  });
  els.btnWsRandom.addEventListener('click', initWorkshopFromRandom);
  els.btnWsClear.addEventListener('click', () => initWorkshopBlank(parseInt(els.wsSize.value, 10) || 11));
  els.btnWsCopy.addEventListener('click', () => {
    const meta = Engine.buildLevelMeta({ w: wsW, h: wsH, grid: new Uint8Array(wsGrid), initBlocks: wsBlocks.slice(), baseDist: 1 });
    const code = Engine.encodeCustomLevel(meta, els.wsTitleInput.value.trim());
    els.wsCodeInput.value = code;
    els.wsCodeInput.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => { els.wsStatus.textContent = '分享码已复制'; }).catch(() => { els.wsStatus.textContent = '分享码已生成'; });
    } else els.wsStatus.textContent = '分享码已生成';
  });
  els.btnWsShareLink.addEventListener('click', () => {
    const meta = Engine.buildLevelMeta({ w: wsW, h: wsH, grid: new Uint8Array(wsGrid), initBlocks: wsBlocks.slice(), baseDist: 1 });
    const url = buildChallengeUrl(meta, els.wsTitleInput.value.trim() || '自建迷宫');
    els.wsCodeInput.value = url;
    els.wsCodeInput.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => { els.wsStatus.textContent = '挑战链接已复制'; }).catch(() => { els.wsStatus.textContent = '挑战链接已生成'; });
    } else els.wsStatus.textContent = '挑战链接已生成';
  });
  els.btnWsImport.addEventListener('click', () => {
    let code = els.wsCodeInput.value.trim();
    if (!code) { els.wsStatus.textContent = '请粘贴分享码'; return; }
    const hashIdx = code.indexOf('#play=');
    if (hashIdx !== -1) {
      try { code = decodeURIComponent(code.slice(hashIdx + 6)); } catch (_) {}
    }
    const dec = Engine.decodeCustomLevel(code);
    if (!dec) { els.wsStatus.textContent = '分享码无效'; return; }
    wsW = dec.w; wsH = dec.h; wsGrid = new Uint8Array(dec.grid); wsBlocks = dec.initBlocks.slice();
    els.wsSize.value = String(wsW);
    els.wsTitleInput.value = dec.title || '';
    syncWorkshopPreview();
    els.wsStatus.textContent = `已载入「${dec.title}」`;
  });

  document.querySelectorAll('[data-dir]').forEach((btn) => {
    btn.addEventListener('click', () => { cancelAutoWalk(); attemptMove(parseInt(btn.dataset.dir, 10), false); });
  });
  window.addEventListener('hashchange', () => { tryLaunchChallengeFromHash(); });
  window.addEventListener('resize', () => {
    if (screen === 'title') diorama.resize();
    else renderer.resize();
  });
  if (typeof ResizeObserver !== 'undefined') {
    if (els.canvas.parentElement) new ResizeObserver(() => { if (screen === 'game') renderer.resize(); }).observe(els.canvas.parentElement);
    if (els.titleDiorama.parentElement) new ResizeObserver(() => { if (screen === 'title') diorama.resize(); }).observe(els.titleDiorama.parentElement);
  }

  // Boot — Always start with Fog of War ON by default; support direct #play= challenge URLs!
  buildStaticGrids();
  renderDailyPanel();
  setFogState(true);
  setMutedState(!!save.muted);
  applyTheme(save.theme || 'dark');
  if (!tryLaunchChallengeFromHash()) {
    showTitleScreen();
  }
})();
