import json
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # корень проекта
META_PATH = os.path.join(BASE_DIR, "data", "meta.json")
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config.json")

EXTRA_MAPS = [
    # --- GEM GRAB ---
    { "id": "deathcap_trap", "apiId": 15000009, "name": "Deathcap Trap", "nameRu": "Ловушка мухомора", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["bush", "control", "walled", "anti_tank"], "penalizedTags": [], "topPicks": [16000028, 16000021, 16000035, 16000014, 16000061, 16000110] },
    { "id": "local_restaurants", "apiId": 15000932, "name": "Local Restaurants", "nameRu": "Местные рестораны", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["control", "walled", "bush"], "penalizedTags": [], "topPicks": [16000028, 16000021, 16000004, 16000035, 16000061] },
    { "id": "on_a_roll", "apiId": 15001026, "name": "On a Roll", "nameRu": "На волне", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["control", "bush", "safe_first"], "penalizedTags": [], "topPicks": [16000028, 16000021, 16000061, 16000014, 16000110] },
    { "id": "whisper_vale", "apiId": 15001051, "name": "Whisper Vale", "nameRu": "Долина шёпота", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["control", "bush", "open"], "penalizedTags": [], "topPicks": [16000021, 16000028, 16000061, 16000014, 16000046] },
    { "id": "afterparty", "apiId": 15001090, "name": "Afterparty", "nameRu": "Афтепати", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["control", "bush", "anti_tank"], "penalizedTags": [], "topPicks": [16000028, 16000021, 16000035, 16000061, 16000110] },
    { "id": "satomi_springs", "apiId": 15001209, "name": "Satomi Springs", "nameRu": "Источники Сатоми", "mode": "Gem Grab", "modeRu": "Захват кристаллов", "inSeason": True, "preferredTags": ["control", "bush", "safe_first"], "penalizedTags": [], "topPicks": [16000028, 16000021, 16000061, 16000035, 16000046] },

    # --- HEIST ---
    { "id": "quintillion", "apiId": 15001170, "name": "Quintillion", "nameRu": "Квинтиллион", "mode": "Heist", "modeRu": "Ограбление", "inSeason": True, "preferredTags": ["heist", "high_dps", "control"], "penalizedTags": [], "topPicks": [16000078, 16000039, 16000001, 16000027, 16000003] },
    { "id": "hot_potato", "apiId": 15000053, "name": "Hot Potato", "nameRu": "Горячая картошка", "mode": "Heist", "modeRu": "Ограбление", "inSeason": True, "preferredTags": ["heist", "walled", "thrower", "tank"], "penalizedTags": ["open"], "topPicks": [16000078, 16000006, 16000004, 16000008, 16000002, 16000039] },
    { "id": "gg_2_0", "apiId": 15000900, "name": "GG 2.0", "nameRu": "GG 2.0", "mode": "Heist", "modeRu": "Ограбление", "inSeason": True, "preferredTags": ["heist", "high_dps", "open"], "penalizedTags": [], "topPicks": [16000078, 16000039, 16000001, 16000003, 16000027] },
    { "id": "hot_tubs", "apiId": 15001272, "name": "Hot Tubs", "nameRu": "Джакузи", "mode": "Heist", "modeRu": "Ограбление", "inSeason": True, "preferredTags": ["heist", "high_dps", "control"], "penalizedTags": [], "topPicks": [16000078, 16000039, 16000001, 16000027, 16000008] },

    # --- BOUNTY ---
    { "id": "endothermic_shift", "apiId": 15001393, "name": "Endothermic Shift", "nameRu": "Эндотермический сдвиг", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000110] },
    { "id": "supercut", "apiId": 15001287, "name": "Supercut", "nameRu": "Суперрез", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000110] },
    { "id": "sudden_movements", "apiId": 15001395, "name": "Sudden Movements", "nameRu": "Резкие движения", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000003] },
    { "id": "dry_season", "apiId": 15000083, "name": "Dry Season", "nameRu": "Засуха", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "open", "thrower"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000022, 16000061, 16000021, 16000003] },
    { "id": "no_excuses", "apiId": 15000295, "name": "No Excuses", "nameRu": "Без оправданий", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "open"], "penalizedTags": ["close_range", "tank"], "topPicks": [16000015, 16000046, 16000065, 16000022, 16000061] },
    { "id": "dont_turn_around", "apiId": 15000553, "name": "Don't turn around", "nameRu": "Не оборачивайся", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "bush", "control"], "penalizedTags": [], "topPicks": [16000021, 16000061, 16000015, 16000046, 16000022] },
    { "id": "side_by_side", "apiId": 15000554, "name": "Side by Side", "nameRu": "Бок о бок", "mode": "Bounty", "modeRu": "Награда за поимку", "inSeason": True, "preferredTags": ["marksman", "control", "walled"], "penalizedTags": [], "topPicks": [16000021, 16000061, 16000015, 16000046, 16000111] },

    # --- BRAWL BALL ---
    { "id": "sneaky_fields", "apiId": 15000050, "name": "Sneaky Fields", "nameRu": "Скрытые поля", "mode": "Brawl Ball", "modeRu": "Броулбол", "inSeason": True, "preferredTags": ["bush", "tank", "anti_tank", "control"], "penalizedTags": ["open"], "topPicks": [16000028, 16000020, 16000035, 16000004, 16000000, 16000014] },
    { "id": "super_beach", "apiId": 15000051, "name": "Super Beach", "nameRu": "Суперпляж", "mode": "Brawl Ball", "modeRu": "Броулбол", "inSeason": True, "preferredTags": ["control", "anti_tank", "tank", "walled"], "penalizedTags": ["low_mobility"], "topPicks": [16000028, 16000004, 16000020, 16000035, 16000030] },
    { "id": "human_nature", "apiId": 15001378, "name": "Human Nature", "nameRu": "Человеческая природа", "mode": "Brawl Ball", "modeRu": "Броулбол", "inSeason": True, "preferredTags": ["control", "tank", "anti_tank"], "penalizedTags": [], "topPicks": [16000028, 16000020, 16000035, 16000004, 16000030] },
    { "id": "spiraling_out", "apiId": 15001021, "name": "Spiraling Out", "nameRu": "По спирали", "mode": "Brawl Ball", "modeRu": "Броулбол", "inSeason": True, "preferredTags": ["walled", "tank", "anti_tank", "control"], "penalizedTags": [], "topPicks": [16000004, 16000028, 16000020, 16000035, 16000111] },
    { "id": "priceless_cactus", "apiId": 15000928, "name": "Priceless Cactus", "nameRu": "Бесценный кактус", "mode": "Brawl Ball", "modeRu": "Броулбол", "inSeason": True, "preferredTags": ["control", "tank", "anti_tank"], "penalizedTags": [], "topPicks": [16000028, 16000020, 16000035, 16000004, 16000005] },

    # --- HOT ZONE ---
    { "id": "sectioned", "apiId": 15001382, "name": "Sectioned", "nameRu": "Секции", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "thrower", "anti_tank"], "penalizedTags": [], "topPicks": [16000041, 16000028, 16000019, 16000006, 16000111] },
    { "id": "reach_for_the_stars", "apiId": 15001268, "name": "Reach for the Stars", "nameRu": "К звёздам", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "open", "anti_tank"], "penalizedTags": ["close_range"], "topPicks": [16000041, 16000019, 16000028, 16000035, 16000061] },
    { "id": "golden_bay", "apiId": 15001202, "name": "Golden Bay", "nameRu": "Золотая бухта", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "anti_tank", "open"], "penalizedTags": [], "topPicks": [16000041, 16000019, 16000028, 16000030, 16000035] },
    { "id": "hyacinth_house", "apiId": 15001203, "name": "Hyacinth House", "nameRu": "Дом гиацинтов", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "walled", "thrower"], "penalizedTags": [], "topPicks": [16000041, 16000006, 16000028, 16000019, 16000111] },
    { "id": "open_zone", "apiId": 15000527, "name": "Open Zone", "nameRu": "Открытая зона", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "open", "anti_tank"], "penalizedTags": ["close_range"], "topPicks": [16000041, 16000019, 16000028, 16000046, 16000061] },
    { "id": "fishing_bed", "apiId": 15000927, "name": "Fishing Bed", "nameRu": "Рыбное место", "mode": "Hot Zone", "modeRu": "Горячая зона", "inSeason": True, "preferredTags": ["control", "thrower", "anti_tank"], "penalizedTags": [], "topPicks": [16000041, 16000028, 16000019, 16000006, 16000030] },

    # --- KNOCKOUT ---
    { "id": "goldarm_gulch", "apiId": 15000367, "name": "Goldarm Gulch", "nameRu": "Ущелье Золотой руки", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "open", "thrower", "wall_break"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000022, 16000061, 16000003, 16000111] },
    { "id": "deep_end", "apiId": 15000429, "name": "Deep End", "nameRu": "Глубокий конец", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "open", "safe_first"], "penalizedTags": ["close_range", "tank"], "topPicks": [16000015, 16000046, 16000061, 16000079, 16000021, 16000065] },
    { "id": "think_ahead", "apiId": 15001058, "name": "Think Ahead", "nameRu": "Думай наперёд", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000110] },
    { "id": "dry_run", "apiId": 15001391, "name": "Dry Run", "nameRu": "Сухой прогон", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000110] },
    { "id": "sound_waves", "apiId": 15001390, "name": "Sound Waves", "nameRu": "Звуковые волны", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "open", "control"], "penalizedTags": ["close_range"], "topPicks": [16000015, 16000046, 16000061, 16000021, 16000111] },
    { "id": "double_decker", "apiId": 15001018, "name": "Double Decker", "nameRu": "Дабл-декер", "mode": "Knockout", "modeRu": "Нокаут", "inSeason": True, "preferredTags": ["marksman", "control", "walled"], "penalizedTags": [], "topPicks": [16000021, 16000061, 16000015, 16000046, 16000111] },
]

