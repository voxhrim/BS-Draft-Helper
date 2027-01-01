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
    "WENDY", "JUJU", "RUBY", "REY", "MEEPLE",
  ]);
  const DIVE_ASSASSINS = new Set([
    "EDGAR", "MORTIS", "MICO", "BUZZ", "FANG", "MELODIE", "LILY", "KENJI",
    "SHADE", "LEON", "KIT", "DARRYL", "SAM", "ALLI", "GIGI", "NORI",
    "KAZE", "STARR NOVA", "CORDELIUS",
  ]);
  const LONG_RANGE_DIVE = new Set([
    "FANG", "MELODIE", "LEON", "MORTIS", "GRAY", "KENJI", "KAZE", "STARR NOVA", "NORI",
  ]);
  const MELEE_BURST_DUELISTS = new Set([
    "EDGAR", "BUZZ", "CORDELIUS", "KENJI", "LILY", "FANG", "DARRYL", "SAM", "KAZE", "NORI",
  ]);
  const LOW_DPS_ASSASSINS = new Set(["MORTIS", "MICO"]);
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
    "MINA", "CHESTER", "NORI", "MICO", "KAZE", "ANGELO", "PIERCE",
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
  const TIER_VAL = { S: 0.055, A: 0.025, B: 0.0, C: -0.035, D: -0.075, F: -0.115 };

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
      lowRankPick: "Pick for your team",
      rankLabel: "Ranked Elo",
      draftDone: "Draft complete",
      blue: "BLUE", red: "RED", blueFirst: "BLUE 1st", redFirst: "RED 1st",
      searchMap: "Search map...", searchBrawler: "найти 🔍",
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
        punishRisk: "Punish risk:", safePick: "Hard to counter",
        laneBalance: "Lane balance", offMap: "Off-map pick", heistDps: "Safe DPS",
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
      enemyPickLabel: "⚔ ENEMY PICK",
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
      lowRankPick: "Пик для своей команды",
      rankLabel: "Рейтинговый Elo",
      draftDone: "Драфт завершён",
      blue: "СИНИЕ", red: "КРАСНЫЕ", blueFirst: "СИНИЕ 1-е", redFirst: "КРАСНЫЕ 1-е",
      searchMap: "Поиск карты...", searchBrawler: "найти 🔍",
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
        punishRisk: "Риск ответа:", safePick: "Трудно законтрить",
        laneBalance: "Баланс линий", offMap: "Не для этой карты", heistDps: "Урон по сейфу",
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
      enemyPickLabel: "⚔ ПИК ВРАГА",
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
  const mapViabilityCache = new WeakMap();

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
      const sortedScores = [...vals].sort((a, c) => c - a);
      const maxScore = sortedScores[0] ?? 8.5;
      const minScore = sortedScores[sortedScores.length - 1] ?? 5.0;
      const battles = Number(map.battleCount) || Math.max(5000, counts.reduce((s, x) => s + x, 0) / 6);
      stat = { mu, sd, n: vals.length, maxCount, sortedScores, maxScore, minScore, battles };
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
  function hasRole(b, role) {
    return Array.isArray(b?.loadout?.roles) && b.loadout.roles.includes(role);
  }
  function getMapRoles(b) {
    return Array.isArray(b?.loadout?.mapRoles) ? b.loadout.mapRoles : [];
  }

  function isHardAntiAggro(b) {
    return HARD_ANTI_AGGRO.has(upName(b)) || hasTag(b, "anti_aggro") || hasRole(b, "Assassin Counter");
  }
  function hasSelfPeel(b) {
    return SELF_PEEL.has(upName(b)) || isHardAntiAggro(b);
  }
  function isDiveAssassin(b) {
    return DIVE_ASSASSINS.has(upName(b)) || b?.class === "assassin" || hasRole(b, "Assassin");
  }
  function isAntiTank(b) {
    return ANTI_TANK.has(upName(b)) || hasTag(b, "anti_tank") || hasRole(b, "Tank Counter");
  }
  function isEarlyWallbreak(b) {
    return EARLY_WALLBREAK.has(upName(b)) || hasRole(b, "Wall Breaker");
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
  function isThrower(b) {
    return b?.class === "artillery" || hasRole(b, "Thrower") || hasTag(b, "thrower");
  }
  function isHeistDps(b) {
    return HEIST_DPS.has(upName(b)) || hasRole(b, "Heist DPS");
  }
  function isTank(b) {
    return b?.class === "tank" || (hasRole(b, "Tank") && b?.class !== "assassin");
  }

  function getMapTraits(map) {
    if (!map) return { isBushy: false, isWalled: false, isOpen: false, pureOpen: false, mode: "" };
    const text = `${map.name || ""} ${map.nameRu || ""}`.toLowerCase();
    const pref = new Set(map.preferredTags || []);
    const explicit = map.traits && typeof map.traits === "object" ? map.traits : {};
    const pick = (key, fallback) => (typeof explicit[key] === "boolean" ? explicit[key] : fallback);
    const isBushy = pick("bushy", pref.has("bushy") || pref.has("bush") || /center stage|в центре|sneaky|зловредн|double swoosh|вжух|snake|змеин|hard rock|роковая/.test(text));
    const isWalled = pick("walled", pref.has("thrower") || pref.has("walled") || pref.has("closed") ||
      /belle|ущелье|hot potato|parallel|параллель|triple dribble|трипл|pinball|пинбол|pit stop|пит-стоп|dueling|муравь|flaring|феникс|layer cake|торт|canal|канал|goldarm|undermine|подрыв/.test(text));
    const isOpen = pick("open", pref.has("long_range") || pref.has("open") ||
      /shooting star|падающая|out in the open|в чистом|new horizons|новые горизонты|bridge too far|моста|safe zone|укрытие|dry season|засуха|deep end|open zone|открыто|hideout|no excuses/.test(text));
    return { isBushy, isWalled, isOpen, pureOpen: isOpen && !isWalled && !isBushy, mode: map.mode || "" };
  }

  // === СЛОЙ 0: ИГРАБЕЛЬНОСТЬ НА КАРТЕ И КОРЗИНЫ (A / B / C) ===
  function getMapViability(b, map) {
    if (!map) {
      return {
        v: 0.66, bucket: "A", rank: null, ms: null,
        isAmazing: false, isGood: false, isTop: false,
        hasMs: false, hasRanked: false, modeSt: null, mapFit: 0,
      };
    }
    let perMap = mapViabilityCache.get(map);
    if (!perMap) {
      perMap = new Map();
      mapViabilityCache.set(map, perMap);
    }
    const cached = perMap.get(b.id);
    if (cached) return cached;

    const mt = getMapTraits(map);
    const uName = upName(b);
    const cls = b.class || "damage_dealer";
    const summary = getMapStatsSummary(map);
    const hasMs = !!(summary && summary.n >= 15);
    const ranked = map.ranked || null;
    const isAmazing = !!(ranked && Array.isArray(ranked.amazing) && ranked.amazing.includes(b.id));
    const isGood = !!(ranked && Array.isArray(ranked.good) && ranked.good.includes(b.id));
    const hasRanked = !!(ranked && ((ranked.amazing || []).length || (ranked.good || []).length));
    const isTop = Array.isArray(map.topPicks) && map.topPicks.includes(b.id);
    const modeSt = modeMetaStats(map, b);
    const rawMs = map.mapStats && map.mapStats[String(b.id)];
    const ms = Array.isArray(rawMs) && Number.isFinite(rawMs[0])
      ? {
          score: Number(rawMs[0]),
          wr: Number.isFinite(rawMs[1]) ? Number(rawMs[1]) : 0.5,
          ur: Number.isFinite(rawMs[2]) ? Number(rawMs[2]) : 0,
          count: Number(rawMs[3]) || 0,
          maxCount: summary ? summary.maxCount : 1,
        }
      : null;

    const tags = new Set(b.tags || []);
    let mapFit = 0;
    for (const pt of map.preferredTags || []) if (tags.has(pt)) mapFit += 5;
    for (const nt of map.penalizedTags || []) if (tags.has(nt)) mapFit -= 8;

    let v = 0.44;
    let rank = null;

    if (hasMs) {
      const prior = clamp(summary.battles * 0.010, 120, 500);
      const lowFloor = Math.max(4.8, summary.minScore - 0.15);
      const denom = Math.max(2.2, summary.maxScore - lowFloor);

      if (ms) {
        rank = summary.sortedScores.filter((x) => x > ms.score).length + 1;
        const scNorm = clamp((ms.score - lowFloor) / denom, 0, 1);
        const wrSmooth = (ms.wr * ms.count + 0.50 * prior) / (ms.count + prior);
        const wrAdj = clamp((wrSmooth - 0.50) * 0.85, -0.08, 0.09);
        const urRel = ms.ur >= 0.030 ? 1.0 : (0.82 + 0.18 * (ms.ur / 0.030));
        v = (0.43 + 0.42 * scNorm + wrAdj) * urRel;
        if (isAmazing) v += 0.035;
        else if (isGood) v += 0.018;
        if (isTop) v += 0.025;
        if (modeSt) v += clamp((modeSt[0] - MODE_SCORE_MEAN) * 0.010, -0.025, 0.025);
      } else {
        // Бойца нет в топ-50 карты — он вне меты карты (Корзина C, строгий потолок <= 0.42)
        v = 0.24;
        if (modeSt) v += clamp((modeSt[0] - MODE_SCORE_MEAN) * 0.022, -0.08, 0.08);
        v += clamp(mapFit * 0.006, -0.10, 0.08);
        if (isAmazing) v += 0.08;
        else if (isGood) v += 0.05;
        v = Math.min(v, 0.42);
      }
    } else {
      // Карта без mapStats (например, Pinball Dreams / Ring of Fire)
      v = 0.44;
      if (isAmazing) v = 0.76;
      else if (isGood) v = 0.64;
      else if (hasRanked) v = 0.36;
      if (isTop) v = Math.max(v + 0.05, 0.74);
      if (modeSt) v += clamp((modeSt[0] - MODE_SCORE_MEAN) * 0.038, -0.12, 0.12);
      v += clamp(mapFit * 0.008, -0.14, 0.11);
    }

    // Геометрические и режимные ограничители (работают всегда, даже при наличии шума в данных)
    if (mt.pureOpen && PURE_MELEE_TANKS.has(uName)) {
      v = Math.min(v * 0.60, 0.38);
    }
    if (mt.mode === "Heist") {
      if (LOW_HEIST_DPS.has(uName) && (!ms || ms.ur < 0.04)) {
        v *= 0.74;
      } else if (isHeistDps(b) && !hasMs) {
        v += 0.07;
      }
    } else if (mt.mode === "Hot Zone") {
      if (isSingleShot(b) && cls === "marksman" && (!ms || (rank ?? 99) > 20)) {
        v *= 0.78;
      } else if ((ZONE_CONTROLLERS.has(uName) || cls === "controller") && !hasMs) {
        v += 0.05;
      }
    } else if (mt.mode === "Bounty" && PURE_MELEE_TANKS.has(uName) && !mt.isBushy) {
      v = Math.min(v * 0.65, 0.40);
    }

    v = clamp(v, 0.08, 0.96);
    const bucket = v >= 0.62 ? "A" : (v >= 0.44 ? "B" : "C");
    const out = { v, bucket, rank, ms, isAmazing, isGood, isTop, hasMs, hasRanked, modeSt, mapFit };
    perMap.set(b.id, out);
    return out;
  }

  // === СЛОЙ 1: КОНТЕКСТНАЯ ОЦЕНКА МАТЧ-АПА 1v1 С УЧЁТОМ ГЕОМЕТРИИ КАРТЫ ===
  function evaluateMatchup(myB, enB, map) {
    const myU = upName(myB);
    const enU = upName(enB);
    const myCls = myB.class || "damage_dealer";
    const enCls = enB.class || "damage_dealer";
    const mt = getMapTraits(map);

    const diveScaleMy = mt.pureOpen
      ? (LONG_RANGE_DIVE.has(myU) ? 0.85 : 0.55)
      : (mt.isWalled || mt.isBushy ? 1.12 : 1.0);
    const diveScaleEn = mt.pureOpen
      ? (LONG_RANGE_DIVE.has(enU) ? 0.85 : 0.55)
      : (mt.isWalled || mt.isBushy ? 1.12 : 1.0);
    const throwScale = mt.pureOpen ? 0.45 : (mt.isWalled ? 1.15 : 0.90);
    const wbScale = mt.pureOpen ? 0.25 : (mt.isWalled ? 1.20 : 0.75);

    const explicitBad = (myB.counteredBy || []).includes(enB.id) || (enB.counters || []).includes(myB.id);
    const explicitGood = (myB.counters || []).includes(enB.id) || (enB.counteredBy || []).includes(myB.id);
    const explicit = explicitBad ? -11.0 : (explicitGood ? 10.0 : 0.0);

    let trait = 0.0;

    if (isDiveAssassin(enB)) {
      if (isHardAntiAggro(myB)) trait += 10.0 * diveScaleEn;
      else if (isDiveVulnerable(myB)) trait -= 14.0 * diveScaleEn;
      else if (isSquishy(myB) && hasSelfPeel(myB)) trait -= 3.5 * diveScaleEn;
    }
    if (isDiveAssassin(myB)) {
      if (isHardAntiAggro(enB) || isTank(enB)) trait -= 12.0 * Math.max(0.85, diveScaleMy);
      else if (LOW_DPS_ASSASSINS.has(myU) && MELEE_BURST_DUELISTS.has(enU)) trait -= 10.5;
      else if (isDiveVulnerable(enB)) trait += 11.0 * diveScaleMy;
      else if (isSquishy(enB) && hasSelfPeel(enB)) trait += 3.0 * diveScaleMy;
    }
    if (MELEE_BURST_DUELISTS.has(myU) && LOW_DPS_ASSASSINS.has(enU)) {
      trait += 9.0;
    }

    if (isTank(enB)) {
      if (isAntiTank(myB)) trait += 11.0;
      else if (myCls === "marksman" && mt.pureOpen) trait += 8.0;
      else if (myCls === "marksman" && !mt.isWalled && !mt.isBushy) trait += 4.5;
      else if (LOW_BURST.has(myU)) trait -= 8.0;
    }
    if (isTank(myB)) {
      if (isAntiTank(enB)) trait -= 13.0;
      else if (enCls === "marksman" && mt.pureOpen) trait -= 9.0;
      else if (enCls === "controller" && !isHardAntiAggro(myB)) trait -= 5.0;
      else if (LOW_BURST.has(enU)) trait += 7.0;
    }

    if (isThrower(enB)) {
      if (isEarlyWallbreak(myB)) trait += 9.0 * wbScale;
      else if (isDiveAssassin(myB)) trait += 9.0 * diveScaleMy;
      else if (myCls === "marksman" || myCls === "controller") trait -= 8.0 * throwScale;
    }
    if (isThrower(myB)) {
      if (isEarlyWallbreak(enB)) trait -= 11.0 * wbScale;
      else if (isDiveAssassin(enB)) trait -= 12.0 * diveScaleEn;
      else if ((enCls === "controller" || enCls === "marksman") && !isEarlyWallbreak(enB)) trait += 8.0 * throwScale;
    }

    if (isSpawner(myB) && isSingleShot(enB)) trait += 7.5;
    if (isSingleShot(myB) && isSpawner(enB)) trait -= 8.0;
    if (isSplash(myB) && isSpawner(enB)) trait += 7.0;
    if (isSpawner(myB) && isSplash(enB)) trait -= 5.5;

    // Сглаженное объединение: без двойного счёта при совпадении знаков
    let total;
    if (explicit * trait > 0) {
      total = explicit > 0
        ? Math.max(explicit, trait) + 0.35 * Math.min(explicit, trait)
        : Math.min(explicit, trait) + 0.35 * Math.max(explicit, trait);
    } else {
      total = explicit + trait;
    }

    return clamp(total, -18.0, 18.0);
  }

  // === ОПТИМАЛЬНАЯ РАССТАНОВКА ЛИНИЙ 3x3 (перебор всех перестановок) ===
  function _permutations(arr, k) {
    if (k === 0) return [[]];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      for (const tail of _permutations(rest, k - 1)) out.push([arr[i], ...tail]);
    }
    return out;
  }

  function computeOptimalLaneMatchup(b, allies, enemies, map) {
    if (!enemies.length) return { eff: 0, assignedVal: 0, worstVal: 0, avgVal: 0, assignedEnemy: null };
    const myVals = enemies.map((e) => evaluateMatchup(b, e, map));
    const worstVal = Math.min(...myVals);
    const avgVal = myVals.reduce((s, x) => s + x, 0) / myVals.length;
    let bestEnemyIdx = 0;
    for (let i = 1; i < myVals.length; i++) if (myVals[i] > myVals[bestEnemyIdx]) bestEnemyIdx = i;

    if (!allies.length || enemies.length === 1) {
      return { eff: avgVal, assignedVal: avgVal, worstVal, avgVal, assignedEnemy: enemies[bestEnemyIdx] };
    }

    const team = [...allies, b];
    const bIdx = team.length - 1;
    const M = team.map((a) => enemies.map((e) => evaluateMatchup(a, e, map)));
    const enIndices = enemies.map((_, i) => i);

    let bestTeamSum = -1e9;
    let bestAssignB = avgVal;
    let bestAssignEnemy = enemies[bestEnemyIdx];

    if (team.length <= enemies.length) {
      const perms = _permutations(enIndices, team.length);
      for (const perm of perms) {
        let tot = 0;
        for (let i = 0; i < team.length; i++) tot += M[i][perm[i]];
        if (tot > bestTeamSum) {
          bestTeamSum = tot;
          bestAssignB = M[bIdx][perm[bIdx]];
          bestAssignEnemy = enemies[perm[bIdx]];
        }
      }
    } else {
      const k = enemies.length;
      const perms = _permutations(enIndices, k);
      const otherAllies = allies.map((_, i) => i);
      const combos = [];
      if (k === 1) {
        combos.push([bIdx]);
      } else if (k === 2) {
        for (const oi of otherAllies) combos.push([oi, bIdx]);
      } else {
        combos.push([...otherAllies.slice(0, k - 1), bIdx]);
      }
      for (const sub of combos) {
        for (const perm of perms) {
          let tot = 0;
          for (let i = 0; i < k; i++) tot += M[sub[i]][perm[i]];
          if (tot > bestTeamSum) {
            bestTeamSum = tot;
            bestAssignB = M[bIdx][perm[k - 1]];
            bestAssignEnemy = enemies[perm[k - 1]];
          }
        }
      }
    }

    const eff = 0.60 * bestAssignB + 0.25 * avgVal + 0.15 * worstVal;
    return { eff, assignedVal: bestAssignB, worstVal, avgVal, assignedEnemy: bestAssignEnemy };
  }

  // Новый гайд показывает цель по линии; берём врага из оптимальной расстановки.
  function getAssignedLaneEnemy(b, allies, enemies, map) {
    if (!enemies || !enemies.length) return null;
    const res = computeOptimalLaneMatchup(b, allies, enemies, map);
    const assigned = res && res.assignedEnemy ? { enemy: res.assignedEnemy, val: res.assignedVal } : null;
    if (assigned && assigned.val >= 2) return assigned;
    // Не назначаем проигрышную дуэль как «твою цель» — если есть реально выгодный враг, показываем его
    let bestDirect = null;
    for (const e of enemies) {
      const v = evaluateMatchup(b, e, map);
      if (!bestDirect || v > bestDirect.val) bestDirect = { enemy: e, val: v };
    }
    return bestDirect && bestDirect.val >= 4 ? bestDirect : null;
  }

  // === СЛОЙ 2: КОНТЕКСТ ДРАФТА И 1-ШАГОВЫЙ MINIMAX LOOKAHEAD ===
  function buildDraftContext(map, curSlot, allies, enemies, bans) {
    const taken = new Set([
      ...allies.map((x) => x.id),
      ...enemies.map((x) => x.id),
      ...bans.map((x) => x.id),
    ]);
    const enemyMapPool = [];
    if (map) {
      for (const cand of state.meta.brawlers) {
        if (taken.has(cand.id)) continue;
        const cv = getMapViability(cand, map);
        if (cv.v >= 0.46) enemyMapPool.push({ v: cv.v, b: cand });
      }
      enemyMapPool.sort((a, c) => c.v - a.v);
    }
    return {
      map,
      curSlot,
      enemyMapPool: enemyMapPool.slice(0, 18),
    };
  }

  function computeMinimaxSafety(b, map, curSlot, allies, enemies, bans, draftCtx) {
    const ctx = draftCtx || buildDraftContext(map, curSlot, allies, enemies, bans);
    const pool = ctx.enemyMapPool || [];
    if (!pool.length) {
      return { safetyMult: 1.0, effPunish: 0, topThreat: null, topPunish: 0, blocksSweep: false };
    }

    const punishes = [];
    let blocksSweep = false;

    for (const item of pool) {
      const ecand = item.b;
      if (ecand.id === b.id) continue;
      const ev = item.v;
      const muSelf = evaluateMatchup(b, ecand, map);
      const pSelf = Math.max(0, -muSelf);

      let teamVuln = 0;
      let alliesAllVuln = allies.length >= 1;
      for (const a of allies) {
        const amu = evaluateMatchup(a, ecand, map);
        if (amu <= -7.0) teamVuln++;
        else alliesAllVuln = false;
      }
      if (muSelf <= -7.0) teamVuln++;

      let pTeam = 0;
      if (teamVuln >= 2) {
        if (muSelf <= -6.5) {
          pTeam = 7.5 * (teamVuln - 1);
        } else if ((curSlot === 3 || curSlot === 4) && alliesAllVuln && muSelf < 5.0) {
          pTeam = 5.0;
        }
      }
      if ((curSlot === 3 || curSlot === 4) && alliesAllVuln && muSelf >= 6.5 && ev >= 0.60) {
        blocksSweep = true;
      }

      punishes.push({ score: ev * (pSelf + pTeam), b: ecand, pSelf });
    }

    punishes.sort((a, c) => c.score - a.score);
    if (!punishes.length) {
      return { safetyMult: 1.0, effPunish: 0, topThreat: null, topPunish: 0, blocksSweep };
    }

    const p1 = punishes[0].score;
    const p2 = punishes.length > 1 ? punishes[1].score : p1;
    const effPunish = 0.65 * p1 + 0.35 * p2;
    const lam = curSlot === 0 ? 0.017 : (curSlot === 3 || curSlot === 4 ? 0.014 : 0.011);
    const safetyMult = clamp(1.0 + (5.0 - effPunish) * lam, 0.70, 1.07);

    return {
      safetyMult,
      effPunish,
      topThreat: punishes[0].b,
      topPunish: p1,
      blocksSweep,
    };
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

  function isLowRankDraft() {
    const prof = state.playerProfile || {};
    const rankName = String(prof.rankedRankName || prof.highestAllTimeRankedRankName || "").trim();
    return /\b(BRONZE|SILVER|GOLD|DIAMOND)\b/i.test(rankName);
  }

  function nextBlueSlot() {
    const order = getOrderTeams();
    for (let i = 0; i < order.length; i++) {
      if (order[i] === "blue" && state.picks[i] === null) return i;
    }
    return -1;
  }

  function normalizeLowRankActiveSlot() {
    if (state.phase !== "picks" || !isLowRankDraft()) return;
    const order = getOrderTeams();
    if (state.activeSlot >= 0 && order[state.activeSlot] === "blue" && state.picks[state.activeSlot] === null) return;
    state.activeSlot = nextBlueSlot();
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
    document.getElementById("brawlerSearchInput").focus();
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
          if (isLowRankDraft()) {
            state.activeSlot = nextBlueSlot();
          } else {
            state.activeSlot = state.picks.findIndex((p) => p === null);
            if (state.activeSlot < 0) state.activeSlot = 0;
          }
        }
      }
      renderAll();
      return;
    }
    if (state.bans.includes(brawlerId) || state.picks.includes(brawlerId)) return;
    pushHistory();
    const lowRank = isLowRankDraft();
    const order = getOrderTeams();
    const activeBlueEmpty = state.activeSlot >= 0 && state.activeSlot < 6
      && order[state.activeSlot] === "blue" && state.picks[state.activeSlot] === null;
    const target = lowRank
      ? (activeBlueEmpty ? state.activeSlot : nextBlueSlot())
      : (state.activeSlot >= 0 && state.activeSlot < 6 ? state.activeSlot : state.picks.findIndex((p) => p === null));
    if (target < 0) return;
    state.picks[target] = brawlerId;
    if (target === state.config.settings.mySlotIndex) {
      state.forceShowBoard = false;
    }
    if (lowRank) {
      state.activeSlot = nextBlueSlot();
    } else {
      const nextEmpty = state.picks.findIndex((p) => p === null);
      state.activeSlot = nextEmpty >= 0 ? nextEmpty : -1;
    }
    state.searchText = "";
    document.getElementById("brawlerSearchInput").value = "";
    renderAll();
  }

  function scoreBrawler(b, slotOverride = null, applyOwnAccountPenalties = true, neutralSlot = false, draftCtx = null) {
    const order = getOrderTeams();
    const curSlot = slotOverride !== null
      ? slotOverride
      : (state.phase === "bans" ? 0 : (state.activeSlot >= 0 ? state.activeSlot : 0));
    const curTeam = order[curSlot] || "blue";
    const allyIds = [], enemyIds = [];
    state.picks.forEach((pid, i) => {
      if (!pid || pid === b.id) return;
      if (order[i] === curTeam) allyIds.push(pid);
      else if (!neutralSlot) enemyIds.push(pid);
    });
    const allies = allyIds.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    const enemies = enemyIds.map((id) => state.brawlerMap.get(id)).filter(Boolean);
    const bannedBrawlers = state.bans.map((id) => state.brawlerMap.get(id)).filter(Boolean);

    const reasons = [];
    const addReason = (text, kind, priority = 1) => {
      if (!reasons.some((r) => r.text === text)) reasons.push({ text, kind, priority });
    };

    const uName = upName(b);
    const cls = b.class || "damage_dealer";
    const map = state.selectedMap;
    const mt = getMapTraits(map);
    const isFirstPick = !neutralSlot && curSlot === 0;
    const isLastPick = !neutralSlot && curSlot === 5;

    // 1. Слой 0: Играбельность на карте и жёсткая воронка корзин A / B / C
    const mv = getMapViability(b, map);
    const mapV = mv.v;
    const bucket = mv.bucket;

    let bucketGate = 1.0;
    if (bucket === "B") {
      bucketGate = isLastPick ? 0.96 : (isFirstPick ? 0.82 : 0.90);
    } else if (bucket === "C") {
      bucketGate = isLastPick ? 0.56 : 0.48;
      addReason(map && mv.hasMs && !mv.ms ? t().reasons.offMap : t().reasons.mapWeak, "warn", 6);
    }

    if (map && bucket !== "C") {
      if (mv.isAmazing && (!mv.hasMs || mv.ms)) {
        addReason(t().reasons.rankedAmazing, "good", 4);
      } else if ((mv.rank !== null && mv.rank <= 6) || mv.isTop) {
        addReason(t().reasons.mapTop, "good", 4);
      } else if (mv.isGood && (!mv.hasMs || mv.ms)) {
        addReason(t().reasons.rankedGood, "good", 3);
      } else if (!mv.hasMs && mv.mapFit >= 9) {
        addReason(t().reasons.goodMap, "good", 2);
      } else if (bucket === "B" && mv.v < 0.50) {
        addReason(t().reasons.mapWeak, "warn", 2);
      }
    }

    // 2. Общая сила в мете (Тир первичен, сглаженный PLP — только мягкая поправка)
    const tier = getTier(b);
    const plp = statPlp(b);
    const plpAdj = plp ? clamp((plp.score - PLP_SCORE_MEAN) * 0.006, -0.025, 0.025) : 0;
    const metaMult = 1.0 + (TIER_VAL[tier] ?? 0) * 0.70 + plpAdj;
    if (tier === "S" && bucket !== "C") addReason("S-Tier", "good", 2);
    else if (tier === "D" || tier === "F") addReason(`${tier}-Tier`, "warn", 2);

    // 3. Слой 1: Контекстные матч-апы + оптимальная расстановка линий 3x3
    const matchupList = enemies.map((eb) => ({
      enemy: eb,
      val: evaluateMatchup(b, eb, map),
    }));
    const counteredIcons = [];
    const counteredByIds = [];
    let goodCount = 0;
    let badCount = 0;
    for (const m of matchupList) {
      if (m.val >= 6.5) {
        goodCount++;
        counteredIcons.push(m.enemy.id);
      } else if (m.val <= -6.5) {
        badCount++;
        counteredByIds.push(m.enemy.id);
      }
    }

    let matchupMult = 1.0;
    if (enemies.length) {
      const laneRes = computeOptimalLaneMatchup(b, allies, enemies, map);
      const slotW = neutralSlot ? 1.0 : (isLastPick ? 1.26 : (curSlot >= 3 ? 1.10 : 0.92));
      let mDelta = (laneRes.eff / 18.0) * 0.21 * slotW;
      if (isLastPick) {
        if (goodCount >= 2 && badCount === 0) {
          mDelta += goodCount >= 3 ? 0.11 : 0.07;
          addReason(t().reasons.multiCounter, "good", 5);
        }
        if (badCount >= 1) mDelta -= 0.07 * badCount;
      } else if (badCount >= 2) {
        mDelta -= 0.06;
      }
      matchupMult = clamp(1.0 + mDelta, 0.65, 1.26);
    }

    // 4. Слой 2A: Ролевой планировщик и баланс композиции 3v3
    let compMult = 1.0;
    const allTeam = [...allies, b];
    const bMapRoles = getMapRoles(b);
    const isPureMid = (x) => {
      const mr = getMapRoles(x);
      return mr.length === 1 && mr[0] === "Mid Lane";
    };
    const pureMids = allTeam.filter(isPureMid).length;

    if (isPureMid(b)) {
      if (mt.pureOpen && (mt.mode === "Bounty" || mt.mode === "Knockout" || mt.mode === "Heist")) {
        if (pureMids >= 3) compMult *= 0.93;
      } else {
        if (pureMids === 2) compMult *= 0.92;
        else if (pureMids >= 3) {
          compMult *= 0.78;
          addReason(t().reasons.dupRole, "warn", 4);
        }
      }
    } else if (allies.length >= 1) {
      const teamHasMid = allies.some((a) => getMapRoles(a).includes("Mid Lane"));
      const teamHasSide = allies.some((a) => getMapRoles(a).includes("Side Lane"));
      if (!teamHasMid && bMapRoles.includes("Mid Lane")) compMult *= 1.04;
      if (!teamHasSide && bMapRoles.includes("Side Lane")) compMult *= 1.03;
    }

    // Жёсткие вето на дубли критических ролей
    if (isThrower(b) && allies.some(isThrower)) {
      compMult *= 0.70;
      addReason(t().reasons.dupRole, "warn", 5);
    }
    if (cls === "support" && allies.some((a) => a.class === "support")) {
      compMult *= 0.82;
      addReason(t().reasons.dupRole, "warn", 4);
    }
    if (isTank(b) && allies.some(isTank) && enemies.some(isAntiTank)) {
      compMult *= 0.75;
      addReason(t().reasons.sharedWeakness, "warn", 5);
    }

    // Обязательная роль режима (урон по сейфу в Ограблении)
    if (mt.mode === "Heist") {
      const alliesHeistDps = allies.filter(isHeistDps).length;
      if (alliesHeistDps === 0 && allies.length >= 1) {
        if (isHeistDps(b)) {
          compMult *= 1.08;
          addReason(t().reasons.heistDps, "good", 4);
        } else if (LOW_HEIST_DPS.has(uName)) {
          compMult *= 0.78;
          addReason(t().reasons.badMap, "warn", 4);
        }
      }
    }

    // Закрытие дыр команды против открытых врагов
    const enemyHasDive = enemies.some(isDiveAssassin);
    const enemyHasTank = enemies.some(isTank);
    const enemyHasThrower = enemies.some(isThrower);
    const teamHasAntiAggro = allies.some(isHardAntiAggro);
    const teamHasAntiTank = allies.some(isAntiTank);
    const teamHasThrowerAnswer = allies.some((a) => isEarlyWallbreak(a) || isDiveAssassin(a));

    if (enemyHasDive && allies.some(isDiveVulnerable) && !teamHasAntiAggro) {
      if (isHardAntiAggro(b) && badCount === 0) {
        compMult *= 1.08;
        addReason(t().reasons.savesComp, "good", 5);
      } else if (isDiveVulnerable(b)) {
        compMult *= 0.82;
        addReason(t().reasons.sharedWeakness, "warn", 5);
      }
    }
    if (enemyHasTank && !teamHasAntiTank && isAntiTank(b) && badCount === 0) {
      compMult *= 1.07;
      addReason(t().reasons.savesComp, "good", 4);
    }
    if (enemyHasThrower && mt.isWalled && !teamHasThrowerAnswer && (isEarlyWallbreak(b) || isDiveAssassin(b)) && badCount === 0) {
      compMult *= 1.06;
      addReason(t().reasons.savesComp, "good", 4);
    }

    // Синергии с союзниками
    const synergyIcons = [];
    for (const ab of allies) {
      if ((b.synergies || []).includes(ab.id) || (ab.synergies || []).includes(b.id)) {
        synergyIcons.push(ab.id);
      } else if ((HEAL_SUPPORTS.has(uName) || hasTag(b, "healer")) && isTank(ab)) {
        synergyIcons.push(ab.id);
      } else if (SHIELD_SUPPORTS.has(uName) && (isDiveAssassin(ab) || isTank(ab))) {
        synergyIcons.push(ab.id);
      }
    }
    if (synergyIcons.length) {
      // В Алмазе и ниже враг неизвестен: синергия с союзниками важнее матч-апов.
      compMult *= 1.0 + (neutralSlot
        ? Math.min(0.16, 0.065 * synergyIcons.length)
        : Math.min(0.08, 0.045 * synergyIcons.length));
    }
    compMult = clamp(compMult, 0.62, neutralSlot ? 1.24 : 1.18);

    // 5. Слой 2B: 1-шаговый Minimax Lookahead (защита от следующего пика / ластпика врага)
    let safetyMult = 1.0;
    if (!neutralSlot && curSlot < 5 && map) {
      const mm = computeMinimaxSafety(b, map, curSlot, allies, enemies, bannedBrawlers, draftCtx);
      safetyMult = mm.safetyMult;
      if (mm.blocksSweep) {
        safetyMult = clamp(safetyMult * 1.05, 0.70, 1.09);
        addReason(t().reasons.antiLastPick, "good", 5);
      }
      if (mm.topThreat && mm.topPunish >= 7.8) {
        addReason(`${t().reasons.punishRisk} ${bName(mm.topThreat)}`, "warn", isFirstPick ? 5 : 4);
      } else if (bucket === "A" && mm.effPunish <= 3.6) {
        addReason(isFirstPick ? t().reasons.safeFirst : t().reasons.safePick, "good", 4);
      }
    }

    if (goodCount === 1) {
      const bestEnemy = [...matchupList].sort((a, c) => c.val - a.val)[0]?.enemy;
      if (bestEnemy) addReason(`${t().reasons.counters} ${bName(bestEnemy)}`, "good", 4);
    } else if (goodCount >= 2 && !isLastPick) {
      addReason(t().reasons.multiCounter, "good", 4);
    }
    if (badCount > 0) {
      const worstEnemy = [...matchupList].sort((a, c) => a.val - c.val)[0]?.enemy;
      if (worstEnemy) addReason(`${t().reasons.countered} ${bName(worstEnemy)}`, "warn", 5);
    }
    if (synergyIcons.length) {
      const firstSyn = state.brawlerMap.get(synergyIcons[0]);
      if (firstSyn) addReason(`${t().reasons.synergy}: ${bName(firstSyn)}`, "good", 3);
    }

    // 6. Прокачка аккаунта (мультипликативный штраф только для своего слота)
    let accountMult = 1.0;
    const pb = applyOwnAccountPenalties ? state.playerBrawlers.get(b.id) : null;
    if (pb) {
      const hasGadget = (pb.gadgets || []).length > 0;
      const hasSP = (pb.starPowers || []).length > 0;
      const hasGear = (pb.gears || []).length > 0;
      const hasHC = (pb.hyperCharges || []).length > 0;
      const buffies = pb.buffies || null;
      const hasBuffie = buffies ? (buffies.gadget || buffies.starPower || buffies.hyperCharge) : true;
      if (!hasGadget) { accountMult *= 0.76; addReason(t().reasons.noGadget, "warn", 5); }
      if (!hasSP) { accountMult *= 0.76; addReason(t().reasons.noSP, "warn", 5); }
      if (!hasGear) { accountMult *= 0.96; addReason(t().reasons.noGear, "warn", 1); }
      if (b.hasHypercharge && !hasHC) {
        accountMult *= state.config.settings.penalizeHypercharge ? 0.78 : 0.96;
        addReason(t().reasons.noHC, "warn", 4);
      }
      if (buffies && !hasBuffie && state.config.settings.penalizeBuffies) {
        accountMult *= 0.89;
        addReason(t().reasons.noBuffies, "warn", 3);
      }
      if (!state.config.settings.strictPower11 && pb.power < 11) {
        accountMult *= Math.max(0.65, 1.0 - (11 - pb.power) * 0.045);
      }
    }

    // Итоговое мультипликативное ядро: карта задаёт потолок, контрпик не ломает неиграбельную карту
    const rawScore = mapV * bucketGate * metaMult * matchupMult * compMult * safetyMult * accountMult;
    const finalScore = clamp(Math.round(18 + rawScore * 78), 15, 99);

    reasons.sort((a, c) => c.priority - a.priority);

    return {
      brawler: b,
      score: finalScore,
      rawScore,
      bucket,
      mapViability: mapV,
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

  // === УМНАЯ СИСТЕМА БАНОВ (использует единый MapViability и исправленный тир) ===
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

    // Топ-4 готовых бойцов пользователя на ЭТОЙ карте, чтобы банить их контрпики
    let myTopPicks = [];
    if (state.playerBrawlers.size > 0 && map) {
      const myReady = pool.filter(isFullyReadyForMe);
      const rankedPool = myReady.length >= 3 ? myReady : pool.filter(isAvailableForPick);
      const mySlot = order[state.config.settings.mySlotIndex] === "blue" ? state.config.settings.mySlotIndex : order.indexOf("blue");
      const draftCtx = buildDraftContext(map, mySlot >= 0 ? mySlot : 0, [], [], bannedBrawlers);
      myTopPicks = rankedPool
        .map((b) => {
          const r = scoreBrawler(b, mySlot >= 0 ? mySlot : 0, true, false, draftCtx);
          return { b, s: r.rawScore + (favs.has(b.id) ? 0.05 : 0) };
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
    const uName = upName(b);
    const cls = b.class || "damage_dealer";
    const tier = getTier(b);
    const plp = statPlp(b);

    const reasons = [];
    const addReason = (text, kind, priority = 1) => {
      if (!reasons.some((r) => r.text === text)) reasons.push({ text, kind, priority });
    };

    const mv = getMapViability(b, map);
    const strongOnMap = mv.bucket === "A";
    const weakOnMap = mv.bucket === "C";

    // 1. Базовая угроза на этой карте (из очищенного MapViability)
    let raw = mv.v;
    if (weakOnMap) raw *= 0.62;

    if (map && !weakOnMap) {
      if (mv.ms) {
        const popRatio = mv.ms.count / Math.max(1, mv.ms.maxCount);
        raw *= 1.0 + clamp(Math.sqrt(popRatio) * 0.12, 0, 0.12);
        if (popRatio >= 0.40 && mv.ms.count >= 120) addReason(L.banHighPick, "good", 4);
      }
      if (mv.isAmazing && (!mv.hasMs || mv.ms)) {
        addReason(L.reasons.rankedAmazing, "good", 5);
      } else if (mv.rank !== null && mv.rank <= 4) {
        addReason(L.banMapDominant, "good", 5);
      } else if ((mv.rank !== null && mv.rank <= 10) || mv.isTop) {
        addReason(L.reasons.mapTop, "good", 4);
      } else if (mv.isGood && (!mv.hasMs || mv.ms)) {
        addReason(L.reasons.rankedGood, "good", 3);
      }

      // Опасные узкоспециализированные ластпики карты (Chuck на Ограблении, метатели и т.п.)
      if (strongOnMap && (RISKY_FIRST_PICKS.has(uName) || isThrower(b) || isDiveAssassin(b) || uName === "CHUCK")) {
        raw *= 1.05;
        addReason(L.banLastPickThreat, "good", 4);
      }
    } else if (weakOnMap) {
      addReason(L.reasons.mapWeak, "warn", 3);
    }

    // 2. Общая сила в мете (Тир первичен + мягкий PLP)
    const plpAdj = plp ? clamp((plp.score - PLP_SCORE_MEAN) * 0.005, -0.02, 0.02) : 0;
    raw *= 1.0 + (TIER_VAL[tier] ?? 0) * 0.65 + plpAdj;
    if (tier === "S" && !weakOnMap) addReason("S-Tier", "good", 3);

    // 3. Контекст драфта: кто 1-й пик, уже сделанные баны и защита твоего пула
    if (!banCtx.wePickFirst && strongOnMap && (SAFE_FIRST_PICKS.has(uName) || hasTag(b, "safe_first"))) {
      raw *= 1.06;
      addReason(L.banEnemyFirst, "good", 5);
    }

    if (!weakOnMap) {
      if (banCtx.bannedAntiTanks >= 2 && isTank(b)) {
        raw *= 1.08;
        addReason(L.banTanksOpen, "good", 5);
      }
      if (banCtx.bannedAntiAggro >= 2 && isDiveAssassin(b)) {
        raw *= 1.07;
        addReason(L.banDiveOpen, "good", 4);
      }
    }

    if ((banCtx.bannedClassCounts[cls] || 0) >= 2 && !(mv.isAmazing && (!mv.hasMs || mv.ms))) {
      raw *= 0.94;
    }

    const protectsIcons = [];
    if (!weakOnMap && banCtx.myTopPicks.length) {
      const threatened = banCtx.myTopPicks.filter((myB) => myB.id !== b.id && evaluateMatchup(myB, b, map) <= -6.5);
      for (const tb of threatened.slice(0, 3)) protectsIcons.push(tb.id);
      if (threatened.length >= 2) {
        raw *= 1.11;
        addReason(L.banCountersYours, "good", 6);
      } else if (threatened.length === 1) {
        raw *= 1.05;
        if (strongOnMap) addReason(`${L.reasons.counters} ${bName(threatened[0])}`, "good", 4);
      }
    }

    // 4. Умный учёт твоего профиля (не банить своего 1-го пика)
    const ownedReady = isFullyReadyForMe(b);
    const isFav = banCtx.favs.has(b.id);
    if (banCtx.wePickFirst) {
      if (ownedReady) {
        if (banCtx.iAmFirstPick) {
          raw *= isFav ? 0.68 : 0.76;
          addReason(L.banKeepFirst, "warn", 7);
        } else {
          raw *= isFav ? 0.87 : 0.94;
          addReason(L.banOwned, "warn", 2);
        }
      } else {
        raw *= 1.02;
      }
    } else if (!ownedReady) {
      raw *= 1.02;
    }

    // rawScore банов доходит до ~1.3; множитель 62 даёт 99% только абсолютному топу
    // и не склеивает верхнюю пятёрку рекомендаций на одном значении.
    const finalScore = clamp(Math.round(18 + raw * 62), 15, 99);
    reasons.sort((a, c) => c.priority - a.priority);

    return {
      brawler: b,
      score: finalScore,
      rawScore: raw,
      bucket: mv.bucket,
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
    const pool = new Map((lo.gears || []).map((g) => [g.id, g.name]));
    const resolveCode = (c) => (c === "MYTHIC" ? (lo.mythicGear || "") : (pool.get(GEAR_CODE_TO_ID[c]) || ""));

    const out = [];
    let why = "";

    const tryRule = (rule) => {
      if (!rule || !loadoutRuleMatches(rule.when, ctx)) return false;
      let added = 0;
      for (const c of rule.codes || []) {
        const name = resolveCode(c);
        if (name && !out.includes(name)) {
          out.push(name);
          added++;
          if (out.length >= 2) break;
        }
      }
      if (added > 0 && !why) why = rule.why || "";
      return out.length >= 2;
    };

    for (const r of lo.gearRules || []) {
      if (tryRule(r)) break;
    }
    if (out.length < 2) {
      for (const r of shared.gearRules || []) {
        if (tryRule(r)) break;
      }
    }
    if (out.length < 2) {
      for (const c of shared.fallbackGearCodes || []) {
        const name = resolveCode(c);
        if (name && !out.includes(name)) out.push(name);
        if (out.length >= 2) break;
      }
    }
    if (out.length < 2) {
      for (const g of lo.gears || []) {
        if (g.name && !out.includes(g.name)) out.push(g.name);
        if (out.length >= 2) break;
      }
    }
    return { list: out.slice(0, 2), why };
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

    if (window.BS_GUIDE && typeof window.BS_GUIDE.render === "function") {
      window.BS_GUIDE.render({
        guideEl, ctx, map, item, pb, L, isRu, CDN,
        onShowBoard: () => { state.forceShowBoard = true; renderAll(); },
        helpers: {
          SHIELD_SUPPORTS, bName, mName, mMode, upName, norm, getTier, getLaneInfo,
          getMapTraits, explainMatchup, evaluateMatchup, getMapRoles, getAssignedLaneEnemy,
          hasRole, hasTag, isAntiTank, isDiveAssassin, isDiveVulnerable,
          isEarlyWallbreak, isHardAntiAggro, isHeistDps, isSingleShot,
          isSpawner, isSplash, isTank, isThrower,
        },
      });
      return;
    }

    // --- HERO HEADER ---
    const hero = document.createElement("div");
    hero.className = "guide-hero";
    const hcOwned = pb && (pb.hyperCharges || []).length > 0;
    const heroMetaParts = [
      clsLabel,
      `${getTier(b)}-Tier`,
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
    const thumb = document.getElementById("mapPreviewThumb");
    const map = state.selectedMap;
    const urls = map ? getMapThumbUrls(map) : [];
    if (!urls.length) {
      panel.style.removeProperty("--team-map-bg"); panel.classList.remove("has-map-bg"); teamMapBgUrl = "";
      if (thumb) { thumb.classList.add("hidden"); thumb.removeAttribute("src"); }
      return;
    }
    const setBg = (u) => {
      if (state.selectedMap !== map) return;
      teamMapBgUrl = u;
      panel.style.setProperty("--team-map-bg", `url("${u}")`);
      panel.classList.add("has-map-bg");
      if (thumb) { thumb.src = u; thumb.alt = mName(map); thumb.classList.remove("hidden"); }
    };
    if (teamMapBgUrl && urls.includes(teamMapBgUrl)) { setBg(teamMapBgUrl); return; }
    let i = 0;
    const probe = new Image();
    probe.referrerPolicy = "no-referrer";
    probe.onload = () => setBg(probe.src);
    probe.onerror = () => {
      i += 1;
      if (i < urls.length) probe.src = urls[i];
      else {
        panel.style.removeProperty("--team-map-bg"); panel.classList.remove("has-map-bg");
        if (thumb) { thumb.classList.add("hidden"); thumb.removeAttribute("src"); }
      }
    };
    probe.src = urls[i];
  }

  let mapNoticeTimer = null, mapNoticeHideTimer = null;
  let lastMapNoticeKey = "", lastMapNoticeAt = 0;
  function showDetectedMap(map) {
    const el = document.getElementById("mapNotice");
    const img = document.getElementById("mapNoticeImg");
    const caption = document.getElementById("mapNoticeCaption");
    if (!el || !img || !map) return;
    const urls = getMapThumbUrls(map);
    if (!urls.length) return;
    const mapKey = String(map.id || mName(map));
    const now = Date.now();
    if (mapKey === lastMapNoticeKey && now - lastMapNoticeAt < 5000) return;
    lastMapNoticeKey = mapKey;
    lastMapNoticeAt = now;
    if (mapNoticeTimer) clearTimeout(mapNoticeTimer);
    if (mapNoticeHideTimer) clearTimeout(mapNoticeHideTimer);
    const apply = (u) => {
      if (state.selectedMap !== map) return;
      img.src = u;
      img.alt = mName(map);
      if (caption) caption.textContent = `${mName(map)} · ${mMode(map)}`;
      el.classList.remove("hidden", "show", "leaving");
      void el.offsetWidth;
      el.classList.add("show");
      mapNoticeTimer = setTimeout(() => {
        el.classList.add("leaving");
        mapNoticeHideTimer = setTimeout(() => {
          el.classList.remove("show", "leaving");
          el.classList.add("hidden");
        }, 280);
      }, 5000);
    };
    let i = 0;
    const probe = new Image();
    probe.referrerPolicy = "no-referrer";
    probe.onload = () => apply(probe.src);
    probe.onerror = () => {
      i += 1;
      if (i < urls.length) probe.src = urls[i];
      else lastMapNoticeKey = "";
    };
    probe.src = urls[0];
  }

  function renderAll() {
    normalizeLowRankActiveSlot();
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
      turn.textContent = "";
      turn.classList.add("hidden");
    } else {
      turn.classList.remove("hidden");
      badge.textContent = L.pickPhase; badge.classList.add("picks");
      if (state.activeSlot >= 0) {
        const order = getOrderTeams();
        turn.textContent = isLowRankDraft()
          ? L.lowRankPick
          : L.pickPrompt(state.activeSlot + 1, order[state.activeSlot] === "blue" ? L.blue : L.red);
      } else turn.textContent = L.draftDone;
    }

    const rankBadge = document.getElementById("rankBadge");
    if (rankBadge) {
      const prof = state.playerProfile || {};
      const elo = Number(prof.rankedElo);
      if (Number.isFinite(elo) && elo > 0) {
        rankBadge.textContent = String(Math.round(elo));
        rankBadge.title = prof.rankedRankName ? `${L.rankLabel}: ${prof.rankedRankName}` : L.rankLabel;
        rankBadge.classList.remove("hidden");
      } else {
        rankBadge.classList.add("hidden");
        rankBadge.textContent = "";
      }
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
    const lowRank = isLowRankDraft();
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
      div.onclick = () => {
        state.phase = "picks";
        if (lowRank && state.picks[idx] !== null) return;
        state.activeSlot = idx;
        renderAll();
      };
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
      div.onclick = () => {
        if (lowRank) return;
        state.phase = "picks"; state.activeSlot = idx; renderAll();
      };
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

  function fitTileNames(rootEl) {
    rootEl.querySelectorAll(".tile-name").forEach((el) => {
      el.style.fontSize = "";
      let size = 22;
      while (size > 9 && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)) {
        size -= 1;
        el.style.fontSize = `${size}px`;
      }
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
    fitTileNames(board);
    applyRecGlow();
  }

  function renderRecommendations() {
    const L = t();
    const bottomWin = document.querySelector(".bottom-window");
    const listEl = document.getElementById("recList"), ctxEl = document.getElementById("recContext");
    const enemyOverlay = document.getElementById("enemyPickOverlay");
    const isBanPhase = state.phase === "bans";
    const lowRank = isLowRankDraft();

    if (bottomWin) bottomWin.classList.toggle("ban-mode", isBanPhase);
    if (enemyOverlay) enemyOverlay.classList.add("hidden");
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
    const isEnemyTurn = !isBanPhase && !lowRank && order[slot] === "red";

    // 2. Фаза банов (красные) или ход синих/зелёных; для пика врага
    // предложения считаются с точки зрения красных и показываются под затемнением.
    const isMySlot = !isBanPhase && (lowRank ? true : slot === state.config.settings.mySlotIndex);
    const taken = new Set([...state.bans, ...state.picks.filter(Boolean)]);
    let pool = state.meta.brawlers.filter((b) => !taken.has(b.id));

    // Ограничиваем своим аккаунтом только на СВОЁМ слоте (тиммейтам показываем всю мету)
    if (!isBanPhase && isMySlot && !state.config.settings.showAllInRecs && state.playerBrawlers.size > 0) {
      pool = pool.filter((b) => isAvailableForPick(b));
    }

    if (state.selectedMap) {
      if (isBanPhase) {
        ctxEl.textContent = `${mName(state.selectedMap)} • ${L.banRecsTitle}`;
      } else if (isEnemyTurn) {
        ctxEl.textContent = `${mName(state.selectedMap)} • ${L.pickPrompt(slot + 1, L.red)}`;
      } else if (lowRank) {
        ctxEl.textContent = `${mName(state.selectedMap)} • ${L.lowRankPick}`;
      } else {
        const who = isMySlot ? L.mySlotTag : L.allySlotTag;
        ctxEl.textContent = `${mName(state.selectedMap)} • ${L.pickPrompt(slot + 1, L.blue)} (${who})`;
      }
    } else {
      ctxEl.textContent = isEnemyTurn ? L.pickPrompt(slot + 1, L.red) : (lowRank && !isBanPhase ? L.lowRankPick : "");
    }

    let draftCtx = null;
    if (!isBanPhase && state.selectedMap) {
      const curTeam = lowRank ? "blue" : (order[slot] || "blue");
      const curAllies = [];
      const curEnemies = [];
      state.picks.forEach((pid, i) => {
        if (!pid) return;
        const br = state.brawlerMap.get(pid);
        if (!br) return;
        if (order[i] === curTeam) curAllies.push(br);
        else if (!lowRank) curEnemies.push(br);
      });
      const curBans = state.bans.map((id) => state.brawlerMap.get(id)).filter(Boolean);
      draftCtx = buildDraftContext(state.selectedMap, slot, curAllies, curEnemies, curBans);
    }

    const banCtx = isBanPhase ? buildBanContext(pool) : null;
    const scorer = isBanPhase
      ? (b) => scoreBan(b, banCtx)
      : (b) => scoreBrawler(b, slot, isMySlot, lowRank, draftCtx);

    const topItems = pool
      .map(scorer)
      .sort((a, b) => ((b.rawScore ?? b.score) - (a.rawScore ?? a.score)) || (b.score - a.score))
      .slice(0, 5);
    if (isEnemyTurn && enemyOverlay) {
      const enemyLabel = document.getElementById("enemyPickLabel");
      if (enemyLabel) enemyLabel.textContent = t().enemyPickLabel || "⚔ ПИК ВРАГА";
      enemyOverlay.classList.remove("hidden");
    }
    topItems.forEach((item, idx) => {
      const b = item.brawler;
      state.recRankMap.set(b.id, idx);

      const card = document.createElement("div");
      card.className = "rec-card" + (isBanPhase ? " ban-card" : "") + (idx === 0 ? " best" : "");
      card.onclick = () => onTileClick(b.id);
      const scoreCls = item.score >= 78 ? "score-high" : item.score >= 60 ? "score-mid" : "score-low";
      const clsLabel = L.classes[b.class || "damage_dealer"] || "";
      const recMeta = `${clsLabel} · ${getTier(b)}-Tier`;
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
    fitTileNames(wrap);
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

  async function confirmTokenHelp() {
    const input = document.getElementById("tokenHelpInput");
    const status = document.getElementById("tokenMyIp");
    const token = input.value.replace(/\s+/g, "").replace(/^Bearer\s*/i, "").trim();
    if (token.length < 20) {
      status.textContent = "Вставь ключ API, полученный на developer.brawlstars.com";
      return;
    }
    status.textContent = "Сохраняю токен…";
    try {
      const resp = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiToken: token }),
      });
      if (!resp.ok) {
        status.textContent = "Не удалось сохранить токен — попробуй ещё раз";
        return;
      }
      state.config.hasToken = true;
      // В поле показываем только маску: сам ключ хранится в data/config.json.
      document.getElementById("cfgApiToken").value = TOKEN_MASK;
      document.getElementById("saveStatus").textContent = t().saved;
      closeTokenHelp();
    } catch {
      status.textContent = "Нет связи с локальным сервером";
    }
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

    document.getElementById("cfgCompactScale").oninput = (e) => {
      document.getElementById("scaleVal").textContent = `${Math.round(e.target.value * 100)}%`;
      document.documentElement.style.setProperty("--scale", e.target.value);
      fitTileNames(document.getElementById("classBoard"));
      fitTileNames(document.getElementById("favPickerViewport"));
    };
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
    showDetectedMap,
    persistConfigQuiet,
  };

  init();
})();