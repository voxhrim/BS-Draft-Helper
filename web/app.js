(() => {
  const CDN = (id) => `https://cdn.brawlify.com/brawlers/borderless/${id}.png`;
  // Сохранённый токен не отдаётся странице; поле показывает эту маску, пока токен не заменён.
  const TOKEN_MASK = "••••••••••";
  const CLASS_ORDER = [
    "tank",
    "assassin",
    "support",
    "controller",
    "damage_dealer",
    "marksman",
    "artillery",
  ];

  const BRAWLER_CLASS_BY_NAME = {
    BULL: "tank", "EL PRIMO": "tank", DARRYL: "tank", FRANK: "tank",
    ROSA: "tank", BIBI: "tank", JACKY: "tank", ASH: "tank",
    MEG: "tank", BUSTER: "tank", HANK: "tank", DRACO: "tank",
    OLLIE: "tank", TRUNK: "tank", DAMIAN: "tank", BOLT: "tank",

    MORTIS: "assassin", CROW: "assassin", LEON: "assassin", EDGAR: "assassin",
    STU: "assassin", BUZZ: "assassin", FANG: "assassin", SAM: "assassin",
    CORDELIUS: "assassin", MICO: "assassin", MELODIE: "assassin", LILY: "assassin",
    KENJI: "assassin", SHADE: "assassin", KAZE: "assassin", ALLI: "assassin",
    GIGI: "assassin", "STARR NOVA": "assassin", NORI: "assassin",

    POCO: "support", PAM: "support", MAX: "support", BYRON: "support",
    RUFFS: "support", GUS: "support", GRAY: "support", DOUG: "support",
    KIT: "support", BERRY: "support", "JAE-YONG": "support", GLOWY: "support",
    WENDY: "support",

    JESSIE: "controller", BO: "controller", PENNY: "controller", GENE: "controller",
    EMZ: "controller", "MR. P": "controller", SANDY: "controller", GALE: "controller",
    AMBER: "controller", LOU: "controller", SQUEAK: "controller", GRIFF: "controller",
    OTIS: "controller", WILLOW: "controller", CHUCK: "controller", CHARLIE: "controller",
    MEEPLE: "controller", FINX: "controller", ZIGGY: "controller", SIRIUS: "controller",
    COSMO: "controller",

    SHELLY: "damage_dealer", COLT: "damage_dealer", RICO: "damage_dealer", SPIKE: "damage_dealer",
    NITA: "damage_dealer", TARA: "damage_dealer", CARL: "damage_dealer", "8-BIT": "damage_dealer",
    SURGE: "damage_dealer", COLETTE: "damage_dealer", LOLA: "damage_dealer", EVE: "damage_dealer",
    CHESTER: "damage_dealer", "R-T": "damage_dealer", PEARL: "damage_dealer", CLANCY: "damage_dealer",
    MOE: "damage_dealer", LUMI: "damage_dealer", MINA: "damage_dealer", NAJIA: "damage_dealer",
    VINCE: "damage_dealer", RUBY: "damage_dealer",

    BROCK: "marksman", PIPER: "marksman", BEA: "marksman", NANI: "marksman",
    BELLE: "marksman", JANET: "marksman", BONNIE: "marksman", MANDY: "marksman",
    MAISIE: "marksman", ANGELO: "marksman", PIERCE: "marksman", REY: "marksman",

    BARLEY: "artillery", DYNAMIKE: "artillery", TICK: "artillery", SPROUT: "artillery",
    GROM: "artillery", "LARRY & LAWRIE": "artillery", JUJU: "artillery",
    "THUNDER FROGS": "artillery",
  };

  // Актуальные тиры (декабрь 2026) — умеренный вес, чтобы не перебивать матч-апы и карту
  const BRAWLER_TIER_BY_NAME = {
    "8-BIT": "S", "CHESTER": "S", "GALE": "S", "LOU": "S", "MELODIE": "S", "PIERCE": "S",
    "REY": "S", "SURGE": "S", "THUNDER FROGS": "S",

    "ALLI": "A", "AMBER": "A", "ANGELO": "A", "ASH": "A", "BELLE": "A", "BERRY": "A", "BROCK": "A",
    "BYRON": "A", "CARL": "A", "CORDELIUS": "A", "COSMO": "A", "EDGAR": "A", "EL PRIMO": "A",
    "EMZ": "A", "FINX": "A", "GRAY": "A", "GRIFF": "A", "GUS": "A", "JUJU": "A", "KAZE": "A",
    "LUMI": "A", "MAISIE": "A", "MANDY": "A", "MAX": "A", "MEEPLE": "A", "MOE": "A", "MORTIS": "A",
    "MR. P": "A", "NAJIA": "A", "NORI": "A", "OTIS": "A", "RICO": "A", "RUBY": "A", "RUFFS": "A",
    "SHADE": "A", "SIRIUS": "A", "SPIKE": "A", "STARR NOVA": "A", "STU": "A", "VINCE": "A",

    "BARLEY": "B", "BEA": "B", "BO": "B", "BONNIE": "B", "BULL": "B", "BUZZ": "B", "CHARLIE": "B",
    "CHUCK": "B", "CLANCY": "B", "COLETTE": "B", "COLT": "B", "CROW": "B", "DAMIAN": "B",
    "DRACO": "B", "EVE": "B", "FANG": "B", "FRANK": "B", "GENE": "B", "GLOWY": "B", "HANK": "B",
    "JAE-YONG": "B", "JANET": "B", "JESSIE": "B", "KENJI": "B", "KIT": "B", "LARRY & LAWRIE": "B",
    "LEON": "B", "LILY": "B", "LOLA": "B", "MINA": "B", "NANI": "B", "NITA": "B", "OLLIE": "B",
    "PAM": "B", "PEARL": "B", "PENNY": "B", "PIPER": "B", "POCO": "B", "R-T": "B", "ROSA": "B",
    "SANDY": "B", "SPROUT": "B", "SQUEAK": "B", "TARA": "B", "TRUNK": "B", "WILLOW": "B",
    "ZIGGY": "B",

    "BIBI": "C", "BUSTER": "C", "GIGI": "C", "MEG": "C", "SHELLY": "C", "TICK": "C",

    "DARRYL": "D", "DOUG": "D", "DYNAMIKE": "D", "MICO": "D",

    "BOLT": "F", "GROM": "F", "JACKY": "F", "SAM": "F", "WENDY": "F",
  };

  // === ТРЕЙТЫ ДЛЯ ЕДИНОЙ МАТРИЦЫ МАТЧ-АПОВ ===
  const HARD_ANTI_AGGRO = new Set([
    "SHELLY", "CHESTER", "GALE", "OTIS", "SURGE", "CORDELIUS", "CLANCY",
    "R-T", "PEARL", "GRIFF", "BULL", "DARRYL", "JACKY", "BUSTER", "DRACO",
    "EL PRIMO", "FRANK", "ASH", "CHARLIE", "LOU", "MAISIE", "BUZZ", "SAM",
    "BOLT", "DAMIAN", "TRUNK", "OLLIE", "TARA", "SPIKE",
  ]);
  const SELF_PEEL = new Set([
    "PIPER", "BROCK", "ANGELO", "JANET", "GRAY", "MAX", "STU", "CROW",
    "LEON", "CARL", "NANI", "GENE", "EMZ", "GUS", "MICO", "MELODIE",
    "SHADE", "LILY", "KENJI", "KAZE", "STARR NOVA", "PIERCE", "FINX",
    "WENDY", "JUJU", "RUBY", "REY",
  ]);
  const DIVE_ASSASSINS = new Set([
    "EDGAR", "MORTIS", "MICO", "BUZZ", "FANG", "MELODIE", "LILY", "KENJI",
    "SHADE", "LEON", "KIT", "DARRYL", "SAM", "ALLI", "GIGI", "NORI",
    "KAZE", "STARR NOVA", "CORDELIUS",
  ]);
  const ANTI_TANK = new Set([
    "COLETTE", "SHELLY", "GRIFF", "CLANCY", "LOU", "OTIS", "GALE", "CHESTER",
    "SURGE", "SPIKE", "BEA", "MAISIE", "CORDELIUS", "CHARLIE", "EMZ",
    "EL PRIMO", "BULL", "PEARL", "R-T", "RICO", "COLT", "LOLA", "AMBER",
    "DRACO", "TARA", "MINA", "LUMI", "RUBY",
  ]);
  const EARLY_WALLBREAK = new Set([
    "BROCK", "COLT", "GRIFF", "RUFFS", "GRAY", "STU", "EL PRIMO", "FRANK", "BULL",
  ]);
  const SPAWNERS = new Set([
    "MR. P", "EVE", "TARA", "ASH", "NITA", "JESSIE", "PENNY", "CHARLIE",
    "JUJU", "SIRIUS", "NAJIA",
  ]);
  const SPLASH_PIERCE = new Set([
    "EMZ", "CARL", "PENNY", "AMBER", "SANDY", "JANET", "POCO", "BUSTER",
    "TARA", "JACKY", "BIBI", "FRANK", "DRACO", "HANK", "KENJI", "MORTIS",
    "NITA", "SQUEAK", "LUMI", "BARLEY", "BERRY", "WILLOW", "LARRY & LAWRIE",
    "THUNDER FROGS", "RUBY", "PEARL", "CHESTER",
  ]);
  const SINGLE_SHOT = new Set([
    "PIPER", "BEA", "ANGELO", "GUS", "BELLE", "MANDY", "NANI", "BYRON",
    "GRAY", "BONNIE", "COLETTE", "PIERCE", "REY", "OTIS",
  ]);
  const SQUISHY_BACKLINE = new Set([
    "TICK", "GROM", "DYNAMIKE", "BARLEY", "SPROUT", "PIPER", "MANDY", "BEA",
    "BELLE", "NANI", "BYRON", "MR. P", "EVE", "SQUEAK", "PENNY", "JESSIE",
    "BONNIE", "ANGELO", "BROCK", "POCO", "RUFFS", "GUS", "BERRY", "JUJU",
    "NAJIA", "PIERCE", "REY", "GLOWY", "WENDY", "WILLOW", "LARRY & LAWRIE",
    "THUNDER FROGS", "LUMI", "MEEPLE",
  ]);
  const LOW_BURST = new Set([
    "POCO", "GENE", "SPROUT", "TICK", "MR. P", "BYRON", "MORTIS", "SANDY",
    "GRAY", "WILLOW", "GLOWY", "WENDY",
  ]);
  const HEIST_DPS = new Set([
    "COLETTE", "CHUCK", "MELODIE", "COLT", "BROCK", "8-BIT", "RICO", "SPIKE",
    "GRIFF", "NITA", "JESSIE", "PENNY", "CROW", "AMBER", "BULL", "DARRYL",
    "CARL", "CLANCY", "LOLA", "EVE", "BERRY", "PEARL", "LUMI", "RUBY",
    "CHUCK", "MINA", "CHESTER",
  ]);
  const LOW_HEIST_DPS = new Set([
    "POCO", "GUS", "GENE", "SPROUT", "TICK", "MORTIS", "SANDY", "GRAY",
    "BYRON", "WILLOW", "OTIS", "BUSTER", "DOUG", "KIT", "GLOWY", "WENDY",
  ]);
  const SAFE_FIRST_PICKS = new Set([
    "GUS", "BYRON", "BELLE", "ANGELO", "GENE", "MAX", "LOU", "CHESTER",
    "MR. P", "AMBER", "CARL", "JANET", "STU", "FINX", "GRAY", "RUFFS",
    "SPIKE", "JAE-YONG", "LUMI", "MINA", "RUBY", "REY", "THUNDER FROGS",
    "MEEPLE", "PEARL", "R-T", "OTIS", "BUSTER", "JUJU", "SANDY",
  ]);
  const RISKY_FIRST_PICKS = new Set([
    "EDGAR", "MORTIS", "MICO", "FRANK", "BULL", "EL PRIMO", "JACKY", "ROSA",
    "HANK", "DOUG", "TICK", "GROM", "DYNAMIKE", "BARLEY", "SPROUT", "WILLOW",
    "KIT", "SAM", "CHUCK", "CLANCY", "NORI", "DAMIAN", "BOLT", "BONNIE",
  ]);
  const PURE_MELEE_TANKS = new Set([
    "BULL", "EL PRIMO", "JACKY", "ROSA", "DOUG", "HANK", "FRANK", "BIBI",
  ]);
  const ZONE_CONTROLLERS = new Set([
    "LOU", "BERRY", "AMBER", "EMZ", "SANDY", "PENNY", "JESSIE", "SQUEAK",
    "DRACO", "BUSTER", "HANK", "FRANK", "OLLIE", "ASH", "POCO", "PAM",
    "GALE", "GRIFF", "FINX", "LUMI", "THUNDER FROGS", "LARRY & LAWRIE",
    "BARLEY", "JUJU", "BO", "MR. P", "BYRON",
  ]);

  const MID_SUPPORTS = new Set(["GUS", "BYRON", "MAX", "RUFFS", "GRAY", "JAE-YONG", "GLOWY"]);
  const HEAL_SUPPORTS = new Set(["POCO", "BYRON", "PAM", "BERRY", "DOUG", "KIT", "JAE-YONG"]);
  const SHIELD_SUPPORTS = new Set(["GUS", "WENDY"]);
  const ALLY_PRIORITY = {
    assassin: 6,
    tank: 5,
    damage_dealer: 4,
    marksman: 3,
    controller: 2,
    artillery: 1,
    support: 0,
  };

  const TIER_RANK = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
  const TIER_BONUS = { S: 8, A: 4, B: 0, C: -4, D: -9, F: -14 };

  const MAP_API_IDS_FALLBACK = {
    flaring_phoenix: 15000440,
    belles_rock: 15000368,
    hideout: 15000022,
    pinball_dreams: 15000118,
    triple_dribble: 15000025,
    center_stage: 15000132,
    double_swoosh: 15000115,
    undermine: 15000011,
    parallel_plays: 15000293,
    ring_of_fire: 15000300,
    safe_zone: 15000019,
    kaboom_canyon: 15000018,
    pit_stop: 15000137,
    bridge_too_far: 15000072,
  };

  const MODE_BADGE = {
    Knockout: { abbr: "KO", bg: "#c2410c" },
    Bounty: { abbr: "BN", bg: "#0284c7" },
    "Brawl Ball": { abbr: "BB", bg: "#15803d" },
    "Gem Grab": { abbr: "GG", bg: "#7e22ce" },
    "Hot Zone": { abbr: "HZ", bg: "#b91c1c" },
    Heist: { abbr: "HS", bg: "#a16207" },
  };

  const I18N = {
    en: {
      banPhase: "BAN PHASE", pickPhase: "PICK PHASE",
      banBtn: "⊘ BAN", pickBtn: "✓ PICK", undoBtn: "↶ UNDO",
      bansPrompt: (n) => `Select 6 bans (${n}/6)`,
      pickPrompt: (n, team) => `Pick #${n} — ${team}`,
      draftDone: "Draft complete",
      blue: "BLUE", red: "RED", blueFirst: "BLUE 1st", redFirst: "RED 1st",
      searchMap: "Search map...", searchBrawler: "RU / EN...",
      recsTitle: "RECOMMENDATIONS", banRecsHeader: "BAN RECOMMENDATIONS",
      showAllMeta: "Show full meta",
      favHint: "Click a brawler to add or remove it from favorites. Favorites are saved to config.json automatically.",
      pickCompareTitle: "PICK COMPARISON",
      pickCompareSum: "Sum",
      pickCompareScoreHint: "pick rating",
      pickCompareStronger: (team, a, b, diff) => `Stronger pick: ${team} (${a} vs ${b}, +${diff})`,
      pickCompareEven: (a) => `Picks are even (${a})`,
      settings: "Settings", save: "Save Settings", saved: "Saved to config.json",
      sync: "Sync from BS API", syncing: "Syncing...",
      syncOk: (n) => `Synced ${n} brawlers`,
      me: "ME", banned: "BANNED", picked: "PICKED",
      classes: {
        support: "SUPPORT", controller: "CONTROLLERS", damage_dealer: "DAMAGE DEALERS",
        marksman: "MARKSMEN", tank: "TANKS", assassin: "ASSASSINS", artillery: "ARTILLERY",
      },
      sort: { power: "Power", trophies: "Trophies", rarity: "Rarity", name: "A–Z" },
      reasons: {
        mapTop: "Map meta", safeFirst: "Safe 1st pick", riskyFirst: "Risky 1st pick",
        goodMap: "Good map fit", badMap: "Bad map fit", counters: "Counters",
        multiCounter: "Counters 2+", savesComp: "Fixes comp", sharedWeakness: "Shared weakness",
        antiLastPick: "Blocks dive", dupRole: "Duplicate role",
        countered: "Risk vs", synergy: "Synergy", modeFit: "Strong in mode",
        rankedAmazing: "★ Amazing on map", rankedGood: "Good on map", mapWeak: "Weak on map",
        noGadget: "No Gadget", noSP: "No SP", noHC: "No HC",
        noGear: "No Gear", noBuffies: "No Buffies",
      },
      banRecsTitle: "Ban targets",
      banKeepFirst: "Keep for your 1st pick", banOwned: "You own it",
      banEnemyFirst: "Strong enemy 1st", banHighPick: "High pick rate",
      banMapDominant: "Dominates map", banCountersYours: "Counters your pool",
      banLastPickThreat: "Scary last pick", banTanksOpen: "Anti-tanks banned",
      banDiveOpen: "Dive uncontested", banProtectsTitle: "Protects your pick:",
      loadoutGadget: "Gadget", loadoutSP: "Star Power", loadoutGears: "Gears", loadoutHC: "Hypercharge",
      laneMid: "Mid", laneSide: "Flank", laneSideBush: "Flank (bushes)", laneBoth: "Mid / Flank",
      laneHintMid: "hold center, don't give up control",
      laneHintSide: "push your lane, take 1v1s",
      laneHintBoth: "support mid or hold the flank",
      enemyTurnTitle: (n) => `Enemy turn (Pick #${n} — RED)`,
      enemyTurnSub: "Pick suggestions are shown for allies only.",
      previewAllyBtn: (n) => `Preview ally Pick #${n}`,
      draftDoneSub: "All picks locked — check your brawler gameplan above.",
      allySlotTag: "Ally", mySlotTag: "Your pick",
      showTableBtn: "📋 Brawler Grid",
      showGuideBtn: (name) => `🎯 My Guide: ${name}`,
      guideLaneCard: "Lane & Gameplan",
      guideLoadoutCard: "Build / Loadout",
      guideMatchupsCard: "Matchups & Team Play",
      guideScoreLabel: "Match fit",
      guideOwned: "✓ Owned", guideMissing: "⚠ Not owned",
      guideDuel: "Take duel", guideWatch: "Avoid 1v1", guideEven: "Skill matchup",
      guideSynergy: "Synergy", guideTeammate: "Teammate",
      guideWaitingEnemies: (n) => `Waiting for ${n} more enemy pick(s) — matchups & build update live`,
      guideNoEnemiesYet: "No enemies picked yet — matchups will appear automatically.",
      guideAlliesTitle: "Allies",
    },
    ru: {
      banPhase: "ФАЗА БАНОВ", pickPhase: "ФАЗА ПИКОВ",
      banBtn: "⊘ БАН", pickBtn: "✓ ПИК", undoBtn: "↶ ОТМЕНА",
      bansPrompt: (n) => `Выберите 6 банов (${n}/6)`,
      pickPrompt: (n, team) => `Пик #${n} — ${team}`,
      draftDone: "Драфт завершён",
      blue: "СИНИЕ", red: "КРАСНЫЕ", blueFirst: "СИНИЕ 1-е", redFirst: "КРАСНЫЕ 1-е",
      searchMap: "Поиск карты...", searchBrawler: "RU / EN...",
      recsTitle: "РЕКОМЕНДАЦИИ", banRecsHeader: "ПРЕДЛОЖЕНИЯ ПО БАНАМ",
      showAllMeta: "Вся мета",
      favHint: "Нажми на бойца, чтобы добавить или убрать его из избранного. Избранное сразу сохраняется в config.json.",
      pickCompareTitle: "СРАВНЕНИЕ ПИКОВ",
      pickCompareSum: "Сумма",
      pickCompareScoreHint: "оценка пика",
      pickCompareStronger: (team, a, b, diff) => `Сильнее пик: ${team} (${a} против ${b}, +${diff})`,
      pickCompareEven: (a) => `Пики равны (${a})`,
      settings: "Настройки", save: "Сохранить", saved: "Сохранено в config.json",
      sync: "Синхр. BS API", syncing: "Загрузка...",
      syncOk: (n) => `Загружено: ${n}`,
      me: "Я", banned: "БАН", picked: "ПИК",
      classes: {
        support: "ПОДДЕРЖКА", controller: "КОНТРОЛЬ", damage_dealer: "УРОН",
        marksman: "СТРЕЛКИ", tank: "ТАНКИ", assassin: "УБИЙЦЫ", artillery: "АРТИЛЛЕРИЯ",
      },
      sort: { power: "Сила", trophies: "Кубки", rarity: "Редкость", name: "А–Я" },
      reasons: {
        mapTop: "Топ карты", safeFirst: "Надёжный 1-й", riskyFirst: "Риск 1-м пиком",
        goodMap: "Подходит карте", badMap: "Плохо на карте", counters: "Контрит",
        multiCounter: "Контрит 2+", savesComp: "Закрывает тиму", sharedWeakness: "Общая дыра",
        antiLastPick: "Анти-ластпик", dupRole: "Дубль роли",
        countered: "Риск против", synergy: "Синергия", modeFit: "Силён в режиме",
        rankedAmazing: "★ Amazing на карте", rankedGood: "Good на карте", mapWeak: "Слаб на карте",
        noGadget: "Нет гаджета", noSP: "Нет пассивки", noHC: "Нет гиперзаряда",
        noGear: "Нет гирсов", noBuffies: "Нет баффи",
      },
      banRecsTitle: "Кого забанить",
      banKeepFirst: "Оставь себе на 1-й", banOwned: "Есть у тебя",
      banEnemyFirst: "Опасен 1-м пиком", banHighPick: "Часто пикают",
      banMapDominant: "Доминирует здесь", banCountersYours: "Контрит твоих",
      banLastPickThreat: "Опасный ластпик", banTanksOpen: "Анти-танки в бане",
      banDiveOpen: "Свободный дайв", banProtectsTitle: "Защищает твой пик:",
      loadoutGadget: "Гаджет", loadoutSP: "Пассивка", loadoutGears: "Гирсы", loadoutHC: "Гиперзаряд",
      laneMid: "Мид (Центр)", laneSide: "Фланг", laneSideBush: "Фланг (кусты)", laneBoth: "Мид / Фланг",
      laneHintMid: "держи центр, не отдавай контроль",
      laneHintSide: "дави свой фланг, играй 1v1",
      laneHintBoth: "по ситуации: центр или фланг",
      enemyTurnTitle: (n) => `Ход противника (Пик #${n} — КРАСНЫЕ)`,
      enemyTurnSub: "Подсказки по пику показываются только для союзников.",
      previewAllyBtn: (n) => `Показать варианты для союзников (Пик #${n})`,
      draftDoneSub: "Все пики сделаны — комплексный совет по твоему бравлеру показан выше.",
      allySlotTag: "Союзник", mySlotTag: "Твой пик",
      showTableBtn: "📋 Таблица бравлеров",
      showGuideBtn: (name) => `🎯 Мой совет: ${name}`,
      guideLaneCard: "Направление и план",
      guideLoadoutCard: "Сборка",
      guideMatchupsCard: "Против кого и с кем играть",
      guideScoreLabel: "Оценка",
      guideOwned: "✓ Есть", guideMissing: "⚠ Нет на акке",
      guideDuel: "Иди в дуэль", guideWatch: "Избегай 1v1", guideEven: "Ровный бой",
      guideSynergy: "Синергия", guideTeammate: "Союзник",
      guideWaitingEnemies: (n) => `Ждём ещё ${n} пик(а) врагов — сборка и дуэли обновятся автоматически`,
      guideNoEnemiesYet: "Враги ещё не пикнули — разбор матч-апов появится автоматически.",
      guideAlliesTitle: "Связка с командой",
    },
  };

  const RARITY_RANK = { starting: 1, rare: 2, superrare: 3, epic: 4, mythic: 5, legendary: 6, ultra: 7 };

  const state = {
    meta: { brawlers: [], maps: [] },
    brawlerMap: new Map(),
    playerProfile: null,
    playerBrawlers: new Map(),
    config: {
      playerTag: "", allowedIp: "", hasToken: false,
      settings: {
        uiLang: "en", gameLang: "en", strictPower11: true,
        penalizeHypercharge: true, penalizeBuffies: false, useSeasonalRotation: true,
        compactScale: 1, sortMode: "power", showAllInRecs: false,
        bluePicksFirst: true, mySlotIndex: 0, favorites: [], seasonalMaps: [],
      },
    },
    phase: "bans", bans: [], picks: [null, null, null, null, null, null],
    activeSlot: 0, history: [], selectedMap: null, searchText: "",
    favOnly: false, ownedOnly: false, suggestionIndex: -1,
    recRankMap: new Map(),
    forceShowBoard: false,
    lastGuidedPickId: null,
  };

  const t = () => I18N[state.config.settings.uiLang] || I18N.en;
  const gLang = () => state.config.settings.gameLang || "en";
  const bName = (b) => (gLang() === "ru" && b.nameRu ? b.nameRu : b.name);
  const mName = (m) => (gLang() === "ru" && m.nameRu ? m.nameRu : m.name);
  const mMode = (m) => (gLang() === "ru" && m.modeRu ? m.modeRu : m.mode);
  const norm = (s) => String(s || "").toLowerCase().replace(/ё/g, "е").trim();
  const upName = (b) => String(b?.name || "").trim().toUpperCase();
  const getTier = (b) => BRAWLER_TIER_BY_NAME[upName(b)] || b.tier || "B";

  const PLP_SCORE_MEAN = 5.6;
  const MODE_SCORE_MEAN = 5.85;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mapZCache = new WeakMap();

  function statPlp(b) {
    const p = b?.plp;
    return p && Number.isFinite(p.score) ? p : null;
  }

  function modeMetaStats(map, b) {
    const dict = map && state.meta.modes && state.meta.modes[map.mode];
    const v = dict && dict[String(b.id)];
    return Array.isArray(v) && Number.isFinite(v[0]) ? v : null;
  }

  function getMapStatsSummary(map) {
    if (!map || !map.mapStats) return null;
    let stat = mapZCache.get(map);
    if (!stat) {
      const entries = Object.values(map.mapStats || {});
      const vals = entries.map((x) => Number(x?.[0])).filter(Number.isFinite);
      const counts = entries.map((x) => Number(x?.[3]) || 0);
      const n = vals.length || 1;
      const mu = vals.reduce((s, x) => s + x, 0) / n;
      const sd = Math.sqrt(vals.reduce((s, x) => s + (x - mu) ** 2, 0) / n) || 0.5;
      const maxCount = Math.max(1, ...counts);
      stat = { mu, sd, n: vals.length, maxCount };
      mapZCache.set(map, stat);
    }
    return stat;
  }

  function mapStatsZ(map, b) {
    const v = map && map.mapStats && map.mapStats[String(b.id)];
    if (!Array.isArray(v) || !Number.isFinite(v[0])) return null;
    const stat = getMapStatsSummary(map);
    if (!stat) return null;
    return {
      z: (v[0] - stat.mu) / stat.sd,
      score: v[0],
      wr: Number.isFinite(v[1]) ? v[1] : 0.5,
      ur: Number.isFinite(v[2]) ? v[2] : 0,
      count: Number(v[3]) || 0,
      maxCount: stat.maxCount,
    };
  }

  function hasTag(b, tag) {
    return Array.isArray(b?.tags) && b.tags.includes(tag);
  }

  function isHardAntiAggro(b) {
    return HARD_ANTI_AGGRO.has(upName(b)) || hasTag(b, "anti_aggro");
  }
  function hasSelfPeel(b) {
    return SELF_PEEL.has(upName(b)) || isHardAntiAggro(b);
  }
  function isDiveAssassin(b) {
    return DIVE_ASSASSINS.has(upName(b)) || b?.class === "assassin";
  }
  function isAntiTank(b) {
    return ANTI_TANK.has(upName(b)) || hasTag(b, "anti_tank");
  }
  function isEarlyWallbreak(b) {
    return EARLY_WALLBREAK.has(upName(b));
  }
  function isSpawner(b) {
    return SPAWNERS.has(upName(b)) || hasTag(b, "spawner");
  }
  function isSplash(b) {
    return SPLASH_PIERCE.has(upName(b)) || hasTag(b, "splash");
  }
  function isSingleShot(b) {
    return SINGLE_SHOT.has(upName(b));
  }
  function isSquishy(b) {
    return SQUISHY_BACKLINE.has(upName(b)) || b?.class === "marksman" || b?.class === "artillery" || b?.class === "support";
  }
  function isDiveVulnerable(b) {
    return isSquishy(b) && !isHardAntiAggro(b) && !hasSelfPeel(b);
  }

  function getMapTraits(map) {
    if (!map) return { isBushy: false, isWalled: false, isOpen: false, mode: "" };
    const text = `${map.name || ""} ${map.nameRu || ""}`.toLowerCase();
    const pref = new Set(map.preferredTags || []);
    const isBushy = pref.has("bushy") || pref.has("bush") || /center stage|в центре|sneaky|зловредн|double swoosh|вжух|snake|змеин|hard rock|роковая/.test(text);
    const isWalled = pref.has("thrower") || pref.has("walled") || pref.has("closed") ||
      /belle|ущелье|hot potato|parallel|параллель|triple dribble|трипл|pinball|пинбол|pit stop|пит-стоп|dueling|муравь|flaring|феникс|layer cake|торт|canal|канал|goldarm|undermine|подрыв/.test(text);
    const isOpen = pref.has("long_range") || pref.has("open") ||
      /shooting star|падающая|out in the open|в чистом|new horizons|новые горизонты|bridge too far|моста|safe zone|укрытие|dry season|засуха|deep end|open zone|открыто|hideout/.test(text);
    return { isBushy, isWalled, isOpen, mode: map.mode || "" };
  }

  // === ЕДИНАЯ ОЦЕНКА МАТЧ-АПА 1v1 ===
  function evaluateMatchup(myB, enB, map) {
    const myU = upName(myB);
    const enU = upName(enB);
    const myCls = myB.class || "damage_dealer";
    const enCls = enB.class || "damage_dealer";
    const mt = getMapTraits(map);

    let diff = 0;

    const explicitBad = (myB.counteredBy || []).includes(enB.id) || (enB.counters || []).includes(myB.id);
    const explicitGood = (myB.counters || []).includes(enB.id);
    if (explicitBad) diff -= 14;
    else if (explicitGood) diff += 13;

    if (isDiveAssassin(enB)) {
      if (isHardAntiAggro(myB)) diff += 12;
      else if (isDiveVulnerable(myB)) diff -= 18;
      else if (isSquishy(myB) && hasSelfPeel(myB)) diff -= 5;
    }
    if (isDiveAssassin(myB)) {
      if (isHardAntiAggro(enB) || enCls === "tank") diff -= 14;
      else if (isDiveVulnerable(enB)) diff += 13;
      else if (isSquishy(enB) && hasSelfPeel(enB)) diff += 4;
    }

    if (enCls === "tank") {
      if (isAntiTank(myB)) diff += 12;
      else if (myCls === "marksman" && !mt.isWalled && !mt.isBushy) diff += 6;
      else if (LOW_BURST.has(myU)) diff -= 8;
    }
    if (myCls === "tank") {
      if (isAntiTank(enB)) diff -= 15;
      else if (enCls === "controller" && !isHardAntiAggro(myB)) diff -= 7;
      else if (LOW_BURST.has(enU)) diff += 8;
    }

    if (enCls === "artillery") {
      if (isEarlyWallbreak(myB)) diff += 10;
      else if (isDiveAssassin(myB)) diff += 10;
      else if (myCls === "marksman" || myCls === "controller") diff -= mt.isOpen && !mt.isWalled ? 3 : 10;
    }
    if (myCls === "artillery") {
      if (isEarlyWallbreak(enB) || isDiveAssassin(enB)) diff -= 14;
      else if ((enCls === "controller" || enCls === "marksman") && !isEarlyWallbreak(enB)) diff += mt.isOpen && !mt.isWalled ? 3 : 9;
    }

    if (isSpawner(myB) && isSingleShot(enB)) diff += 8;
    if (isSingleShot(myB) && isSpawner(enB)) diff -= 9;
    if (isSplash(myB) && isSpawner(enB)) diff += 8;
    if (isSpawner(myB) && isSplash(enB)) diff -= 6;

    return Math.max(-22, Math.min(20, diff));
  }

  function explainMatchup(myB, enB, map, val, isRu) {
    const myU = upName(myB);
    const enU = upName(enB);
    const myCls = myB.class || "damage_dealer";
    const enCls = enB.class || "damage_dealer";
    const mt = getMapTraits(map);
    const explicitBad = (myB.counteredBy || []).includes(enB.id) || (enB.counters || []).includes(myB.id);
    const explicitGood = (myB.counters || []).includes(enB.id);

    if (val >= 6) {
      if (isDiveAssassin(enB) && isHardAntiAggro(myB)) return isRu ? "Останавливаешь его дайв — лови на влёте" : "Shuts down their dive — punish engages";
      if (enCls === "tank" && isAntiTank(myB)) return isRu ? "Анти-танк: уверенно продавливаешь по HP" : "Anti-tank: melt their HP on sight";
      if (enCls === "artillery" && isEarlyWallbreak(myB)) return isRu ? "Вскрой стены — и метатель останется без укрытий" : "Break their walls early to remove cover";
      if (isDiveAssassin(myB) && (enCls === "artillery" || isDiveVulnerable(enB))) return isRu ? "Лёгкая цель в тылу — заходи в него по кд" : "Easy backline target — dive when safe";
      if (isSplash(myB) && isSpawner(enB)) return isRu ? "Сплеш быстро чистит спавны и давит линию" : "Splash clears spawnables quickly";
      if (isSpawner(myB) && isSingleShot(enB)) return isRu ? "Твои спавны сбивают его одиночные выстрелы" : "Spawnables drain their single-shot ammo";
      if (myCls === "artillery" && !isEarlyWallbreak(enB) && !isDiveAssassin(enB)) return isRu ? "Закрывай его из-за стен, не давай выйти на линию" : "Zone them out from behind walls";
      if (explicitGood) return isRu ? "Сильный контрпик по мете — ищи 1v1 на его линии" : "Strong meta counter — seek 1v1 on their lane";
      return isRu ? "Выгодный размен — смело выходи на его фланг" : "Favorable trade — contest their lane";
    }
    if (val <= -6) {
      if (isDiveAssassin(enB) && isDiveVulnerable(myB)) return isRu ? "Опасный дайв — держи дистанцию, не оставайся один" : "Dangerous dive — keep range and stay near allies";
      if (myCls === "tank" && isAntiTank(enB)) return isRu ? "Анти-танк — не иди в лоб, меняйся линией" : "Anti-tank — avoid head-on fights, swap lane";
      if (isDiveAssassin(myB) && (isHardAntiAggro(enB) || enCls === "tank")) return isRu ? "Не прыгай в него — забирай других врагов" : "Don't dive them — focus softer targets";
      if (myCls === "artillery" && (isEarlyWallbreak(enB) || isDiveAssassin(enB))) return isRu ? "Ломает укрытия или прыгает — играй глубоко от команды" : "Breaks cover or dives — play deep near team";
      if (isSingleShot(myB) && isSpawner(enB)) return isRu ? "Спавны съедают патроны — пусть чистит союзник" : "Spawnables waste your ammo — let ally clear";
      if (enCls === "artillery" && !mt.isOpen) return isRu ? "Перекидывает стены — не стой в узких коридорах" : "Hits over walls — avoid tight choke points";
      if (enCls === "tank" && LOW_BURST.has(myU)) return isRu ? "Не хватает урона — кайти и зови тиммейта" : "Low burst into tank — kite and play with team";
      if (explicitBad) return isRu ? "Жёсткий контрпик — избегай 1v1, меняй фланг" : "Hard counter — avoid 1v1 and lane-swap";
      return isRu ? "Невыгодный матч-ап — играй осторожно" : "Unfavorable matchup — play defensively";
    }
    if (LOW_BURST.has(enU) && myCls === "tank") return isRu ? "Небольшое преимущество — можно давить под ультой" : "Slight edge — pressure once super is charged";
    return isRu ? "Ровная дуэль — решают дистанция и позиционка" : "Even duel — spacing and dodging decide it";
  }

  function getMapThumbUrls(m) {
    const urls = [];
    const apiId = m.apiId || MAP_API_IDS_FALLBACK[m.id];
    if (m.image) urls.push(m.image);
    if (m.id) urls.push(`maps/${m.id}.png`);
    if (apiId) urls.push(`https://cdn.brawlify.com/maps/regular/${apiId}.png`);
    return [...new Set(urls)];
  }

  function getOrderTeams() {
    const f = state.config.settings.bluePicksFirst ? "blue" : "red";
    const s = f === "blue" ? "red" : "blue";
    return [f, s, s, f, f, s];
  }

  function ensureMySlotIsBlue() {
    const order = getOrderTeams();
    const cur = state.config.settings.mySlotIndex;
    if (typeof cur !== "number" || order[cur] !== "blue") {
      const firstBlue = order.indexOf("blue");
      if (firstBlue >= 0) state.config.settings.mySlotIndex = firstBlue;
    }
  }

  function loadLocalCache() {
    try {
      const prof = localStorage.getItem("bs_player_profile");
      if (prof) {
        state.playerProfile = JSON.parse(prof);
        indexPlayerBrawlers(state.playerProfile);
      }
      const savedDraft = localStorage.getItem("bs_draft_settings_fallback");
      if (savedDraft) state.config.settings = { ...state.config.settings, ...JSON.parse(savedDraft) };
    } catch {}
  }

  function indexPlayerBrawlers(profile) {
    state.playerBrawlers.clear();
    if (!profile || !Array.isArray(profile.brawlers)) return;
    for (const pb of profile.brawlers) {
      state.playerBrawlers.set(pb.id, pb);
      const apiName = String(pb.name || "").trim().toUpperCase();
      const resolvedClass = BRAWLER_CLASS_BY_NAME[apiName];
      if (!state.brawlerMap.has(pb.id)) {
        const formatted = {
          id: pb.id, name: titleCase(pb.name), nameRu: titleCase(pb.name),
          class: resolvedClass || "damage_dealer", rarity: "epic",
          hasHypercharge: Array.isArray(pb.hyperCharges) && pb.hyperCharges.length > 0,
          tags: ["versatile"], counters: [], counteredBy: [], synergies: [],
        };
        state.meta.brawlers.push(formatted);
        state.brawlerMap.set(pb.id, formatted);
      } else if (resolvedClass) {
        state.brawlerMap.get(pb.id).class = resolvedClass;
      }
    }
  }

  function titleCase(str) {
    return String(str || "").toLowerCase().replace(/(^|[\s.-])\w/g, (m) => m.toUpperCase());
  }

  async function init() {
    loadLocalCache();
    try {
      const [metaResp, cfgResp] = await Promise.all([
        fetch("data/meta.json", { cache: "no-store" }),
        fetch("/api/config", { cache: "no-store" }),
      ]);
      if (metaResp.ok) state.meta = await metaResp.json();
      if (cfgResp.ok) {
        const serverCfg = await cfgResp.json();
        state.config.playerTag = serverCfg.playerTag || "";
        state.config.allowedIp = serverCfg.allowedIp || "";
        state.config.hasToken = !!serverCfg.hasToken;
        state.config.settings = { ...state.config.settings, ...(serverCfg.settings || {}) };
      }
    } catch (e) { console.warn("Init warning:", e); }

    state.brawlerMap.clear();
    for (const b of state.meta.brawlers) {
      const apiName = String(b.name || "").trim().toUpperCase();
      if (BRAWLER_CLASS_BY_NAME[apiName]) b.class = BRAWLER_CLASS_BY_NAME[apiName];
      state.brawlerMap.set(b.id, b);
    }
    if (state.playerProfile) indexPlayerBrawlers(state.playerProfile);

    if (!state.config.settings.seasonalMaps.length) {
      state.config.settings.seasonalMaps = state.meta.maps.filter((m) => m.inSeason).map((m) => m.id);
    }

    ensureMySlotIsBlue();
    state.selectedMap = getAvailableMaps()[0] || state.meta.maps[0] || null;
    applyScale();
    bindEvents();
    renderAll();
    document.getElementById("mapSearchInput").focus();
    // Profile Sync запускается автоматически при старте, если сохранены тег и токен.
    if (state.config.playerTag && state.config.hasToken) syncProfile();
  }

  function applyScale() {
    document.documentElement.style.setProperty("--scale", String(state.config.settings.compactScale || 1));
  }

  function getAvailableMaps() {
    if (state.config.settings.useSeasonalRotation) {
      const set = new Set(state.config.settings.seasonalMaps || []);
      const filtered = state.meta.maps.filter((m) => set.has(m.id));
      return filtered.length ? filtered : state.meta.maps;
    }
    return state.meta.maps;
  }

  function isAvailableForPick(b) {
    const pb = state.playerBrawlers.get(b.id);
    if (!pb) return false;
    return pb.power >= (state.config.settings.strictPower11 ? 11 : 9);
  }

  function isFullyReadyForMe(b) {
    const pb = state.playerBrawlers.get(b.id);
    if (!pb || !isAvailableForPick(b)) return false;
    if (!(pb.gadgets || []).length || !(pb.starPowers || []).length) return false;
    if (b.hasHypercharge && state.config.settings.penalizeHypercharge && !(pb.hyperCharges || []).length) return false;
    return true;
  }

  function pushHistory() {
    state.history.push(JSON.stringify({ phase: state.phase, bans: state.bans, picks: state.picks, activeSlot: state.activeSlot }));
    if (state.history.length > 40) state.history.shift();
  }

  function undo() {
    const last = state.history.pop();
    if (!last) return;
    const snap = JSON.parse(last);
    state.phase = snap.phase;
    state.bans = snap.bans;
    state.picks = snap.picks;
    state.activeSlot = snap.activeSlot;
    renderAll();
  }

  function resetDraft() {
    pushHistory();
    state.phase = "bans";
    state.bans = [];
    state.picks = [null, null, null, null, null, null];
    state.activeSlot = 0;
    state.searchText = "";
    state.forceShowBoard = false;
    state.lastGuidedPickId = null;
    document.getElementById("brawlerSearchInput").value = "";
    renderAll();
    document.getElementById("mapSearchInput").focus();
  }

  function onTileClick(brawlerId) {
    if (state.phase === "bans") {
      pushHistory();
      const idx = state.bans.indexOf(brawlerId);
      if (idx >= 0) state.bans.splice(idx, 1);
      else if (state.bans.length < 6) {
        state.bans.push(brawlerId);
        if (state.bans.length === 6) {
          state.phase = "picks";
          state.activeSlot = state.picks.findIndex((p) => p === null);
          if (state.activeSlot < 0) state.activeSlot = 0;
        }
      }
      renderAll();
      return;
    }
    if (state.bans.includes(brawlerId) || state.picks.includes(brawlerId)) return;
    pushHistory();
    const target = state.activeSlot >= 0 && state.activeSlot < 6 ? state.activeSlot : state.picks.findIndex((p) => p === null);
    if (target < 0) return;
    state.picks[target] = brawlerId;
    if (target === state.config.settings.mySlotIndex) {
      state.forceShowBoard = false;
    }
    const nextEmpty = state.picks.findIndex((p) => p === null);
    state.activeSlot = nextEmpty >= 0 ? nextEmpty : -1;
    state.searchText = "";
    document.getElementById("brawlerSearchInput").value = "";
    renderAll();
  }

  function scoreBrawler(b, slotOverride = null, applyOwnAccountPenalties = true, neutralSlot = false) {
    const order = getOrderTeams();
    const curSlot = slotOverride !== null
      ? slotOverride
      : (state.phase === "bans" ? 0 : (state.activeSlot >= 0 ? state.activeSlot : 0));
    const curTeam = order[curSlot] || "blue";
    const allyIds = [], enemyIds = [];
    state.picks.forEach((pid, i) => {
      if (!pid || pid === b.id) return;
      if (order[i] === curTeam) allyIds.push(pid);
      else enemyIds.push(pid);
    });
    const allies = allyIds.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    const enemies = enemyIds.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    const bannedBrawlers = state.bans.map((id) => state.brawlerMap.get(id)).filter(Boolean);

    const reasons = [];
    const addReason = (text, kind, priority = 1) => {
      if (!reasons.some((r) => r.text === text)) reasons.push({ text, kind, priority });
    };

    let score = 58;
    const uName = upName(b);
    const cls = b.class || "damage_dealer";
    const map = state.selectedMap;
    const mt = getMapTraits(map);

    // 1. Сила бойца по мете
    const tier = getTier(b);
    const plp = statPlp(b);
    if (plp) {
      score += clamp((plp.score - PLP_SCORE_MEAN) * 1.7 + (plp.wr - 0.498) * 20, -10, 9);
    } else {
      score += TIER_BONUS[tier] ?? 0;
    }
    if (tier === "S") addReason("S-Tier", "good", 2);
    else if (tier === "D" || tier === "F") addReason(`${tier}-Tier`, "warn", 2);

    // 2. Карта
    if (map) {
      const ranked = map.ranked || null;
      const isAmazing = !!(ranked && Array.isArray(ranked.amazing) && ranked.amazing.includes(b.id));
      const isGood = !!(ranked && Array.isArray(ranked.good) && ranked.good.includes(b.id));
      const hasRanked = !!(ranked && ((ranked.amazing || []).length || (ranked.good || []).length));
      const isTop = Array.isArray(map.topPicks) && map.topPicks.includes(b.id);
      const mapZ = mapStatsZ(map, b);
      const modeSt = modeMetaStats(map, b);
      const dataDriven = !!(mapZ || hasRanked);

      if (mapZ) {
        const conf = clamp(mapZ.count / 300, 0.45, 1);
        score += clamp(mapZ.z * 3.0, -6, 13) * conf;
        if (mapZ.z >= 1.5) addReason(t().reasons.mapTop, "good", 4);
        else if (mapZ.z <= -0.7 && !isTop) addReason(t().reasons.mapWeak, "warn", 2);
      }
      if (isAmazing || isGood) {
        if (isAmazing) { score += mapZ ? 5 : 10; addReason(t().reasons.rankedAmazing, "good", 5); }
        else { score += mapZ ? 2.5 : 5; addReason(t().reasons.rankedGood, "good", 3); }
      } else if (hasRanked && !mapZ && !isTop) {
        score -= 3;
      }
      if (modeSt) {
        const k = mapZ ? 0.9 : 1.4;
        score += clamp((modeSt[0] - MODE_SCORE_MEAN) * k, mapZ ? -3 : -4, mapZ ? 4 : 5);
        if (!dataDriven && modeSt[0] >= 7.0) addReason(t().reasons.modeFit, "good", 2);
      }
      if (isTop) {
        if (mapZ) score += 3;
        else if (!hasRanked) score += 10;
        if (!isAmazing && !isGood) addReason(t().reasons.mapTop, "good", 4);
      }

      if (!dataDriven) {
        const tags = new Set(b.tags || []);
        let mapFit = 0;
        for (const pt of map.preferredTags || []) if (tags.has(pt)) mapFit += 5;
        for (const nt of map.penalizedTags || []) if (tags.has(nt)) mapFit -= 9;
        score += clamp(mapFit, -16, 16);
        if (mapFit >= 9 && !isTop) addReason(t().reasons.goodMap, "good", 2);
        else if (mapFit <= -8) addReason(t().reasons.badMap, "warn", 3);
      }

      const heur = dataDriven ? 0.4 : 1;
      const addH = (v) => { score += v * heur; };
      if (mt.mode === "Knockout") {
        if ((cls === "marksman" || hasSelfPeel(b) || isHardAntiAggro(b)) && !PURE_MELEE_TANKS.has(uName)) addH(4);
        if (PURE_MELEE_TANKS.has(uName) && !mt.isBushy) addH(-9);
      } else if (mt.mode === "Bounty") {
        if (cls === "marksman" || (isDiveAssassin(b) && enemies.some((e) => e.class === "marksman" || e.class === "artillery"))) addH(5);
        if (PURE_MELEE_TANKS.has(uName)) addH(-10);
      } else if (mt.mode === "Brawl Ball") {
        if (isHardAntiAggro(b) || isAntiTank(b) || isEarlyWallbreak(b)) addH(5);
        if (cls === "marksman" && !isEarlyWallbreak(b) && !mt.isOpen) addH(-6);
      } else if (mt.mode === "Gem Grab") {
        if (cls === "controller" || SAFE_FIRST_PICKS.has(uName)) addH(4);
      } else if (mt.mode === "Hot Zone") {
        if (ZONE_CONTROLLERS.has(uName) || cls === "controller") {
          addH(7);
          if (!isTop) addReason(t().reasons.modeFit, "good", 2);
        }
        if (isSingleShot(b) && cls === "marksman") addH(-8);
      } else if (mt.mode === "Heist") {
        if (HEIST_DPS.has(uName)) {
          addH(12);
          addReason(t().reasons.modeFit, "good", 4);
        }
        if (LOW_HEIST_DPS.has(uName)) {
          addH(-14);
          addReason(t().reasons.badMap, "warn", 4);
        }
      }
    }

    // 3. Единый расчёт матч-апов против всех врагов
    const matchupList = enemies.map((eb) => ({
      enemy: eb,
      val: evaluateMatchup(b, eb, map),
    }));
    const counteredIcons = [];
    const counteredByIds = [];
    let goodCount = 0;
    let badCount = 0;

    const slotCounterMult = neutralSlot ? 1 : (curSlot === 5 ? 1.25 : curSlot >= 3 ? 1.12 : 0.95);

    for (const m of matchupList) {
      if (m.val >= 7) {
        goodCount++;
        counteredIcons.push(m.enemy.id);
        score += m.val * 0.72 * slotCounterMult;
      } else if (m.val <= -7) {
        badCount++;
        counteredByIds.push(m.enemy.id);
        score += m.val * 0.95 * slotCounterMult;
      } else {
        score += m.val * 0.4;
      }
    }

    // 4. Логика по номеру слота
    const bannedAntiTanks = bannedBrawlers.filter(isAntiTank).length;
    const bannedDive = bannedBrawlers.filter(isDiveAssassin).length;

    if (!neutralSlot && curSlot === 0) {
      if (SAFE_FIRST_PICKS.has(uName) || hasTag(b, "safe_first")) {
        score += 10;
        addReason(t().reasons.safeFirst, "good", 4);
      }
      if (RISKY_FIRST_PICKS.has(uName) || hasTag(b, "risky_first")) {
        let riskPen = 16;
        if (cls === "tank" && bannedAntiTanks >= 2) riskPen = 7;
        if (cls === "artillery" && bannedDive >= 2) riskPen = 8;
        score -= riskPen;
        addReason(t().reasons.riskyFirst, "warn", 4);
      }
    } else if (!neutralSlot && (curSlot === 3 || curSlot === 4)) {
      const teamHasAntiAggro = allies.some(isHardAntiAggro);
      const teamAllSquishy = allies.length >= 1 && allies.every((a) => isSquishy(a) && !isHardAntiAggro(a));
      if (teamAllSquishy && !teamHasAntiAggro && bannedDive < 3) {
        if (isHardAntiAggro(b)) {
          score += 9;
          addReason(t().reasons.antiLastPick, "good", 3);
        } else if (isDiveVulnerable(b)) {
          score -= 11;
          addReason(t().reasons.sharedWeakness, "warn", 4);
        }
      }
    } else if (!neutralSlot && curSlot === 5) {
      if (goodCount >= 2 && badCount === 0) {
        score += goodCount === 3 ? 18 : 12;
        addReason(t().reasons.multiCounter, "good", 5);
      }
      if (badCount >= 1) {
        score -= badCount * 9;
      }
    }

    // 5. Общие уязвимости и ремонт команды
    const enemyHasDive = enemies.some(isDiveAssassin);
    const enemyHasTank = enemies.some((e) => e.class === "tank");
    const enemyHasThrower = enemies.some((e) => e.class === "artillery");
    const alliesWeakToDive = allies.filter(isDiveVulnerable).length;
    const teamHasAntiAggro = allies.some(isHardAntiAggro);
    const teamHasAntiTank = allies.some(isAntiTank);
    const teamHasThrowerAnswer = allies.some((a) => isEarlyWallbreak(a) || isDiveAssassin(a));

    if (enemyHasDive) {
      if (alliesWeakToDive >= 1 && !teamHasAntiAggro) {
        if (isHardAntiAggro(b) && badCount === 0) {
          score += 12;
          addReason(t().reasons.savesComp, "good", 5);
        } else if (isDiveVulnerable(b)) {
          score -= 14;
          addReason(t().reasons.sharedWeakness, "warn", 5);
        }
      }
    }
    if (enemyHasTank && !teamHasAntiTank && isAntiTank(b) && badCount === 0) {
      score += 8;
      addReason(t().reasons.savesComp, "good", 4);
    }
    if (enemyHasThrower && !teamHasThrowerAnswer && (isEarlyWallbreak(b) || isDiveAssassin(b)) && badCount === 0) {
      score += 7;
    }

    // 6. Синергии и дубли ролей
    const synergyIcons = [];
    for (const ab of allies) {
      if ((b.synergies || []).includes(ab.id) || (ab.synergies || []).includes(b.id)) {
        score += 7;
        synergyIcons.push(ab.id);
      }
      if ((HEAL_SUPPORTS.has(uName) || hasTag(b, "healer")) && ab.class === "tank") {
        score += 8;
        if (!synergyIcons.includes(ab.id)) synergyIcons.push(ab.id);
      }
      if (SHIELD_SUPPORTS.has(uName) && (ab.class === "assassin" || ab.class === "tank")) {
        score += 7;
        if (!synergyIcons.includes(ab.id)) synergyIcons.push(ab.id);
      }
      if (cls === "artillery" && ab.class === "artillery") {
        score -= 16;
        addReason(t().reasons.dupRole, "warn", 4);
      }
      if (cls === "support" && ab.class === "support") {
        score -= 12;
        addReason(t().reasons.dupRole, "warn", 3);
      }
      if (cls === "tank" && ab.class === "tank" && enemies.some(isAntiTank)) {
        score -= 14;
        addReason(t().reasons.sharedWeakness, "warn", 4);
      }
    }

    if (goodCount === 1) {
      const bestEnemy = [...matchupList].sort((a, c) => c.val - a.val)[0]?.enemy;
      if (bestEnemy) addReason(`${t().reasons.counters} ${bName(bestEnemy)}`, "good", 4);
    }
    if (badCount > 0) {
      const worstEnemy = [...matchupList].sort((a, c) => a.val - c.val)[0]?.enemy;
      if (worstEnemy) addReason(`${t().reasons.countered} ${bName(worstEnemy)}`, "warn", 5);
    }
    if (synergyIcons.length) {
      const firstSyn = state.brawlerMap.get(synergyIcons[0]);
      if (firstSyn) addReason(`${t().reasons.synergy}: ${bName(firstSyn)}`, "good", 3);
    }

    // 7. Прокачка аккаунта (только для своего слота)
    const pb = applyOwnAccountPenalties ? state.playerBrawlers.get(b.id) : null;
    if (pb) {
      const hasGadget = (pb.gadgets || []).length > 0;
      const hasSP = (pb.starPowers || []).length > 0;
      const hasGear = (pb.gears || []).length > 0;
      const hasHC = (pb.hyperCharges || []).length > 0;
      const buffies = pb.buffies || null;
      const hasBuffie = buffies ? (buffies.gadget || buffies.starPower || buffies.hyperCharge) : true;
      if (!hasGadget) { score -= 22; addReason(t().reasons.noGadget, "warn", 5); }
      if (!hasSP) { score -= 22; addReason(t().reasons.noSP, "warn", 5); }
      if (!hasGear) { score -= 3; addReason(t().reasons.noGear, "warn", 1); }
      if (b.hasHypercharge && !hasHC) {
        score -= state.config.settings.penalizeHypercharge ? 20 : 3;
        addReason(t().reasons.noHC, "warn", 4);
      }
      if (buffies && !hasBuffie && state.config.settings.penalizeBuffies) {
        score -= 10;
        addReason(t().reasons.noBuffies, "warn", 3);
      }
      if (!state.config.settings.strictPower11 && pb.power < 11) score -= (11 - pb.power) * 4;
    }

    reasons.sort((a, c) => c.priority - a.priority);

    return {
      brawler: b,
      score: Math.max(15, Math.min(99, Math.round(score))),
      reasons: reasons.slice(0, 3),
      counteredIcons: counteredIcons.slice(0, 3),
      counteredByIds,
      matchupList,
      synergyIcons: synergyIcons.slice(0, 2),
      enemyIds,
      allyIds,
      loadoutAdvice: getLoadoutAdvice(b, enemies, allies),
    };
  }

  // === УМНАЯ СИСТЕМА БАНОВ (не зависит от непрокачанности твоего аккаунта) ===
  function buildBanContext(pool) {
    const map = state.selectedMap;
    const order = getOrderTeams();
    const wePickFirst = order[0] === "blue";
    const iAmFirstPick = wePickFirst && state.config.settings.mySlotIndex === 0;
    const favs = new Set(state.config.settings.favorites || []);
    const mapSummary = getMapStatsSummary(map);
    const hasMapStats = !!(mapSummary && mapSummary.n >= 15);

    const bannedBrawlers = state.bans.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    const bannedAntiTanks = bannedBrawlers.filter(isAntiTank).length;
    const bannedAntiAggro = bannedBrawlers.filter(isHardAntiAggro).length;
    const bannedClassCounts = {};
    for (const bb of bannedBrawlers) {
      const c = bb.class || "damage_dealer";
      bannedClassCounts[c] = (bannedClassCounts[c] || 0) + 1;
    }

    // Определяем топ-4 готовых бойцов пользователя на ЭТОЙ карте, чтобы банить их контрпики
    let myTopPicks = [];
    if (state.playerBrawlers.size > 0 && map) {
      const myReady = pool.filter(isFullyReadyForMe);
      const rankedPool = myReady.length >= 3 ? myReady : pool.filter(isAvailableForPick);
      const mySlot = order[state.config.settings.mySlotIndex] === "blue" ? state.config.settings.mySlotIndex : order.indexOf("blue");
      myTopPicks = rankedPool
        .map((b) => {
          const s = scoreBrawler(b, mySlot >= 0 ? mySlot : 0, true).score + (favs.has(b.id) ? 5 : 0);
          return { b, s };
        })
        .sort((a, c) => c.s - a.s)
        .slice(0, 4)
        .map((x) => x.b);
    }

    return {
      map,
      mt: getMapTraits(map),
      wePickFirst,
      iAmFirstPick,
      favs,
      hasMapStats,
      bannedAntiTanks,
      bannedAntiAggro,
      bannedClassCounts,
      myTopPicks,
    };
  }

  function scoreBan(b, banCtx) {
    const L = t();
    const map = banCtx.map;
    const mt = banCtx.mt;
    const uName = upName(b);
    const cls = b.class || "damage_dealer";
    const tier = getTier(b);
    const plp = statPlp(b);

    const reasons = [];
    const addReason = (text, kind, priority = 1) => {
      if (!reasons.some((r) => r.text === text)) reasons.push({ text, kind, priority });
    };

    let score = 50;
    let mapFit = 0;
    let strongOnMap = false;
    let weakOnMap = false;

    // 1. Сила и популярность бойца КОНКРЕТНО НА ЭТОЙ КАРТЕ (главный фактор бана)
    if (map) {
      const ranked = map.ranked || null;
      const isAmazing = !!(ranked && Array.isArray(ranked.amazing) && ranked.amazing.includes(b.id));
      const isGood = !!(ranked && Array.isArray(ranked.good) && ranked.good.includes(b.id));
      const hasRanked = !!(ranked && ((ranked.amazing || []).length || (ranked.good || []).length));
      const isTop = Array.isArray(map.topPicks) && map.topPicks.includes(b.id);
      const mapZ = mapStatsZ(map, b);
      const modeSt = modeMetaStats(map, b);
      const dataDriven = !!(mapZ || hasRanked || banCtx.hasMapStats);

      if (mapZ) {
        const conf = clamp(mapZ.count / 180, 0.55, 1);
        if (mapZ.z >= 0) {
          score += clamp(mapZ.z * 10.5, 0, 23) * conf;
        } else {
          // Жёсткий штраф за слабость на этой карте: такие бойцы не должны попадать в баны
          score += clamp(mapZ.z * 15.0, -28, 0) * conf;
        }
        score += clamp((mapZ.wr - 0.50) * 105, -8, 10) * conf;

        const popRatio = mapZ.count / mapZ.maxCount;
        if (mapZ.z > 0.15 || isAmazing || isGood || isTop) {
          score += clamp(Math.sqrt(popRatio) * 8.5, 0, 8.5);
          if (popRatio >= 0.42 && mapZ.count >= 120) {
            addReason(L.banHighPick, "good", 4);
          }
        }

        if (mapZ.z >= 1.6 && conf >= 0.7) addReason(L.banMapDominant, "good", 5);
        else if (mapZ.z >= 1.05) addReason(L.reasons.mapTop, "good", 4);
        else if (mapZ.z <= -0.5 && !isTop && !isAmazing) addReason(L.reasons.mapWeak, "warn", 3);
      } else if (banCtx.hasMapStats && !isAmazing && !isGood && !isTop) {
        // По карте есть полная статистика, но этого бойца на ней почти не пикают
        score -= 12;
      }

      if (isAmazing) {
        score += mapZ ? 10 : 20;
        addReason(L.reasons.rankedAmazing, "good", 6);
      } else if (isGood) {
        score += mapZ ? 4.5 : 11;
        addReason(L.reasons.rankedGood, "good", 4);
      } else if (hasRanked && !isTop && (!mapZ || mapZ.z < 0.8)) {
        score -= 9;
      }

      if (isTop) {
        score += mapZ ? 4 : (hasRanked ? 6 : 15);
        if (!isAmazing && !isGood) addReason(L.reasons.mapTop, "good", 4);
      }

      if (modeSt) {
        const k = mapZ ? 0.9 : 2.1;
        score += clamp((modeSt[0] - MODE_SCORE_MEAN) * k, mapZ ? -3 : -6, mapZ ? 4 : 8);
        if (!dataDriven && modeSt[0] >= 7.0) addReason(L.reasons.modeFit, "good", 3);
      }

      if (!dataDriven) {
        const tags = new Set(b.tags || []);
        for (const pt of map.preferredTags || []) if (tags.has(pt)) mapFit += 6;
        for (const nt of map.penalizedTags || []) if (tags.has(nt)) mapFit -= 11;
        score += clamp(mapFit, -20, 20);
        if (mapFit >= 10 && !isTop) addReason(L.reasons.goodMap, "good", 3);
        else if (mapFit <= -8) addReason(L.reasons.badMap, "warn", 3);
      }

      // Режимные угрозы (сильнее на картах без статистики плейбука, мягкая поправка при её наличии)
      const heur = dataDriven ? 0.35 : 1;
      const addH = (v) => { score += v * heur; };
      if (mt.mode === "Heist") {
        if (HEIST_DPS.has(uName)) { addH(13); if (!dataDriven) addReason(L.reasons.modeFit, "good", 4); }
        if (LOW_HEIST_DPS.has(uName)) addH(-14);
      } else if (mt.mode === "Hot Zone") {
        if (ZONE_CONTROLLERS.has(uName) || cls === "controller") { addH(8); if (!dataDriven && !isTop) addReason(L.reasons.modeFit, "good", 3); }
        if (isSingleShot(b) && cls === "marksman") addH(-8);
      } else if (mt.mode === "Bounty") {
        if (cls === "marksman") addH(6);
        if (PURE_MELEE_TANKS.has(uName)) addH(-11);
      } else if (mt.mode === "Knockout") {
        if (cls === "marksman" || hasSelfPeel(b)) addH(4);
        if (PURE_MELEE_TANKS.has(uName) && !mt.isBushy) addH(-10);
      } else if (mt.mode === "Brawl Ball") {
        if (isHardAntiAggro(b) || isAntiTank(b) || isEarlyWallbreak(b)) addH(6);
        if (cls === "marksman" && !isEarlyWallbreak(b) && !mt.isOpen) addH(-7);
      } else if (mt.mode === "Gem Grab") {
        if (cls === "controller") addH(5);
      }

      strongOnMap = isAmazing || isGood || isTop || (mapZ ? mapZ.z >= 0.45 : (!dataDriven && mapFit >= 6));
      weakOnMap = (mapZ && mapZ.z <= -0.35 && !isAmazing && !isTop) || (banCtx.hasMapStats && !mapZ && !isAmazing && !isGood && !isTop) || (!dataDriven && mapFit <= -6);

      // Опасные узкоспециализированные ластпики карты (Chuck на Ограблении, метатели за стенами и т.п.)
      if (strongOnMap && (isAmazing || isTop || (mapZ && mapZ.z >= 1.1))) {
        if (RISKY_FIRST_PICKS.has(uName) || cls === "artillery" || isDiveAssassin(b) || uName === "CHUCK") {
          score += 4;
          addReason(L.banLastPickThreat, "good", 4);
        }
      }
    }

    // 2. Общая сила в мете (умеренный вес — не перебивает карту)
    if (plp) {
      score += clamp((plp.score - PLP_SCORE_MEAN) * 1.4 + (plp.wr - 0.498) * 16, -8, 7);
    } else {
      score += (TIER_BONUS[tier] ?? 0) * 0.65;
    }
    if (tier === "S" && !weakOnMap) addReason("S-Tier", "good", 3);

    // 3. Контекст драфта: кто 1-й пик, уже сделанные баны и защита ТВОЕГО пула на карте
    if (!banCtx.wePickFirst && strongOnMap && (SAFE_FIRST_PICKS.has(uName) || hasTag(b, "safe_first"))) {
      score += 4.5;
      addReason(L.banEnemyFirst, "good", 5);
    }

    if (!weakOnMap) {
      if (banCtx.bannedAntiTanks >= 2 && cls === "tank") {
        score += 6;
        addReason(L.banTanksOpen, "good", 5);
      }
      if (banCtx.bannedAntiAggro >= 2 && isDiveAssassin(b)) {
        score += 5;
        addReason(L.banDiveOpen, "good", 4);
      }
    }

    if ((banCtx.bannedClassCounts[cls] || 0) >= 2 && !(map?.ranked?.amazing || []).includes(b.id)) {
      score -= 3.5;
    }

    const protectsIcons = [];
    if (!weakOnMap && banCtx.myTopPicks.length) {
      const threatened = banCtx.myTopPicks.filter((myB) => myB.id !== b.id && evaluateMatchup(myB, b, map) <= -7);
      for (const tb of threatened.slice(0, 3)) protectsIcons.push(tb.id);
      if (threatened.length >= 2) {
        score += 8;
        addReason(L.banCountersYours, "good", 6);
      } else if (threatened.length === 1) {
        score += 3.5;
        if (strongOnMap) addReason(`${L.reasons.counters} ${bName(threatened[0])}`, "good", 4);
      }
    }

    // 4. Умный учёт твоего профиля (без штрафа за непрокачанных у ТЕБЯ бойцов!)
    const ownedReady = isFullyReadyForMe(b);
    const isFav = banCtx.favs.has(b.id);
    if (banCtx.wePickFirst) {
      if (ownedReady) {
        if (banCtx.iAmFirstPick) {
          score -= isFav ? 24 : 18;
          addReason(L.banKeepFirst, "warn", 7);
        } else {
          score -= isFav ? 10 : 5;
          addReason(L.banOwned, "warn", 2);
        }
      } else {
        score += 1.5;
      }
    } else if (!ownedReady) {
      score += 1.5;
    }

    reasons.sort((a, c) => c.priority - a.priority);

    return {
      brawler: b,
      score: Math.max(15, Math.min(99, Math.round(score))),
      reasons: reasons.slice(0, 3),
      counteredIcons: [],
      counteredByIds: [],
      matchupList: [],
      synergyIcons: [],
      protectsIcons,
      enemyIds: [],
      allyIds: [],
      loadoutAdvice: null,
    };
  }

  function getLaneInfo(b) {
    const L = t();
    const cls = b.class || "damage_dealer";
    const upper = upName(b);
    const mt = getMapTraits(state.selectedMap);
    const roles = (b.loadout && b.loadout.mapRoles) || [];
    const hasMid = roles.includes("Mid Lane"), hasSide = roles.includes("Side Lane");
    let lane;
    if (hasMid && hasSide) lane = "both";
    else if (hasMid) lane = "mid";
    else if (hasSide) lane = "side";
    else if (cls === "marksman") lane = "mid";
    else if (cls === "controller") lane = "mid";
    else if (cls === "artillery") lane = "both";
    else if (cls === "support") lane = MID_SUPPORTS.has(upper) ? "mid" : "side";
    else if (hasTag(b, "long_range")) lane = "both";
    else lane = "side";

    const where = lane === "mid" ? L.laneMid
      : lane === "both" ? L.laneBoth
      : (mt.isBushy && cls !== "marksman" ? L.laneSideBush : L.laneSide);
    const hint = lane === "mid" ? L.laneHintMid : lane === "both" ? L.laneHintBoth : L.laneHintSide;
    return { lane, where, hint };
  }

  function getLaneChip(b) {
    const info = getLaneInfo(b);
    return `📍 ${info.where} — ${info.hint}`;
  }

  function pickKeyAlly(b, allyIds, synergyIcons) {
    if (synergyIcons.length) return state.brawlerMap.get(synergyIcons[0]) || null;
    if (!allyIds.length) return null;
    const allies = allyIds.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    allies.sort((a, c) => (ALLY_PRIORITY[c.class] ?? 0) - (ALLY_PRIORITY[a.class] ?? 0));
    return allies[0] || null;
  }

  // === Сборки бойцов ===
  const PLP_MODE_CODE = {
    Bounty: "BOUNTY", "Brawl Ball": "BRAWL_BALL", "Gem Grab": "GEM_GRAB",
    Heist: "HEIST", "Hot Zone": "HOT_ZONE", Knockout: "KNOCKOUT",
  };
  const GEAR_CODE_TO_ID = {
    SPEED: 62000000, HEALTH: 62000001, DAMAGE: 62000002, VISION: 62000003, SHIELD: 62000004,
    RELOAD: 62000005, SUPERCHARGE: 62000006, GADGET: 62000017, PET: 62000014,
  };

  function loadoutRuleMatches(when, ctx) {
    const w = when || {};
    if (Array.isArray(w.modes) && w.modes.length && !w.modes.includes(ctx.modeCode)) return false;
    if (Array.isArray(w.selfRolesAny) && w.selfRolesAny.length && !w.selfRolesAny.some((r) => ctx.selfRoles.includes(r))) return false;
    if (Array.isArray(w.enemyRolesAny) && w.enemyRolesAny.length && !w.enemyRolesAny.some((r) => ctx.enemyRoles.includes(r))) return false;
    if (Array.isArray(w.allyRolesAny) && w.allyRolesAny.length && !w.allyRolesAny.some((r) => ctx.allyRoles.includes(r))) return false;
    if (Array.isArray(w.enemyBrawlerIdsAny) && w.enemyBrawlerIdsAny.length && !w.enemyBrawlerIdsAny.some((id) => ctx.enemyIds.includes(id))) return false;
    return true;
  }

  function rolesOf(list) {
    const set = new Set();
    for (const b of list) for (const r of ((b && b.loadout && b.loadout.roles) || [])) set.add(r);
    return [...set];
  }

  function pickSlotItem(rules, items, ctx) {
    if (!items || !items.length) return null;
    const rule = (rules || []).find((r) => loadoutRuleMatches(r.when, ctx));
    const item = items[((rule && rule.slot) || 1) - 1] || items[0];
    return item ? { id: item.id, name: item.name, why: (rule && rule.why) || "" } : null;
  }

  function pickGears(lo, ctx) {
    const shared = state.meta.loadouts || {};
    let codes = null;
    const own = (lo.gearRules || []).find((r) => loadoutRuleMatches(r.when, ctx));
    let why = "";
    if (own) { codes = own.codes; why = own.why || ""; }
    else {
      const sh = (shared.gearRules || []).find((r) => loadoutRuleMatches(r.when, ctx));
      codes = sh ? sh.codes : shared.fallbackGearCodes;
      why = (sh && sh.why) || "";
    }
    const pool = new Map((lo.gears || []).map((g) => [g.id, g.name]));
    const out = [];
    for (const c of codes || []) {
      const name = c === "MYTHIC" ? lo.mythicGear : pool.get(GEAR_CODE_TO_ID[c]);
      if (name && !out.includes(name)) out.push(name);
      if (out.length >= 2) break;
    }
    if (!out.length) for (const g of (lo.gears || []).slice(0, 2)) out.push(g.name);
    return { list: out, why };
  }

  function getLoadoutAdvice(b, enemyBrawlers, allyBrawlers) {
    const lo = b.loadout;
    if (!lo) return null;
    const map = state.selectedMap;
    const ctx = {
      modeCode: (map && PLP_MODE_CODE[map.mode]) || "",
      selfRoles: lo.roles || [],
      enemyRoles: rolesOf(enemyBrawlers),
      allyRoles: rolesOf(allyBrawlers),
      enemyIds: enemyBrawlers.map((e) => e.id),
    };
    const gInfo = pickGears(lo, ctx);
    return {
      gadget: pickSlotItem(lo.gadgetRules, lo.gadgets, ctx),
      starPower: pickSlotItem(lo.starPowerRules, lo.starPowers, ctx),
      gears: gInfo.list,
      gearsWhy: gInfo.why,
    };
  }

  function localizeLoadoutWhy(why, isRu) {
    if (!why || !isRu) return why || "";
    const low = why.toLowerCase();
    if (low.includes("pro-preferred gadget")) return "Основной про-гаджет для этого бойца.";
    if (low.includes("pro-preferred star power")) return "Основная про-пассивка для этого бойца.";
    if (low.includes("into aggro")) return "Против агрессии (танков/убийц) — для сейва и отталкивания.";
    if (low.includes("aggro pressure is absent")) return "Агрессии нет — бери на урон и вскрытие стен.";
    if (low.includes("heist")) return "Максимум урона по сейфу в Ограблении.";
    if (low.includes("tank")) return "Усиливает игру против танков.";
    if (low.includes("bush")) return "Полезно на кустовой карте.";
    return why;
  }

  function getTacticsBadges(item) {
    const b = item.brawler;
    const isRu = state.config.settings.uiLang === "ru";
    const cls = b.class || "damage_dealer";
    const upper = upName(b);
    const chips = [];

    chips.push({ text: getLaneChip(b), kind: "good" });

    const sortedBest = [...(item.matchupList || [])].sort((a, c) => c.val - a.val);
    const sortedWorst = [...(item.matchupList || [])].sort((a, c) => a.val - c.val);

    const bestTarget = sortedBest.find((m) => m.val >= 2)?.enemy || null;
    const worstThreat = sortedWorst.find((m) => m.val <= -6 && m.enemy.id !== bestTarget?.id)?.enemy || null;

    if (cls === "support") {
      const keyAlly = pickKeyAlly(b, item.allyIds, item.synergyIcons);
      if (keyAlly) {
        let prefix;
        if (SHIELD_SUPPORTS.has(upper)) prefix = isRu ? "🛡 Щит:" : "🛡 Shield:";
        else if (HEAL_SUPPORTS.has(upper) || hasTag(b, "healer")) prefix = isRu ? "💚 Хил:" : "💚 Heal:";
        else prefix = isRu ? "🤝 Играй с:" : "🤝 With:";
        chips.push({ text: `${prefix} ${bName(keyAlly)}`, kind: "good" });
      }
      if (worstThreat) {
        chips.push({ text: `${isRu ? "👀 Следи за:" : "👀 Watch:"} ${bName(worstThreat)}`, kind: "warn" });
      } else if (bestTarget) {
        chips.push({ text: `${isRu ? "⚔ Поук:" : "⚔ Poke:"} ${bName(bestTarget)}`, kind: "good" });
      }
    } else {
      if (bestTarget) {
        chips.push({ text: `${isRu ? "⚔ Дуэль:" : "⚔ Lane:"} ${bName(bestTarget)}`, kind: "good" });
      } else if (isAntiTank(b)) {
        chips.push({ text: isRu ? "🎯 Фокус: танки" : "🎯 Focus: tanks", kind: "good" });
      } else if (cls === "assassin") {
        chips.push({ text: isRu ? "🎯 Фокус: тыл" : "🎯 Focus: backline", kind: "good" });
      }

      if (worstThreat) {
        chips.push({ text: `${isRu ? "👀 Следи за:" : "👀 Watch:"} ${bName(worstThreat)}`, kind: "warn" });
      }
    }

    return chips;
  }

  function getMyPickedContext() {
    if (state.phase !== "picks") return null;
    const order = getOrderTeams();
    const mySlot = state.config.settings.mySlotIndex;
    if (typeof mySlot !== "number" || mySlot < 0 || mySlot >= 6) return null;
    if (order[mySlot] !== "blue") return null;
    const myBid = state.picks[mySlot];
    if (!myBid) return null;
    const brawler = state.brawlerMap.get(myBid);
    if (!brawler) return null;

    const allies = [];
    const enemies = [];
    let missingEnemies = 0;
    order.forEach((team, idx) => {
      const pid = state.picks[idx];
      if (team === "blue") {
        if (idx !== mySlot && pid) {
          const ab = state.brawlerMap.get(pid);
          if (ab) allies.push({ brawler: ab, slot: idx });
        }
      } else {
        if (pid) {
          const eb = state.brawlerMap.get(pid);
          if (eb) enemies.push({ brawler: eb, slot: idx });
        } else {
          missingEnemies++;
        }
      }
    });

    return { mySlot, brawler, allies, enemies, missingEnemies };
  }

  function buildGameplanTips(b, map, laneInfo, enemies, allies, matchupList, isRu) {
    const tips = [];
    const mt = getMapTraits(map);
    const cls = b.class || "damage_dealer";
    const uName = upName(b);

    // 1. Карта и рельеф
    if (mt.isBushy) {
      tips.push(isRu
        ? "Кустовая карта: постоянно просвечивай кусты перед заходом и не отдавай контроль крайних дорожек."
        : "Bushy map: scout bushes before stepping up and contest side-lane vision.");
    } else if (mt.isWalled) {
      tips.push(isRu
        ? (isEarlyWallbreak(b)
          ? "Вскрой ключевые стены в начале раунда, чтобы лишить врагов укрытий."
          : cls === "artillery"
          ? "Держись за ключевыми стенами и перекрывай проходы к центру."
          : "Играй от углов и стен, не подставляйся под перекрёстный огонь.")
        : (isEarlyWallbreak(b)
          ? "Open key walls early to deny enemy cover."
          : cls === "artillery"
          ? "Anchor behind key walls and deny choke points."
          : "Play around corners and avoid getting pinched."));
    } else if (mt.isOpen) {
      tips.push(isRu
        ? "Открытая карта: держи максимальную дистанцию, двигайся непредсказуемо и не сближайся в одну точку с командой."
        : "Open map: hold max range, weave dodges, and avoid stacking with teammates.");
    }

    // 2. Задача в режиме
    if (mt.mode === "Gem Grab") {
      tips.push(isRu
        ? (laneInfo.lane === "mid"
          ? "Захват кристаллов: собирай гемы в центре, не рискуй с 5+ гемами и отступай заранее на отсчёте."
          : "Захват кристаллов: выигрывай фланг и сдвигайся в центр, чтобы прикрывать своего мидера с гемами.")
        : (laneInfo.lane === "mid"
          ? "Gem Grab: carry gems from mid, stop taking risks at 5+ gems, and retreat early on countdown."
          : "Gem Grab: win your flank then pinch mid to protect your gem carrier."));
    } else if (mt.mode === "Brawl Ball") {
      tips.push(isRu
        ? (isEarlyWallbreak(b)
          ? "Броулбол: сломай стенку перед вражескими воротами — это откроет прямой гол."
          : isHardAntiAggro(b)
          ? "Броулбол: экономь ульту/гаджет под влёт врагов с мячом и не оставляй ворота пустыми."
          : "Броулбол: сначала забери преимущество по фрагам (3v2), и только потом заноси мяч.")
        : (isEarlyWallbreak(b)
          ? "Brawl Ball: open the enemy goal wall early to unlock easy shots."
          : isHardAntiAggro(b)
          ? "Brawl Ball: save super/gadget to stop ball-carrier rushes."
          : "Brawl Ball: win your lane for a 3v2 advantage before pushing the ball."));
    } else if (mt.mode === "Knockout") {
      tips.push(isRu
        ? "Нокаут: не разменивайся 1 в 1 первым, копи ульту без лишнего риска и играй на сужение дыма."
        : "Knockout: avoid trading first death, charge super safely, and control the endgame smoke.");
    } else if (mt.mode === "Bounty") {
      tips.push(isRu
        ? "Награда за поимку: контролируй синюю звезду и, выйдя вперёд по очкам, уходи в жёсткую оборону."
        : "Bounty: contest the blue star and play strictly defensive once you hold the lead.");
    } else if (mt.mode === "Hot Zone") {
      tips.push(isRu
        ? "Горячая зона: дави врага за пределами круга, не стой вдвоём на одной точке против сплеша."
        : "Hot Zone: push enemies back outside the ring and don't stack against splash damage.");
    } else if (mt.mode === "Heist") {
      tips.push(isRu
        ? (HEIST_DPS.has(uName)
          ? "Ограбление: ищи прорыв к вражескому сейфу и реализовывай гиперзаряд/ульту строго в сейф."
          : "Ограбление: в первую очередь встречай вражеских дамагеров по сейфу и помогай своим пройти линию.")
        : (HEIST_DPS.has(uName)
          ? "Heist: look for base-race openings and dump super/hypercharge into the enemy safe."
          : "Heist: prioritize shutting down enemy safe-DPS before pushing forward."));
    }

    // 3. Конкретный фокус по врагам
    const sortedBest = [...matchupList].sort((a, c) => c.val - a.val);
    const sortedWorst = [...matchupList].sort((a, c) => a.val - c.val);
    const goodTargets = sortedBest.filter((m) => m.val >= 6).map((m) => bName(m.enemy));
    const badThreats = sortedWorst.filter((m) => m.val <= -6).map((m) => bName(m.enemy));

    if (goodTargets.length) {
      tips.push(isRu
        ? `Перестраивайся на линию против ${goodTargets.join(" / ")} — это твои главные цели.`
        : `Rotate onto ${goodTargets.join(" / ")} — they are your best matchups.`);
    }
    if (badThreats.length) {
      tips.push(isRu
        ? `Не лезь 1v1 в ${badThreats.join(" / ")}: держи сейв-кнопку или меняйся флангом с тиммейтом.`
        : `Avoid 1v1s into ${badThreats.join(" / ")}: save disengage tools or swap lanes with an ally.`);
    }

    return tips.slice(0, 4);
  }

  function renderMyBrawlerGuide(ctx) {
    const vp = document.getElementById("gridViewport");
    const board = document.getElementById("classBoard");
    let guideEl = document.getElementById("myGuideView");
    if (!guideEl) {
      guideEl = document.createElement("div");
      guideEl.id = "myGuideView";
      guideEl.className = "my-guide";
      vp.appendChild(guideEl);
    }

    board.classList.add("hidden");
    guideEl.classList.remove("hidden");
    vp.classList.add("guide-mode");
    guideEl.innerHTML = "";

    const L = t();
    const isRu = state.config.settings.uiLang === "ru";
    const b = ctx.brawler;
    const map = state.selectedMap;
    const item = scoreBrawler(b, ctx.mySlot, true);
    const laneInfo = getLaneInfo(b);
    const pb = state.playerBrawlers.get(b.id);
    const plpInfo = statPlp(b);
    const clsLabel = L.classes[b.class || "damage_dealer"] || "";
    const scoreCls = item.score >= 78 ? "score-high" : item.score >= 60 ? "score-mid" : "score-low";

    // --- HERO HEADER ---
    const hero = document.createElement("div");
    hero.className = "guide-hero";
    const hcOwned = pb && (pb.hyperCharges || []).length > 0;
    const heroMetaParts = [
      clsLabel,
      `${getTier(b)}-Tier`,
      plpInfo ? `Prodigy ${plpInfo.score.toFixed(1)}` : "",
      map ? `${mName(map)} (${mMode(map)})` : "",
      pb ? `P${pb.power}` : "",
    ].filter(Boolean);

    hero.innerHTML = `
      <img class="guide-hero-portrait" src="${CDN(b.id)}" alt="${bName(b)}" />
      <div class="guide-hero-info">
        <div class="guide-hero-top">
          <span class="guide-hero-name">${bName(b)}</span>
          <span class="guide-pill">${L.mySlotTag} #${ctx.mySlot + 1}</span>
          <span class="guide-pill lane">📍 ${laneInfo.where}</span>
          ${b.hasHypercharge ? `<span class="guide-pill hc">${L.loadoutHC}${pb ? (hcOwned ? " ✓" : " ⚠") : ""}</span>` : ""}
        </div>
        <div class="guide-hero-sub">${heroMetaParts.join(" · ")}</div>
      </div>
      <div class="guide-hero-actions">
        <div class="guide-score-box">
          <div class="guide-score-val ${scoreCls}">${item.score}%</div>
          <div class="guide-score-lbl">${L.guideScoreLabel}</div>
        </div>
        <button id="guideShowTableBtn" class="btn-chip">${L.showTableBtn}</button>
      </div>
    `;
    guideEl.appendChild(hero);
    hero.querySelector("#guideShowTableBtn").onclick = () => {
      state.forceShowBoard = true;
      renderAll();
    };

    // --- 3-COLUMN TACTICAL GRID ---
    const grid = document.createElement("div");
    grid.className = "guide-grid";

    // CARD 1: LANE & GAMEPLAN
    const laneCard = document.createElement("div");
    laneCard.className = "guide-card";
    const tips = buildGameplanTips(b, map, laneInfo, ctx.enemies, ctx.allies, item.matchupList, isRu);
    laneCard.innerHTML = `
      <div class="guide-card-title"><span>📍 ${L.guideLaneCard}</span></div>
      <div class="guide-lane-banner">
        <div class="guide-lane-main">${laneInfo.where}</div>
        <div class="guide-lane-desc">${laneInfo.hint}</div>
      </div>
      <ul class="guide-tips-list">
        ${tips.map((tip) => `<li>${tip}</li>`).join("")}
      </ul>
    `;
    grid.appendChild(laneCard);

    // CARD 2: BUILD / LOADOUT
    const loadoutCard = document.createElement("div");
    loadoutCard.className = "guide-card";
    const la = item.loadoutAdvice;
    const ownsByName = (arr, name) => {
      if (!pb || !name) return null;
      const target = norm(name);
      return (arr || []).some((x) => norm(x.name) === target);
    };
    const ownTagHtml = (owned) => {
      if (owned === null) return "";
      return `<span class="loadout-own ${owned ? "ok" : "miss"}">${owned ? L.guideOwned : L.guideMissing}</span>`;
    };

    let loadoutRowsHtml = "";
    if (la && la.gadget) {
      const ownG = ownsByName(pb?.gadgets, la.gadget.name);
      const whyG = localizeLoadoutWhy(la.gadget.why, isRu);
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot gadget"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutGadget}</span>
              ${ownTagHtml(ownG)}
            </div>
            <div class="loadout-val">${la.gadget.name}</div>
            ${whyG ? `<div class="loadout-why">${whyG}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (la && la.starPower) {
      const ownSP = ownsByName(pb?.starPowers, la.starPower.name);
      const whySP = localizeLoadoutWhy(la.starPower.why, isRu);
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot sp"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutSP}</span>
              ${ownTagHtml(ownSP)}
            </div>
            <div class="loadout-val">${la.starPower.name}</div>
            ${whySP ? `<div class="loadout-why">${whySP}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (la && la.gears && la.gears.length) {
      const ownAllGears = pb ? la.gears.every((gn) => ownsByName(pb.gears, gn)) : null;
      const whyGears = localizeLoadoutWhy(la.gearsWhy, isRu) || (getMapTraits(map).isBushy
        ? (isRu ? "На кустовой карте скорость/обзор дают заметное преимущество." : "Speed/Vision provide extra value on bushy maps.")
        : "");
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot gears"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutGears}</span>
              ${ownTagHtml(ownAllGears)}
            </div>
            <div class="loadout-val">${la.gears.join(" + ")}</div>
            ${whyGears ? `<div class="loadout-why">${whyGears}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (b.hasHypercharge) {
      const ownHC = pb ? (pb.hyperCharges || []).length > 0 : null;
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot hc"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutHC}</span>
              ${ownTagHtml(ownHC)}
            </div>
            <div class="loadout-val">${isRu ? (ownHC === false ? "Не куплен на аккаунте" : "Копи под ключевой пуш / сейв") : (ownHC === false ? "Not unlocked on account" : "Hold for key push or counter-engage")}</div>
          </div>
        </div>
      `;
    }
    if (!loadoutRowsHtml) {
      loadoutRowsHtml = `<div class="matchup-pending">${isRu ? "Нет данных по сборке в meta.json" : "No loadout data in meta.json"}</div>`;
    }

    loadoutCard.innerHTML = `
      <div class="guide-card-title"><span>🛠 ${L.guideLoadoutCard}</span></div>
      <div class="loadout-items">${loadoutRowsHtml}</div>
    `;
    grid.appendChild(loadoutCard);

    // CARD 3: MATCHUPS & TEAMMATES
    const matchupCard = document.createElement("div");
    matchupCard.className = "guide-card";
    const sortedMatchups = [...item.matchupList].sort((a, c) => c.val - a.val);

    let enemiesHtml = "";
    if (!sortedMatchups.length) {
      enemiesHtml = `<div class="matchup-pending">${L.guideNoEnemiesYet}</div>`;
    } else {
      for (const m of sortedMatchups) {
        const kind = m.val >= 6 ? "good" : m.val <= -6 ? "warn" : "even";
        const tagText = kind === "good" ? `⚔ ${L.guideDuel}` : kind === "warn" ? `👀 ${L.guideWatch}` : `⚖ ${L.guideEven}`;
        const reason = explainMatchup(b, m.enemy, map, m.val, isRu);
        enemiesHtml += `
          <div class="matchup-item ${kind}">
            <img class="matchup-portrait" src="${CDN(m.enemy.id)}" alt="${bName(m.enemy)}" />
            <div class="matchup-info">
              <div class="matchup-head">
                <span class="matchup-name">${bName(m.enemy)}</span>
                <span class="matchup-tag ${kind}">${tagText}</span>
              </div>
              <div class="matchup-reason">${reason}</div>
            </div>
          </div>
        `;
      }
      if (ctx.missingEnemies > 0) {
        enemiesHtml += `<div class="matchup-pending">${L.guideWaitingEnemies(ctx.missingEnemies)}</div>`;
      }
    }

    let alliesHtml = "";
    if (ctx.allies.length) {
      const worstEnemy = sortedMatchups.find((m) => m.val <= -6)?.enemy || null;
      const uName = upName(b);
      for (const a of ctx.allies) {
        const ab = a.brawler;
        const isSyn = item.synergyIcons.includes(ab.id);
        let note = "";
        if (b.class === "support") {
          if (SHIELD_SUPPORTS.has(uName)) note = isRu ? "Кидай щит перед его заходом" : "Shield them before engage";
          else if (HEAL_SUPPORTS.has(uName) || hasTag(b, "healer")) note = isRu ? "Держи под хилом на разменах" : "Keep them healed in trades";
          else note = isRu ? "Поддерживай его пуш по флангу" : "Support their lane push";
        } else if (worstEnemy && evaluateMatchup(ab, worstEnemy, map) >= 6) {
          note = isRu
            ? `Прикрывает тебя от ${bName(worstEnemy)} — отдай ему этот фланг`
            : `Covers your threat ${bName(worstEnemy)} — let them take that lane`;
        } else if (isSyn) {
          note = isRu ? "Сильная связка — играйте синхронно под один пуш" : "Strong synergy — time your pushes together";
        } else {
          note = `${L.classes[ab.class || "damage_dealer"] || ""} · ${getLaneInfo(ab).where}`;
        }
        alliesHtml += `
          <div class="matchup-item ally">
            <img class="matchup-portrait" src="${CDN(ab.id)}" alt="${bName(ab)}" />
            <div class="matchup-info">
              <div class="matchup-head">
                <span class="matchup-name">${bName(ab)}</span>
                <span class="matchup-tag ally">${isSyn ? `🤝 ${L.guideSynergy}` : L.guideTeammate}</span>
              </div>
              <div class="matchup-reason">${note}</div>
            </div>
          </div>
        `;
      }
    }

    matchupCard.innerHTML = `
      <div class="guide-card-title"><span>⚔ ${L.guideMatchupsCard}</span></div>
      <div class="matchup-list">${enemiesHtml}</div>
      ${alliesHtml ? `<div class="guide-subhead">${L.guideAlliesTitle}</div><div class="matchup-list">${alliesHtml}</div>` : ""}
    `;
    grid.appendChild(matchupCard);

    guideEl.appendChild(grid);
  }

  function applyRecGlow() {
    const isBan = state.phase === "bans";
    document.querySelectorAll("#classBoard .b-tile").forEach((tile) => {
      tile.classList.remove("rec-glow", "rec-glow-top", "rec-glow-ban", "rec-glow-ban-top");
      const bid = Number(tile.dataset.brawlerId);
      const rank = state.recRankMap.get(bid);
      if (rank !== undefined) {
        if (isBan) {
          tile.classList.add("rec-glow-ban");
          if (rank === 0) tile.classList.add("rec-glow-ban-top");
        } else {
          tile.classList.add("rec-glow");
          if (rank === 0) tile.classList.add("rec-glow-top");
        }
      }
    });
  }

  let teamMapBgUrl = "";
  function applyTeamMapBg() {
    const panel = document.querySelector(".teams-panel");
    if (!panel) return;
    const map = state.selectedMap;
    const urls = map ? getMapThumbUrls(map) : [];
    if (!urls.length) { panel.style.removeProperty("--team-map-bg"); panel.classList.remove("has-map-bg"); teamMapBgUrl = ""; return; }
    const setBg = (u) => {
      if (state.selectedMap !== map) return;
      teamMapBgUrl = u;
      panel.style.setProperty("--team-map-bg", `url("${u}")`);
      panel.classList.add("has-map-bg");
    };
    if (teamMapBgUrl && urls.includes(teamMapBgUrl)) { setBg(teamMapBgUrl); return; }
    let i = 0;
    const probe = new Image();
    probe.referrerPolicy = "no-referrer";
    probe.onload = () => setBg(probe.src);
    probe.onerror = () => { i += 1; if (i < urls.length) probe.src = urls[i]; else { panel.style.removeProperty("--team-map-bg"); panel.classList.remove("has-map-bg"); } };
    probe.src = urls[i];
  }

  function renderAll() {
    const myCtx = getMyPickedContext();
    const curMyBid = myCtx ? myCtx.brawler.id : null;
    if (curMyBid && curMyBid !== state.lastGuidedPickId) {
      state.lastGuidedPickId = curMyBid;
      state.forceShowBoard = false;
    } else if (!curMyBid) {
      state.lastGuidedPickId = null;
      state.forceShowBoard = false;
    }

    applyStaticTexts();
    renderHeader();
    applyTeamMapBg();
    renderTeams();
    renderBans();
    renderPickComparison();
    renderMainViewport(myCtx);
    renderRecommendations();
  }

  function renderPickComparison() {
    const el = document.getElementById("pickCompareView");
    const vp = document.getElementById("gridViewport");
    if (!el) return;
    const done = state.phase === "picks" && state.picks.every((id) => id && state.brawlerMap.has(id));
    el.classList.toggle("hidden", !done);
    if (vp) vp.classList.toggle("has-compare", done);
    el.innerHTML = "";
    if (!done) return;

    const L = t();
    const order = getOrderTeams();
    const teams = { blue: [], red: [] };
    order.forEach((team, idx) => {
      const b = state.brawlerMap.get(state.picks[idx]);
      if (!b) return;
      teams[team].push({ idx, b, score: scoreBrawler(b, idx, false, true).score });
    });
    const total = (arr) => arr.reduce((sum, it) => sum + it.score, 0);
    const blueTotal = total(teams.blue);
    const redTotal = total(teams.red);
    const diff = blueTotal - redTotal;
    const scoreCls = (s) => (s >= 78 ? "score-high" : s >= 60 ? "score-mid" : "score-low");

    const head = document.createElement("div"); head.className = "pick-compare-head";
    const title = document.createElement("div"); title.className = "pick-compare-title"; title.textContent = L.pickCompareTitle;
    const verdict = document.createElement("div");
    verdict.className = "pick-compare-verdict" + (diff > 0 ? " blue-lead" : diff < 0 ? " red-lead" : "");
    verdict.textContent = diff === 0
      ? L.pickCompareEven(blueTotal)
      : diff > 0
        ? L.pickCompareStronger(L.blue, blueTotal, redTotal, diff)
        : L.pickCompareStronger(L.red, redTotal, blueTotal, -diff);
    head.append(title, verdict);
    el.appendChild(head);

    const grid = document.createElement("div"); grid.className = "pick-compare-teams";
    for (const team of ["blue", "red"]) {
      const card = document.createElement("div");
      const stronger = (team === "blue" && diff > 0) || (team === "red" && diff < 0);
      card.className = `pc-team pc-${team}` + (stronger ? " is-stronger" : "");
      const name = document.createElement("div"); name.className = "pc-team-name"; name.textContent = team === "blue" ? L.blue : L.red;
      card.appendChild(name);
      const rows = document.createElement("div"); rows.className = "pc-rows";
      for (const it of teams[team]) {
        const row = document.createElement("div"); row.className = "pc-row";
        const num = document.createElement("span"); num.className = "pc-slot"; num.textContent = `#${it.idx + 1}`;
        const img = document.createElement("img"); img.className = "pc-img"; img.src = CDN(it.b.id); img.alt = bName(it.b);
        const nm = document.createElement("span"); nm.className = "pc-name"; nm.textContent = bName(it.b);
        const sc = document.createElement("span"); sc.className = `pc-score ${scoreCls(it.score)}`; sc.title = L.pickCompareScoreHint; sc.textContent = String(it.score);
        row.append(num, img, nm, sc);
        rows.appendChild(row);
      }
      card.appendChild(rows);
      const sumRow = document.createElement("div"); sumRow.className = "pc-total";
      const sumLbl = document.createElement("span"); sumLbl.textContent = L.pickCompareSum;
      const sumVal = document.createElement("b"); sumVal.textContent = String(team === "blue" ? blueTotal : redTotal);
      sumRow.append(sumLbl, sumVal);
      card.appendChild(sumRow);
      grid.appendChild(card);
    }
    el.appendChild(grid);
  }

  function renderMainViewport(myCtx) {
    const vp = document.getElementById("gridViewport");
    const board = document.getElementById("classBoard");
    const guideEl = document.getElementById("myGuideView");
    const toggleBtn = document.getElementById("toggleGuideBtn");

    if (myCtx && !state.forceShowBoard) {
      renderMyBrawlerGuide(myCtx);
      if (toggleBtn) toggleBtn.classList.add("hidden");
      return;
    }

    if (guideEl) guideEl.classList.add("hidden");
    board.classList.remove("hidden");
    vp.classList.remove("guide-mode");
    renderClassBoard();

    if (toggleBtn) {
      if (myCtx) {
        toggleBtn.textContent = t().showGuideBtn(bName(myCtx.brawler));
        toggleBtn.classList.remove("hidden");
        toggleBtn.onclick = () => {
          state.forceShowBoard = false;
          renderAll();
        };
      } else {
        toggleBtn.classList.add("hidden");
      }
    }
  }

  function applyStaticTexts() {
    const L = t();
    document.getElementById("mapSearchInput").placeholder = L.searchMap;
    document.getElementById("brawlerSearchInput").placeholder = L.searchBrawler;
    document.getElementById("recTitle").textContent = state.phase === "bans" ? L.banRecsHeader : L.recsTitle;
    document.getElementById("showAllRecsLabel").textContent = L.showAllMeta;
    document.getElementById("showAllRecsToggle").checked = !!state.config.settings.showAllInRecs;
    document.getElementById("sortBtn").textContent = L.sort[state.config.settings.sortMode] || L.sort.power;
    document.getElementById("banPhaseBtn").textContent = L.banBtn;
    document.getElementById("pickPhaseBtn").textContent = L.pickBtn;
    document.getElementById("undoBtn").textContent = L.undoBtn;
    document.getElementById("favFilterBtn").classList.toggle("active", state.favOnly);
    document.getElementById("ownedFilterBtn").classList.toggle("active", state.ownedOnly);
    document.getElementById("settingsTitle").textContent = L.settings;
    document.getElementById("favHint").textContent = L.favHint;
    document.getElementById("saveSettingsBtn").textContent = L.save;
    document.getElementById("syncProfileBtn").textContent = L.sync;
  }

  function renderHeader() {
    const L = t();
    const badge = document.getElementById("phaseBadge");
    const turn = document.getElementById("turnText");
    const fpBtn = document.getElementById("firstPickBtn");
    const banBtn = document.getElementById("banPhaseBtn");
    const pickBtn = document.getElementById("pickPhaseBtn");

    fpBtn.textContent = "";
    fpBtn.classList.toggle("blue", !!state.config.settings.bluePicksFirst);
    fpBtn.classList.toggle("red", !state.config.settings.bluePicksFirst);
    fpBtn.title = state.config.settings.bluePicksFirst ? L.blueFirst : L.redFirst;

    banBtn.classList.toggle("active", state.phase === "bans");
    pickBtn.classList.toggle("active", state.phase === "picks");

    if (state.phase === "bans") {
      badge.textContent = L.banPhase; badge.classList.remove("picks");
      turn.textContent = L.bansPrompt(state.bans.length);
    } else {
      badge.textContent = L.pickPhase; badge.classList.add("picks");
      if (state.activeSlot >= 0) {
        const order = getOrderTeams();
        turn.textContent = L.pickPrompt(state.activeSlot + 1, order[state.activeSlot] === "blue" ? L.blue : L.red);
      } else turn.textContent = L.draftDone;
    }

    if (state.selectedMap) {
      document.getElementById("mapModeLabel").textContent = mMode(state.selectedMap);
      if (document.activeElement !== document.getElementById("mapSearchInput")) {
        document.getElementById("mapSearchInput").value = mName(state.selectedMap);
      }
    }
  }

  function renderTeams() {
    const order = getOrderTeams();
    const blueWrap = document.getElementById("blueSlots"), redWrap = document.getElementById("redSlots");
    blueWrap.innerHTML = ""; redWrap.innerHTML = "";
    const blueIndices = [], redIndices = [];
    order.forEach((team, idx) => (team === "blue" ? blueIndices.push(idx) : redIndices.push(idx)));

    for (const idx of blueIndices) {
      const bid = state.picks[idx], b = bid ? state.brawlerMap.get(bid) : null, pb = bid ? state.playerBrawlers.get(bid) : null;
      const div = document.createElement("div");
      div.className = "slot-blue";
      if (state.phase === "picks" && state.activeSlot === idx) div.classList.add("active");
      if (state.config.settings.mySlotIndex === idx) div.classList.add("is-me");
      div.onclick = () => { state.phase = "picks"; state.activeSlot = idx; renderAll(); };
      const num = document.createElement("div"); num.className = "pick-num"; num.textContent = String(idx + 1);
      if (b) { const img = document.createElement("img"); img.className = "slot-portrait"; img.src = CDN(b.id); div.appendChild(img); }
      else { const ph = document.createElement("div"); ph.className = "slot-placeholder"; ph.textContent = "?"; div.appendChild(ph); }
      const info = document.createElement("div"); info.className = "slot-info";
      const nm = document.createElement("div"); nm.className = "slot-name"; nm.textContent = b ? bName(b) : `${t().blue} #${idx + 1}`;
      const sub = document.createElement("div"); sub.className = "slot-sub";
      const meBtn = document.createElement("span"); meBtn.className = "me-tag"; meBtn.textContent = state.config.settings.mySlotIndex === idx ? t().me : "SET ME";
      meBtn.onclick = (e) => { e.stopPropagation(); state.config.settings.mySlotIndex = idx; state.forceShowBoard = false; persistConfigQuiet(); renderAll(); };
      sub.appendChild(meBtn);
      if (pb) { const pw = document.createElement("span"); pw.textContent = `P${pb.power}`; sub.appendChild(pw); }
      info.append(nm, sub); div.append(info, num); blueWrap.appendChild(div);
    }

    for (const idx of redIndices) {
      const bid = state.picks[idx], b = bid ? state.brawlerMap.get(bid) : null;
      const div = document.createElement("div"); div.className = "slot-red";
      if (state.phase === "picks" && state.activeSlot === idx) div.classList.add("active");
      div.onclick = () => { state.phase = "picks"; state.activeSlot = idx; renderAll(); };
      const num = document.createElement("div"); num.className = "pick-num"; num.textContent = String(idx + 1);
      if (b) {
        const img = document.createElement("img"); img.src = CDN(b.id);
        const nm = document.createElement("div"); nm.className = "slot-red-name"; nm.textContent = bName(b);
        div.append(img, nm);
      } else {
        const ph = document.createElement("div"); ph.textContent = "?"; ph.style.fontWeight = "900"; ph.style.fontSize = "22px"; ph.style.color = "rgba(255,255,255,0.35)";
        div.appendChild(ph);
      }
      div.appendChild(num); redWrap.appendChild(div);
    }
  }

  function renderBans() {
    document.getElementById("banStripLabel").textContent = `${t().banned} (${state.bans.length}/6)`;
    const wrap = document.getElementById("banSlots"); wrap.innerHTML = "";
    for (let i = 0; i < 6; i++) {
      const bid = state.bans[i];
      const div = document.createElement("div"); div.className = "ban-slot" + (bid ? " filled" : "");
      if (bid) {
        const img = document.createElement("img"); img.src = CDN(bid); div.appendChild(img);
        div.onclick = () => { pushHistory(); state.bans.splice(i, 1); renderAll(); };
      }
      wrap.appendChild(div);
    }
  }

  function sortBrawlers(list) {
    const favs = new Set(state.config.settings.favorites || []), mode = state.config.settings.sortMode || "power";
    return list.sort((a, b) => {
      const fa = favs.has(a.id) ? 1 : 0, fb = favs.has(b.id) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      if (state.phase === "bans") {
        const dtier = (TIER_RANK[getTier(b)] || 0) - (TIER_RANK[getTier(a)] || 0);
        if (dtier !== 0) return dtier;
        return bName(a).localeCompare(bName(b));
      }
      const pa = state.playerBrawlers.get(a.id), pb = state.playerBrawlers.get(b.id);
      if (mode === "power") { const dp = (pb?.power || 0) - (pa?.power || 0); if (dp !== 0) return dp; }
      else if (mode === "trophies") { const dt = (pb?.trophies || 0) - (pa?.trophies || 0); if (dt !== 0) return dt; }
      else if (mode === "rarity") { const dr = (RARITY_RANK[b.rarity] || 0) - (RARITY_RANK[a.rarity] || 0); if (dr !== 0) return dr; }
      return bName(a).localeCompare(bName(b));
    });
  }

  function renderClassBoard() {
    const board = document.getElementById("classBoard"); board.innerHTML = "";
    const q = norm(state.searchText), favs = new Set(state.config.settings.favorites || []), order = getOrderTeams();
    for (const cls of CLASS_ORDER) {
      let items = state.meta.brawlers.filter((b) => (b.class || "damage_dealer") === cls);
      if (q) items = items.filter((b) => norm(b.name).includes(q) || norm(b.nameRu).includes(q));
      if (state.favOnly) items = items.filter((b) => favs.has(b.id));
      if (state.ownedOnly) items = items.filter((b) => isAvailableForPick(b));
      if (!items.length) continue;
      items = sortBrawlers(items);

      const block = document.createElement("div"); block.className = "class-block";
      const header = document.createElement("div"); header.className = "class-header"; header.textContent = t().classes[cls] || cls;
      const grid = document.createElement("div"); grid.className = "class-grid";

      for (const b of items) {
        const pb = state.playerBrawlers.get(b.id);
        const tile = document.createElement("div");
        tile.className = `b-tile rarity-${b.rarity || "epic"}`;
        tile.title = bName(b);
        tile.dataset.brawlerId = String(b.id);
        const isBanned = state.bans.includes(b.id), pickIdx = state.picks.indexOf(b.id);
        if (isBanned) { tile.classList.add("banned"); tile.dataset.status = t().banned; }
        else if (pickIdx >= 0) {
          tile.classList.add("picked");
          if (order[pickIdx] === "red") tile.classList.add("picked-enemy");
          tile.dataset.status = `${t().picked} #${pickIdx + 1}`;
        } else if (state.playerBrawlers.size && !isAvailableForPick(b)) tile.classList.add("dimmed");

        const img = document.createElement("img"); img.src = CDN(b.id); img.alt = bName(b); img.loading = "lazy";
        img.onerror = () => { img.style.display = "none"; const fb = document.createElement("div"); fb.className = "fallback-name"; fb.textContent = bName(b); tile.appendChild(fb); };
        tile.appendChild(img);

        if (favs.has(b.id)) { const fav = document.createElement("div"); fav.className = "tile-fav"; fav.textContent = "♥"; tile.appendChild(fav); }
        if (pb) {
          const pw = document.createElement("div"); pw.className = "tile-power" + (pb.power >= 11 ? " p11" : ""); pw.textContent = String(pb.power); tile.appendChild(pw);
          const dots = document.createElement("div"); dots.className = "tile-dots";
          dots.innerHTML = `<span class="dot g ${(pb.gadgets || []).length ? "on" : ""}"></span><span class="dot sp ${(pb.starPowers || []).length ? "on" : ""}"></span><span class="dot gr ${(pb.gears || []).length ? "on" : ""}"></span>` + (b.hasHypercharge ? `<span class="dot hc ${(pb.hyperCharges || []).length ? "on" : ""}"></span>` : "");
          tile.appendChild(dots);
        }
        const nm = document.createElement("div"); nm.className = "tile-name"; nm.textContent = bName(b); tile.appendChild(nm);
        tile.onclick = () => onTileClick(b.id);
        grid.appendChild(tile);
      }
      block.append(header, grid); board.appendChild(block);
    }
    applyRecGlow();
  }

  function renderRecommendations() {
    const L = t();
    const bottomWin = document.querySelector(".bottom-window");
    const listEl = document.getElementById("recList"), ctxEl = document.getElementById("recContext");
    const isBanPhase = state.phase === "bans";

    if (bottomWin) bottomWin.classList.toggle("ban-mode", isBanPhase);
    listEl.innerHTML = "";
    state.recRankMap.clear();

    // 1. Драфт завершён
    if (!isBanPhase && state.activeSlot < 0) {
      ctxEl.textContent = state.selectedMap ? `${mName(state.selectedMap)} • ${L.draftDone}` : L.draftDone;
      const banner = document.createElement("div");
      banner.className = "rec-empty-banner";
      banner.innerHTML = `<div><div class="rec-empty-title">✓ ${L.draftDone}</div><div class="rec-empty-sub">${L.draftDoneSub}</div></div>`;
      listEl.appendChild(banner);
      applyRecGlow();
      return;
    }

    const order = getOrderTeams();
    const slot = state.activeSlot >= 0 ? state.activeSlot : 0;

    // 2. Ход противника — врагам пики НЕ подсказываем
    if (!isBanPhase && order[slot] === "red") {
      ctxEl.textContent = state.selectedMap
        ? `${mName(state.selectedMap)} • ${L.enemyTurnTitle(slot + 1)}`
        : L.enemyTurnTitle(slot + 1);
      const nextBlueSlot = order.findIndex((team, i) => team === "blue" && state.picks[i] === null);
      const banner = document.createElement("div");
      banner.className = "rec-empty-banner enemy-turn";
      banner.innerHTML = `
        <div>
          <div class="rec-empty-title">⏳ ${L.enemyTurnTitle(slot + 1)}</div>
          <div class="rec-empty-sub">${L.enemyTurnSub}</div>
        </div>
        ${nextBlueSlot >= 0 ? `<button id="previewNextAllyBtn" class="btn-chip accent">${L.previewAllyBtn(nextBlueSlot + 1)}</button>` : ""}
      `;
      listEl.appendChild(banner);
      const prevBtn = banner.querySelector("#previewNextAllyBtn");
      if (prevBtn) {
        prevBtn.onclick = () => {
          state.activeSlot = nextBlueSlot;
          renderAll();
        };
      }
      applyRecGlow();
      return;
    }

    // 3. Фаза банов (красные) или ход союзников (синие/зелёные)
    const isMySlot = !isBanPhase && slot === state.config.settings.mySlotIndex;
    const taken = new Set([...state.bans, ...state.picks.filter(Boolean)]);
    let pool = state.meta.brawlers.filter((b) => !taken.has(b.id));

    // Ограничиваем своим аккаунтом только на СВОЁМ слоте (тиммейтам показываем всю мету)
    if (!isBanPhase && isMySlot && !state.config.settings.showAllInRecs && state.playerBrawlers.size > 0) {
      pool = pool.filter((b) => isAvailableForPick(b));
    }

    if (state.selectedMap) {
      if (isBanPhase) {
        ctxEl.textContent = `${mName(state.selectedMap)} • ${L.banRecsTitle} (${state.bans.length}/6)`;
      } else {
        const who = isMySlot ? L.mySlotTag : L.allySlotTag;
        ctxEl.textContent = `${mName(state.selectedMap)} • Pick #${slot + 1} (${L.blue} · ${who})`;
      }
    } else {
      ctxEl.textContent = "";
    }

    const banCtx = isBanPhase ? buildBanContext(pool) : null;
    const scorer = isBanPhase
      ? (b) => scoreBan(b, banCtx)
      : (b) => scoreBrawler(b, slot, isMySlot);

    const topItems = pool.map(scorer).sort((a, b) => b.score - a.score).slice(0, 5);
    topItems.forEach((item, idx) => {
      const b = item.brawler;
      state.recRankMap.set(b.id, idx);

      const card = document.createElement("div");
      card.className = "rec-card" + (isBanPhase ? " ban-card" : "") + (idx === 0 ? " best" : "");
      card.onclick = () => onTileClick(b.id);
      const scoreCls = item.score >= 78 ? "score-high" : item.score >= 60 ? "score-mid" : "score-low";
      const clsLabel = L.classes[b.class || "damage_dealer"] || "";
      const plpInfo = statPlp(b);
      const recMeta = `${clsLabel} · ${getTier(b)}-Tier${plpInfo ? ` · Prodigy ${plpInfo.score.toFixed(1)}` : ""}`;
      const top = document.createElement("div"); top.className = "rec-top";
      top.innerHTML = `<img class="rec-portrait" src="${CDN(b.id)}" alt="${bName(b)}" /><div class="rec-meta"><div class="rec-name">${bName(b)}</div><div class="rec-class">${recMeta}</div><div class="rec-score ${scoreCls}">${item.score}%</div></div>`;

      const badges = document.createElement("div"); badges.className = "rec-badges";
      for (const r of item.reasons) {
        const span = document.createElement("span");
        span.className = `badge ${r.kind || ""}`;
        span.textContent = r.text;
        badges.appendChild(span);
      }

      const la = item.loadoutAdvice;
      let loRow = null;
      if (!isBanPhase && la) {
        const parts = [];
        const tips = [];
        if (la.gadget) { parts.push(`${L.loadoutGadget}: ${la.gadget.name}`); if (la.gadget.why) tips.push(la.gadget.why); }
        if (la.starPower) { parts.push(`${L.loadoutSP}: ${la.starPower.name}`); if (la.starPower.why) tips.push(la.starPower.why); }
        if (la.gears && la.gears.length) parts.push(`${L.loadoutGears}: ${la.gears.join(" + ")}`);
        if (parts.length) {
          loRow = document.createElement("div");
          loRow.className = "rec-loadout";
          loRow.textContent = parts.join(" · ");
          if (tips.length) loRow.title = tips.join(" | ");
        }
      }

      let tacticsRow = null;
      if (!isBanPhase) {
        tacticsRow = document.createElement("div");
        tacticsRow.className = "rec-tactics-badges";
        for (const chip of getTacticsBadges(item)) {
          const span = document.createElement("span");
          span.className = `badge ${chip.kind || "good"}`;
          span.textContent = chip.text;
          tacticsRow.appendChild(span);
        }
      }

      const rel = document.createElement("div"); rel.className = "rec-relations";
      if (isBanPhase && item.protectsIcons && item.protectsIcons.length) {
        const grp = document.createElement("div"); grp.className = "rel-group"; grp.innerHTML = `<span>🛡</span>`;
        item.protectsIcons.forEach((pid) => {
          const im = document.createElement("img");
          im.className = "rel-icon syn";
          im.src = CDN(pid);
          const pb = state.brawlerMap.get(pid);
          if (pb) im.title = `${L.banProtectsTitle} ${bName(pb)}`;
          grp.appendChild(im);
        });
        rel.appendChild(grp);
      }
      if (item.counteredIcons.length) {
        const grp = document.createElement("div"); grp.className = "rel-group"; grp.innerHTML = `<span>⚔</span>`;
        item.counteredIcons.forEach((cid) => { const im = document.createElement("img"); im.className = "rel-icon vs"; im.src = CDN(cid); const cb = state.brawlerMap.get(cid); if (cb) im.title = bName(cb); grp.appendChild(im); });
        rel.appendChild(grp);
      }
      if (item.synergyIcons.length) {
        const grp = document.createElement("div"); grp.className = "rel-group"; grp.innerHTML = `<span>🤝</span>`;
        item.synergyIcons.forEach((sid) => { const im = document.createElement("img"); im.className = "rel-icon syn"; im.src = CDN(sid); const sb = state.brawlerMap.get(sid); if (sb) im.title = bName(sb); grp.appendChild(im); });
        rel.appendChild(grp);
      }

      card.append(top);
      if (loRow) card.appendChild(loRow);
      card.append(badges);
      if (tacticsRow) card.appendChild(tacticsRow);
      card.append(rel);
      listEl.appendChild(card);
    });

    applyRecGlow();
  }

  function renderMapSuggestions(query) {
    const box = document.getElementById("mapSuggestions"), q = norm(query);
    const maps = getAvailableMaps().filter((m) => !q || norm(m.name).includes(q) || norm(m.nameRu).includes(q) || norm(m.mode).includes(q) || norm(m.modeRu).includes(q));
    if (!maps.length) { box.classList.add("hidden"); return; }
    box.innerHTML = "";
    maps.slice(0, 10).forEach((m, i) => {
      const row = document.createElement("div"); row.className = "suggestion-item" + (i === state.suggestionIndex ? " active" : "");
      const meta = MODE_BADGE[m.mode] || { abbr: m.mode.slice(0, 2), bg: "#334155" };
      const urls = getMapThumbUrls(m);
      const fallback = () => {
        const div = document.createElement("div");
        div.className = "suggestion-thumb-fallback";
        div.style.background = meta.bg;
        div.textContent = meta.abbr;
        return div;
      };

      if (urls.length) {
        let urlIdx = 0;
        const img = document.createElement("img");
        img.className = "suggestion-thumb";
        img.referrerPolicy = "no-referrer";
        img.alt = mName(m);
        img.onerror = () => {
          urlIdx += 1;
          if (urlIdx < urls.length) img.src = urls[urlIdx];
          else img.replaceWith(fallback());
        };
        img.src = urls[urlIdx];
        row.appendChild(img);
      } else {
        row.appendChild(fallback());
      }

      const info = document.createElement("div"); info.className = "suggestion-info";
      info.innerHTML = `<span class="suggestion-name">${mName(m)}</span><span class="suggestion-mode">${mMode(m)}</span>`;
      row.appendChild(info);
      row.onmousedown = (e) => { e.preventDefault(); selectMap(m); };
      box.appendChild(row);
    });
    box.classList.remove("hidden");
  }

  function selectMap(m) {
    state.selectedMap = m; state.suggestionIndex = -1;
    document.getElementById("mapSuggestions").classList.add("hidden");
    document.getElementById("mapSearchInput").value = mName(m);
    renderAll();
    document.getElementById("brawlerSearchInput").focus();
  }

  async function persistConfigQuiet() {
    localStorage.setItem("bs_draft_settings_fallback", JSON.stringify(state.config.settings));
    try { await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ playerTag: state.config.playerTag, allowedIp: state.config.allowedIp, settings: state.config.settings }) }); } catch {}
  }

  function openSettings() {
    const s = state.config.settings;
    document.getElementById("cfgPlayerTag").value = state.config.playerTag || "";
    document.getElementById("cfgApiToken").value = state.config.hasToken ? TOKEN_MASK : "";
    document.getElementById("cfgAllowedIp").value = state.config.allowedIp || "";
    document.getElementById("cfgUiLang").value = s.uiLang || "en";
    document.getElementById("cfgGameLang").value = s.gameLang || "en";
    document.getElementById("cfgCompactScale").value = s.compactScale || 1;
    document.getElementById("scaleVal").textContent = `${Math.round((s.compactScale || 1) * 100)}%`;
    document.getElementById("cfgStrictP11").checked = !!s.strictPower11;
    document.getElementById("cfgPenalizeHC").checked = !!s.penalizeHypercharge;
    document.getElementById("cfgPenalizeBuffies").checked = !!s.penalizeBuffies;
    document.getElementById("cfgUseSeasonMaps").checked = !!s.useSeasonalRotation;
    document.getElementById("saveStatus").textContent = "";
    renderMapPoolChecklist(""); renderFavPicker();
    document.getElementById("settingsModal").classList.remove("hidden");
  }

  function closeSettings() { document.getElementById("settingsModal").classList.add("hidden"); }

  function renderMapPoolChecklist(filter) {
    const wrap = document.getElementById("mapPoolList"); wrap.innerHTML = "";
    const q = norm(filter), sel = new Set(state.config.settings.seasonalMaps || []);
    for (const m of state.meta.maps) {
      if (q && !norm(m.name).includes(q) && !norm(m.nameRu).includes(q)) continue;
      const lbl = document.createElement("label"); lbl.className = "map-check";
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = sel.has(m.id);
      cb.onchange = () => { const cur = new Set(state.config.settings.seasonalMaps || []); if (cb.checked) cur.add(m.id); else cur.delete(m.id); state.config.settings.seasonalMaps = [...cur]; };
      const span = document.createElement("span"); span.textContent = `${mName(m)} (${mMode(m)})`;
      lbl.append(cb, span); wrap.appendChild(lbl);
    }
  }

  function toggleFavorite(id) {
    const cur = new Set(state.config.settings.favorites || []);
    if (cur.has(id)) cur.delete(id); else cur.add(id);
    state.config.settings.favorites = [...cur];
    persistConfigQuiet();
    renderFavPicker();
  }

  function renderFavPicker() {
    const vp = document.getElementById("favPickerViewport");
    const wrap = document.getElementById("favPickerGrid");
    if (!wrap) return;
    const scrollLeft = vp ? vp.scrollLeft : 0;
    wrap.innerHTML = "";
    const favs = new Set(state.config.settings.favorites || []);
    const alpha = (a, b) => bName(a).localeCompare(bName(b), undefined, { sensitivity: "base" }) || a.id - b.id;
    const L = t();
    for (const cls of CLASS_ORDER) {
      const list = state.meta.brawlers
        .filter((b) => (b.class || "damage_dealer") === cls)
        .sort((a, b) => (Number(favs.has(b.id)) - Number(favs.has(a.id))) || alpha(a, b));
      if (!list.length) continue;
      const block = document.createElement("div"); block.className = "class-block";
      const head = document.createElement("div"); head.className = "class-header"; head.textContent = L.classes[cls] || cls;
      const grid = document.createElement("div"); grid.className = "class-grid";
      for (const b of list) {
        const isFav = favs.has(b.id);
        const tile = document.createElement("div");
        tile.className = `b-tile fav-tile rarity-${b.rarity || "epic"}` + (isFav ? " is-fav" : "");
        tile.title = bName(b);
        const img = document.createElement("img"); img.src = CDN(b.id); img.alt = bName(b); img.loading = "lazy";
        const nm = document.createElement("div"); nm.className = "tile-name"; nm.textContent = bName(b);
        tile.append(img, nm);
        if (isFav) { const heart = document.createElement("span"); heart.className = "tile-fav"; heart.textContent = "♥"; tile.appendChild(heart); }
        tile.onclick = () => toggleFavorite(b.id);
        grid.appendChild(tile);
      }
      block.append(head, grid);
      wrap.appendChild(block);
    }
    if (vp) vp.scrollLeft = scrollLeft;
  }

  async function saveSettings() {
    const s = state.config.settings;
    state.config.playerTag = document.getElementById("cfgPlayerTag").value.trim();
    state.config.allowedIp = document.getElementById("cfgAllowedIp").value.trim();
    const tokenValue = document.getElementById("cfgApiToken").value.trim();
    const newToken = tokenValue && tokenValue !== TOKEN_MASK ? tokenValue : "";
    s.uiLang = document.getElementById("cfgUiLang").value;
    s.gameLang = document.getElementById("cfgGameLang").value;
    s.compactScale = parseFloat(document.getElementById("cfgCompactScale").value) || 1;
    s.strictPower11 = document.getElementById("cfgStrictP11").checked;
    s.penalizeHypercharge = document.getElementById("cfgPenalizeHC").checked;
    s.penalizeBuffies = document.getElementById("cfgPenalizeBuffies").checked;
    s.useSeasonalRotation = document.getElementById("cfgUseSeasonMaps").checked;
    applyScale();
    localStorage.setItem("bs_draft_settings_fallback", JSON.stringify(s));
    const payload = { playerTag: state.config.playerTag, allowedIp: state.config.allowedIp, settings: s };
    if (newToken) payload.apiToken = newToken;
    try {
      const resp = await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (resp.ok) {
        if (newToken) state.config.hasToken = true;
        document.getElementById("cfgApiToken").value = state.config.hasToken ? TOKEN_MASK : "";
        document.getElementById("saveStatus").textContent = t().saved;
      }
    } catch { document.getElementById("saveStatus").textContent = "Saved locally"; }
    renderAll();
    renderFavPicker();
  }

  async function syncProfile() {
    const status = document.getElementById("syncStatus");
    const tag = document.getElementById("cfgPlayerTag").value.trim() || state.config.playerTag;
    const tokenValue = document.getElementById("cfgApiToken").value.trim();
    const token = tokenValue && tokenValue !== TOKEN_MASK ? tokenValue : "";
    if (!tag) { status.textContent = "Enter Player Tag"; return; }
    status.textContent = t().syncing;
    try {
      const resp = await fetch(`/api/bs/player/${encodeURIComponent(tag)}`, { headers: token ? { "X-BS-Token": token } : {} });
      const data = await resp.json();
      if (!resp.ok) { status.textContent = data.message || `HTTP ${resp.status}`; return; }
      state.playerProfile = data; localStorage.setItem("bs_player_profile", JSON.stringify(data)); indexPlayerBrawlers(data);
      if (data.rankedRankName && /MYTHIC|LEGENDARY|MASTER|PRO/i.test(data.rankedRankName)) { state.config.settings.strictPower11 = true; document.getElementById("cfgStrictP11").checked = true; }
      status.textContent = `${t().syncOk((data.brawlers || []).length)} (${data.name})`; renderAll();
    } catch (e) { status.textContent = e.message; }
  }

  function openTokenHelp() {
    document.getElementById("tokenHelpInput").value = "";
    document.getElementById("tokenMyIp").textContent = "";
    document.getElementById("tokenHelpModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("tokenHelpInput").focus(), 0);
  }

  function closeTokenHelp() { document.getElementById("tokenHelpModal").classList.add("hidden"); }

  function confirmTokenHelp() {
    const input = document.getElementById("tokenHelpInput");
    const token = input.value.replace(/\s+/g, "").replace(/^Bearer\s*/i, "").trim();
    if (token.length < 20) {
      document.getElementById("tokenMyIp").textContent = "Вставь ключ API, полученный на developer.brawlstars.com";
      return;
    }
    document.getElementById("cfgApiToken").value = token;
    document.getElementById("saveStatus").textContent = "Токен вставлен — нажми «Сохранить»";
    closeTokenHelp();
  }

  function bindHorizontalScroll(vp, shouldSkip) {
    const skip = shouldSkip || (() => false);
    vp.addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.metaKey || skip()) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); vp.scrollLeft += e.deltaY * 1.1; }
    }, { passive: false });
    let isDown = false, moved = false, startX = 0, startScroll = 0;
    vp.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || skip()) return;
      isDown = true; moved = false; startX = e.pageX; startScroll = vp.scrollLeft;
    });
    window.addEventListener("mousemove", (e) => { if (!isDown) return; const dx = e.pageX - startX; if (Math.abs(dx) > 5) { moved = true; vp.classList.add("dragging"); vp.scrollLeft = startScroll - dx; } });
    window.addEventListener("mouseup", () => { if (!isDown) return; isDown = false; vp.classList.remove("dragging"); if (moved) setTimeout(() => { moved = false; }, 0); });
    vp.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  function bindEvents() {
    document.getElementById("firstPickBtn").onclick = () => {
      state.config.settings.bluePicksFirst = !state.config.settings.bluePicksFirst;
      ensureMySlotIsBlue();
      persistConfigQuiet();
      renderAll();
    };
    document.getElementById("banPhaseBtn").onclick = () => { state.phase = "bans"; renderAll(); };
    document.getElementById("pickPhaseBtn").onclick = () => { state.phase = "picks"; if (state.activeSlot < 0) state.activeSlot = state.picks.findIndex((p) => p === null); renderAll(); };
    document.getElementById("sortBtn").onclick = () => { const modes = ["power", "trophies", "rarity", "name"]; state.config.settings.sortMode = modes[(modes.indexOf(state.config.settings.sortMode || "power") + 1) % modes.length]; persistConfigQuiet(); renderAll(); };
    document.getElementById("favFilterBtn").onclick = () => { state.favOnly = !state.favOnly; state.forceShowBoard = true; renderAll(); };
    document.getElementById("ownedFilterBtn").onclick = () => { state.ownedOnly = !state.ownedOnly; state.forceShowBoard = true; renderAll(); };

    const bSearch = document.getElementById("brawlerSearchInput");
    bSearch.oninput = (e) => {
      state.searchText = e.target.value;
      if (state.searchText) state.forceShowBoard = true;
      renderAll();
    };
    bSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const firstTile = document.querySelector("#classBoard .b-tile:not(.banned):not(.picked)");
        if (firstTile) { firstTile.click(); bSearch.value = ""; state.searchText = ""; renderAll(); bSearch.focus(); }
      } else if (e.key === "Escape") { bSearch.value = ""; state.searchText = ""; renderAll(); }
    });

    document.getElementById("undoBtn").onclick = undo;
    document.getElementById("resetBtn").onclick = resetDraft;
    document.getElementById("settingsBtn").onclick = openSettings;
    document.getElementById("closeSettingsBtn").onclick = closeSettings;
    document.getElementById("modalBackdrop").onclick = closeSettings;
    document.getElementById("saveSettingsBtn").onclick = saveSettings;
    document.getElementById("createTokenBtn").onclick = openTokenHelp;
    document.getElementById("closeTokenHelpBtn").onclick = closeTokenHelp;
    document.getElementById("tokenHelpBackdrop").onclick = closeTokenHelp;
    document.getElementById("tokenHelpCancelBtn").onclick = closeTokenHelp;
    document.getElementById("tokenHelpOkBtn").onclick = confirmTokenHelp;
    document.getElementById("openDevPortalBtn").onclick = () => window.open("https://developer.brawlstars.com/", "_blank", "noopener,noreferrer");
    document.getElementById("tokenMyIpBtn").onclick = async () => {
      const lbl = document.getElementById("tokenMyIp");
      lbl.textContent = "Запрашиваю IP...";
      try {
        const d = await (await fetch("/api/ip")).json();
        lbl.textContent = d.ip ? `Твой IP: ${d.ip}` : "Не удалось узнать IP";
      } catch { lbl.textContent = "Не удалось узнать IP"; }
    };
    document.getElementById("syncProfileBtn").onclick = syncProfile;
    document.getElementById("checkIpBtn").onclick = async () => { try { const d = await (await fetch("/api/ip")).json(); if (d.ip) document.getElementById("cfgAllowedIp").value = d.ip; } catch {} };
    document.getElementById("showAllRecsToggle").onchange = (e) => { state.config.settings.showAllInRecs = e.target.checked; persistConfigQuiet(); renderRecommendations(); };

    const mapIn = document.getElementById("mapSearchInput");
    mapIn.onfocus = () => { mapIn.select(); renderMapSuggestions(""); };
    mapIn.oninput = () => { state.suggestionIndex = 0; renderMapSuggestions(mapIn.value); };
    mapIn.onblur = () => setTimeout(() => document.getElementById("mapSuggestions").classList.add("hidden"), 150);
    mapIn.onkeydown = (e) => {
      const items = [...document.getElementById("mapSuggestions").querySelectorAll(".suggestion-item")];
      if (e.key === "ArrowDown") { e.preventDefault(); state.suggestionIndex = Math.min(items.length - 1, state.suggestionIndex + 1); renderMapSuggestions(mapIn.value); }
      else if (e.key === "ArrowUp") { e.preventDefault(); state.suggestionIndex = Math.max(0, state.suggestionIndex - 1); renderMapSuggestions(mapIn.value); }
      else if (e.key === "Enter" && items.length) { e.preventDefault(); items[Math.max(0, state.suggestionIndex)].dispatchEvent(new MouseEvent("mousedown")); }
    };

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active"); document.getElementById(btn.dataset.tab).classList.add("active");
      };
    });

    document.getElementById("cfgCompactScale").oninput = (e) => { document.getElementById("scaleVal").textContent = `${Math.round(e.target.value * 100)}%`; document.documentElement.style.setProperty("--scale", e.target.value); };
    document.getElementById("mapPoolSearch").oninput = (e) => renderMapPoolChecklist(e.target.value);
    document.getElementById("selectAllMapsBtn").onclick = () => { state.config.settings.seasonalMaps = state.meta.maps.map((m) => m.id); renderMapPoolChecklist(document.getElementById("mapPoolSearch").value); };
    document.getElementById("clearAllMapsBtn").onclick = () => { state.config.settings.seasonalMaps = []; renderMapPoolChecklist(document.getElementById("mapPoolSearch").value); };

    document.getElementById("exportJsonBtn").onclick = () => {
      const blob = new Blob([JSON.stringify({ settings: state.config.settings, playerProfile: state.playerProfile }, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "bs-draft-backup.json"; a.click();
    };
    document.getElementById("importJsonBtn").onclick = () => document.getElementById("importJsonFile").click();
    document.getElementById("importJsonFile").onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data.settings) state.config.settings = { ...state.config.settings, ...data.settings };
        if (data.playerProfile) { state.playerProfile = data.playerProfile; localStorage.setItem("bs_player_profile", JSON.stringify(data.playerProfile)); indexPlayerBrawlers(data.playerProfile); }
        await persistConfigQuiet(); openSettings(); renderAll();
      } catch {}
    };

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      const tag = document.activeElement?.tagName;
      if (e.key === "Tab") {
        e.preventDefault();
        if (e.shiftKey) {
          undo();
        } else {
          state.phase = state.phase === "bans" ? "picks" : "bans";
          if (state.phase === "picks" && state.activeSlot < 0) state.activeSlot = state.picks.findIndex((p) => p === null);
          renderAll();
        }
        return;
      }
      if (e.key === " " && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault(); state.phase = state.phase === "bans" ? "picks" : "bans";
        if (state.phase === "picks" && state.activeSlot < 0) state.activeSlot = state.picks.findIndex((p) => p === null);
        renderAll(); return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1 && e.key !== " ") bSearch.focus();
    });

    const vp = document.getElementById("gridViewport");
    if (vp) bindHorizontalScroll(vp, () => vp.classList.contains("guide-mode"));
    const favVp = document.getElementById("favPickerViewport");
    if (favVp) bindHorizontalScroll(favVp);
  }

  window.BS_DRAFT = {
    state,
    renderAll,
    pushHistory,
    undo,
    resetDraft,
    selectMap,
    persistConfigQuiet,
  };

  init();
})();