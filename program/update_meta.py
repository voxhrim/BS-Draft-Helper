#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Обновление data/meta.json (и тиров в app.js) данными powerleagueprodigy.com.

Источники (все публичные, без ключей и аккаунтов):
  * https://powerleagueprodigy.com/api/tierlists/competitive  — тир-лист S..F;
  * https://powerleagueprodigy.com/tierlists                  — ранкед-статистика
    (ProdigyScore, WR, UR, флаги amazing/good по картам);
  * https://powerleagueprodigy.com/playbook                   — статистика по картам
    (score, wr, ur, count для каждого бойца);
  * https://api.brawlapi.com/v1/maps                          — id карт для миниатюр
    (необязателен: без него новые карты просто останутся без apiId).

Что попадает в data/meta.json:
  brawlers[].tier                   — S/A/B/C/D/F (тир-лист),
  brawlers[].plp = {score, wr, ur}  — взвешенный по рангам ProdigyScore, WR и UR,
  maps[].mapStats = {"<id>": [score, wr, ur, count]} — статистика плейбука по карте,
  maps[].ranked = {amazing: [...], good: [...]}      — флаги ранкед-пула (легендарка+),
  maps[].traits = {"bushy": bool, "walled": bool, "open": bool} — ручная геометрия карты
    (сохраняется при обновлении; заполняется по скриншотам карты, если авто-тегов нет),
  maps[].battleCount / apiId / topPicks / inSeason,
  modes = {режим: {"<id>": [score, wr]}} — средние по всем актуальным картам режима.

