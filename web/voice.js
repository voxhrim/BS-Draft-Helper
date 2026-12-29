(() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  // Частые искажения распознавания речи и разговорные названия (RU/EN)
  const EXTRA_ALIASES = {
    "8-bit": ["8 бит", "восемь бит", "восьмибит", "эйт бит"],
    "r-t": ["р т", "рт", "эртэ", "эр тэ", "арти"],
    "mr. p": ["мистер пи", "мистер п", "мр пи", "мистерпи", "пингвин"],
    "larry & lawrie": ["ларри и лори", "ларри", "лори", "лари"],
    "jae-yong": ["джэ ен", "джей йонг", "джеен", "дже ен", "джонг"],
    "el primo": ["эль примо", "примо", "прима"],
    "starr nova": ["старр нова", "стар нова", "нова"],
    "thunder frogs": ["громовые лягушки", "лягушки", "громовая лягушка"],
    surge: ["вольт", "сурдж", "сердж", "сёрдж"],
    gale: ["гейл", "гэйл", "гэйла", "гейла", "гэл"],
    byron: ["байрон", "байрона", "байран"],
    piper: ["пайпер", "пипер", "пайпера"],
    brock: ["брок", "брока", "броку"],
    shelly: ["шелли", "шели", "шеля"],
    meeple: ["мипл", "мипла", "мипел", "миппл"],
    melodie: ["мелоди", "мэлоди", "мелодия"],
    lou: ["лу"],
    bo: ["бо"],
    gus: ["гас", "гаса", "гус"],
    belle: ["бель", "белль", "белла"],
    angelo: ["анджело", "анжело", "ангело"],
    colette: ["колетт", "колет", "колету"],
    cordelius: ["корделиус", "корд", "корделиуса"],
    emz: ["эмз", "эмс"],
    spike: ["спайк", "спайка"],
    crow: ["ворон", "кроу", "ворона"],
    mortis: ["мортис", "мортиса"],
    edgar: ["эдгар", "эдгара", "едгар"],
    dynamike: ["динамайк", "динамайка", "дина"],
    tick: ["тик", "тика"],
    sprout: ["спраут", "спраута"],
    amber: ["амбер", "эмбер"],
    sandy: ["сэнди", "сенди"],
    gene: ["джин", "джина"],
    jessie: ["джесси", "джеси"],
    penny: ["пенни", "пени"],
    darryl: ["дэррил", "дерил", "даррил"],
    frank: ["фрэнк", "френк", "фрэнка"],
    jacky: ["джеки", "джекки"],
    bibi: ["биби"],
    nita: ["нита", "ниту"],
    colt: ["кольт", "кольта"],
    bull: ["булл", "бул", "булла"],
    rico: ["рико"],
    carl: ["карл", "карла"],
    rosa: ["роза", "розу"],
    poco: ["поко"],
    pam: ["пэм", "пем"],
    max: ["макс", "макса"],
    tara: ["тара", "тару"],
    leon: ["леон", "леона"],
    bea: ["беа", "бэа", "бия"],
    nani: ["нани"],
    ruffs: ["гавс", "равс", "рафс"],
    stu: ["сту"],
    squeak: ["сквик", "сквика"],
    grom: ["гром", "грома"],
    buzz: ["базз", "баз", "базза"],
    griff: ["грифф", "гриф", "гриффа"],
    ash: ["эш", "еш", "эша"],
    meg: ["мэг", "мег"],
    lola: ["лола", "лолу"],
    fang: ["фэнг", "фенг", "фэнга"],
    eve: ["ева", "еву", "ив"],
    janet: ["джанет", "женет"],
    bonnie: ["бонни", "бони"],
    otis: ["отис", "отиса"],
    sam: ["сэм", "сем", "сэма"],
    buster: ["бастер", "бастера"],
    chester: ["честер", "честера"],
    gray: ["грэй", "грей", "грэя"],
    mandy: ["мэнди", "менди"],
    willow: ["виллоу", "вилоу"],
    maisie: ["мэйси", "мейси"],
    hank: ["хэнк", "хенк", "хэнка"],
    doug: ["даг", "дага"],
    pearl: ["перл", "пёрл", "перла"],
    chuck: ["чак", "чака"],
    charlie: ["чарли"],
    mico: ["мико"],
    kit: ["кит", "кита"],
    draco: ["драко"],
    lily: ["лили"],
    berry: ["берри", "бери"],
    clancy: ["клэнси", "кленси"],
    moe: ["мо"],
    kenji: ["кэндзи", "кендзи", "кенджи"],
    shade: ["шейд", "шейда"],
    juju: ["джуджу", "жужу"],
    ollie: ["олли", "оли"],
    lumi: ["луми"],
    finx: ["финкс", "финкса"],
    kaze: ["кадзэ", "кадзе", "казе"],
    alli: ["алли", "али"],
    trunk: ["транк", "транка"],
    mina: ["мина", "мину"],
    ziggy: ["зигги", "зиги"],
    pierce: ["пирс", "пирса"],
    gigi: ["джиджи"],
    glowy: ["глоуи"],
    sirius: ["сириус", "сириуса"],
    najia: ["наджия", "надия"],
    damian: ["дэмиан", "демиан"],
    bolt: ["болт", "болта"],
    nori: ["нори"],
    wendy: ["венди"],
    cosmo: ["космо"],
    vince: ["винс", "винса"],
    rey: ["рей", "рэй"],
  };

  const ORDINAL_MAP = {
    "1": 0, "первым": 0, "первый": 0, "первая": 0, "первое": 0, "один": 0,
    "2": 1, "вторым": 1, "второй": 1, "вторая": 1, "второе": 1, "два": 1,
    "3": 2, "третьим": 2, "третий": 2, "третья": 2, "третье": 2, "три": 2,
    "4": 3, "четвертым": 3, "четвертый": 3, "четвертая": 3, "четвертое": 3, "четыре": 3,
    "5": 4, "пятым": 4, "пятый": 4, "пятая": 4, "пятое": 4, "пять": 4,
    "6": 5, "шестым": 5, "шестой": 5, "шестая": 5, "шестое": 5, "шесть": 5,
  };

  function normalize(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[:;,.!?()"'«»—–-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function stemRu(word) {
    if (word.length <= 4) return word;
    return word.replace(/(ами|ями|ого|его|ому|ему|ой|ей|ом|ем|ах|ях|ов|ев|а|я|у|ю|ы|и|е|о)$/, "");
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function buildDictionary(api) {
    const brawlerEntries = [];
    for (const b of api.state.meta.brawlers || []) {
      const enKey = b.name.toLowerCase();
      const rawAliases = [b.name, b.nameRu, ...(EXTRA_ALIASES[enKey] || [])].filter(Boolean);
      const unique = [...new Set(rawAliases.map(normalize).filter(Boolean))];
      for (const alias of unique) {
        brawlerEntries.push({
          id: b.id,
          label: b.nameRu || b.name,
          alias,
          tokens: alias.split(" "),
          stem: alias.split(" ").map(stemRu).join(" "),
        });
      }
    }
    // Сначала более длинные фразы ("мистер пи" раньше "пи", "эль примо" раньше "примо")
    brawlerEntries.sort((a, b) => b.alias.length - a.alias.length);
    return brawlerEntries;
  }

  function matchSingleToken(token, entry) {
    if (token === entry.alias) return 1.0;
    const ts = stemRu(token);
    if (ts.length >= 3 && ts === entry.stem) return 0.96;
    if (entry.alias.length <= 3) return 0; // короткие имена ("бо", "лу", "мо") — только точное совпадение
    const dist = Math.min(levenshtein(token, entry.alias), levenshtein(ts, entry.stem));
    const maxLen = Math.max(token.length, entry.alias.length);
    const ratio = 1 - dist / maxLen;
    return ratio >= 0.72 ? ratio : 0;
  }

  // Находит ВСЕ упомянутые имена бравлеров в тексте с дедупликацией, сохраняя порядок
  function extractBrawlers(text, dict) {
    const tokens = normalize(text).split(" ").filter(Boolean);
    const used = new Array(tokens.length).fill(false);
    const found = [];
    const seenIds = new Set();

    // 1. Многословные алиасы (точные/стемминг)
    for (const entry of dict) {
      if (entry.tokens.length < 2) continue;
      for (let i = 0; i <= tokens.length - entry.tokens.length; i++) {
        if (used.slice(i, i + entry.tokens.length).some(Boolean)) continue;
        const slice = tokens.slice(i, i + entry.tokens.length).join(" ");
        const sliceStem = tokens.slice(i, i + entry.tokens.length).map(stemRu).join(" ");
        if (slice === entry.alias || sliceStem === entry.stem) {
          for (let k = i; k < i + entry.tokens.length; k++) used[k] = true;
          if (!seenIds.has(entry.id)) {
            seenIds.add(entry.id);
            found.push({ id: entry.id, label: entry.label, pos: i });
          }
        }
      }
    }

    // 2. Однословные алиасы с учётом падежей и fuzzy
    for (let i = 0; i < tokens.length; i++) {
      if (used[i]) continue;
      const tok = tokens[i];
      if (tok.length < 2) continue;
      let best = null;
      let bestScore = 0;
      for (const entry of dict) {
        if (entry.tokens.length !== 1) continue;
        const s = matchSingleToken(tok, entry);
        if (s > bestScore) {
          bestScore = s;
          best = entry;
        }
      }
      if (best && bestScore >= 0.72) {
        used[i] = true;
        if (!seenIds.has(best.id)) {
          seenIds.add(best.id);
          found.push({ id: best.id, label: best.label, pos: i });
        }
      }
    }

    found.sort((a, b) => a.pos - b.pos);
    return found;
  }

  function findMap(query, api) {
    const q = normalize(query);
    if (!q) return null;
    let best = null;
    let bestScore = 0;
    for (const m of api.state.meta.maps || []) {
      for (const name of [m.name, m.nameRu].filter(Boolean)) {
        const n = normalize(name);
        if (n.includes(q) || q.includes(n)) return m;
        const dist = levenshtein(q, n);
        const ratio = 1 - dist / Math.max(q.length, n.length);
        if (ratio > bestScore) {
          bestScore = ratio;
          best = m;
        }
      }
    }
    return bestScore >= 0.58 ? best : null;
  }

  function executeCommand(rawText, api, dict, showToast) {
    const text = normalize(rawText);
    if (!text) return;

    // 1. СБРОС
    if (/^(сброс|сбрось|новый драфт|очисти|начни заново|ресет)/.test(text)) {
      api.resetDraft();
      showToast("↻ Драфт сброшен");
      return;
    }

    // 2. ОТМЕНА
    if (/^(отмена|отмени|назад|шаг назад|верни)/.test(text)) {
      api.undo();
      showToast("↶ Отмена");
      return;
    }

    // 3. КТО ПИКАЕТ ПЕРВЫМ
    if (/(красн|враг|противник).*(перв|начина|пикает|пикают)|пикает\s+красн|первый\s+пик\s+красн/.test(text)) {
      api.state.config.settings.bluePicksFirst = false;
      api.persistConfigQuiet();
      api.renderAll();
      showToast("🔴 Первыми пикают КРАСНЫЕ");
      return;
    }
    if (/(син|наш|мы).*(перв|начина|пикает|пикаем)|пикает\s+син|первый\s+пик\s+син/.test(text)) {
      api.state.config.settings.bluePicksFirst = true;
      api.persistConfigQuiet();
      api.renderAll();
      showToast("🔵 Первыми пикают СИНИЕ");
      return;
    }

    // 4. МОЙ СЛОТ ("я пикаю четвертым", "мой пик 3", "буду пятым")
    if (/(я пикаю|мой пик|мой слот|буду пикать|я буду|я\s+(перв|втор|трет|четверт|пят|шест|\d))/.test(text)) {
      const tokens = text.split(" ");
      for (const tok of tokens) {
        if (tok in ORDINAL_MAP) {
          const slotIdx = ORDINAL_MAP[tok];
          api.state.config.settings.mySlotIndex = slotIdx;
          api.persistConfigQuiet();
          api.renderAll();
          showToast(`⭐ Мой слот: #${slotIdx + 1}`);
          return;
        }
      }
    }

    // 5. КАРТА ("карта дабл свуш")
    const mapMatch = text.match(/^(?:карта|мапа|режим)\s+(.+)$/);
    if (mapMatch) {
      const m = findMap(mapMatch[1], api);
      if (m) {
        api.selectMap(m);
        showToast(`🗺 Карта: ${m.nameRu || m.name}`);
      } else {
        showToast(`? Карта не найдена: ${mapMatch[1]}`);
      }
      return;
    }

    // 6. ЗАМЕНА ПИКА ("замени пик пайпер на гейла", "поменяй шелли на брока", "вместо пайпер гейл")
    const replaceMatch = text.match(/(?:замени|заменить|поменяй|поменять|вместо)\s+(?:пик\s+)?(.+?)\s+(?:на\s+)?(.+)$/);
    if (replaceMatch && /(?:замени|поменяй)\s+/.test(text) && text.includes(" на ")) {
      const [fromPart, toPart] = text.replace(/^(?:замени|заменить|поменяй|поменять)\s+(?:пик\s+)?/, "").split(/\s+на\s+/);
      const fromList = extractBrawlers(fromPart, dict);
      const toList = extractBrawlers(toPart, dict);
      if (fromList.length && toList.length) {
        const idx = api.state.picks.indexOf(fromList[0].id);
        if (idx >= 0) {
          api.pushHistory();
          api.state.picks[idx] = toList[0].id;
          api.renderAll();
          showToast(`🔁 #${idx + 1}: ${fromList[0].label} → ${toList[0].label}`);
          return;
        }
        showToast(`? ${fromList[0].label} не найден в пиках`);
        return;
      }
    }
    const insteadMatch = text.match(/^вместо\s+(.+)/);
    if (insteadMatch) {
      const pair = extractBrawlers(insteadMatch[1], dict);
      if (pair.length >= 2) {
        const idx = api.state.picks.indexOf(pair[0].id);
        if (idx >= 0) {
          api.pushHistory();
          api.state.picks[idx] = pair[1].id;
          api.renderAll();
          showToast(`🔁 #${idx + 1}: ${pair[0].label} → ${pair[1].label}`);
          return;
        }
      }
    }

    // 7. СНЯТЬ БАН ("разбан шелли гейл", "убери бан ...")
    if (/^(разбан|разбань|убери бан|сними бан|отмени бан)/.test(text)) {
      const list = extractBrawlers(text, dict);
      if (list.length) {
        api.pushHistory();
        const removeIds = new Set(list.map((x) => x.id));
        api.state.bans = api.state.bans.filter((id) => !removeIds.has(id));
        api.renderAll();
        showToast(`✓ Снят бан: ${list.map((x) => x.label).join(", ")}`);
      }
      return;
    }

    // 8. ПЕРЕКЛЮЧЕНИЕ ФАЗЫ
    if (/^(фаза банов|к банам|баны)$/.test(text)) {
      api.state.phase = "bans";
      api.renderAll();
      showToast("⊘ Фаза банов");
      return;
    }
    if (/^(фаза пиков|к пикам|пики|готово)$/.test(text)) {
      api.state.phase = "picks";
      if (api.state.activeSlot < 0) {
        api.state.activeSlot = api.state.picks.findIndex((p) => p === null);
      }
      api.renderAll();
      showToast("✓ Фаза пиков");
      return;
    }

    // 9. ВЗЯТЬ ИЗ РЕКОМЕНДАЦИЙ ("совет 1", "рекомендация 2", "возьми первый совет")
    if (/(совет|рекомендаци)/.test(text)) {
      const tokens = text.split(" ");
      let num = 0;
      for (const tok of tokens) {
        if (tok in ORDINAL_MAP) {
          num = ORDINAL_MAP[tok];
          break;
        }
      }
      const cards = document.querySelectorAll("#recList .rec-card");
      if (cards[num]) {
        api.state.phase = "picks";
        cards[num].click();
        showToast(`⭐ Взята рекомендация #${num + 1}`);
      }
      return;
    }

    // 10. ПАКЕТНЫЙ БАН ("бан брок шелли гейл мипл байрон брок")
    if (/^(бан|баны|забань|забанили|в бан|баню)(?:\s|$)/.test(text)) {
      const list = extractBrawlers(text, dict);
      if (!list.length) {
        showToast("? Не распознаны имена для бана");
        return;
      }
      api.pushHistory();
      const added = [];
      for (const item of list) {
        if (api.state.bans.length >= 6) break;
        if (!api.state.bans.includes(item.id) && !api.state.picks.includes(item.id)) {
          api.state.bans.push(item.id);
          added.push(item.label);
        }
      }
      if (api.state.bans.length === 6) {
        api.state.phase = "picks";
        api.state.activeSlot = api.state.picks.findIndex((p) => p === null);
      }
      api.renderAll();
      showToast(added.length ? `⊘ Бан: ${added.join(", ")}` : "Уже в бане / лимит 6");
      return;
    }

    // 11. ПАКЕТНЫЙ ПИК ("пик пайпер гас", "взяли брока", "пикнули ...")
    if (/^(пик|пики|пикай|пикнул|пикнули|взял|взяли|бери|выбери)(?:\s|$)/.test(text)) {
      const list = extractBrawlers(text, dict);
      if (!list.length) {
        showToast("? Не распознаны имена для пика");
        return;
      }
      api.pushHistory();
      api.state.phase = "picks";
      const added = [];
      for (const item of list) {
        if (api.state.bans.includes(item.id) || api.state.picks.includes(item.id)) continue;
        let slot = api.state.activeSlot >= 0 && api.state.picks[api.state.activeSlot] === null
          ? api.state.activeSlot
          : api.state.picks.findIndex((p) => p === null);
        if (slot < 0) break;
        api.state.picks[slot] = item.id;
        added.push(item.label);
        api.state.activeSlot = api.state.picks.findIndex((p) => p === null);
      }
      api.renderAll();
      showToast(added.length ? `✓ Пик: ${added.join(", ")}` : "Слоты заняты / уже пикнут");
      return;
    }

    // 12. ФОЛЛБЭК: если просто назвали 1+ бравлеров без команды — применяем к текущей фазе
    const bare = extractBrawlers(text, dict);
    if (bare.length) {
      if (api.state.phase === "bans") {
        executeCommand("бан " + bare.map((b) => b.label).join(" "), api, dict, showToast);
      } else {
        executeCommand("пик " + bare.map((b) => b.label).join(" "), api, dict, showToast);
      }
    }
  }

  function mountWidget() {
	  
	  
	// Подключение к локальному Vosk-серверу (voice_vosk.py)
    let voskOnline = false;
    setInterval(async () => {
      try {
        const resp = await fetch("http://127.0.0.1:8765/poll", { cache: "no-store" });
        if (!resp.ok) return;
        if (!voskOnline) {
          voskOnline = true;
          btn.classList.add("listening");
          showToast("🟢 Vosk подключён (офлайн)");
        }
        const data = await resp.json();
        for (const cmd of data.commands || []) {
          executeCommand(cmd, api, getDict(), showToast);
        }
      } catch {
        if (voskOnline) {
          voskOnline = false;
          btn.classList.remove("listening");
          showToast("Vosk отключён");
        }
      }
    }, 220);
	
	  
    const api = window.BS_DRAFT;
    if (!api) return;

    let dict = [];
    let dictSourceCount = 0;
    const getDict = () => {
      const count = (api.state.meta.brawlers || []).length;
      if (!dict.length || count !== dictSourceCount) {
        dictSourceCount = count;
        dict = buildDictionary(api);
      }
      return dict;
    };

    // Стили виджета
    const style = document.createElement("style");
    style.textContent = `
      .voice-widget {
        position: fixed;
        right: 14px;
        bottom: 14px;
        z-index: 300;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .voice-btn {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 2px solid #4f86ff;
        background: #142240;
        color: #fff;
        font-size: 20px;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0,0,0,0.5);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .voice-btn.listening {
        background: #b91c1c;
        border-color: #ff6b7a;
        animation: voicePulse 1.2s infinite;
      }
      @keyframes voicePulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
        50% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
      }
      .voice-bubble {
        max-width: 340px;
        background: rgba(12, 18, 34, 0.94);
        border: 1px solid #3c548a;
        color: #f1f5ff;
        font-size: 13px;
        font-weight: 700;
        padding: 8px 12px;
        border-radius: 8px;
        box-shadow: 0 6px 18px rgba(0,0,0,0.45);
        display: none;
      }
      .voice-bubble.show { display: block; }
    `;
    document.head.appendChild(style);

    const wrap = document.createElement("div");
    wrap.className = "voice-widget";
    const bubble = document.createElement("div");
    bubble.className = "voice-bubble";
    const btn = document.createElement("button");
    btn.className = "voice-btn";
    btn.title = "Голосовое управление (Alt+V)";
    btn.textContent = "🎤";
    wrap.append(bubble, btn);
    document.body.appendChild(wrap);

    let toastTimer = null;
    function showToast(msg, keep = false) {
      bubble.textContent = msg;
      bubble.classList.add("show");
      clearTimeout(toastTimer);
      if (!keep) {
        toastTimer = setTimeout(() => bubble.classList.remove("show"), 3200);
      }
    }

    if (!SpeechRecognition) {
      btn.onclick = () => showToast("Web Speech API не поддерживается в этом браузере (нужен Chrome/Edge)");
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = "ru-RU";
    rec.continuous = true;
    rec.interimResults = true;

    let active = false;
    let lastHash = "";
    let lastTime = 0;

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0].transcript.trim();
        if (res.isFinal) {
          const now = Date.now();
          if (transcript !== lastHash || now - lastTime > 1200) {
            lastHash = transcript;
            lastTime = now;
            executeCommand(transcript, api, getDict(), showToast);
          }
        } else {
          interim += transcript + " ";
        }
      }
      if (interim.trim()) showToast("🎙 " + interim.trim(), true);
    };

    rec.onerror = (e) => {
      if (e.error === "not-allowed") {
        active = false;
        btn.classList.remove("listening");
        showToast("Нет доступа к микрофону");
      }
    };

    rec.onend = () => {
      if (active) {
        try { rec.start(); } catch {}
      }
    };

    function toggle() {
      active = !active;
      btn.classList.toggle("listening", active);
      if (active) {
        try { rec.start(); } catch {}
        showToast("Слушаю команды...");
      } else {
        try { rec.stop(); } catch {}
        showToast("Микрофон выключен");
      }
    }

    btn.onclick = toggle;
    document.addEventListener("keydown", (e) => {
      if (e.altKey && e.code === "KeyV") {
        e.preventDefault();
        toggle();
      }
    });
  }

  // Ждём загрузки window.BS_DRAFT
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mountWidget, 300));
  } else {
    setTimeout(mountWidget, 300);
  }
})();