try:
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)

    existing_ids = {m["id"] for m in meta.get("maps", [])}
    added = 0
    for mp in EXTRA_MAPS:
        if mp["id"] not in existing_ids:
            meta["maps"].append(mp)
            added += 1
            print(f"[+] Добавлена: {mp['name']} ({mp['mode']}, apiId: {mp['apiId']})")

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"\nГотово! Добавлено карт: {added}. Всего карт в meta.json: {len(meta['maps'])}")

    # Если в config.json уже сохранён список seasonalMaps, дописываем новые карты и туда
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            cfg = json.load(f)
        s_maps = cfg.get("settings", {}).get("seasonalMaps", [])
        if s_maps:
            s_set = set(s_maps)
            cfg_added = 0
            for mp in EXTRA_MAPS:
                if mp["id"] not in s_set:
                    s_maps.append(mp["id"])
                    cfg_added += 1
            if cfg_added:
                cfg["settings"]["seasonalMaps"] = s_maps
                with open(CONFIG_PATH, "w", encoding="utf-8") as f:
                    json.dump(cfg, f, ensure_ascii=False, indent=2)
                print(f"Обновлён seasonalMaps в config.json (+{cfg_added} карт).")
except Exception as e:
    print("Ошибка:", repr(e))
finally:
    input("\nНажмите Enter, чтобы закрыть...")