Запуск:  python update_meta.py
Нужен только Python 3.8+ (стандартная библиотека) и интернет.
"""
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # корень проекта
META_PATH = os.path.join(BASE_DIR, "data", "meta.json")
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config.json")
APP_PATH = os.path.join(BASE_DIR, "web", "app.js")

PLP = "https://powerleagueprodigy.com"
TIER_URL = PLP + "/api/tierlists/competitive"
TIERLISTS_URL = PLP + "/tierlists"
PLAYBOOK_URL = PLP + "/playbook"
BRAWLIFY_MAPS_URL = "https://api.brawlapi.com/v1/maps"
MAPS_DIR = os.path.join(BASE_DIR, "maps")
MAP_IMAGE_URL = "https://cdn.brawlify.com/maps/regular/%s.png"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BS-Draft-Helper/1.0"

# Режимы, которые есть в драфте игры (ранкед-пул сайта использует ключи вида brawlBall).
MODES = ["Brawl Ball", "Bounty", "Gem Grab", "Heist", "Hot Zone", "Knockout"]
MODE_RU = {
    "Brawl Ball": "Броулбол",
    "Bounty": "Награда за поимку",
    "Gem Grab": "Захват кристаллов",
    "Heist": "Ограбление",
    "Hot Zone": "Горячая зона",
    "Knockout": "Нокаут",
}
MODE_BY_RANKED_KEY = {
    "brawlBall": "Brawl Ball",
    "bounty": "Bounty",
    "gemGrab": "Gem Grab",
    "heist": "Heist",
    "hotZone": "Hot Zone",
    "knockout": "Knockout",
}
TIER_ORDER = ["S", "A", "B", "C", "D", "F"]
CLASSES = {"tank", "assassin", "support", "controller", "damage_dealer", "marksman", "artillery"}

# Флаги карт берём из группы "legendary": там больше всего матчей и стабильнее выборка.
RANKED_FLAG_GROUP = "legendary"
MIN_MAPSTAT_COUNT = 30          # меньше игр на карте у бойца — статистика шумная
MIN_MODE_TOTAL_WEIGHT = 400     # порог для попадания бойца в статистику режима
INSEASON_MIN_BATTLES = 10000    # карта считается актуальной, если на ней столько боёв за окно
TOP_PICKS_COUNT = 6

# Русские имена новых карт/бойцов (на сайте их нет). Всё, чего нет здесь,
# получит английское имя.
MAP_RU_EXTRA = {}
BRAWLER_RU_EXTRA = {"Ruby": "Руби"}
BRAWLER_TAGS_EXTRA = {"Ruby": ["control", "anti_aggro", "walled"]}


def log(*args):
    print(*args, flush=True)


def norm(s):
    """Нормализация названия для сопоставления карт/бойцов между источниками."""
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "_", (s or "").lower()).strip("_")


def fetch(url, timeout=45, retries=2):
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # сеть/5xx — пробуем ещё раз
            last = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError("не удалось скачать %s: %s" % (url, last))


# --------------------------------------------------------------------------------------
# Извлечение JSON из HTML/JS (сайт — Next.js: RSC-поток и webpack-чанки)
# --------------------------------------------------------------------------------------

def json_span(text, start):
    """Индекс сразу после JSON-объекта/массива, который начинается в text[start]."""
    open_ch = text[start]
    close_ch = {"{": "}", "[": "]"}[open_ch]
    depth = 0
    in_str = False
    esc = False
    for i in range(start, len(text)):
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
            continue
        if c == '"':
            in_str = True
        elif c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i + 1
    raise ValueError("незакрытый JSON во фрагменте страницы")


def js_single_quoted(text, start):
    """Содержимое JS-строки в одинарных кавычках (text[start] == "'")."""
    i = start + 1
    while i < len(text):
        c = text[i]
        if c == "\\":
            i += 2
            continue
        if c == "'":
            return text[start + 1:i]
        i += 1
    raise ValueError("незакрытая JS-строка")


def js_unescape(raw):
    simple = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}

    def repl(m):
        g = m.group(1)
        if g[0] == "u" and len(g) == 5:
            return chr(int(g[1:], 16))
        if g[0] == "x" and len(g) == 3:
            return chr(int(g[1:], 16))
        return simple.get(g, g)

    return re.sub(r"\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)", repl, raw)


def parse_json_literal(chunk, after=0):
    """JSON из `JSON.parse('...')`, стоящего в чанке после позиции after."""
    i = chunk.find("JSON.parse('", after)
    if i < 0:
        return None
    raw = js_single_quoted(chunk, i + len("JSON.parse("))
    return json.loads(js_unescape(raw))


def fetch_tiers():
    data = json.loads(fetch(TIER_URL).decode("utf-8"))
    tiers = data.get("tiers") or data
    by_id = {}
    for tier, ids in tiers.items():
        if tier not in TIER_ORDER:
            continue
        for bid in ids:
            by_id[int(bid)] = tier
    return by_id, data.get("updatedAt")


def fetch_playbook():
    html = fetch(PLAYBOOK_URL).decode("utf-8", "replace")
    parts = re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html)
    if not parts:
        raise RuntimeError("playbook: в HTML не найдены RSC-данные (сайт изменился?)")
    payload = "".join(json.loads(p) for p in parts)
    out = {}
    for key in ("maps", "brawlerRoster"):
        m = re.search(r'"%s":\[' % key, payload)
        if not m:
            continue
        start = m.end() - 1
        out[key] = json.loads(payload[start:json_span(payload, start)])
    if not out.get("maps"):
        raise RuntimeError("playbook: не найден список карт")
    return out


def fetch_tierlists():
    """Возвращает (ranked, brawlers_meta): ранкед-датасет и справочник бойцов PL Prodigy."""
    html = fetch(TIERLISTS_URL).decode("utf-8", "replace")
    scripts = re.findall(r'src="(/_next/static/chunks/[^"]+\.js)"', html)

    def chunk_url(path):
        return PLP + (path if path.startswith("/") else "/_next/" + path)

    runtime_path = next((s for s in scripts if "/webpack-" in s), None)
    page_path = next((s for s in scripts if "/app/tierlists/page-" in s), None)
    if not runtime_path or not page_path:
        raise RuntimeError("tierlists: не найдены скрипты страницы (сайт изменился?)")
    runtime = fetch(chunk_url(runtime_path)).decode("utf-8", "replace")
    page = fetch(chunk_url(page_path)).decode("utf-8", "replace")

    def resolve_chunk(cid):
        m = re.search(r"%s===e\?\"([^\"]+)\"" % re.escape(cid), runtime)
        return m.group(1) if m else None

    # 1) ранкед-датасет: страница подгружает чанк через .e(<id>).then(...t.bind(...,92889))
    ranked = None
    candidates = re.findall(r"\.e\((\d+)\)", page)
    seen = set()
    for cid in candidates:
        if cid in seen:
            continue
        seen.add(cid)
        path = resolve_chunk(cid)
        if not path:
            continue
        js = fetch(chunk_url(path)).decode("utf-8", "replace")
        if "weightedWinRate" not in js:
            continue
        idx = js.find("92889:")
        ranked = parse_json_literal(js, idx if idx >= 0 else 0)
        if ranked and ranked.get("groups"):
            break
        ranked = None
    if not ranked:
        raise RuntimeError("tierlists: не найден чанк с ранкед-статистикой (сайт изменился?)")

    # 2) справочник бойцов (класс, редкость, имя) — нужен только для новых бойцов
    brawlers_meta = {}
    preferred = [s for s in scripts if "/7713-" in s]
    others = [s for s in scripts if "/7713-" not in s and not any(x in s for x in ("webpack-", "polyfills-", "main-app-", "/app/"))]
    downloaded = 0
    for s in (preferred + others)[:16]:
        if downloaded > 3_500_000:
            break
        try:
            js = fetch(chunk_url(s)).decode("utf-8", "replace")
        except Exception:
            continue
        downloaded += len(js)
        if '"rankedEligible"' not in js:
            continue
        data = parse_json_literal(js)
        if isinstance(data, dict) and isinstance(data.get("byId"), dict):
            brawlers_meta = data["byId"]
            break
    return ranked, brawlers_meta


def fetch_brawlify_maps():
    """{(режим, нормализованное имя): apiId}; при дублях имени берём самый первый id."""
    try:
        data = json.loads(fetch(BRAWLIFY_MAPS_URL).decode("utf-8"))
        out = {}
        for x in data.get("list", []):
            key = ((x.get("gameMode") or {}).get("name"), norm(x.get("name")))
            if key[0] and key[1]:
                out[key] = min(out.get(key, x["id"]), x["id"])
        return out
    except Exception as e:
        log("  ! Brawlify недоступен (%s): apiId новых карт не будут заполнены" % e)
        return {}


# --------------------------------------------------------------------------------------
# Обработка данных
# --------------------------------------------------------------------------------------

def build_ranked(ranked_raw):
    """→ (overall, map_flags).

    overall:   {id: {score, wr, ur}} — средние по группам рангов, вес = число появлений;
    map_flags: {(режим, имя_карты): {"amazing": {id: wr}, "good": {id: wr}}}.
    """
    groups = ranked_raw.get("groups") or []
    overall = {}
    for g in groups:
        weight = float(g.get("appearances") or 1)
        for r in g.get("rows") or []:
            try:
                bid = int(r["id"])
                score, wr, ur = float(r["score"]), float(r["weightedWinRate"]), float(r["weightedUseRate"])
            except (KeyError, TypeError, ValueError):
                continue
            acc = overall.setdefault(bid, [0.0, 0.0, 0.0, 0.0])
            acc[0] += weight * score
            acc[1] += weight * wr
            acc[2] += weight * ur
            acc[3] += weight
    result = {
        bid: {
            "score": round(a[0] / a[3], 2),
            "wr": round(a[1] / a[3], 4),
            "ur": round(a[2] / a[3], 4),
        }
        for bid, a in overall.items() if a[3] > 0
    }

    flags_group = next((g for g in groups if g.get("id") == RANKED_FLAG_GROUP), None)
    if flags_group is None and groups:
        flags_group = max(groups, key=lambda g: sum(1 for _ in g.get("rows") or []))
    map_flags = {}
    for r in (flags_group or {}).get("rows") or []:
        try:
            bid = int(r["id"])
        except (KeyError, TypeError, ValueError):
            continue
        for m in r.get("maps") or []:
            mode = MODE_BY_RANKED_KEY.get(m.get("mode"))
            if not mode or not m.get("map"):
                continue
            try:
                wr = float(m.get("wr") or 0)
            except (TypeError, ValueError):
                wr = 0.0
            e = map_flags.setdefault((mode, norm(m["map"])), {"amazing": {}, "good": {}})
            if m.get("amazing"):
                e["amazing"][bid] = wr
            elif m.get("good"):
                e["good"][bid] = wr
    return result, map_flags


def playbook_draft_maps(pb):
    """{(режим, norm(имя)): запись плейбука} для 6 драфтовых режимов; дубли схлопываются."""
    out = {}

    def rank(m):
        return (m.get("status") == "ready", int(m.get("battleCount") or 0))

    for m in pb.get("maps") or []:
        mode = MODE_BY_RANKED_KEY.get(m.get("mode")) or m.get("modeLabel")
        if mode not in MODES or not m.get("map"):
            continue
        key = (mode, norm(m["map"]))
        if key not in out or rank(m) > rank(out[key]):
            out[key] = m
    return out


def map_stats(entry, valid_ids):
    """Статистика плейбука по карте: {"<id>": [score, wr, ur, count]} или None."""
    if not entry or entry.get("status") != "ready":
        return None
    stats = {}
    for b in entry.get("brawlers") or []:
        try:
            bid, cnt = int(b["id"]), int(b["count"])
            score, wr, ur = float(b["score"]), float(b["wr"]), float(b.get("ur") or 0)
        except (KeyError, TypeError, ValueError):
            continue  # нераскрытые ссылки "$b:..." и прочий мусор — пропускаем
        if bid not in valid_ids or cnt < MIN_MAPSTAT_COUNT:
            continue
        if not (0 <= score <= 10 and 0 <= wr <= 1):
            continue
        stats[str(bid)] = [round(score, 2), round(wr, 3), round(max(0.0, ur), 3), cnt]
    return stats or None


def ensure_map_images(maps, force=False):
    """Локальные картинки карт maps/<id>.png (уже скачанные не качаются заново).
    Проставляет maps[].image = "maps/<id>.png".
    → (скачано, уже были, ошибок, без apiId)."""
    os.makedirs(MAPS_DIR, exist_ok=True)
    downloaded = skipped = failed = no_src = 0
    for m in maps:
        api_id = m.get("apiId")
        rel = "maps/%s.png" % m["id"]
        path = os.path.join(MAPS_DIR, "%s.png" % m["id"])
        good = os.path.exists(path) and os.path.getsize(path) > 1000
        if good and not force:
            m["image"] = rel
            skipped += 1
            continue
        if not api_id:
            # Новые карты, которых ещё нет в справочнике Brawlify: картинки взять негде.
            no_src += 1
            if good:
                m["image"] = rel
            continue
        try:
            data = fetch(MAP_IMAGE_URL % api_id, 30, 1)
            if not data.startswith(b"\x89PNG"):
                raise ValueError("ответ не PNG")
            write_atomic(path, data, binary=True)
            m["image"] = rel
            downloaded += 1
        except Exception as e:
            failed += 1
            log("  ! картинка карты %s (%s): %s" % (m.get("name"), api_id, e))
            if good:
                m["image"] = rel
    return downloaded, skipped, failed, no_src


def update_maps(meta, pb_maps, map_flags, brawlify, valid_ids):
    keys = [(m.get("mode"), norm(m.get("name"))) for m in meta["maps"]]
    for key in list(pb_maps.keys()) + list(map_flags.keys()):
        if key not in keys:
            keys.append(key)

    old_by_key = {(m.get("mode"), norm(m.get("name"))): m for m in meta["maps"]}
    used_ids = {m["id"] for m in meta["maps"]}
    out_maps, created = [], []
    for key in keys:
        mode = key[0]
        old = old_by_key.get(key)
        pm = pb_maps.get(key)
        flags = map_flags.get(key)

        if old is None:
            display = (pm or {}).get("displayMap") or key[1]
            base = slugify(display) or ("map_" + slugify(mode))
            mid, n = base, 2
            while mid in used_ids:
                mid = "%s_%d" % (base, n)
                n += 1
            used_ids.add(mid)
            old = {"id": mid, "name": display, "nameRu": MAP_RU_EXTRA.get(display, display),
                   "mode": mode, "modeRu": MODE_RU.get(mode, mode)}
            created.append(display)

        ready = bool(pm and pm.get("status") == "ready")
        stats = map_stats(pm, valid_ids)
        battle_count = int(pm.get("battleCount") or 0) if ready else 0

        api_id = old.get("apiId") or (pm or {}).get("mapId") or brawlify.get(key)
        try:
            api_id = int(api_id) if api_id else None
        except (TypeError, ValueError):
            api_id = None

        # topPicks: свежие из плейбука/ранкеда, у старых карт — прежние ручные
        top_picks = None
        if stats:
            top_picks = [int(bid) for bid, _ in sorted(stats.items(), key=lambda kv: (-kv[1][0], -kv[1][3]))[:TOP_PICKS_COUNT]]
        elif flags:
            top_picks = sorted(flags["amazing"], key=lambda bid: -flags["amazing"][bid])[:TOP_PICKS_COUNT] \
                or sorted(flags["good"], key=lambda bid: -flags["good"][bid])[:TOP_PICKS_COUNT]
        elif old.get("topPicks"):
            top_picks = old["topPicks"]

        m = {
            "id": old["id"], "name": old["name"], "nameRu": old.get("nameRu") or old["name"],
            "mode": mode, "modeRu": old.get("modeRu") or MODE_RU.get(mode, mode),
            "inSeason": bool(flags or battle_count >= INSEASON_MIN_BATTLES),
        }
        if api_id:
            m["apiId"] = api_id
        for k in ("preferredTags", "penalizedTags"):
            if old.get(k):
                m[k] = old[k]
        if isinstance(old.get("traits"), dict):
            m["traits"] = old["traits"]
        if top_picks:
            m["topPicks"] = top_picks
        if battle_count:
            m["battleCount"] = battle_count
        if stats:
            m["mapStats"] = stats
        if flags:
            m["ranked"] = {
                "amazing": sorted(flags["amazing"], key=lambda bid: -flags["amazing"][bid]),
                "good": sorted(flags["good"], key=lambda bid: -flags["good"][bid]),
            }
        out_maps.append(m)

    meta["maps"] = out_maps
    return created


def build_modes(meta_maps):
    """{режим: {"<id>": [score, wr]}} — средние по актуальным картам режима (вес = число игр)."""
    modes = {}
    for mode in MODES:
        acc = {}
        for m in meta_maps:
            if m.get("mode") != mode or not m.get("mapStats"):
                continue
            for bid, (score, wr, _ur, cnt) in m["mapStats"].items():
                w = float(min(cnt, 4000))
                a = acc.setdefault(bid, [0.0, 0.0, 0.0])
                a[0] += w * score
                a[1] += w * wr
                a[2] += w
        modes[mode] = {
            bid: [round(a[0] / a[2], 2), round(a[1] / a[2], 3)]
            for bid, a in acc.items() if a[2] >= MIN_MODE_TOTAL_WEIGHT
        }
    return modes


def update_brawlers(meta, tiers, ranked, roster_names, plp_by_id):
    brawlers = meta["brawlers"]
    by_id = {b["id"]: b for b in brawlers}
    all_ids = set(by_id) | set(roster_names) | set(tiers) | set(ranked)
    created = []
    for bid in sorted(all_ids - set(by_id)):
        info = plp_by_id.get(str(bid)) or {}
        name = roster_names.get(bid) or info.get("name") or str(bid)
        cls = slugify(info.get("class") or "")
        nb = {
            "id": bid, "name": name, "nameRu": BRAWLER_RU_EXTRA.get(name, name),
            "class": cls if cls in CLASSES else "damage_dealer",
            "rarity": slugify(info.get("rarity") or "") or "epic",
            "hasHypercharge": False,
            "tags": list(BRAWLER_TAGS_EXTRA.get(name, ["control"])),
            "counters": [], "counteredBy": [], "synergies": [],
        }
        brawlers.append(nb)
        by_id[bid] = nb
        created.append(name)

    out = []
    for b in brawlers:
        bid = b["id"]
        nb = {k: b.get(k) for k in ("id", "name", "nameRu", "class", "rarity")}
        tier = tiers.get(bid) or b.get("tier")
        if tier:
            nb["tier"] = tier
        if bid in ranked:
            nb["plp"] = ranked[bid]
        for k, v in b.items():
            if k not in nb and k not in ("tier", "plp"):
                nb[k] = v
        out.append(nb)
    meta["brawlers"] = out
    return created


def normalize_matchups(meta):
    """Делает counters/counteredBy зеркальными, не добавляя новых пар.

    Исходные данные местами задают контр только с одной стороны; движок проверяет обе,
    но ровно одна зеркальная запись нужна для консистентности данных и UI.
    """
    brawlers = meta.get("brawlers") or []
    ids = {b["id"] for b in brawlers if isinstance(b, dict) and isinstance(b.get("id"), int)}
    counters = {bid: set() for bid in ids}
    for b in brawlers:
        aid = b.get("id")
        if aid not in ids:
            continue
        for bid in b.get("counters") or []:
            if bid in ids and bid != aid:
                counters[aid].add(bid)
        for bid in b.get("counteredBy") or []:
            if bid in ids and bid != aid:
                counters[bid].add(aid)

    changed = 0
    for b in brawlers:
        bid = b.get("id")
        if bid not in ids:
            continue
        new_counters = sorted(counters[bid])
        new_countered = sorted(a for a, ys in counters.items() if bid in ys)
        if b.get("counters") != new_counters or b.get("counteredBy") != new_countered:
            changed += 1
        b["counters"] = new_counters
        b["counteredBy"] = new_countered
    return changed


# --------------------------------------------------------------------------------------
# Запись результатов
# --------------------------------------------------------------------------------------

def patch_app_tiers(brawlers):
    """Переписывает BRAWLER_TIER_BY_NAME в app.js свежими тирами (запасной вариант для UI)."""
    if not os.path.exists(APP_PATH):
        return False
    src = open(APP_PATH, encoding="utf-8").read()
    m = re.search(r"const BRAWLER_TIER_BY_NAME = \{.*?\n  \};", src, re.S)
    if not m:
        log("  ! app.js: блок BRAWLER_TIER_BY_NAME не найден — пропускаю")
        return False
    lines = ["const BRAWLER_TIER_BY_NAME = {"]
    tiers = [t for t in TIER_ORDER if any(b.get("tier") == t for b in brawlers)]
    for i, tier in enumerate(tiers):
        names = sorted({str(b["name"]).upper() for b in brawlers if b.get("tier") == tier})
        row = []
        for n in names:
            item = "%s: %s," % (json.dumps(n, ensure_ascii=False), json.dumps(tier))
            if row and len("    " + " ".join(row + [item])) > 100:
                lines.append("    " + " ".join(row))
                row = []
            row.append(item)
        if row:
            lines.append("    " + " ".join(row))
        if i < len(tiers) - 1:
            lines.append("")
    lines.append("  };")
    new_src = src[:m.start()] + "\n".join(lines) + src[m.end():]
    write_atomic(APP_PATH, new_src)
    return True


def write_atomic(path, text, binary=False):
    tmp = path + ".tmp"
    if binary:
        with open(tmp, "wb") as f:
            f.write(text)
    else:
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    os.replace(tmp, path)


def update_config_seasonal(meta, old_meta_maps):
    """Обновляет settings.seasonalMaps, если там была подборка по умолчанию (все старые карты)."""
    if not os.path.exists(CONFIG_PATH):
        return "нет config.json"
    try:
        cfg = json.load(open(CONFIG_PATH, encoding="utf-8"))
    except Exception as e:
        return "config.json не прочитан: %s" % e
    settings = cfg.get("settings")
    if not isinstance(settings, dict):
        return "в config.json нет settings"
    current = list(settings.get("seasonalMaps") or [])
    default_ids = {m["id"] for m in old_meta_maps if m.get("inSeason")}
    season_ids = [m["id"] for m in meta["maps"] if m.get("inSeason")]
    if current and set(current) != default_ids:
        return "seasonalMaps изменён вручную — не трогаю"
    if current == season_ids:
        return "без изменений"
    settings["seasonalMaps"] = season_ids
    write_atomic(CONFIG_PATH, json.dumps(cfg, ensure_ascii=False, indent=2) + "\n")
    return "обновлён (%d карт)" % len(season_ids)


# --------------------------------------------------------------------------------------
# Сборки (гаджет / пассивка / гирсы) и роли — гайды powerleagueprodigy.com/<бойd>
# --------------------------------------------------------------------------------------

GUIDES_URL = PLP + "/guides"
GUIDE_THREADS = 6
GUIDE_NON_PAGES = {
    "about", "blog", "contact", "privacy", "privacy-policy", "terms", "termsofservice",
    "playbook", "guides", "tierlists", "progress", "draftboard", "ranked", "login", "signup",
}
# Коды гирсов PL Prodigy → id экипировки (см. gearsById в чанке каталога)
GEAR_CODE_TO_ID = {
    "SPEED": "62000000", "HEALTH": "62000001", "DAMAGE": "62000002", "VISION": "62000003",
    "SHIELD": "62000004", "RELOAD": "62000005", "SUPERCHARGE": "62000006", "GADGET": "62000017",
    "PET": "62000014",
}
# Условия правил, которые умеет проверять браузер (loadoutRuleMatches в app.js).
# Правила с другими условиями (teamMissingRoles, laneWinPercentBelow) отбрасываем: проверить их нельзя.
KNOWN_WHEN_KEYS = ("modes", "enemyRolesAny", "allyRolesAny", "enemyBrawlerIdsAny", "selfRolesAny")
MAX_RULES_PER_KIND = 8


def fetch_guide_slugs():
    html = fetch(GUIDES_URL).decode("utf-8", "replace")
    slugs = set(re.findall(r'href="/([a-z0-9][a-z0-9-]*)"', html))
    return sorted(s for s in slugs if s not in GUIDE_NON_PAGES)


def parse_guide_snapshot(html):
    """initialBuildSnapshot из RSC-потока страницы бойца (JSON в HTML экранирован как \\")."""
    u = html.replace('\\"', '"')
    i = u.find('"initialBuildSnapshot":')
    if i < 0:
        return None
    j = u.find("{", i)
    try:
        data, _ = json.JSONDecoder().raw_decode(u[j:])
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def parse_guide_roles(html):
    """classRoles / mapRoles из prodigyProfile (например ["Controller","Tank Counter"] / ["Mid Lane"])."""
    u = html.replace('\\"', '"')
    out = {}
    for key, name in (("classRoles", "roles"), ("mapRoles", "mapRoles")):
        m = re.search(r'"%s":(\[[^\]]*\])' % key, u)
        if not m:
            continue
        try:
            val = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(val, list):
            out[name] = [str(x) for x in val if isinstance(x, str)]
    return out


def fetch_guide_pages():
    """{slug: (snapshot, roles)} по всем страницам гайдов; страницы без сборки пропускаются."""
    from concurrent.futures import ThreadPoolExecutor, as_completed

    slugs = fetch_guide_slugs()
    results = {}
    with ThreadPoolExecutor(max_workers=GUIDE_THREADS) as ex:
        futs = {ex.submit(fetch, PLP + "/" + s, 30, 1): s for s in slugs}
        for fut in as_completed(futs):
            slug = futs[fut]
            try:
                html = fut.result().decode("utf-8", "replace")
            except Exception:
                continue
            snap = parse_guide_snapshot(html)
            if not snap or not snap.get("byBrawlerId"):
                continue
            results[slug] = (snap, parse_guide_roles(html))
    return results


def fetch_plp_catalog():
    """Справочник экипировки PL Prodigy: {gadgets, starPowers, gears, byBrawler} с названиями."""
    html = fetch(TIERLISTS_URL).decode("utf-8", "replace")
    scripts = re.findall(r'src="(/_next/static/chunks/[^"]+\.js)"', html)
    runtime = next((s for s in scripts if "/webpack-" in s), None)
    if not runtime:
        raise RuntimeError("каталог PL: не найден webpack-runtime (сайт изменился?)")
    js = fetch(PLP + runtime).decode("utf-8", "replace")
    hashes = dict(re.findall(r'(\d+):"([0-9a-f]{16})"', js))
    order = sorted(hashes, key=lambda cid: (cid != "9840", int(cid)))
    for cid in order[:80]:
        path = "/_next/static/chunks/%s-%s.js" % (cid, hashes[cid])
        try:
            chunk = fetch(PLP + path, 30, 1).decode("utf-8", "replace")
        except Exception:
            continue
        if '"gadgetsById"' not in chunk:
            continue
        pos = 0
        while True:
            data = parse_json_literal(chunk, pos)
            if not isinstance(data, dict):
                break
            if "gadgetsById" in data:
                return {
                    "gadgets": data.get("gadgetsById") or {},
                    "starPowers": data.get("starPowersById") or {},
                    "gears": data.get("gearsById") or {},
                    "byBrawler": data.get("byBrawlerId") or {},
                }
            nxt = chunk.find("JSON.parse('", pos)
            if nxt < 0:
                break
            pos = nxt + 1
    raise RuntimeError("каталог PL: чанк с gadgetsById не найден (сайт изменился?)")


def _clean_when(when):
    """Только проверяемые в браузере условия; None — правило с непроверяемым условием."""
    if not isinstance(when, dict):
        return None
    for k in when:
        if k not in KNOWN_WHEN_KEYS:
            return None
    out = {}
    for k in KNOWN_WHEN_KEYS:
        v = when.get(k)
        if not isinstance(v, list) or not v:
            continue
        if k == "enemyBrawlerIdsAny":
            try:
                out[k] = [int(x) for x in v]
            except (TypeError, ValueError):
                return None
        elif k == "modes":
            out[k] = [str(x) for x in v]
        else:
            out[k] = [str(x) for x in v]
    return out


def _reason(text):
    return re.sub(r"\s+", " ", str(text or "")).strip()[:110]


def build_loadouts(guides, catalog):
    """Собирает loadout каждого бойца и общие правила гирсов из гайдов и каталога."""
    gadgets = catalog["gadgets"]
    star_powers = catalog["starPowers"]
    gears = catalog["gears"]
    by_brawler = catalog["byBrawler"]

    def name_of(table, gid):
        return (table.get(str(gid)) or {}).get("name") or ""

    shared_policy = {}
    loadouts = {}
    for slug, (snap, roles) in sorted(guides.items()):
        if not shared_policy and isinstance(snap.get("shared"), dict):
            pol = snap["shared"].get("policy") or {}
            rules = []
            for r in pol.get("preferenceRules") or []:
                when = _clean_when(r.get("when") or {})
                codes = [c for c in (r.get("gearCodes") or []) if c in GEAR_CODE_TO_ID or c == "MYTHIC"]
                if when is None or not codes:
                    continue
                rules.append({"codes": codes, "when": when, "why": _reason(r.get("reason"))})
            shared_policy = {
                "gearRules": rules[:MAX_RULES_PER_KIND],
                "fallbackGearCodes": list(pol.get("fallbackGearCodes") or []),
            }
        for bid, entry in (snap.get("byBrawlerId") or {}).items():
            try:
                bid_int = int(bid)
            except (TypeError, ValueError):
                continue
            pol = (entry or {}).get("policy") or {}
            cat = by_brawler.get(str(bid)) or {}

            def pick(table, rec_ids):
                out = []
                for gid in rec_ids or []:
                    nm = name_of(table, gid)
                    if nm:
                        out.append({"id": int(gid), "name": nm})
                return out

            lo_gadgets = pick(gadgets, pol.get("recommendedGadgetIds"))
            lo_sps = pick(star_powers, pol.get("recommendedStarPowerIds"))
            lo_gears = pick(gears, pol.get("recommendedGearPoolIds"))
            if not lo_gears:
                # запасной вариант — каталог: общие гирсы (super-rare/epic) + дополнительные
                extra = [int(x) for x in (cat.get("additionalGearIds") or [])]
                lo_gears = pick(gears, [62000002, 62000004, 62000003, 62000000, 62000001, 62000006] + extra)

            mythic = ""
            for gid, g in gears.items():
                if g.get("rarity") == "mythic" and int(gid) in [int(x) for x in (cat.get("additionalGearIds") or [])]:
                    mythic = g.get("name") or ""
                    break

            def rules_for(kind, slot_based):
                out = []
                for r in pol.get(kind) or []:
                    when = _clean_when(r.get("when") or {})
                    if when is None:
                        continue
                    item = {"when": when, "why": _reason(r.get("reason"))}
                    if slot_based:
                        try:
                            item["slot"] = int(r.get("slot") or 1)
                        except (TypeError, ValueError):
                            continue
                    else:
                        codes = [c for c in (r.get("gearCodes") or []) if c in GEAR_CODE_TO_ID or c == "MYTHIC"]
                        if not codes:
                            continue
                        item["codes"] = codes
                    out.append(item)
                return out[:MAX_RULES_PER_KIND]

            loadout = {
                "roles": roles.get("roles", []),
                "mapRoles": roles.get("mapRoles", []),
                "gadgets": lo_gadgets,
                "starPowers": lo_sps,
                "gears": lo_gears,
                "mythicGear": mythic,
                "gadgetRules": rules_for("gadgetRules", True),
                "starPowerRules": rules_for("starPowerRules", True),
                "gearRules": rules_for("gearRules", False),
            }
            loadouts[bid_int] = loadout
    return loadouts, shared_policy, bool(by_brawler)


def update_loadouts(meta, guides, catalog):
    """Записывает b.loadout и meta.loadouts; возвращает (сколько бойцов, есть ли общие правила)."""
    loadouts, shared, catalog_ok = build_loadouts(guides, catalog)
    applied = 0
    for b in meta["brawlers"]:
        lo = loadouts.get(b["id"])
        if lo:
            b["loadout"] = lo
            applied += 1
        else:
            b.pop("loadout", None)
    if shared:
        meta["loadouts"] = shared
    else:
        meta.pop("loadouts", None)
    return applied, catalog_ok


def main():
    t0 = time.time()
    log("BS Draft Helper — обновление данных (powerleagueprodigy.com)")

    log("[1/5] тир-лист ...")
    tiers, tiers_at = fetch_tiers()
    log("      бойцов с тиром: %d" % len(tiers))

    log("[2/5] ранкед-статистика ...")
    ranked_raw, plp_by_id = fetch_tierlists()
    ranked, map_flags = build_ranked(ranked_raw)
    log("      бойцов с ProdigyScore: %d; карт с ранкед-флагами: %d" % (len(ranked), len(map_flags)))

    log("[3/5] плейбук карт ...")
    pb = fetch_playbook()
    pb_maps = playbook_draft_maps(pb)
    log("      карт в драфтовых режимах: %d" % len(pb_maps))

    log("[4/5] карты Brawlify ...")
    brawlify = fetch_brawlify_maps()
    log("      карт в справочнике: %d" % len(brawlify))

    log("[5/5] гайды: сборки и роли бойцов ...")
    guides = fetch_guide_pages()
    catalog = fetch_plp_catalog()
    log("      гайдов со сборками: %d; экипировки в каталоге: %d гаджетов, %d пассивок"
        % (len(guides), len(catalog["gadgets"]), len(catalog["starPowers"])))

    meta = json.load(open(META_PATH, encoding="utf-8"))
    old_maps = json.loads(json.dumps(meta["maps"]))

    roster_names = {}
    for r in pb.get("brawlerRoster") or []:
        try:
            roster_names[int(r["id"])] = r.get("displayName") or str(r["id"])
        except (KeyError, TypeError, ValueError):
            continue

    created_brawlers = update_brawlers(meta, tiers, ranked, roster_names, plp_by_id)
    normalized_matchups = normalize_matchups(meta)
    loadouts_ok, _catalog_ok = update_loadouts(meta, guides, catalog)
    valid_ids = {b["id"] for b in meta["brawlers"]}
    created_maps = update_maps(meta, pb_maps, map_flags, brawlify, valid_ids)
    meta["modes"] = build_modes(meta["maps"])

    log("[картинки карт] maps/ ...")
    img_new, img_old, img_fail, img_none = ensure_map_images(meta["maps"])

    pb_at = max([m.get("statsGeneratedAt") or "" for m in pb.get("maps") or []] or [""])
    meta["info"] = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tiersUpdatedAt": tiers_at,
        "rankedAsOf": ranked_raw.get("asOf"),
        "rankedSeason": (ranked_raw.get("source") or {}).get("season"),
        "playbookStatsAt": pb_at[:19].replace("T", " ") if pb_at else None,
    }

    write_atomic(META_PATH, json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
    note = update_config_seasonal(meta, old_maps)
    patched = patch_app_tiers(meta["brawlers"])

    by_tier = {t: 0 for t in TIER_ORDER}
    for b in meta["brawlers"]:
        if b.get("tier") in by_tier:
            by_tier[b["tier"]] += 1
    maps = meta["maps"]
    pb_cnt = sum(1 for m in maps if m.get("mapStats"))
    rk_cnt = sum(1 for m in maps if m.get("ranked"))
    legacy_cnt = sum(1 for m in maps if not m.get("mapStats") and not m.get("ranked"))
    log("Готово за %.1f с" % (time.time() - t0))
    log("  бойцов: %d%s" % (len(meta["brawlers"]), (" (+%s)" % ", ".join(created_brawlers)) if created_brawlers else ""))
    log("  тиры: " + ", ".join("%s=%d" % (t, by_tier[t]) for t in TIER_ORDER))
    log("  карт: %d (+%d новых: %s)" % (len(maps), len(created_maps), ", ".join(created_maps) or "—"))
    log("  из них: в сезоне %d, статистика плейбука %d, ранкед-флаги %d, только общие правила %d"
        % (sum(1 for m in maps if m.get("inSeason")), pb_cnt, rk_cnt, legacy_cnt))
    log("  режимы: " + ", ".join("%s=%d" % (k, len(v)) for k, v in meta["modes"].items()))
    log("  config.json seasonalMaps: %s" % note)
    log("  app.js тиры: %s" % ("обновлены" if patched else "не тронуты"))
    log("  сборки (гаджет/пассивка/гирсы): %d бойцов" % loadouts_ok)
    log("  матчапы нормализованы (counters <-> counteredBy): %d бойцов" % normalized_matchups)
    no_geom = sum(1 for m in maps if not m.get("traits") and not m.get("preferredTags") and not m.get("penalizedTags"))
    log("  карты без тегов геометрии: %d из %d" % (no_geom, len(maps)))
    log("  картинки карт: скачано %d, уже были %d, ошибок %d, без id Brawlify %d"
        % (img_new, img_old, img_fail, img_none))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        log("Прервано.")
        sys.exit(130)
    except Exception as exc:
        log("ОШИБКА: %s" % exc)
        log("data/meta.json не изменён (файл пишется только после успешной загрузки всех источников).")
        sys.exit(1)
