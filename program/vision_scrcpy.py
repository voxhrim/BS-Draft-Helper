#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Модуль компьютерного зрения для BS Draft Helper.

Автоматически использует встроенный пакет scrcpy/ADB из data/scrcpy/ (при
отсутствии сам скачивает его), подключается к телефону полностью скрыто
без открытия окна на рабочем столе и считывает кадры в фоновом потоке.

Распознавание бойцов:
  - Основной режим: специализированные ONNX-классификаторы MobileNetV3-Small
    (data/models/bs_pick_cls.onnx и data/models/bs_ban_cls.onnx) с 2-crop TTA
    и отдельным классом __UNKNOWN__;
  - Резервный режим (если модели ещё не обучены): двухэтапная проверка
    (RGB + Sobel-контуры + пространственный LAB/Hue цвет + MobileNetV2 ONNX);
  - Кросс-проверка конфликтов «Бан ↔ Пик», монетка первого пика (CB/CR),
    детектор свапа ников и автоопределение «Я» по #id.

HTTP-сервер: http://127.0.0.1:8766
  GET  /state     — стабилизированное состояние драфта (JSON)
  GET  /debug.jpg — кадр с наложенными ROI и распознанными метками
  GET  /debug     — страница автообновляемого превью для проверки рамок
  POST /identity  — передача {playerTag, playerName} из веб-интерфейса
  POST /reset     — принудительный сброс состояния трекера

Тест на скриншоте без телефона:
  python program/vision_scrcpy.py --image path/to/screenshot.jpg
"""

import argparse
import atexit
import difflib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import cv2
    import numpy as np
    import onnxruntime as ort
    from PIL import Image
except (ImportError, OSError) as e:
    print("Не удалось загрузить библиотеки модуля зрения:", e)
    print("Запусти launcher.py и нажми «Установить зависимости» (или: pip install -r program/requirements.txt).")
    sys.exit(1)

try:
    from rapidocr_onnxruntime import RapidOCR as _RapidOCR
except Exception:
    _RapidOCR = None

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)
DATA_DIR = os.path.join(BASE_DIR, "data")
LOGS_DIR = os.path.join(BASE_DIR, "logs")
META_PATH = os.path.join(DATA_DIR, "meta.json")
APP_CONFIG_PATH = os.path.join(DATA_DIR, "config.json")
VISION_CONFIG_PATH = os.path.join(DATA_DIR, "vision_config.json")
BRAWLER_ICONS_DIR = os.path.join(DATA_DIR, "brawlers")
BRAWLER_PINS_DIR = os.path.join(DATA_DIR, "brawlers_pins")
MODELS_DIR = os.path.join(DATA_DIR, "models")
SCRCPY_DIR = os.path.join(DATA_DIR, "scrcpy")

MODEL_FILENAME = "mobilenetv2-12.onnx"
MODEL_PATH = os.path.join(MODELS_DIR, MODEL_FILENAME)
EMBEDDINGS_CACHE_PATH = os.path.join(DATA_DIR, "brawler_embeddings.npz")

PICK_CLS_ONNX = os.path.join(MODELS_DIR, "bs_pick_cls.onnx")
PICK_CLS_META = os.path.join(MODELS_DIR, "bs_pick_cls.json")
BAN_CLS_ONNX = os.path.join(MODELS_DIR, "bs_ban_cls.onnx")
BAN_CLS_META = os.path.join(MODELS_DIR, "bs_ban_cls.json")

MODEL_URL = "https://huggingface.co/onnxmodelzoo/mobilenetv2-12/resolve/main/mobilenetv2-12.onnx"
SCRCPY_LATEST_API = "https://api.github.com/repos/Genymobile/scrcpy/releases/latest"
PLATFORM_TOOLS_WIN_URL = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"
BRAWLIFY_BRAWLERS_API = "https://api.brawlapi.com/v1/brawlers"
BRAWLER_CDN_URL = "https://cdn.brawlify.com/brawlers/borderless/%s.png"
BRAWLER_PIN_CDN_URL = "https://cdn.brawlify.com/brawlers/emoji/%s.png"
BS_API_BASE = "https://api.brawlstars.com/v1"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BS-Draft-Helper/1.0"

PORT = 8766
BANK_VERSION = 8
CONFIG_VERSION = 4

# Параметры Этапа 1 (быстрый отбор, резервный режим)
TPL_SIZE = 28
SEARCH_SIZE = 34
SHIFTS = (0, 2, 4, 6)

# Параметры Этапа 2 (резервный режим)
PICK_S2_TPL = 42
PICK_S2_SEARCH = 52
PICK_FULL_SIZE = 60
PICK_SUB_QUERY = 42

BAN_S2_TPL = 32
BAN_S2_SEARCHES = (38, 42)
BAN_S2_SHIFTS = (0, 2, 4, 6)

DEFAULT_VISION_CONFIG = {
    "configVersion": CONFIG_VERSION,
    "port": PORT,
    "adbSerial": "",
    "adbConnect": "",
    "fps": 6.0,
    "pickThreshold": 0.45,
    "banThreshold": 0.42,
    "instantPickThreshold": 0.62,
    "instantBanThreshold": 0.56,
    "minMargin": 0.020,
    "confirmFrames": 2,
    "clearFrames": 4,
    "outOfDraftResetSec": 10.0,
    "offsetX": 0.0,
    "offsetY": 0.0,
    "scaleX": 1.0,
    "scaleY": 1.0,
    "cachedPlayerTag": "",
    "cachedPlayerName": "",
}

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

MODE_KEYWORDS = {
    "Gem Grab": ["gem grab", "захват кристаллов", "кристаллов"],
    "Brawl Ball": ["brawl ball", "броулбол", "бравлбол"],
    "Bounty": ["bounty", "награда за поимку", "поимку"],
    "Heist": ["heist", "ограбление"],
    "Hot Zone": ["hot zone", "горячая зона"],
    "Knockout": ["knockout", "нокаут"],
}


def _no_window_flags():
    return subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0


def _imread_unicode(path):
    try:
        buf = np.fromfile(path, dtype=np.uint8)
        if buf.size == 0:
            return None
        return cv2.imdecode(buf, cv2.IMREAD_COLOR)
    except Exception:
        return cv2.imread(path)


def save_vision_config(cfg):
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(VISION_CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=2)
    except OSError:
        pass


def load_vision_config():
    cfg = dict(DEFAULT_VISION_CONFIG)
    need_save = not os.path.exists(VISION_CONFIG_PATH)
    if os.path.exists(VISION_CONFIG_PATH):
        try:
            with open(VISION_CONFIG_PATH, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
            if isinstance(data, dict):
                old_ver = int(data.get("configVersion", 1))
                cfg.update(data)
                if old_ver < CONFIG_VERSION:
                    for k in ("fps", "pickThreshold", "banThreshold", "instantPickThreshold", "instantBanThreshold", "minMargin", "confirmFrames", "clearFrames"):
                        cfg[k] = DEFAULT_VISION_CONFIG[k]
                    cfg["configVersion"] = CONFIG_VERSION
                    need_save = True
        except (OSError, json.JSONDecodeError):
            need_save = True
    if need_save:
        save_vision_config(cfg)
    return cfg


def load_app_config():
    try:
        with open(APP_CONFIG_PATH, "r", encoding="utf-8-sig") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def load_preferred_game_lang():
    data = load_app_config()
    lang = str((data.get("settings") or {}).get("gameLang") or "en").lower()
    return "ru" if lang.startswith("ru") else "en"


def clean_bs_token(raw):
    token = str(raw or "").strip().strip('"').strip("'")
    if token.lower().startswith("bearer "):
        token = token[7:]
    token = re.sub(r"\s+", "", token)
    return "" if ("ВСТАВЬТЕ_СЮДА" in token) else token


def normalize_tag(raw_tag):
    tag = str(raw_tag or "").strip().upper().lstrip("#")
    if not tag or not re.fullmatch(r"[0-9A-Z]+", tag):
        return ""
    return f"#{tag}"


def fetch_player_name_from_api(player_tag, api_token):
    tag = normalize_tag(player_tag)
    tok = clean_bs_token(api_token)
    if not tag or not tok:
        return None
    url = f"{BS_API_BASE}/players/{urllib.parse.quote(tag, safe='')}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Authorization": f"Bearer {tok}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        name = str(data.get("name") or "").strip()
        return name or None
    except Exception:
        return None


def download_file(url, dst_path, label="", timeout=60):
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    tmp_path = dst_path + ".part"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp_path, "wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        last_pct = -20
        while True:
            chunk = resp.read(256 * 1024)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if label and total > 1024 * 1024:
                pct = done * 100 // total
                if pct >= last_pct + 20:
                    last_pct = pct
                    print(f"[vision] {label}: {pct}% ({done // (1024 * 1024)}/{total // (1024 * 1024)} МБ)", flush=True)
    os.replace(tmp_path, dst_path)


def ensure_onnx_model(model_path=MODEL_PATH):
    if os.path.isfile(model_path) and os.path.getsize(model_path) > 1_000_000:
        return model_path
    print(f"[vision] Скачиваю ONNX-модель: {MODEL_URL}", flush=True)
    download_file(MODEL_URL, model_path, label="MobileNetV2 ONNX")
    print(f"[vision] Модель сохранена: {model_path}", flush=True)
    return model_path


def _resolve_scrcpy_zip_url():
    try:
        req = urllib.request.Request(
            SCRCPY_LATEST_API,
            headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            rel = json.loads(resp.read().decode("utf-8", errors="replace"))
        for asset in rel.get("assets", []):
            name = str(asset.get("name", "")).lower()
            if name.startswith("scrcpy-win64-") and name.endswith(".zip"):
                return asset.get("browser_download_url")
    except Exception:
        pass
    return None


def ensure_adb_binary():
    exe_name = "adb.exe" if os.name == "nt" else "adb"
    local_adb = os.path.join(SCRCPY_DIR, exe_name)
    if os.path.isfile(local_adb):
        return local_adb

    sys_adb = shutil.which("adb")
    if sys_adb and os.name != "nt":
        return sys_adb

    if os.name == "nt":
        tmp_root = tempfile.mkdtemp(prefix="bs_scrcpy_")
        zip_path = os.path.join(tmp_root, "bundle.zip")
        urls = []
        scrcpy_url = _resolve_scrcpy_zip_url()
        if scrcpy_url:
            urls.append(("scrcpy", scrcpy_url))
        urls.append(("platform-tools", PLATFORM_TOOLS_WIN_URL))
        try:
            for label, url in urls:
                try:
                    print(f"[vision] Скачиваю встроенный {label} в data/scrcpy/...", flush=True)
                    download_file(url, zip_path, label=label, timeout=60)
                    extract_dir = os.path.join(tmp_root, "x")
                    if os.path.isdir(extract_dir):
                        shutil.rmtree(extract_dir)
                    with zipfile.ZipFile(zip_path) as zf:
                        zf.extractall(extract_dir)
                    entries = [os.path.join(extract_dir, n) for n in os.listdir(extract_dir)]
                    src = next((e for e in entries if os.path.isdir(e)), extract_dir)
                    os.makedirs(DATA_DIR, exist_ok=True)
                    if os.path.isdir(SCRCPY_DIR):
                        shutil.rmtree(SCRCPY_DIR)
                    shutil.move(src, SCRCPY_DIR)
                    if os.path.isfile(local_adb):
                        print(f"[vision] Встроенный scrcpy/ADB готов: {SCRCPY_DIR}", flush=True)
                        return local_adb
                except Exception as e:
                    print(f"[vision] Ошибка загрузки {label}: {e}", flush=True)
        finally:
            shutil.rmtree(tmp_root, ignore_errors=True)

        if sys_adb:
            return sys_adb

    raise FileNotFoundError(
        "Не найден встроенный adb (data/scrcpy/adb.exe). Нажми «Установить зависимости» в лаунчере."
    )


def ensure_brawler_icons(brawlers):
    os.makedirs(BRAWLER_ICONS_DIR, exist_ok=True)
    missing = [b for b in brawlers if not os.path.isfile(os.path.join(BRAWLER_ICONS_DIR, f"{b['id']}.png"))]
    if not missing:
        return
    print(f"[vision] Скачиваю недостающие портреты бравлеров ({len(missing)} шт.)...", flush=True)
    ok_cnt = 0
    for idx, b in enumerate(missing, 1):
        bid = b["id"]
        dst = os.path.join(BRAWLER_ICONS_DIR, f"{bid}.png")
        url = BRAWLER_CDN_URL % bid
        try:
            download_file(url, dst, timeout=20)
            ok_cnt += 1
        except Exception as e:
            print(f"[vision] Не удалось скачать портрет {b.get('name', bid)} ({bid}): {e}", flush=True)
        if idx % 25 == 0 or idx == len(missing):
            print(f"[vision] Портреты: {idx}/{len(missing)}", flush=True)
    print(f"[vision] Загружено новых портретов: {ok_cnt}/{len(missing)}", flush=True)


def _fetch_brawlify_pin_urls():
    urls = {}
    try:
        req = urllib.request.Request(BRAWLIFY_BRAWLERS_API, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        for item in data.get("list", []):
            bid = item.get("id")
            pin_url = item.get("imageUrl3")
            if bid and pin_url:
                urls[int(bid)] = str(pin_url)
    except Exception:
        pass
    return urls


def ensure_brawler_pins(brawlers):
    os.makedirs(BRAWLER_PINS_DIR, exist_ok=True)
    missing = [b for b in brawlers if not os.path.isfile(os.path.join(BRAWLER_PINS_DIR, f"{b['id']}.png"))]
    if not missing:
        return
    print(f"[vision] Скачиваю пины (эмодзи) бравлеров для банов ({len(missing)} шт.)...", flush=True)
    api_urls = _fetch_brawlify_pin_urls()
    ok_cnt = 0
    for idx, b in enumerate(missing, 1):
        bid = int(b["id"])
        dst = os.path.join(BRAWLER_PINS_DIR, f"{bid}.png")
        candidates = []
        if bid in api_urls:
            candidates.append(api_urls[bid])
        fallback = BRAWLER_PIN_CDN_URL % bid
        if fallback not in candidates:
            candidates.append(fallback)
        for url in candidates:
            try:
                download_file(url, dst, timeout=20)
                ok_cnt += 1
                break
            except Exception:
                continue
        if idx % 25 == 0 or idx == len(missing):
            print(f"[vision] Пины банов: {idx}/{len(missing)}", flush=True)
    print(f"[vision] Загружено пинов банов: {ok_cnt}/{len(missing)}", flush=True)


# --------------------------------------------------------------------------------------
# Скрытый асинхронный захват экрана телефона через встроенный ADB (пакет scrcpy)
# --------------------------------------------------------------------------------------

class AdbHeadlessCapture:
    def __init__(self, adb_path, preferred_serial="", wifi_connect="", mode=""):
        self.adb = adb_path
        self.preferred_serial = (preferred_serial or "").strip()
        self.wifi_connect = (wifi_connect or "").strip()
        self.mode = str(mode or "").strip().lower()
        self.serial = None
        self.model = ""
        self.use_png = False
        self.status_message = "Поиск подключённого телефона..."
        self._last_wifi_try = 0.0
        self._lock = threading.Lock()
        self._latest_bgr = None
        self._latest_info = None
        self._latest_seq = 0
        self._stop = False
        self._start_server()

    def _run(self, args, timeout=6.0, binary=False):
        cmd = [self.adb, *args]
        return subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            stdin=subprocess.DEVNULL,
            timeout=timeout,
            creationflags=_no_window_flags(),
            text=not binary,
            encoding=None if binary else "utf-8",
            errors=None if binary else "replace",
        )

    def _start_server(self):
        try:
            self._run(["start-server"], timeout=10.0)
        except Exception as e:
            print(f"[vision] Предупреждение при старте ADB-сервера: {e}", flush=True)

    def _try_wifi_connect(self):
        if self.mode == "usb" or not self.wifi_connect:
            return
        now = time.time()
        if now - self._last_wifi_try < 6.0:
            return
        self._last_wifi_try = now
        try:
            self._run(["connect", self.wifi_connect], timeout=4.0)
        except Exception:
            pass

    def _detect_device(self):
        self._try_wifi_connect()
        try:
            res = self._run(["devices", "-l"], timeout=4.0)
        except Exception as e:
            self.status_message = f"Ошибка ADB: {e}"
            return None

        ready = []
        unauthorized = []
        offline = []
        for line in (res.stdout or "").splitlines():
            line = line.strip()
            if not line or line.startswith("List of devices") or line.startswith("*"):
                continue
            parts = line.split()
            if len(parts) < 2:
                continue
            ser, st = parts[0], parts[1]
            model = ""
            for p in parts[2:]:
                if p.startswith("model:"):
                    model = p.split(":", 1)[1].replace("_", " ")
                    break
            if st == "device":
                ready.append((ser, model or ser))
            elif st == "unauthorized":
                unauthorized.append((ser, model or ser))
            elif st == "offline":
                offline.append((ser, model or ser))

        if self.mode == "usb":
            ready = [(s, m) for s, m in ready if ":" not in s]
        elif self.mode == "wifi":
            ready = [(s, m) for s, m in ready if ":" in s]

        if ready:
            chosen = None
            if self.preferred_serial:
                for item in ready:
                    if item[0] == self.preferred_serial:
                        chosen = item
                        break
            if chosen is None:
                chosen = ready[0]
            self.serial, self.model = chosen
            self.use_png = ":" in self.serial
            self.status_message = f"Подключён: {self.model} ({self.serial})"
            return self.serial

        self.serial = None
        self.model = ""
        if self.mode == "wifi":
            if unauthorized:
                self.status_message = "На телефоне подтверди разрешение отладки по Wi-Fi."
            elif offline:
                self.status_message = "Wi-Fi ADB offline — переподключи: adb connect IP:5555."
            else:
                self.status_message = "Wi-Fi телефон не найден. Проверь IP:порт и Wi-Fi сеть."
        elif unauthorized:
            self.status_message = "На телефоне нажми «Разрешить отладку по USB» (устройство не авторизовано)."
        elif offline:
            self.status_message = "Телефон в статусе offline — переподключи USB-кабель."
        else:
            self.status_message = "Телефон не найден. Подключи по USB с включённой отладкой по USB."
        return None

    def _decode_raw_screencap(self, raw):
        if not raw or len(raw) < 20:
            return None
        w, h, fmt = struct.unpack_from("<III", raw, 0)
        if not (200 <= w <= 6000 and 200 <= h <= 6000) or fmt not in (1, 2, 5):
            return None
        expected = w * h * 4
        header_len = len(raw) - expected
        if header_len not in (12, 16):
            return None
        rgba = np.frombuffer(raw, dtype=np.uint8, offset=header_len).reshape((h, w, 4))
        if fmt in (1, 2):
            return cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGR)
        return rgba[:, :, :3].copy()

    def _grab_png(self):
        res = self._run(["-s", self.serial, "exec-out", "screencap", "-p"], timeout=5.0, binary=True)
        if res.returncode != 0 or not res.stdout:
            return None
        arr = np.frombuffer(res.stdout, dtype=np.uint8)
        return cv2.imdecode(arr, cv2.IMREAD_COLOR)

    def _grab_raw(self):
        res = self._run(["-s", self.serial, "exec-out", "screencap"], timeout=5.0, binary=True)
        if res.returncode != 0 or not res.stdout:
            return None
        return self._decode_raw_screencap(res.stdout)

    def _grab_once(self):
        if not self.serial:
            if not self._detect_device():
                return None, None
            print(f"[vision] Скрытое подключение активно: {self.model} ({self.serial})", flush=True)

        bgr = None
        try:
            if self.use_png:
                bgr = self._grab_png()
            else:
                bgr = self._grab_raw()
                if bgr is None:
                    bgr = self._grab_png()
                    if bgr is not None:
                        self.use_png = True
        except Exception:
            bgr = None

        if bgr is None:
            old_serial = self.serial
            self.serial = None
            if self._detect_device() and self.serial == old_serial:
                return None, {"title": self.model, "serial": self.serial, "width": 0, "height": 0}
            return None, None

        h, w = bgr.shape[:2]
        info = {"title": self.model, "serial": self.serial, "width": int(w), "height": int(h)}
        return bgr, info

    def start_background(self, target_fps=6.0):
        interval = 1.0 / max(1.0, min(12.0, float(target_fps)))

        def _worker():
            while not self._stop:
                t0 = time.time()
                bgr, info = self._grab_once()
                with self._lock:
                    self._latest_bgr = bgr
                    self._latest_info = info
                    self._latest_seq += 1
                if bgr is None:
                    time.sleep(0.8)
                else:
                    dt = time.time() - t0
                    if dt < interval:
                        time.sleep(interval - dt)

        threading.Thread(target=_worker, daemon=True).start()

    def get_latest(self, last_seq):
        with self._lock:
            if self._latest_seq == last_seq:
                return None, self._latest_info, last_seq
            return self._latest_bgr, self._latest_info, self._latest_seq

    def stop(self):
        self._stop = True


def strip_letterbox(bgr):
    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    row_active = np.where((gray.mean(axis=1) > 7.0) | (gray.max(axis=1) > 26))[0]
    col_active = np.where((gray.mean(axis=0) > 7.0) | (gray.max(axis=0) > 26))[0]
    if len(row_active) < h * 0.45 or len(col_active) < w * 0.45:
        return bgr
    y0, y1 = int(row_active[0]), int(row_active[-1]) + 1
    x0, x1 = int(col_active[0]), int(col_active[-1]) + 1
    if (x1 - x0) < 300 or (y1 - y0) < 180:
        return bgr
    return bgr[y0:y1, x0:x1]


# --------------------------------------------------------------------------------------
# Быстрый динамический детектор геометрии драфта (инвариантен к разрешению и формату)
# --------------------------------------------------------------------------------------

def _clamp_box(x0, y0, x1, y1, w, h):
    ix0 = max(0, min(w - 2, int(round(x0))))
    iy0 = max(0, min(h - 2, int(round(y0))))
    ix1 = max(ix0 + 2, min(w, int(round(x1))))
    iy1 = max(iy0 + 2, min(h, int(round(y1))))
    return (ix0, iy0, ix1, iy1)


def _find_panel_right_edge(roi_bgr, blue_mask, red_mask, y_blue_top, y_blue_bot, h_ui):
    h, left_w = roi_bgr.shape[:2]
    blue_h = y_blue_bot - y_blue_top
    row_h = blue_h / 3.0
    slope = -0.064
    dark_mask = roi_bgr.max(axis=2) < 62

    x_min = max(10, int(0.56 * h_ui))
    x_max = min(left_w - 10, int(1.08 * h_ui))
    if x_max <= x_min + 6:
        return None

    blue_bands = []
    for r in range(3):
        by0 = max(0, min(h - 3, int(y_blue_top + r * row_h + 0.05 * row_h)))
        by1 = max(by0 + 2, min(h, int(y_blue_top + r * row_h + 0.16 * row_h)))
        blue_bands.append((by0, by1))

    ry0 = max(0, min(h - 4, int(y_blue_bot + 0.025 * h_ui)))
    ry1 = max(ry0 + 3, min(h, int(y_blue_bot + 0.072 * h_ui)))

    ys_line = np.linspace(y_blue_top + 0.02 * h_ui, min(h - 4, y_blue_bot + 0.28 * h_ui), 32).astype(np.int32)
    dx_line = np.round((ys_line - y_blue_top) * slope).astype(np.int32)

    half_dark = max(2, int(round(0.008 * h_ui)))
    left_w_chk = max(8, int(round(0.085 * h_ui)))
    right_w_chk = max(7, int(round(0.075 * h_ui)))

    best_x0 = None
    best_score = -1.0

    for x0 in range(x_min, x_max, 2):
        xs = np.clip(x0 + dx_line, half_dark, left_w - half_dark - 1)
        dark_hits = 0
        for y_i, x_i in zip(ys_line, xs):
            if dark_mask[y_i, x_i - half_dark : x_i + half_dark + 1].mean() >= 0.42:
                dark_hits += 1
        dark_score = dark_hits / float(len(ys_line))
        if dark_score < 0.40:
            continue

        b_left_list = []
        b_right_list = []
        for by0, by1 in blue_bands:
            ym = 0.5 * (by0 + by1)
            xb = int(round(x0 + (ym - y_blue_top) * slope))
            lx0 = max(0, xb - half_dark - left_w_chk)
            lx1 = max(lx0 + 2, xb - half_dark - 1)
            rx0 = min(left_w - 2, xb + half_dark + 2)
            rx1 = min(left_w, rx0 + right_w_chk)
            b_left_list.append(float(blue_mask[by0:by1, lx0:lx1].mean()))
            b_right_list.append(float(blue_mask[by0:by1, rx0:rx1].mean()))

        blue_left = float(np.mean(b_left_list))
        blue_right = float(np.mean(b_right_list))
        if blue_left < 0.42:
            continue

        ym_r = 0.5 * (ry0 + ry1)
        xr_m = int(round(x0 + (ym_r - y_blue_top) * slope))
        rlx0 = max(0, xr_m - half_dark - left_w_chk)
        rlx1 = max(rlx0 + 2, xr_m - half_dark - 1)
        rrx0 = min(left_w - 2, xr_m + half_dark + 2)
        rrx1 = min(left_w, rrx0 + right_w_chk)
        red_left = float(red_mask[ry0:ry1, rlx0:rlx1].mean())
        red_right = float(red_mask[ry0:ry1, rrx0:rrx1].mean())
        if red_left < 0.35:
            continue

        score = 1.7 * dark_score + 1.3 * blue_left + 1.0 * red_left - 1.4 * blue_right - 1.0 * red_right
        if score > best_score:
            best_score = score
            best_x0 = float(x0)

    if best_x0 is None or best_score < 2.0:
        return None
    return (best_x0, float(half_dark), slope)


def quick_verify_layout(bgr, layout):
    h, w = bgr.shape[:2]
    if layout is None or layout["frameW"] != w or layout["frameH"] != h:
        return False
    y0 = int(layout["y_blue_top"])
    y1 = int(layout["y_blue_bot"])
    x_l = int(layout["x_left_anchor"] + 0.22 * layout["h_ui"])
    x_r = int(layout["xr"][1] - 0.12 * layout["h_ui"])
    if x_r <= x_l + 10 or y1 <= y0 + 20:
        return False
    sub_b = bgr[y0:y1:4, x_l:x_r:4]
    b, g, r = sub_b[:, :, 0].astype(np.int16), sub_b[:, :, 1].astype(np.int16), sub_b[:, :, 2].astype(np.int16)
    blue_ratio = float(((b > 155) & ((b - r) > 105) & (g > 35) & (g < 165) & (r < 85)).mean())
    if blue_ratio < 0.20:
        return False
    ry0 = min(h - 4, int(y1 + 0.03 * layout["h_ui"]))
    ry1 = min(h, int(y1 + 0.20 * layout["h_ui"]))
    if ry1 <= ry0 + 4:
        return False
    sub_r = bgr[ry0:ry1:3, x_l:x_r:4]
    rb, rg, rr = sub_r[:, :, 0].astype(np.int16), sub_r[:, :, 1].astype(np.int16), sub_r[:, :, 2].astype(np.int16)
    red_ratio = float(((rr > 65) & ((rr - rb) > 32) & ((rr - rg) > 25)).mean())
    return red_ratio >= 0.22


def detect_draft_layout(bgr, cfg):
    h, w = bgr.shape[:2]
    if w < 320 or h < 180 or w <= h:
        return None

    left_w = int(w * 0.62)
    roi = bgr[:, :left_w]
    b_ch = roi[:, :, 0].astype(np.int16)
    g_ch = roi[:, :, 1].astype(np.int16)
    r_ch = roi[:, :, 2].astype(np.int16)

    panel_blue_mask = (b_ch > 155) & ((b_ch - r_ch) > 105) & (g_ch > 35) & (g_ch < 165) & (r_ch < 85)
    red_mask = (r_ch > 68) & ((r_ch - b_ch) > 35) & ((r_ch - g_ch) > 28) & (r_ch < 210)

    y_search_top = int(h * 0.085)
    y_search_bot = int(h * 0.78)
    panel_scan_w = min(left_w, max(int(w * 0.36), int(h * 0.72)))
    blue_row_counts = panel_blue_mask[y_search_top:y_search_bot, :panel_scan_w].sum(axis=1)
    max_blue_row = int(blue_row_counts.max()) if len(blue_row_counts) else 0
    if max_blue_row < h * 0.16:
        return None

    active_rows = np.where(blue_row_counts >= max(10, max_blue_row * 0.30))[0]
    if len(active_rows) < h * 0.38:
        return None

    y_blue_top = float(y_search_top + int(active_rows[0]))
    y_blue_bot = float(y_search_top + int(active_rows[-1]))
    blue_h = y_blue_bot - y_blue_top
    if not (0.42 * h <= blue_h <= 0.68 * h):
        return None

    top_strip_y1 = max(4, int(y_blue_top) - 4)
    if top_strip_y1 > 6:
        if float(bgr[:top_strip_y1, :int(w * 0.28)].mean()) > 95.0:
            return None

    red_y0 = int(min(h - 2, y_blue_bot + 0.04 * h))
    red_y1 = int(min(h, y_blue_bot + 0.32 * h))
    if red_y1 <= red_y0 + 8:
        return None
    if float(red_mask[red_y0:red_y1, :panel_scan_w].sum(axis=1).mean()) < h * 0.18:
        return None

    h_ui = blue_h / 0.562
    if not (0.80 * h <= h_ui <= 1.10 * h):
        h_ui = float(h)

    edge = _find_panel_right_edge(roi, panel_blue_mask, red_mask, y_blue_top, y_blue_bot, h_ui)
    if edge is None:
        return None
    x0_line, half_dark, slope = edge

    row_h = blue_h / 3.0
    xr = [x0_line - half_dark + ((r + 0.5) * row_h) * slope for r in range(3)]
    xr_red = x0_line - half_dark + (blue_h + 0.08 * h_ui) * slope

    sx = float(cfg.get("scaleX", 1.0))
    sy = float(cfg.get("scaleY", 1.0))
    ox = float(cfg.get("offsetX", 0.0)) * h_ui
    oy = float(cfg.get("offsetY", 0.0)) * h_ui

    x_left_anchor = max(0.0, xr[0] - 0.682 * h_ui * sx) + ox
    y_top_screen = max(0.0, y_blue_top - 0.112 * h_ui * sy) + oy
    xr_top = x0_line + half_dark + ox

    map_banner = _clamp_box(
        xr_top + 0.075 * h_ui * sx,
        y_top_screen + 0.002 * h_ui * sy,
        xr_top + 0.495 * h_ui * sx,
        y_blue_top - 0.002 * h_ui * sy + oy,
        w,
        h,
    )
    mb_h = map_banner[3] - map_banner[1]
    map_name_strip = _clamp_box(
        map_banner[0],
        map_banner[1] + mb_h * 0.44,
        map_banner[2],
        map_banner[3],
        w,
        h,
    )
    turn_banner = _clamp_box(
        x_left_anchor,
        y_top_screen + 0.006 * h_ui * sy,
        xr[0] - 0.130 * h_ui * sx + ox,
        y_blue_top - 0.006 * h_ui * sy + oy,
        w,
        h,
    )

    blue_picks = []
    blue_bans = []
    blue_pick_nums = []
    blue_checkmarks = []
    blue_names = []
    blue_rows_y = []
    for r in range(3):
        ry0 = y_blue_top + r * row_h + oy
        ry1 = y_blue_top + (r + 1) * row_h + oy
        blue_rows_y.append((int(max(0, ry0)), int(min(h, ry1))))

        blue_picks.append(
            _clamp_box(
                x_left_anchor + 0.004 * h_ui * sx,
                ry0 + 0.006 * h_ui * sy,
                x_left_anchor + 0.204 * h_ui * sx,
                ry1 - 0.006 * h_ui * sy,
                w,
                h,
            )
        )
        xr_r = xr[r] + ox
        blue_bans.append(
            _clamp_box(
                xr_r - 0.098 * h_ui * sx,
                ry0 + 0.018 * h_ui * sy,
                xr_r - 0.004 * h_ui * sx,
                ry0 + 0.118 * h_ui * sy,
                w,
                h,
            )
        )
        blue_pick_nums.append(
            _clamp_box(
                xr_r - 0.092 * h_ui * sx,
                ry0 + 0.118 * h_ui * sy,
                xr_r - 0.004 * h_ui * sx,
                ry1 - 0.004 * h_ui * sy,
                w,
                h,
            )
        )
        blue_checkmarks.append(
            _clamp_box(
                xr_r - 0.094 * h_ui * sx,
                ry0 + 0.098 * h_ui * sy,
                xr_r + 0.034 * h_ui * sx,
                ry1 + 0.012 * h_ui * sy,
                w,
                h,
            )
        )
        blue_names.append(
            _clamp_box(
                x_left_anchor + 0.212 * h_ui * sx,
                ry0 + 0.65 * row_h,
                xr_r - 0.104 * h_ui * sx,
                ry1 - 0.03 * row_h,
                w,
                h,
            )
        )

    # Выровненные центры слотов вражеской команды (без наложения пика на бан)
    red_centers = [0.167, 0.354, 0.540]
    red_picks = []
    red_bans = []
    red_checkmarks = []
    for cx_rel in red_centers:
        cx = x_left_anchor + cx_rel * h_ui * sx
        red_picks.append(
            _clamp_box(
                cx - 0.077 * h_ui * sx,
                y_blue_bot + 0.074 * h_ui * sy + oy,
                cx + 0.077 * h_ui * sx,
                y_blue_bot + 0.204 * h_ui * sy + oy,
                w,
                h,
            )
        )
        # Вражеские баны ровно по пинам + защита от сплющивания у нижней границы кадра
        cx_ban = cx + 0.002 * h_ui * sx
        rb_y0 = y_blue_bot + 0.216 * h_ui * sy + oy
        rb_y1 = y_blue_bot + 0.306 * h_ui * sy + oy
        if rb_y1 > h:
            shift_up = rb_y1 - h
            rb_y0 -= shift_up
            rb_y1 = float(h)
        red_bans.append(
            _clamp_box(
                cx_ban - 0.050 * h_ui * sx,
                rb_y0,
                cx_ban + 0.050 * h_ui * sx,
                rb_y1,
                w,
                h,
            )
        )
        red_checkmarks.append(
            _clamp_box(
                cx + 0.012 * h_ui * sx,
                y_blue_bot + 0.156 * h_ui * sy + oy,
                cx + 0.106 * h_ui * sx,
                y_blue_bot + 0.244 * h_ui * sy + oy,
                w,
                h,
            )
        )

    blue_coin = _clamp_box(
        x0_line - 0.014 * h_ui * sx + ox,
        y_blue_top + 0.004 * h_ui * sy + oy,
        x0_line + 0.044 * h_ui * sx + ox,
        y_blue_top + 0.068 * h_ui * sy + oy,
        w,
        h,
    )
    cx_r1 = x_left_anchor + red_centers[0] * h_ui * sx
    red_coin = _clamp_box(
        cx_r1 + 0.038 * h_ui * sx,
        y_blue_bot + 0.042 * h_ui * sy + oy,
        cx_r1 + 0.104 * h_ui * sx,
        y_blue_bot + 0.108 * h_ui * sy + oy,
        w,
        h,
    )

    return {
        "frameW": w,
        "frameH": h,
        "h_ui": h_ui,
        "x_left_anchor": x_left_anchor,
        "xr": xr,
        "xr_red": xr_red,
        "y_blue_top": y_blue_top,
        "y_blue_bot": y_blue_bot,
        "blue_rows_y": blue_rows_y,
        "map_banner": map_banner,
        "map_name_strip": map_name_strip,
        "turn_banner": turn_banner,
        "blue_picks": blue_picks,
        "blue_bans": blue_bans,
        "blue_pick_nums": blue_pick_nums,
        "blue_checkmarks": blue_checkmarks,
        "blue_names": blue_names,
        "red_picks": red_picks,
        "red_bans": red_bans,
        "red_checkmarks": red_checkmarks,
        "blue_coin": blue_coin,
        "red_coin": red_coin,
    }


# --------------------------------------------------------------------------------------
# Фильтры: монетка первого пика, пустые слоты, галочка ✓, значок бана ⊘, подсветка хода
# --------------------------------------------------------------------------------------

def detect_first_pick_coin(bgr, layout):
    bx0, by0, bx1, by1 = layout["blue_coin"]
    b_roi = bgr[by0:by1, bx0:bx1]
    blue_score = 0.0
    if b_roi is not None and b_roi.size > 0:
        b = b_roi[:, :, 0].astype(np.int16)
        g = b_roi[:, :, 1].astype(np.int16)
        r = b_roi[:, :, 2].astype(np.int16)
        blue_coin_px = ((b > 175) & (g > 95) & ((b - r) > 60)) | ((b > 210) & (g > 170) & (r > 95) & ((b - r) > 35))
        blue_score = float(blue_coin_px.mean())

    rx0, ry0, rx1, ry1 = layout["red_coin"]
    r_roi = bgr[ry0:ry1, rx0:rx1]
    red_score = 0.0
    if r_roi is not None and r_roi.size > 0:
        b = r_roi[:, :, 0].astype(np.int16)
        g = r_roi[:, :, 1].astype(np.int16)
        r = r_roi[:, :, 2].astype(np.int16)
        vivid_red = (r > 172) & ((r - g) > 52) & ((r - b) > 42)
        pink_rim = (r > 198) & (g > 90) & (g < 195) & (b > 90) & (b < 195) & ((r - g) > 28)
        red_score = float((vivid_red | pink_rim).mean())

    if red_score >= 0.14 and red_score > blue_score + 0.05:
        return False, blue_score, red_score
    if blue_score >= 0.14 and blue_score > red_score + 0.05:
        return True, blue_score, red_score
    return None, blue_score, red_score


def has_top_left_yellow_badge(crop_bgr):
    h, w = crop_bgr.shape[:2]
    tl = crop_bgr[:int(h * 0.42), :int(w * 0.42)]
    if tl.size == 0:
        return False
    b = tl[:, :, 0].astype(np.int16)
    g = tl[:, :, 1].astype(np.int16)
    r = tl[:, :, 2].astype(np.int16)
    yellow = (r > 185) & (g > 155) & (b < 115)
    return float(yellow.mean()) >= 0.08


def is_empty_pick_slot(crop_bgr, team):
    if crop_bgr is None or crop_bgr.size == 0:
        return True
    h, w = crop_bgr.shape[:2]
    if h < 16 or w < 16:
        return True

    mask = np.zeros((h, w), dtype=bool)
    mask[int(h * 0.16):int(h * 0.88), int(w * 0.14):int(w * 0.88)] = True
    if team == "blue":
        mask[:int(h * 0.46), :int(w * 0.46)] = False
    else:
        mask[:int(h * 0.34), int(w * 0.64):] = False
        mask[int(h * 0.70):, int(w * 0.66):] = False

    pixels = crop_bgr[mask]
    if pixels.size == 0:
        return True

    max_ch = pixels.max(axis=1)
    min_ch = pixels.min(axis=1)
    black_outline = float((max_ch < 45).mean())
    white_hl = float((min_ch > 170).mean())

    if team == "blue":
        r_ch = pixels[:, 2]
        g_ch = pixels[:, 1]
        non_blue = float(((r_ch > 95) | (g_ch > 175)).mean())
        if black_outline < 0.025 and white_hl < 0.016 and non_blue < 0.040:
            return True
    else:
        b_ch = pixels[:, 0]
        g_ch = pixels[:, 1]
        non_red = float(((g_ch > 88) | (b_ch > 88)).mean())
        if black_outline < 0.025 and white_hl < 0.016 and non_red < 0.040:
            return True

    if float(pixels.std()) < 19.5:
        return True
    return False


def has_lock_checkmark(bgr, box):
    x0, y0, x1, y1 = box
    roi = bgr[y0:y1, x0:x1]
    if roi is None or roi.size == 0:
        return False
    b = roi[:, :, 0].astype(np.int16)
    g = roi[:, :, 1].astype(np.int16)
    r = roi[:, :, 2].astype(np.int16)
    vivid_green = (g > 142) & ((g - r) > 36) & ((g - b) > 62)
    cnt = int(vivid_green.sum())
    area = max(1, roi.shape[0] * roi.shape[1])
    return cnt >= 5 and (cnt / float(area)) >= 0.020


def has_ban_badge(crop_bgr):
    if crop_bgr is None or crop_bgr.size == 0:
        return False
    h, w = crop_bgr.shape[:2]
    if h < 12 or w < 12:
        return False
    br = crop_bgr[int(h * 0.36):, int(w * 0.36):]
    if br.size == 0:
        return False
    b = br[:, :, 0].astype(np.int16)
    g = br[:, :, 1].astype(np.int16)
    r = br[:, :, 2].astype(np.int16)
    vivid_red = (r > 145) & ((r - g) > 64) & ((r - b) > 64)
    if float(vivid_red.mean()) < 0.036:
        return False
    top_left = crop_bgr[:int(h * 0.72), :int(w * 0.78)]
    if top_left.size == 0 or float(top_left.std()) < 17.5:
        return False
    return True


def detect_my_blue_row_yellow(bgr, layout):
    h, w = bgr.shape[:2]
    x0 = int(layout["x_left_anchor"])
    best_row = None
    best_ratio = 0.0
    for r in range(3):
        ry0, ry1 = layout["blue_rows_y"][r]
        x1 = int(min(w, layout["xr"][r]))
        if x1 <= x0 + 16 or ry1 <= ry0 + 10:
            continue
        top_strip = bgr[max(0, ry0 - 3):min(h, ry0 + 4), x0:x1]
        bot_strip = bgr[max(0, ry1 - 4):min(h, ry1 + 3), x0:x1]
        strips = np.concatenate([top_strip.reshape(-1, 3), bot_strip.reshape(-1, 3)], axis=0)
        b = strips[:, 0].astype(np.int16)
        g = strips[:, 1].astype(np.int16)
        red = strips[:, 2].astype(np.int16)
        yellow = (red > 205) & (g > 180) & (b < 105)
        ratio = float(yellow.mean())
        if ratio > best_ratio:
            best_ratio = ratio
            best_row = r
    return best_row if best_ratio >= 0.22 else None


# --------------------------------------------------------------------------------------
# Распознавание бойцов:
#   Основной путь: NeuralSlotClassifier (bs_pick_cls.onnx и bs_ban_cls.onnx)
#   Резервный путь: двухэтапный RGB + Sobel + LAB/Hue + MobileNetV2 ONNX
# --------------------------------------------------------------------------------------

def _l2_normalize(v):
    norm = float(np.linalg.norm(v))
    if norm < 1e-8:
        return v
    return v / norm


def _edge_map_u8(bgr):
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    mag = cv2.magnitude(gx, gy)
    mmax = float(mag.max())
    if mmax > 1e-3:
        mag = np.clip((mag / mmax) * 255.0, 0.0, 255.0)
    return mag.astype(np.uint8)


def _compute_color_hist(hsv, lab, mask_u8=None):
    h_hist = cv2.calcHist([hsv], [0], mask_u8, [16], [0, 180]).flatten()
    s_hist = cv2.calcHist([hsv], [1], mask_u8, [6], [0, 256]).flatten()
    l_hist = cv2.calcHist([lab], [0], mask_u8, [6], [0, 256]).flatten()
    a_hist = cv2.calcHist([lab], [1], mask_u8, [8], [0, 256]).flatten()
    b_hist = cv2.calcHist([lab], [2], mask_u8, [8], [0, 256]).flatten()
    vec = np.concatenate([h_hist * 1.6, s_hist * 0.8, l_hist * 0.7, a_hist * 1.3, b_hist * 1.3]).astype(np.float32)
    return _l2_normalize(vec)


def _compute_spatial2x2_color(bgr, mask_u8=None):
    img = cv2.resize(bgr, (48, 48), interpolation=cv2.INTER_AREA)
    m = cv2.resize(mask_u8, (48, 48), interpolation=cv2.INTER_NEAREST) if mask_u8 is not None else None
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    parts = []
    for gy in (0, 24):
        for gx in (0, 24):
            cm = m[gy : gy + 24, gx : gx + 24] if m is not None else None
            if cm is not None and int((cm > 0).sum()) < 30:
                parts.append(np.zeros(24, dtype=np.float32))
                continue
            ch = cv2.calcHist([hsv[gy : gy + 24, gx : gx + 24]], [0], cm, [10], [0, 180]).flatten()
            cs = cv2.calcHist([hsv[gy : gy + 24, gx : gx + 24]], [1], cm, [4], [0, 256]).flatten()
            ca = cv2.calcHist([lab[gy : gy + 24, gx : gx + 24]], [1], cm, [5], [0, 256]).flatten()
            cb = cv2.calcHist([lab[gy : gy + 24, gx : gx + 24]], [2], cm, [5], [0, 256]).flatten()
            parts.append(np.concatenate([ch * 1.5, cs * 0.8, ca * 1.2, cb * 1.2]).astype(np.float32))
    return _l2_normalize(np.concatenate(parts))


def _extract_shifted_patches(crop_bgr, tpl_sz, search_sz, shifts, zooms=(1.0, 0.86)):
    h, w = crop_bgr.shape[:2]
    patches = []
    for z in zooms:
        if z < 0.999:
            dh = int(round(h * (1.0 - z) * 0.5))
            dw = int(round(w * (1.0 - z) * 0.5))
            sub = crop_bgr[dh:max(dh + 4, h - dh), dw:max(dw + 4, w - dw)]
        else:
            sub = crop_bgr
        sq = cv2.resize(sub, (search_sz, search_sz), interpolation=cv2.INTER_AREA).astype(np.float32)
        for dy in shifts:
            for dx in shifts:
                patches.append(sq[dy : dy + tpl_sz, dx : dx + tpl_sz].reshape(-1))
    return np.stack(patches, axis=0)


def _neutralize_pick_corners(bgr, mask_tl=False, mask_tr=False, mask_br=False):
    h, w = bgr.shape[:2]
    mask = np.full((h, w), 255, dtype=np.uint8)
    if not (mask_tl or mask_tr or mask_br):
        return bgr, mask
    out = bgr.copy()
    center = bgr[int(h * 0.25):int(h * 0.75), int(w * 0.25):int(w * 0.75)]
    fill = tuple(int(round(x)) for x in center.mean(axis=(0, 1))) if center.size else (120, 120, 120)
    if mask_tl:
        y1, x1 = int(h * 0.34), int(w * 0.34)
        out[:y1, :x1] = fill
        mask[:y1, :x1] = 0
    if mask_tr:
        y1, x0 = int(h * 0.36), int(w * 0.58)
        out[:y1, x0:] = fill
        mask[:y1, x0:] = 0
    if mask_br:
        y0, x0 = int(h * 0.66), int(w * 0.62)
        out[y0:, x0:] = fill
        mask[y0:, x0:] = 0
    return out, mask


def _fast_match_template(img, tpl):
    if img.shape[0] < tpl.shape[0] or img.shape[1] < tpl.shape[1]:
        return 0.0, (0, 0)
    res = cv2.matchTemplate(img, tpl, cv2.TM_CCOEFF_NORMED)
    res = np.nan_to_num(res, nan=-1.0, posinf=-1.0, neginf=-1.0)
    _min_v, max_v, _min_loc, max_loc = cv2.minMaxLoc(res)
    return max(0.0, min(1.0, float(max_v))), (int(max_loc[0]), int(max_loc[1]))


class OnnxEmbedder:
    def __init__(self, model_path):
        ensure_onnx_model(model_path)
        sess_opts = ort.SessionOptions()
        sess_opts.intra_op_num_threads = min(4, max(1, (os.cpu_count() or 2) // 2))
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        self.session = ort.InferenceSession(model_path, sess_options=sess_opts, providers=["CPUExecutionProvider"])
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        self.output_name = self.session.get_outputs()[0].name
        shape = inp.shape
        self.nhwc = len(shape) == 4 and shape[-1] == 3
        if self.nhwc:
            self.in_h = int(shape[1]) if isinstance(shape[1], int) else 224
            self.in_w = int(shape[2]) if isinstance(shape[2], int) else 224
        else:
            self.in_h = int(shape[2]) if isinstance(shape[2], int) else 224
            self.in_w = int(shape[3]) if isinstance(shape[3], int) else 224
        self.fixed_batch_one = isinstance(shape[0], int) and shape[0] == 1

    def _preprocess_one(self, bgr):
        rgb = cv2.cvtColor(cv2.resize(bgr, (self.in_w, self.in_h), interpolation=cv2.INTER_LINEAR), cv2.COLOR_BGR2RGB)
        arr = (rgb.astype(np.float32) / 255.0 - IMAGENET_MEAN) / IMAGENET_STD
        if not self.nhwc:
            arr = np.transpose(arr, (2, 0, 1))
        return arr

    def embed_batch(self, bgr_list, batch_size=16):
        if not bgr_list:
            return np.zeros((0, 1), dtype=np.float32)
        step = 1 if self.fixed_batch_one else max(1, int(batch_size))
        chunks = []
        for start in range(0, len(bgr_list), step):
            sub = bgr_list[start:start + step]
            batch = np.stack([self._preprocess_one(img) for img in sub], axis=0)
            ys = self.session.run([self.output_name], {self.input_name: batch})[0]
            ys = ys.reshape(len(sub), -1).astype(np.float32)
            ys = ys - ys.mean(axis=1, keepdims=True)
            norms = np.linalg.norm(ys, axis=1, keepdims=True)
            norms = np.maximum(norms, 1e-8)
            chunks.append(ys / norms)
        return np.concatenate(chunks, axis=0)


class NeuralSlotClassifier:
    """Специализированный ONNX-классификатор слотов (пики или баны) с 2-crop TTA."""

    def __init__(self, onnx_path, meta_path):
        self.ready = False
        self.session = None
        self.class_ids = []
        self.img_size = 128
        self.mean = IMAGENET_MEAN
        self.std = IMAGENET_STD

        if not (os.path.isfile(onnx_path) and os.path.isfile(meta_path)):
            return
        try:
            with open(meta_path, "r", encoding="utf-8") as f:
                info = json.load(f)
            self.class_ids = [int(x) for x in info["classIds"]]
            self.img_size = int(info.get("imgSize", 128))
            self.mean = np.array(info.get("mean", IMAGENET_MEAN.tolist()), dtype=np.float32)
            self.std = np.array(info.get("std", IMAGENET_STD.tolist()), dtype=np.float32)

            sess_opts = ort.SessionOptions()
            sess_opts.intra_op_num_threads = min(4, max(1, (os.cpu_count() or 2) // 2))
            sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            self.session = ort.InferenceSession(onnx_path, sess_options=sess_opts, providers=["CPUExecutionProvider"])
            self.input_name = self.session.get_inputs()[0].name
            self.output_name = self.session.get_outputs()[0].name
            self.ready = True
            print(
                f"[vision] Загружен нейроклассификатор {os.path.basename(onnx_path)} "
                f"({len(self.class_ids) - 1} бойцов, {self.img_size}x{self.img_size}, val={info.get('valAcc', '?')}%).",
                flush=True,
            )
        except Exception as e:
            print(f"[vision] Не удалось загрузить {onnx_path}: {e}", flush=True)
            self.ready = False

    def _prep(self, bgr):
        rgb = cv2.cvtColor(cv2.resize(bgr, (self.img_size, self.img_size), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
        arr = (rgb.astype(np.float32) / 255.0 - self.mean) / self.std
        return np.transpose(arr, (2, 0, 1)).astype(np.float32)

    def _center_crop(self, bgr, frac=0.90):
        h, w = bgr.shape[:2]
        dh = int(round(h * (1.0 - frac) * 0.5))
        dw = int(round(w * (1.0 - frac) * 0.5))
        if h - 2 * dh < 8 or w - 2 * dw < 8:
            return bgr
        return bgr[dh : h - dh, dw : w - dw]

    def predict_batch(self, crops, top_k=3, exclude_ids=None, use_tta=True):
        if not self.ready or not crops:
            return [[] for _ in crops]
        excl = exclude_ids or set()

        inputs = []
        for crop in crops:
            inputs.append(self._prep(crop))
            if use_tta:
                inputs.append(self._prep(self._center_crop(crop, 0.90)))

        batch = np.stack(inputs, axis=0)
        logits = self.session.run([self.output_name], {self.input_name: batch})[0].astype(np.float32)
        logits = logits - logits.max(axis=1, keepdims=True)
        exp_l = np.exp(logits)
        probs = exp_l / np.maximum(exp_l.sum(axis=1, keepdims=True), 1e-9)

        if use_tta:
            probs = probs.reshape(len(crops), 2, -1).mean(axis=1)

        results = []
        for row in probs:
            if self.class_ids and self.class_ids[0] == 0 and float(row[0]) >= 0.42:
                results.append([])
                continue
            order = np.argsort(-row)
            ranked = []
            for idx in order:
                bid = self.class_ids[int(idx)]
                if bid == 0 or bid in excl:
                    continue
                ranked.append((bid, float(row[int(idx)])))
                if len(ranked) >= top_k:
                    break
            results.append(ranked)
        return results


def _render_rgba_on_bg(pil_rgba, bg_bgr):
    bg_rgb = (bg_bgr[2], bg_bgr[1], bg_bgr[0])
    canvas = Image.new("RGBA", pil_rgba.size, (*bg_rgb, 255))
    canvas.alpha_composite(pil_rgba)
    rgb = np.array(canvas.convert("RGB"))
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def _tight_crop_rgba(pil_rgba):
    alpha = np.array(pil_rgba.split()[-1])
    ys, xs = np.where(alpha > 24)
    if len(ys) < 10 or len(xs) < 10:
        return pil_rgba
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    return pil_rgba.crop((x0, y0, x1, y1))


def _pad_square_rgba(pil_rgba, pad_frac=0.05):
    w, h = pil_rgba.size
    side = max(w, h)
    pad = int(round(side * pad_frac))
    out_side = side + 2 * pad
    canvas = Image.new("RGBA", (out_side, out_side), (0, 0, 0, 0))
    canvas.paste(pil_rgba, ((out_side - w) // 2, (out_side - h) // 2))
    return canvas


def _make_pick_bank_entries(portrait_path):
    pil_raw = Image.open(portrait_path).convert("RGBA")
    pil_tight = _tight_crop_rgba(pil_raw)
    w, h = pil_tight.size

    pil_full = _pad_square_rgba(pil_tight, pad_frac=0.02)
    pil_mid = pil_tight.crop((int(w * 0.06), int(h * 0.08), int(w * 0.94), int(h * 0.92)))
    pil_face = pil_tight.crop((int(w * 0.12), int(h * 0.16), int(w * 0.88), int(h * 0.94)))
    pil_left = pil_tight.crop((0, int(h * 0.08), int(w * 0.78), int(h * 0.92)))
    pil_mid_flip = pil_mid.transpose(Image.FLIP_LEFT_RIGHT)

    full60_bgr = cv2.resize(_render_rgba_on_bg(pil_full, (45, 45, 45)), (PICK_FULL_SIZE, PICK_FULL_SIZE), interpolation=cv2.INTER_AREA)
    full60_edge = _edge_map_u8(full60_bgr)
    full60_flip_bgr = cv2.flip(full60_bgr, 1)
    full60_flip_edge = _edge_map_u8(full60_flip_bgr)

    onnx_imgs = []
    s1_entries = []
    s2_entries = []

    for idx, p_im in enumerate((pil_full, pil_mid, pil_face, pil_left, pil_mid_flip)):
        bgr = _render_rgba_on_bg(p_im, (45, 45, 45))
        small = cv2.resize(bgr, (TPL_SIZE, TPL_SIZE), interpolation=cv2.INTER_AREA).astype(np.float32).reshape(-1)
        small = _l2_normalize(small - float(small.mean()))
        col2x2 = _compute_spatial2x2_color(bgr)
        s1_entries.append((small, col2x2))

        if idx in (0, 1, 2, 4):
            s2_bgr = cv2.resize(bgr, (PICK_S2_TPL, PICK_S2_TPL), interpolation=cv2.INTER_AREA)
            s2_edge = _edge_map_u8(s2_bgr)
            s2_entries.append((s2_bgr, s2_edge, col2x2))
        if idx in (0, 1, 4):
            onnx_imgs.append(bgr)

    full_pair = (full60_bgr, full60_edge, full60_flip_bgr, full60_flip_edge)
    return onnx_imgs, s1_entries, s2_entries, full_pair


def _make_ban_bank_entries(pin_path, fallback_portrait_path):
    is_pin = bool(pin_path and os.path.isfile(pin_path))
    src_path = pin_path if is_pin else fallback_portrait_path
    pil_raw = Image.open(src_path).convert("RGBA")
    pil_tight = _tight_crop_rgba(pil_raw)
    pil_sq = _pad_square_rgba(pil_tight, pad_frac=0.05)
    pil_flip = pil_sq.transpose(Image.FLIP_LEFT_RIGHT)

    out = []
    weight = 1.0 if is_pin else 0.78
    for p_im in (pil_sq, pil_flip):
        bgr = _render_rgba_on_bg(p_im, (45, 45, 45))
        if is_pin:
            alpha = np.array(p_im.split()[-1])
            a_u8 = (alpha > 45).astype(np.uint8) * 255
            m1 = cv2.resize(a_u8, (TPL_SIZE, TPL_SIZE), interpolation=cv2.INTER_NEAREST) > 0
            m2 = cv2.resize(a_u8, (BAN_S2_TPL, BAN_S2_TPL), interpolation=cv2.INTER_NEAREST) > 0
        else:
            yy1, xx1 = np.ogrid[:TPL_SIZE, :TPL_SIZE]
            c1 = (TPL_SIZE - 1) * 0.5
            m1 = (((xx1 - c1) / (TPL_SIZE * 0.42)) ** 2 + ((yy1 - c1) / (TPL_SIZE * 0.42)) ** 2) <= 1.0
            yy2, xx2 = np.ogrid[:BAN_S2_TPL, :BAN_S2_TPL]
            c2 = (BAN_S2_TPL - 1) * 0.5
            m2 = (((xx2 - c2) / (BAN_S2_TPL * 0.42)) ** 2 + ((yy2 - c2) / (BAN_S2_TPL * 0.42)) ** 2) <= 1.0

        m1[int(TPL_SIZE * 0.57):, int(TPL_SIZE * 0.54):] = False
        m2[int(BAN_S2_TPL * 0.57):, int(BAN_S2_TPL * 0.54):] = False

        m1_3d = np.repeat(m1[:, :, None], 3, axis=2).reshape(-1).astype(np.float32)
        area1 = float(m1_3d.sum())
        if area1 < 120.0:
            continue
        b1 = cv2.resize(bgr, (TPL_SIZE, TPL_SIZE), interpolation=cv2.INTER_AREA).astype(np.float32).reshape(-1)
        u1 = _l2_normalize((b1 - float((b1 * m1_3d).sum() / area1)) * m1_3d)

        s2_bgr = cv2.resize(bgr, (BAN_S2_TPL, BAN_S2_TPL), interpolation=cv2.INTER_AREA)
        s2_edge = _edge_map_u8(s2_bgr)
        m2_3d = np.repeat(m2[:, :, None], 3, axis=2).reshape(-1).astype(np.float32)
        m2_1d = m2.reshape(-1).astype(np.float32)
        area2_3 = float(m2_3d.sum())
        area2_1 = float(m2_1d.sum())
        if area2_1 < 60.0:
            continue
        b2 = s2_bgr.astype(np.float32).reshape(-1)
        u2_rgb = _l2_normalize((b2 - float((b2 * m2_3d).sum() / area2_3)) * m2_3d)
        e2 = s2_edge.astype(np.float32).reshape(-1)
        u2_edge = _l2_normalize((e2 - float((e2 * m2_1d).sum() / area2_1)) * m2_1d)

        m2_u8 = m2.astype(np.uint8) * 255
        s2_hsv = cv2.cvtColor(s2_bgr, cv2.COLOR_BGR2HSV)
        s2_lab = cv2.cvtColor(s2_bgr, cv2.COLOR_BGR2LAB)
        s2_col = _compute_color_hist(s2_hsv, s2_lab, m2_u8)

        out.append((u1, m1_3d, area1, u2_rgb, m2_3d, area2_3, u2_edge, m2_1d, area2_1, s2_bgr, m2_u8, s2_col, weight))
    return out


class BrawlerMatcher:
    def __init__(self, meta, embedder=None):
        self.brawlers = meta.get("brawlers", [])
        self.brawler_by_id = {int(b["id"]): b for b in self.brawlers}
        self.embedder = embedder

        self.pick_cls = NeuralSlotClassifier(PICK_CLS_ONNX, PICK_CLS_META)
        self.ban_cls = NeuralSlotClassifier(BAN_CLS_ONNX, BAN_CLS_META)
        self.use_neural_picks = self.pick_cls.ready
        self.use_neural_bans = self.ban_cls.ready

        if self.use_neural_picks:
            missing_p = [b.get("name", b["id"]) for b in self.brawlers if int(b["id"]) not in self.pick_cls.class_ids]
            if missing_p:
                print(f"[vision] ВНИМАНИЕ: в bs_pick_cls.onnx нет {len(missing_p)} новых бойцов ({', '.join(map(str, missing_p[:5]))}). Скачайте свежую версию BS Draft Helper.", flush=True)
        if self.use_neural_bans:
            missing_b = [b.get("name", b["id"]) for b in self.brawlers if int(b["id"]) not in self.ban_cls.class_ids]
            if missing_b:
                print(f"[vision] ВНИМАНИЕ: в bs_ban_cls.onnx нет {len(missing_b)} новых бойцов ({', '.join(map(str, missing_b[:5]))}). Скачайте свежую версию BS Draft Helper.", flush=True)

        self.pick_onnx_ids = np.zeros((0,), dtype=np.int64)
        self.pick_onnx = np.zeros((0, 1), dtype=np.float32)
        self.pick_s1_ids = np.zeros((0,), dtype=np.int64)
        self.pick_s1_unit = np.zeros((0, 1), dtype=np.float32)
        self.pick_s1_col = np.zeros((0, 1), dtype=np.float32)
        self.pick_s2_ids = np.zeros((0,), dtype=np.int64)
        self.pick_s2_bgr = np.zeros((0, 1, 1, 3), dtype=np.uint8)
        self.pick_s2_edge = np.zeros((0, 1, 1), dtype=np.uint8)
        self.pick_s2_col = np.zeros((0, 1), dtype=np.float32)
        self.pick_full_ids = np.zeros((0,), dtype=np.int64)
        self.pick_full_bgr = np.zeros((0, 1, 1, 3), dtype=np.uint8)
        self.pick_full_edge = np.zeros((0, 1, 1), dtype=np.uint8)
        self.pick_s2_by_id = {}
        self.pick_full_by_id = {}

        self.ban_ids = np.zeros((0,), dtype=np.int64)
        self.ban_u1 = np.zeros((0, 1), dtype=np.float32)
        self.ban_m1 = np.zeros((0, 1), dtype=np.float32)
        self.ban_a1 = np.zeros((0,), dtype=np.float32)
        self.ban_u2_rgb = np.zeros((0, 1), dtype=np.float32)
        self.ban_m2_3 = np.zeros((0, 1), dtype=np.float32)
        self.ban_a2_3 = np.zeros((0,), dtype=np.float32)
        self.ban_u2_edge = np.zeros((0, 1), dtype=np.float32)
        self.ban_m2_1 = np.zeros((0, 1), dtype=np.float32)
        self.ban_a2_1 = np.zeros((0,), dtype=np.float32)
        self.ban_s2_bgr = np.zeros((0, 1, 1, 3), dtype=np.uint8)
        self.ban_s2_mask = np.zeros((0, 1, 1), dtype=np.uint8)
        self.ban_s2_col = np.zeros((0, 1), dtype=np.float32)
        self.ban_weight = np.zeros((0,), dtype=np.float32)
        self.ban_idx_by_id = {}

        if self.use_neural_picks and self.use_neural_bans:
            return

        if self.embedder is None:
            self.embedder = OnnxEmbedder(MODEL_PATH)
        self._load_or_build_bank()

    def _rebuild_id_indices(self):
        self.pick_s2_by_id = {}
        for i, bid in enumerate(self.pick_s2_ids.tolist()):
            self.pick_s2_by_id.setdefault(int(bid), []).append(i)
        self.pick_full_by_id = {}
        for i, bid in enumerate(self.pick_full_ids.tolist()):
            self.pick_full_by_id.setdefault(int(bid), []).append(i)
        self.ban_idx_by_id = {}
        for i, bid in enumerate(self.ban_ids.tolist()):
            self.ban_idx_by_id.setdefault(int(bid), []).append(i)

    def _signature(self):
        p_ids = sorted(int(b["id"]) for b in self.brawlers if os.path.isfile(os.path.join(BRAWLER_ICONS_DIR, f"{b['id']}.png")))
        e_ids = sorted(int(b["id"]) for b in self.brawlers if os.path.isfile(os.path.join(BRAWLER_PINS_DIR, f"{b['id']}.png")))
        return f"v{BANK_VERSION}:{MODEL_FILENAME}:p{len(p_ids)}:{hash(tuple(p_ids))}:e{len(e_ids)}:{hash(tuple(e_ids))}"

    def _load_or_build_bank(self):
        ensure_brawler_icons(self.brawlers)
        ensure_brawler_pins(self.brawlers)
        sig = self._signature()
        if os.path.isfile(EMBEDDINGS_CACHE_PATH):
            try:
                data = np.load(EMBEDDINGS_CACHE_PATH, allow_pickle=False)
                if str(data["signature"]) == sig:
                    self.pick_onnx_ids = data["pick_onnx_ids"]
                    self.pick_onnx = data["pick_onnx"]
                    self.pick_s1_ids = data["pick_s1_ids"]
                    self.pick_s1_unit = data["pick_s1_unit"]
                    self.pick_s1_col = data["pick_s1_col"]
                    self.pick_s2_ids = data["pick_s2_ids"]
                    self.pick_s2_bgr = data["pick_s2_bgr"]
                    self.pick_s2_edge = data["pick_s2_edge"]
                    self.pick_s2_col = data["pick_s2_col"]
                    self.pick_full_ids = data["pick_full_ids"]
                    self.pick_full_bgr = data["pick_full_bgr"]
                    self.pick_full_edge = data["pick_full_edge"]

                    self.ban_ids = data["ban_ids"]
                    self.ban_u1 = data["ban_u1"]
                    self.ban_m1 = data["ban_m1"]
                    self.ban_a1 = data["ban_a1"]
                    self.ban_u2_rgb = data["ban_u2_rgb"]
                    self.ban_m2_3 = data["ban_m2_3"]
                    self.ban_a2_3 = data["ban_a2_3"]
                    self.ban_u2_edge = data["ban_u2_edge"]
                    self.ban_m2_1 = data["ban_m2_1"]
                    self.ban_a2_1 = data["ban_a2_1"]
                    self.ban_s2_bgr = data["ban_s2_bgr"]
                    self.ban_s2_mask = data["ban_s2_mask"]
                    self.ban_s2_col = data["ban_s2_col"]
                    self.ban_weight = data["ban_weight"]
                    self._rebuild_id_indices()
                    n_p = len(self.pick_s2_by_id)
                    n_pins = len({int(self.ban_ids[i]) for i in range(len(self.ban_ids)) if self.ban_weight[i] > 0.95})
                    print(f"[vision] Загружен резервный кэш v{BANK_VERSION} ({n_p} портретов, {n_pins} пинов банов).", flush=True)
                    return
            except Exception as e:
                print(f"[vision] Кэш эмбеддингов устарел ({e}), пересобираю...", flush=True)

        print(f"[vision] Строю резервную базу v{BANK_VERSION} (двунаправленные пики + быстрый Masked NCC банов)...", flush=True)
        t0 = time.time()
        p_oid, p_oim = [], []
        p_s1id, p_s1u, p_s1c = [], [], []
        p_s2id, p_s2b, p_s2e, p_s2c = [], [], [], []
        p_fid, p_fb, p_fe = [], [], []

        b_id, b_u1, b_m1, b_a1 = [], [], [], []
        b_u2r, b_m23, b_a23, b_u2e, b_m21, b_a21 = [], [], [], [], [], []
        b_s2b, b_s2m, b_s2c, b_wt = [], [], [], []

        for b in self.brawlers:
            bid = int(b["id"])
            portrait_path = os.path.join(BRAWLER_ICONS_DIR, f"{bid}.png")
            pin_path = os.path.join(BRAWLER_PINS_DIR, f"{bid}.png")
            if os.path.isfile(portrait_path):
                try:
                    o_imgs, s1_list, s2_list, (f_bgr, f_edge, ff_bgr, ff_edge) = _make_pick_bank_entries(portrait_path)
                    for im in o_imgs:
                        p_oid.append(bid)
                        p_oim.append(im)
                    for u, c2 in s1_list:
                        p_s1id.append(bid)
                        p_s1u.append(u)
                        p_s1c.append(c2)
                    for sb, se, c2 in s2_list:
                        p_s2id.append(bid)
                        p_s2b.append(sb)
                        p_s2e.append(se)
                        p_s2c.append(c2)
                    p_fid.extend([bid, bid])
                    p_fb.extend([f_bgr, ff_bgr])
                    p_fe.extend([f_edge, ff_edge])
                except Exception as e:
                    print(f"[vision] Пропуск портрета {bid}: {e}", flush=True)
            if os.path.isfile(pin_path) or os.path.isfile(portrait_path):
                try:
                    for entry in _make_ban_bank_entries(pin_path, portrait_path):
                        u1, m1, a1, u2r, m23, a23, u2e, m21, a21, s2b, s2m, s2c, wt = entry
                        b_id.append(bid)
                        b_u1.append(u1)
                        b_m1.append(m1)
                        b_a1.append(a1)
                        b_u2r.append(u2r)
                        b_m23.append(m23)
                        b_a23.append(a23)
                        b_u2e.append(u2e)
                        b_m21.append(m21)
                        b_a21.append(a21)
                        b_s2b.append(s2b)
                        b_s2m.append(s2m)
                        b_s2c.append(s2c)
                        b_wt.append(wt)
                except Exception as e:
                    print(f"[vision] Пропуск пина {bid}: {e}", flush=True)

        self.pick_onnx_ids = np.array(p_oid, dtype=np.int64)
        self.pick_onnx = self.embedder.embed_batch(p_oim, batch_size=16)
        self.pick_s1_ids = np.array(p_s1id, dtype=np.int64)
        self.pick_s1_unit = np.stack(p_s1u, axis=0)
        self.pick_s1_col = np.stack(p_s1c, axis=0)
        self.pick_s2_ids = np.array(p_s2id, dtype=np.int64)
        self.pick_s2_bgr = np.stack(p_s2b, axis=0)
        self.pick_s2_edge = np.stack(p_s2e, axis=0)
        self.pick_s2_col = np.stack(p_s2c, axis=0)
        self.pick_full_ids = np.array(p_fid, dtype=np.int64)
        self.pick_full_bgr = np.stack(p_fb, axis=0)
        self.pick_full_edge = np.stack(p_fe, axis=0)

        self.ban_ids = np.array(b_id, dtype=np.int64)
        self.ban_u1 = np.stack(b_u1, axis=0)
        self.ban_m1 = np.stack(b_m1, axis=0)
        self.ban_a1 = np.array(b_a1, dtype=np.float32)
        self.ban_u2_rgb = np.stack(b_u2r, axis=0)
        self.ban_m2_3 = np.stack(b_m23, axis=0)
        self.ban_a2_3 = np.array(b_a23, dtype=np.float32)
        self.ban_u2_edge = np.stack(b_u2e, axis=0)
        self.ban_m2_1 = np.stack(b_m21, axis=0)
        self.ban_a2_1 = np.array(b_a21, dtype=np.float32)
        self.ban_s2_bgr = np.stack(b_s2b, axis=0)
        self.ban_s2_mask = np.stack(b_s2m, axis=0)
        self.ban_s2_col = np.stack(b_s2c, axis=0)
        self.ban_weight = np.array(b_wt, dtype=np.float32)
        self._rebuild_id_indices()

        try:
            np.savez_compressed(
                EMBEDDINGS_CACHE_PATH,
                signature=np.array(sig),
                pick_onnx_ids=self.pick_onnx_ids,
                pick_onnx=self.pick_onnx,
                pick_s1_ids=self.pick_s1_ids,
                pick_s1_unit=self.pick_s1_unit,
                pick_s1_col=self.pick_s1_col,
                pick_s2_ids=self.pick_s2_ids,
                pick_s2_bgr=self.pick_s2_bgr,
                pick_s2_edge=self.pick_s2_edge,
                pick_s2_col=self.pick_s2_col,
                pick_full_ids=self.pick_full_ids,
                pick_full_bgr=self.pick_full_bgr,
                pick_full_edge=self.pick_full_edge,
                ban_ids=self.ban_ids,
                ban_u1=self.ban_u1,
                ban_m1=self.ban_m1,
                ban_a1=self.ban_a1,
                ban_u2_rgb=self.ban_u2_rgb,
                ban_m2_3=self.ban_m2_3,
                ban_a2_3=self.ban_a2_3,
                ban_u2_edge=self.ban_u2_edge,
                ban_m2_1=self.ban_m2_1,
                ban_a2_1=self.ban_a2_1,
                ban_s2_bgr=self.ban_s2_bgr,
                ban_s2_mask=self.ban_s2_mask,
                ban_s2_col=self.ban_s2_col,
                ban_weight=self.ban_weight,
            )
        except OSError as e:
            print(f"[vision] Не удалось сохранить кэш: {e}", flush=True)
        n_p = len(self.pick_s2_by_id)
        n_pins = len({b_id[i] for i in range(len(b_id)) if b_wt[i] > 0.95})
        print(f"[vision] Резервная база v{BANK_VERSION} готова за {time.time() - t0:.1f}с ({n_p} портретов, {n_pins} пинов банов).", flush=True)

    def _verify_ban_candidates_fast(self, crop, cand_indices, top_k=3):
        if not cand_indices:
            return []

        idx_arr = np.array(cand_indices, dtype=np.int64)
        U_rgb = self.ban_u2_rgb[idx_arr].T
        M_3 = self.ban_m2_3[idx_arr].T
        A_3 = self.ban_a2_3[idx_arr][None, :]
        U_ed = self.ban_u2_edge[idx_arr].T
        M_1 = self.ban_m2_1[idx_arr].T
        A_1 = self.ban_a2_1[idx_arr][None, :]
        weights = self.ban_weight[idx_arr]

        patch_meta = []
        q_rgb_list = []
        q_ed_list = []
        scale_cache = []

        for sc_idx, s_sz in enumerate(BAN_S2_SEARCHES):
            s_bgr = cv2.resize(crop, (s_sz, s_sz), interpolation=cv2.INTER_AREA)
            s_ed = _edge_map_u8(s_bgr)
            s_hsv = cv2.cvtColor(s_bgr, cv2.COLOR_BGR2HSV)
            s_lab = cv2.cvtColor(s_bgr, cv2.COLOR_BGR2LAB)
            b, g, r = s_bgr[:, :, 0].astype(np.int16), s_bgr[:, :, 1].astype(np.int16), s_bgr[:, :, 2].astype(np.int16)
            badge = np.zeros((s_sz, s_sz), dtype=np.uint8)
            q0 = int(s_sz * 0.42)
            red_px = (r[q0:, q0:] > 142) & ((r[q0:, q0:] - g[q0:, q0:]) > 55) & ((r[q0:, q0:] - b[q0:, q0:]) > 55)
            badge[q0:, q0:][red_px] = 255
            badge = cv2.dilate(badge, np.ones((3, 3), dtype=np.uint8), iterations=1)
            scale_cache.append((s_hsv, s_lab, badge > 0))

            max_shift = s_sz - BAN_S2_TPL
            shifts = [s for s in BAN_S2_SHIFTS if s <= max_shift]
            if max_shift not in shifts:
                shifts.append(max_shift)
            s_bgr_f = s_bgr.astype(np.float32)
            s_ed_f = s_ed.astype(np.float32)
            for dy in shifts:
                for dx in shifts:
                    q_rgb_list.append(s_bgr_f[dy : dy + BAN_S2_TPL, dx : dx + BAN_S2_TPL].reshape(-1))
                    q_ed_list.append(s_ed_f[dy : dy + BAN_S2_TPL, dx : dx + BAN_S2_TPL].reshape(-1))
                    patch_meta.append((sc_idx, dx, dy))

        Q_rgb = np.stack(q_rgb_list, axis=0)
        Q_ed = np.stack(q_ed_list, axis=0)

        num_r = Q_rgb @ U_rgb
        s1_r = Q_rgb @ M_3
        s2_r = (Q_rgb * Q_rgb) @ M_3
        ncc_r = np.clip(num_r / np.sqrt(np.maximum(1.0, s2_r - (s1_r * s1_r) / A_3)), 0.0, 1.0)

        num_e = Q_ed @ U_ed
        s1_e = Q_ed @ M_1
        s2_e = (Q_ed * Q_ed) @ M_1
        ncc_e = np.clip(num_e / np.sqrt(np.maximum(1.0, s2_e - (s1_e * s1_e) / A_1)), 0.0, 1.0)

        struct_mat = 0.66 * ncc_r + 0.34 * ncc_e
        best_p_per_col = np.argmax(struct_mat, axis=0)

        best_by_id = {}
        for col, orig_idx in enumerate(cand_indices):
            p_idx = int(best_p_per_col[col])
            r_sc = float(ncc_r[p_idx, col])
            e_sc = float(ncc_e[p_idx, col])
            wt = float(weights[col])
            is_real_pin = wt > 0.90

            min_rgb = 0.25 if is_real_pin else 0.36
            min_struct = 0.27 if is_real_pin else 0.38
            if r_sc < min_rgb or (0.66 * r_sc + 0.34 * e_sc) < min_struct:
                continue

            sc_idx, dx, dy = patch_meta[p_idx]
            s_hsv, s_lab, badge_bool = scale_cache[sc_idx]
            tpl_mask = self.ban_s2_mask[orig_idx]
            m_col = tpl_mask.copy()
            b_sub = badge_bool[dy : dy + BAN_S2_TPL, dx : dx + BAN_S2_TPL]
            if b_sub.shape == m_col.shape and b_sub.any():
                m_col[b_sub] = 0
                if int((m_col > 0).sum()) < 50:
                    m_col = tpl_mask
            q_col = _compute_color_hist(
                s_hsv[dy : dy + BAN_S2_TPL, dx : dx + BAN_S2_TPL],
                s_lab[dy : dy + BAN_S2_TPL, dx : dx + BAN_S2_TPL],
                m_col,
            )
            c_sc = max(0.0, min(1.0, float(np.dot(q_col, self.ban_s2_col[orig_idx]))))

            final = (0.48 * r_sc + 0.24 * e_sc + 0.28 * c_sc) * wt
            bid = int(self.ban_ids[orig_idx])
            if bid not in best_by_id or final > best_by_id[bid]:
                best_by_id[bid] = final

        ranked = sorted(best_by_id.items(), key=lambda x: x[1], reverse=True)
        return ranked[:top_k]

    def match_bans(self, crops, top_k=3, exclude_ids=None):
        if not crops:
            return []
        if self.use_neural_bans:
            return self.ban_cls.predict_batch(crops, top_k=top_k, exclude_ids=exclude_ids, use_tta=True)
        if len(self.ban_ids) == 0:
            return [[] for _ in crops]

        excl = exclude_ids or set()
        results = []
        t_unit_T = self.ban_u1.T
        t_mask_T = self.ban_m1.T
        areas = self.ban_a1[None, :]

        for crop in crops:
            Q = _extract_shifted_patches(crop, TPL_SIZE, SEARCH_SIZE, SHIFTS, zooms=(1.0, 0.86))
            Q2 = Q * Q
            num = Q @ t_unit_T
            s1 = Q @ t_mask_T
            s2 = Q2 @ t_mask_T
            var = np.maximum(1.0, s2 - (s1 * s1) / areas)
            best_ncc = np.clip((num / np.sqrt(var)).max(axis=0), 0.0, 1.0) * self.ban_weight

            best_s1 = {}
            for idx, sc in enumerate(best_ncc):
                bid = int(self.ban_ids[idx])
                if bid in excl:
                    continue
                fsc = float(sc)
                if bid not in best_s1 or fsc > best_s1[bid]:
                    best_s1[bid] = fsc

            top_bids = [bid for bid, _ in sorted(best_s1.items(), key=lambda x: x[1], reverse=True)[:18]]
            cand_indices = []
            for bid in top_bids:
                cand_indices.extend(self.ban_idx_by_id.get(bid, []))
            results.append(self._verify_ban_candidates_fast(crop, cand_indices, top_k=top_k))
        return results

    def _verify_pick_candidates_fast(self, crop, candidate_ids, onnx_by_id, mask_tl=False, mask_tr=False, mask_br=False, top_k=3):
        clean_crop, clean_mask = _neutralize_pick_corners(crop, mask_tl=mask_tl, mask_tr=mask_tr, mask_br=mask_br)
        s_bgr = cv2.resize(clean_crop, (PICK_S2_SEARCH, PICK_S2_SEARCH), interpolation=cv2.INTER_AREA)
        s_edge = _edge_map_u8(s_bgr)
        s_mask = cv2.resize(clean_mask, (PICK_S2_SEARCH, PICK_S2_SEARCH), interpolation=cv2.INTER_NEAREST)

        h, w = clean_crop.shape[:2]
        if mask_tr or mask_br:
            sub_q = clean_crop[int(h * 0.06):int(h * 0.88), int(w * 0.04):int(w * 0.88)]
            sub_m = clean_mask[int(h * 0.06):int(h * 0.88), int(w * 0.04):int(w * 0.88)]
        else:
            sub_q, sub_m = clean_crop, clean_mask
        q_sub_bgr = cv2.resize(sub_q if sub_q.size else clean_crop, (PICK_SUB_QUERY, PICK_SUB_QUERY), interpolation=cv2.INTER_AREA)
        q_sub_edge = _edge_map_u8(q_sub_bgr)
        q_sub_mask = cv2.resize(sub_m if sub_m.size else clean_mask, (PICK_SUB_QUERY, PICK_SUB_QUERY), interpolation=cv2.INTER_NEAREST)
        q_sub_col = _compute_spatial2x2_color(q_sub_bgr, q_sub_mask)

        verified = []
        for bid in candidate_ids:
            o_sc = onnx_by_id.get(bid, 0.0)
            best_tuple = None

            for idx in self.pick_s2_by_id.get(bid, []):
                tpl_bgr = self.pick_s2_bgr[idx]
                tpl_edge = self.pick_s2_edge[idx]
                tpl_col = self.pick_s2_col[idx]
                s2_rgb, (dx, dy) = _fast_match_template(s_bgr, tpl_bgr)
                if s2_rgb < 0.16:
                    continue
                ey0, ex0 = max(0, dy - 1), max(0, dx - 1)
                ey1, ex1 = min(PICK_S2_SEARCH, dy + PICK_S2_TPL + 1), min(PICK_S2_SEARCH, dx + PICK_S2_TPL + 1)
                s2_edge, _ = _fast_match_template(s_edge[ey0:ey1, ex0:ex1], tpl_edge)
                aligned_bgr = s_bgr[dy : dy + PICK_S2_TPL, dx : dx + PICK_S2_TPL]
                aligned_m = s_mask[dy : dy + PICK_S2_TPL, dx : dx + PICK_S2_TPL]
                q_col = _compute_spatial2x2_color(aligned_bgr, aligned_m)
                s2_col = max(0.0, min(1.0, float(np.dot(q_col, tpl_col))))
                final = 0.44 * s2_rgb + 0.22 * s2_edge + 0.22 * s2_col + 0.12 * o_sc
                if best_tuple is None or final > best_tuple[0]:
                    best_tuple = (final, s2_rgb, s2_edge)

            for f_idx in self.pick_full_by_id.get(bid, []):
                f_bgr = self.pick_full_bgr[f_idx]
                f_edge = self.pick_full_edge[f_idx]
                s2_rgb, (dx, dy) = _fast_match_template(f_bgr, q_sub_bgr)
                if s2_rgb < 0.20:
                    continue
                ey0, ex0 = max(0, dy - 1), max(0, dx - 1)
                ey1, ex1 = min(PICK_FULL_SIZE, dy + PICK_SUB_QUERY + 1), min(PICK_FULL_SIZE, dx + PICK_SUB_QUERY + 1)
                s2_edge, _ = _fast_match_template(f_edge[ey0:ey1, ex0:ex1], q_sub_edge)
                t_sub_bgr = f_bgr[dy : dy + PICK_SUB_QUERY, dx : dx + PICK_SUB_QUERY]
                t_sub_col = _compute_spatial2x2_color(t_sub_bgr, q_sub_mask)
                s2_col = max(0.0, min(1.0, float(np.dot(q_sub_col, t_sub_col))))
                final = 0.44 * s2_rgb + 0.22 * s2_edge + 0.22 * s2_col + 0.12 * o_sc
                if best_tuple is None or final > best_tuple[0]:
                    best_tuple = (final, s2_rgb, s2_edge)

            if best_tuple is not None:
                final, s2_rgb, s2_edge = best_tuple
                if s2_rgb >= 0.23 and (0.65 * s2_rgb + 0.35 * s2_edge) >= 0.26:
                    verified.append((bid, float(final)))

        verified.sort(key=lambda x: x[1], reverse=True)
        return verified[:top_k]

    def match_picks(self, crops, flags_list, top_k=3):
        if not crops:
            return []
        if self.use_neural_picks:
            return self.pick_cls.predict_batch(crops, top_k=top_k, use_tta=True)
        if len(self.pick_s1_ids) == 0:
            return [[] for _ in crops]

        q_onnx = self.embedder.embed_batch(crops, batch_size=8)
        sim_onnx = q_onnx @ self.pick_onnx.T
        s1_u_T = self.pick_s1_unit.T

        results = []
        for crop_idx, (crop, (mask_tl, mask_tr, mask_br)) in enumerate(zip(crops, flags_list)):
            clean_crop, clean_mask = _neutralize_pick_corners(crop, mask_tl=mask_tl, mask_tr=mask_tr, mask_br=mask_br)
            Q = _extract_shifted_patches(clean_crop, TPL_SIZE, SEARCH_SIZE, SHIFTS, zooms=(1.0, 0.86))
            Q = Q - Q.mean(axis=1, keepdims=True)
            qn = np.maximum(np.linalg.norm(Q, axis=1, keepdims=True), 1e-6)
            best_ncc = np.clip(((Q / qn) @ s1_u_T).max(axis=0), 0.0, 1.0)

            q_col = _compute_spatial2x2_color(clean_crop, clean_mask)
            col_sim = np.clip(self.pick_s1_col @ q_col, 0.0, 1.0)

            s1_by_id = {}
            for idx in range(len(self.pick_s1_ids)):
                bid = int(self.pick_s1_ids[idx])
                sc = 0.56 * float(best_ncc[idx]) + 0.28 * float(col_sim[idx])
                if bid not in s1_by_id or sc > s1_by_id[bid]:
                    s1_by_id[bid] = sc

            onnx_by_id = {}
            row_o = sim_onnx[crop_idx]
            for idx in range(len(self.pick_onnx_ids)):
                bid = int(self.pick_onnx_ids[idx])
                osim = max(0.0, float(row_o[idx]))
                if bid not in onnx_by_id or osim > onnx_by_id[bid]:
                    onnx_by_id[bid] = osim

            stage1 = [(bid, sc + 0.16 * onnx_by_id.get(bid, 0.0)) for bid, sc in s1_by_id.items()]
            stage1.sort(key=lambda x: x[1], reverse=True)
            shortlist = [bid for bid, _ in stage1[:18]]

            results.append(
                self._verify_pick_candidates_fast(
                    crop, shortlist, onnx_by_id, mask_tl=mask_tl, mask_tr=mask_tr, mask_br=mask_br, top_k=top_k
                )
            )
        return results


# --------------------------------------------------------------------------------------
# Фоновый Windows OCR (карта, фаза, номера слотов, ники игроков)
# --------------------------------------------------------------------------------------

WIN_OCR_PS1 = r"""
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
    function Await($WinRtTask, $ResultType) {
        $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
        $netTask = $asTask.Invoke($null, @($WinRtTask))
        $netTask.Wait(-1) | Out-Null
        return $netTask.Result
    }

    [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
    [Windows.Storage.FileAccessMode, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
    [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null
    [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
    [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
    [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType=WindowsRuntime] | Out-Null
    [Windows.Media.Ocr.OcrResult, Windows.Media.Ocr, ContentType=WindowsRuntime] | Out-Null
    [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime] | Out-Null

    $langs = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
    $engines = @{}
    foreach ($lg in $langs) {
        $tag = $lg.LanguageTag.ToLower()
        if ($tag.StartsWith("en") -and -not $engines.ContainsKey("en")) {
            $e = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lg)
            if ($null -ne $e) { $engines["en"] = $e }
        }
        if ($tag.StartsWith("ru") -and -not $engines.ContainsKey("ru")) {
            $e = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lg)
            if ($null -ne $e) { $engines["ru"] = $e }
        }
    }
    if ($engines.Count -eq 0) {
        $def = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
        if ($null -ne $def) { $engines["default"] = $def }
    }
    if ($engines.Count -eq 0) {
        [Console]::Out.WriteLine("NO_OCR")
        [Console]::Out.Flush()
        exit 0
    }

    $keys = ($engines.Keys -join ",")
    [Console]::Out.WriteLine("READY:" + $keys)
    [Console]::Out.Flush()

    while ($null -ne ($line = [Console]::In.ReadLine())) {
        $line = $line.Trim()
        if ($line -eq "__EXIT__") { break }
        if (-not $line) { continue }
        $langKey = "en"
        $path = $line
        $sep = $line.IndexOf("|")
        if ($sep -gt 0) {
            $langKey = $line.Substring(0, $sep)
            $path = $line.Substring($sep + 1)
        }
        $eng = $engines[$langKey]
        if ($null -eq $eng) {
            foreach ($k in $engines.Keys) { $eng = $engines[$k]; break }
        }
        $stream = $null
        $bitmap = $null
        try {
            $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($path)) ([Windows.Storage.StorageFile])
            $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
            $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
            $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
            $res = Await ($eng.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
            $outLines = New-Object System.Collections.ArrayList
            foreach ($ln in $res.Lines) {
                $t = $ln.Text.Trim()
                if ($t) { [void]$outLines.Add($t) }
            }
            $json = ConvertTo-Json -InputObject @{ lines = @($outLines) } -Compress
            [Console]::Out.WriteLine($json)
            [Console]::Out.Flush()
        } catch {
            $err = $_.Exception.Message
            $json = ConvertTo-Json -InputObject @{ lines = @(); error = $err } -Compress
            [Console]::Out.WriteLine($json)
            [Console]::Out.Flush()
        } finally {
            if ($null -ne $bitmap) { $bitmap.Dispose() }
            if ($null -ne $stream) { $stream.Dispose() }
        }
    }
} catch {
    [Console]::Out.WriteLine("INIT_ERR:" + $_.Exception.Message)
    [Console]::Out.Flush()
}
"""


class WindowsOcrWorker:
    def __init__(self):
        self.proc = None
        self.langs = []
        self._lock = threading.Lock()
        self._tmp_dir = tempfile.mkdtemp(prefix="bs_win_ocr_")
        self._ps1_path = os.path.join(self._tmp_dir, "ocr_worker.ps1")
        self._img_path = os.path.join(self._tmp_dir, "crop.png")
        self.ready = False
        self._start()
        atexit.register(self.close)

    def _start(self):
        if os.name != "nt":
            return
        try:
            with open(self._ps1_path, "w", encoding="utf-8") as f:
                f.write(WIN_OCR_PS1)
            self.proc = subprocess.Popen(
                ["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", self._ps1_path],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
                creationflags=_no_window_flags(),
            )
            assert self.proc.stdout is not None
            first = self.proc.stdout.readline().strip()
            if first.startswith("READY:"):
                self.langs = [x.strip() for x in first[6:].split(",") if x.strip()]
                self.ready = True
                print(f"[vision] Windows OCR готов (языки: {', '.join(self.langs)}).", flush=True)
            else:
                print(f"[vision] Windows OCR недоступен ({first or 'нет ответа'}).", flush=True)
                self.close()
        except Exception as e:
            print(f"[vision] Не удалось запустить Windows OCR: {e}", flush=True)
            self.close()

    def recognize(self, bgr, lang="en"):
        if not self.ready or self.proc is None or self.proc.poll() is not None:
            return []
        with self._lock:
            try:
                ok = cv2.imwrite(self._img_path, bgr)
                if not ok:
                    return []
                assert self.proc.stdin is not None and self.proc.stdout is not None
                self.proc.stdin.write(f"{lang}|{os.path.abspath(self._img_path)}\n")
                self.proc.stdin.flush()
                raw = self.proc.stdout.readline().strip()
                if not raw:
                    return []
                data = json.loads(raw)
                lines = data.get("lines", [])
                if isinstance(lines, str):
                    return [lines] if lines.strip() else []
                return [str(x).strip() for x in lines if str(x).strip()]
            except Exception:
                return []

    def close(self):
        proc = self.proc
        self.proc = None
        self.ready = False
        if proc is not None and proc.poll() is None:
            try:
                if proc.stdin:
                    proc.stdin.write("__EXIT__\n")
                    proc.stdin.flush()
                proc.wait(timeout=1.5)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass
        for p in (self._img_path, self._ps1_path):
            try:
                if os.path.exists(p):
                    os.remove(p)
            except OSError:
                pass
        try:
            if os.path.isdir(self._tmp_dir):
                os.rmdir(self._tmp_dir)
        except OSError:
            pass


def _norm_text(s):
    s = (s or "").lower().replace("ё", "е")
    s = re.sub(r"[^a-zа-я0-9\s]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _norm_nick(s):
    s = (s or "").lower().replace("ё", "е")
    s = s.replace("0", "o").replace("1", "i").replace("l", "i").replace("ø", "o")
    return re.sub(r"[^a-zа-я0-9]+", "", s)


def _match_nick_score(ocr_nick, target_nick):
    a = _norm_nick(ocr_nick)
    b = _norm_nick(target_nick)
    if len(a) < 2 or len(b) < 2:
        return 0.0
    if a == b:
        return 1.0
    if a in b or b in a:
        return 0.88 * (min(len(a), len(b)) / float(max(len(a), len(b))))
    return difflib.SequenceMatcher(None, a, b).ratio()


def _prep_ocr_color(bgr, target_h=105):
    h, w = bgr.shape[:2]
    scale = max(1.8, float(target_h) / max(1, h))
    img = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    return cv2.copyMakeBorder(img, 14, 14, 14, 14, cv2.BORDER_CONSTANT, value=(24, 24, 24))


def _prep_ocr_white_text(bgr, target_h=120):
    h, w = bgr.shape[:2]
    scale = max(2.6, float(target_h) / max(1, h))
    big = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    hsv = cv2.cvtColor(big, cv2.COLOR_BGR2HSV)
    white_mask = ((hsv[:, :, 1] < 95) & (hsv[:, :, 2] > 170)).astype(np.uint8) * 255
    canvas = np.full(big.shape[:2], 255, dtype=np.uint8)
    canvas[white_mask > 0] = 0
    canvas = cv2.copyMakeBorder(canvas, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)
    return cv2.cvtColor(canvas, cv2.COLOR_GRAY2BGR)


def _prep_ocr_bright_text(bgr, target_h=120):
    h, w = bgr.shape[:2]
    scale = max(2.4, float(target_h) / max(1, h))
    big = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    v = big.max(axis=2)
    mask = (v > 140).astype(np.uint8) * 255
    canvas = np.full(big.shape[:2], 255, dtype=np.uint8)
    canvas[mask > 0] = 0
    canvas = cv2.copyMakeBorder(canvas, 18, 18, 18, 18, cv2.BORDER_CONSTANT, value=255)
    return cv2.cvtColor(canvas, cv2.COLOR_GRAY2BGR)


def _prep_ocr_nick(bgr):
    h, w = bgr.shape[:2]
    scale = max(2.8, 96.0 / max(1, h))
    big = cv2.resize(bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    b = big[:, :, 0].astype(np.int16)
    g = big[:, :, 1].astype(np.int16)
    r = big[:, :, 2].astype(np.int16)
    is_bg_blue = (b > 140) & ((b - r) > 65) & (g < 195)
    is_bright_text = (~is_bg_blue) & (big.max(axis=2) > 150)
    canvas = np.full(big.shape[:2], 255, dtype=np.uint8)
    canvas[is_bright_text] = 0
    canvas = cv2.copyMakeBorder(canvas, 18, 18, 18, 18, cv2.BORDER_CONSTANT, value=255)
    return cv2.cvtColor(canvas, cv2.COLOR_GRAY2BGR)


class MapAndPhaseOCR:
    def __init__(self, meta):
        self.maps = meta.get("maps", [])
        self.pref_lang = load_preferred_game_lang()
        self.rapid = None
        self.win_ocr = None
        if _RapidOCR is not None:
            try:
                self.rapid = _RapidOCR()
                print("[vision] Используется RapidOCR.", flush=True)
            except Exception:
                self.rapid = None
        if self.rapid is None and os.name == "nt":
            self.win_ocr = WindowsOcrWorker()

    def _run_ocr_once(self, img_bgr, lang):
        if self.rapid is not None:
            res, _ = self.rapid(img_bgr)
            if not res:
                return []
            return [item[1].strip() for item in res if len(item) >= 2 and isinstance(item[1], str) and item[1].strip()]
        if self.win_ocr is not None and self.win_ocr.ready:
            return self.win_ocr.recognize(img_bgr, lang=lang)
        return []

    def _langs(self, try_alt):
        langs = [self.pref_lang]
        if try_alt and self.win_ocr is not None:
            alt = "ru" if self.pref_lang == "en" else "en"
            if alt in self.win_ocr.langs:
                langs.append(alt)
        return langs

    def _match_map_from_lines(self, lines):
        if not lines:
            return None, None
        full_norm = _norm_text(" ".join(lines))
        detected_mode = None
        for mode, kws in MODE_KEYWORDS.items():
            for kw in kws:
                if kw in full_norm:
                    detected_mode = mode
                    break
            if detected_mode:
                break

        candidates = [_norm_text(ln) for ln in lines if _norm_text(ln)]
        stripped = full_norm
        for kws in MODE_KEYWORDS.values():
            for kw in kws:
                stripped = stripped.replace(kw, " ")
        stripped = re.sub(r"\s+", " ", stripped).strip()
        if stripped:
            candidates.append(stripped)

        best_map = None
        best_score = 0.0
        for m in self.maps:
            names = [n for n in (_norm_text(m.get("name")), _norm_text(m.get("nameRu"))) if n]
            for cand in candidates:
                if len(cand) < 3:
                    continue
                for nm in names:
                    if cand == nm:
                        score = 1.0
                    elif nm in cand or cand in nm:
                        score = 0.90 * (min(len(cand), len(nm)) / max(len(cand), len(nm)))
                    else:
                        score = difflib.SequenceMatcher(None, cand, nm).ratio()
                    if detected_mode and m.get("mode") == detected_mode:
                        score += 0.08
                    if score > best_score:
                        best_score = score
                        best_map = m
        if best_map and best_score >= 0.60:
            return best_map, detected_mode or best_map.get("mode")
        return None, detected_mode

    def recognize_map(self, map_banner_bgr, map_name_strip_bgr=None):
        all_lines = []
        passes = [(_prep_ocr_color(map_banner_bgr), self.pref_lang)]
        if map_name_strip_bgr is not None and map_name_strip_bgr.size > 0:
            passes.append((_prep_ocr_white_text(map_name_strip_bgr), self.pref_lang))
        passes.append((_prep_ocr_white_text(map_banner_bgr), self.pref_lang))

        for lg in self._langs(try_alt=True):
            if lg != self.pref_lang:
                passes.append((_prep_ocr_white_text(map_banner_bgr), lg))
                if map_name_strip_bgr is not None and map_name_strip_bgr.size > 0:
                    passes.append((_prep_ocr_white_text(map_name_strip_bgr), lg))

        for img, lg in passes:
            lines = self._run_ocr_once(img, lg)
            for ln in lines:
                if ln not in all_lines:
                    all_lines.append(ln)
            m, mode = self._match_map_from_lines(all_lines)
            if m is not None:
                return m, mode, " | ".join(all_lines)
        return None, None, " | ".join(all_lines)

    def recognize_phase(self, turn_banner_bgr):
        all_lines = []
        for lg in self._langs(try_alt=True):
            for img in (_prep_ocr_bright_text(turn_banner_bgr), _prep_ocr_color(turn_banner_bgr)):
                lines = self._run_ocr_once(img, lg)
                if lines:
                    all_lines.extend(lines)
                    txt = _norm_text(" ".join(all_lines))
                    is_my_turn = any(k in txt for k in ("your pick", "your turn", "ваш ход", "твой ход", "выберите бойца", "выбери бойца"))
                    is_final_prep = any(k in txt for k in ("final", "prep", "swap", "подготов", "обмен", "финал"))
                    if any(k in txt for k in ("ban a brawler", "ban phase", "запрет", "фаза банов", "забаньте", "забань")):
                        return "bans", False, False, txt
                    if is_final_prep or any(k in txt for k in ("pick", "выбор", "пик")):
                        return "picks", is_my_turn, is_final_prep, txt
                    if any(k in txt for k in ("ban", "бан")):
                        return "bans", False, False, txt
                    if is_my_turn:
                        return "picks", True, False, txt
        return None, False, False, _norm_text(" ".join(all_lines))

    def recognize_first_pick_from_blue_nums(self, num_row2_bgr, num_row3_bgr):
        for crop, blue_digit, red_digit in ((num_row3_bgr, "5", "6"), (num_row2_bgr, "4", "3")):
            if crop is None or crop.size == 0:
                continue
            lines = self._run_ocr_once(_prep_ocr_white_text(crop, target_h=96), "en")
            joined = "".join(lines)
            if blue_digit in joined and red_digit not in joined:
                return True
            if red_digit in joined and blue_digit not in joined:
                return False
        return None

    def recognize_nickname(self, crop_bgr):
        if crop_bgr is None or crop_bgr.size == 0:
            return ""
        imgs = (_prep_ocr_nick(crop_bgr), _prep_ocr_color(crop_bgr, target_h=92))
        langs = ["en"]
        if self.win_ocr is not None and "ru" in self.win_ocr.langs:
            langs.append("ru")

        for lg in langs:
            for img in imgs:
                lines = self._run_ocr_once(img, lg)
                if not lines:
                    continue
                txt = re.sub(r"\s+", " ", " ".join(lines)).strip()
                low = _norm_text(txt)
                if low in ("swap", "обмен", "замена"):
                    continue
                if len(re.sub(r"[^0-9A-Za-zА-Яа-яЁё]", "", txt)) >= 2:
                    return txt[:24]
        return ""


# --------------------------------------------------------------------------------------
# Временная стабилизация и кэш неизменившихся слотов
# --------------------------------------------------------------------------------------

class SlotTracker:
    def __init__(self, confirm_frames=2, clear_frames=4):
        self.confirm_frames = max(1, int(confirm_frames))
        self.clear_frames = max(2, int(clear_frames))
        self.committed = None
        self.committed_score = 0.0
        self.cand = None
        self.cand_streak = 0
        self.empty_streak = 0

    def reset(self):
        self.committed = None
        self.committed_score = 0.0
        self.cand = None
        self.cand_streak = 0
        self.empty_streak = 0

    def update(self, detected_id, score=0.0, instant=False):
        if detected_id is None:
            self.cand = None
            self.cand_streak = 0
            self.empty_streak += 1
            if self.committed is not None and self.empty_streak >= self.clear_frames:
                self.committed = None
                self.committed_score = 0.0
            return self.committed

        self.empty_streak = 0
        if detected_id == self.committed:
            self.committed_score = max(self.committed_score * 0.8 + score * 0.2, score)
            self.cand = None
            self.cand_streak = 0
            return self.committed

        if instant or self.confirm_frames <= 1:
            self.committed = detected_id
            self.committed_score = score
            self.cand = None
            self.cand_streak = 0
            return self.committed

        if detected_id == self.cand:
            self.cand_streak += 1
        else:
            self.cand = detected_id
            self.cand_streak = 1

        if self.cand_streak >= self.confirm_frames:
            self.committed = detected_id
            self.committed_score = score
            self.cand = None
            self.cand_streak = 0
        return self.committed


def _thumb24(crop_bgr):
    return cv2.resize(crop_bgr, (24, 24), interpolation=cv2.INTER_AREA).astype(np.int16)


def _nick_text_thumb(crop_bgr):
    small = cv2.resize(crop_bgr, (48, 16), interpolation=cv2.INTER_AREA)
    b = small[:, :, 0].astype(np.int16)
    g = small[:, :, 1].astype(np.int16)
    r = small[:, :, 2].astype(np.int16)
    is_bg_blue = (b > 140) & ((b - r) > 65) & (g < 195)
    mask = (~is_bg_blue) & (small.max(axis=2) > 145)
    return mask.astype(np.float32)


def _crop_changed(cur_thumb, prev_thumb, thresh=5.0):
    if prev_thumb is None:
        return True
    return float(np.abs(cur_thumb - prev_thumb).mean()) > thresh


class DraftVisionEngine:
    def __init__(self, cfg):
        self.cfg = cfg
        if not os.path.isfile(META_PATH):
            raise FileNotFoundError(f"Не найден {META_PATH}. Сначала обнови мета-данные.")
        with open(META_PATH, "r", encoding="utf-8") as f:
            self.meta = json.load(f)

        self.brawler_by_id = {int(b["id"]): b for b in self.meta.get("brawlers", [])}
        self.matcher = BrawlerMatcher(self.meta, embedder=None)
        self.embedder = self.matcher.embedder
        self.ocr = MapAndPhaseOCR(self.meta)

        cf = int(cfg.get("confirmFrames", 2))
        cl = int(cfg.get("clearFrames", 4))
        self.blue_pick_trackers = [SlotTracker(cf, cl) for _ in range(3)]
        self.red_pick_trackers = [SlotTracker(cf, cl) for _ in range(3)]
        self.blue_ban_trackers = [SlotTracker(cf, cl + 2) for _ in range(3)]
        self.red_ban_trackers = [SlotTracker(cf, cl + 2) for _ in range(3)]
        self.map_tracker = SlotTracker(confirm_frames=1, clear_frames=999999)
        self.phase_tracker = SlotTracker(confirm_frames=1, clear_frames=999999)
        self.coin_tracker = SlotTracker(confirm_frames=2, clear_frames=999999)

        self.blue_picks_first = None
        self.blue_names = ["", "", ""]
        self._name_cand = ["", "", ""]
        self._name_thumbs = [None, None, None]
        self._last_names_refresh_ts = 0.0
        self._pending_name_recheck_ts = 0.0
        self.my_player_tag = ""
        self.my_player_name = ""
        self.my_blue_row = None
        self._my_blue_row_from_nick = None

        self.is_final_prep = False
        self.last_in_draft_ts = 0.0
        self.in_draft = False
        self.revision = 0
        self._last_state_sig = ""
        self._last_ocr_logged = ""
        self.fps = 0.0
        self.window_info = None
        self.status_text = "Инициализация..."
        self.last_debug_jpg = None
        self.last_ocr_raw = ""
        self._portrait_rot = None
        self._last_coin_scores = (0.0, 0.0)

        self._cached_layout = None
        self._layout_age = 0
        self._ban_thumbs = [None] * 6
        self._ban_cached_ranked = [None] * 6
        self._ban_cached_ts = [0.0] * 6
        self._pick_thumbs = [None] * 6
        self._pick_cached_ranked = [None] * 6
        self._pick_cached_ts = [0.0] * 6
        self._map_thumb = None
        self._turn_thumb = None

        self._lock = threading.Lock()
        self._ocr_lock = threading.Lock()
        self._ocr_event = threading.Event()
        self._ocr_job = None
        self._ocr_busy = False
        self._ocr_results = None
        self._last_ocr_submit_ts = 0.0
        self._start_ocr_thread()
        self._init_player_identity()

        self.state_payload = self._build_payload()

    def _init_player_identity(self):
        app_cfg = load_app_config()
        tag = normalize_tag(app_cfg.get("playerTag", ""))
        token = clean_bs_token(app_cfg.get("apiToken", ""))
        self.my_player_tag = tag

        cached_tag = normalize_tag(self.cfg.get("cachedPlayerTag", ""))
        cached_name = str(self.cfg.get("cachedPlayerName") or "").strip()
        if tag and cached_tag == tag and cached_name:
            self.my_player_name = cached_name
            print(f"[vision] Профиль из кэша: {self.my_player_name} ({tag})", flush=True)

        if tag and token:
            def _fetch():
                name = fetch_player_name_from_api(tag, token)
                if name:
                    self.set_player_identity(tag, name, source="BS API")

            threading.Thread(target=_fetch, daemon=True).start()

    def set_player_identity(self, player_tag, player_name, source="web"):
        tag = normalize_tag(player_tag) or self.my_player_tag
        name = str(player_name or "").strip()
        if not name:
            return
        changed = (name != self.my_player_name) or (tag and tag != self.my_player_tag)
        self.my_player_tag = tag
        self.my_player_name = name
        if changed:
            print(f"[vision] Игрок определён ({source}): {name} ({tag or 'без тега'})", flush=True)
            self.cfg["cachedPlayerTag"] = tag
            self.cfg["cachedPlayerName"] = name
            save_vision_config(self.cfg)
            self._match_my_row_from_names()
            self._commit_state()

    def _match_my_row_from_names(self):
        if not self.my_player_name:
            return
        scores = [_match_nick_score(nm, self.my_player_name) for nm in self.blue_names]
        ranked = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
        best_r, best_sc = ranked[0]
        second_sc = ranked[1][1] if len(ranked) > 1 else 0.0
        if best_sc >= 0.62 and (best_sc - second_sc) >= 0.12:
            if self._my_blue_row_from_nick != best_r or self.my_blue_row != best_r:
                self._my_blue_row_from_nick = best_r
                self.my_blue_row = best_r
                print(f"[vision] Твой слот по нику '{self.blue_names[best_r]}' ≈ '{self.my_player_name}' -> B{best_r + 1}", flush=True)

    def _has_duplicate_nicks(self):
        for i in range(3):
            for j in range(i + 1, 3):
                if self.blue_names[i] and self.blue_names[j] and _match_nick_score(self.blue_names[i], self.blue_names[j]) >= 0.78:
                    return True
        return False

    def _start_ocr_thread(self):
        def _worker():
            while True:
                self._ocr_event.wait()
                self._ocr_event.clear()
                with self._ocr_lock:
                    job = self._ocr_job
                    self._ocr_job = None
                    if job is None:
                        continue
                    self._ocr_busy = True
                try:
                    res = self._execute_ocr_job(job)
                    with self._ocr_lock:
                        self._ocr_results = res
                except Exception:
                    pass
                finally:
                    with self._ocr_lock:
                        self._ocr_busy = False

        threading.Thread(target=_worker, daemon=True).start()

    def _execute_ocr_job(self, job):
        map_obj, raw_map_txt = None, ""
        if job.get("need_map"):
            map_obj, _mode, raw_map_txt = self.ocr.recognize_map(job["map_banner"], job["map_name_strip"])

        phase, is_my_turn, is_final_prep, raw_turn_txt = None, False, False, ""
        if job.get("need_phase"):
            phase, is_my_turn, is_final_prep, raw_turn_txt = self.ocr.recognize_phase(job["turn_banner"])

        blue_first = None
        if job.get("need_first"):
            blue_first = self.ocr.recognize_first_pick_from_blue_nums(job["num_row2"], job["num_row3"])

        names_out = {}
        for r, crop in (job.get("name_crops") or {}).items():
            nm = self.ocr.recognize_nickname(crop)
            names_out[r] = nm

        return {
            "map_obj": map_obj,
            "raw_map_txt": raw_map_txt,
            "phase": phase,
            "is_my_turn": is_my_turn,
            "is_final_prep": is_final_prep,
            "raw_turn_txt": raw_turn_txt,
            "blue_first": blue_first,
            "names": names_out,
        }

    def _clear_slot_caches(self):
        self._ban_thumbs = [None] * 6
        self._ban_cached_ranked = [None] * 6
        self._ban_cached_ts = [0.0] * 6
        self._pick_thumbs = [None] * 6
        self._pick_cached_ranked = [None] * 6
        self._pick_cached_ts = [0.0] * 6
        self._name_thumbs = [None, None, None]
        self._map_thumb = None
        self._turn_thumb = None

    def reset(self):
        for tr in self.blue_pick_trackers + self.red_pick_trackers + self.blue_ban_trackers + self.red_ban_trackers:
            tr.reset()
        self.map_tracker.reset()
        self.phase_tracker.reset()
        self.coin_tracker.reset()
        self.blue_picks_first = None
        self.blue_names = ["", "", ""]
        self._name_cand = ["", "", ""]
        self._last_names_refresh_ts = 0.0
        self._pending_name_recheck_ts = 0.0
        self.my_blue_row = None
        self._my_blue_row_from_nick = None
        self.is_final_prep = False
        self._clear_slot_caches()
        self._commit_state(force_rev=True)

    def _brawler_name(self, bid):
        if bid is None:
            return ""
        b = self.brawler_by_id.get(int(bid))
        return b.get("name", str(bid)) if b else str(bid)

    def _build_payload(self):
        map_obj = self.map_tracker.committed
        bans_all = [int(tr.committed) for tr in (self.blue_ban_trackers + self.red_ban_trackers) if tr.committed is not None]
        return {
            "inDraft": self.in_draft,
            "revision": self.revision,
            "mapId": map_obj["id"] if map_obj else None,
            "mapName": map_obj["name"] if map_obj else None,
            "mapNameRu": map_obj.get("nameRu") if map_obj else None,
            "mode": map_obj.get("mode") if map_obj else None,
            "phase": self.phase_tracker.committed,
            "bluePicksFirst": self.blue_picks_first,
            "myPlayerTag": self.my_player_tag,
            "myPlayerName": self.my_player_name,
            "myBlueRow": self.my_blue_row,
            "blueNames": list(self.blue_names),
            "bluePicks": [tr.committed for tr in self.blue_pick_trackers],
            "redPicks": [tr.committed for tr in self.red_pick_trackers],
            "bans": bans_all[:6],
            "blueBans": [tr.committed for tr in self.blue_ban_trackers],
            "redBans": [tr.committed for tr in self.red_ban_trackers],
            "window": self.window_info,
            "statusText": self.status_text,
            "fps": round(self.fps, 1),
            "ocrRaw": self.last_ocr_raw,
        }

    def _commit_state(self, force_rev=False):
        payload = self._build_payload()
        sig = json.dumps(
            {
                "inDraft": payload["inDraft"],
                "mapId": payload["mapId"],
                "phase": payload["phase"],
                "bluePicksFirst": payload["bluePicksFirst"],
                "myBlueRow": payload["myBlueRow"],
                "blueNames": payload["blueNames"],
                "bluePicks": payload["bluePicks"],
                "redPicks": payload["redPicks"],
                "bans": payload["bans"],
            },
            sort_keys=True,
        )
        if force_rev or sig != self._last_state_sig:
            self._last_state_sig = sig
            self.revision += 1
            payload["revision"] = self.revision
        with self._lock:
            self.state_payload = payload

    def get_state(self):
        with self._lock:
            return dict(self.state_payload)

    def get_debug_jpg(self):
        with self._lock:
            return self.last_debug_jpg

    def _passes_confidence(self, ranked, threshold, min_margin, high_conf, ratio_floor=None):
        if not ranked:
            return False
        top_sc = ranked[0][1]
        second_sc = ranked[1][1] if len(ranked) >= 2 else 0.0
        if top_sc >= threshold:
            if len(ranked) >= 2 and top_sc < high_conf and (top_sc - second_sc) < min_margin:
                return False
            return True
        if ratio_floor is not None and top_sc >= ratio_floor:
            if (top_sc - second_sc) >= 0.18 and top_sc >= second_sc * 3.0:
                return True
        return False

    def _resolve_unique_picks(self, raw_picks, banned_set, threshold, min_margin, high_conf=0.58, ratio_floor=None):
        chosen = [None] * 6
        scores = [0.0] * 6
        order = []
        for idx, cands in enumerate(raw_picks):
            if not cands:
                continue
            filtered = [(bid, sc) for bid, sc in cands if bid not in banned_set]
            if self._passes_confidence(filtered, threshold, min_margin, high_conf=high_conf, ratio_floor=ratio_floor):
                order.append((filtered[0][1], idx, filtered))
        order.sort(key=lambda x: x[0], reverse=True)
        used = set()
        for _top_sc, idx, filtered in order:
            for rank_i, (bid, sc) in enumerate(filtered):
                min_sc = ratio_floor if (rank_i == 0 and ratio_floor is not None) else threshold
                if sc < min_sc:
                    break
                if bid not in used:
                    chosen[idx] = bid
                    scores[idx] = sc
                    used.add(bid)
                    break
        return chosen, scores

    def _deduplicate_committed_picks(self, banned_set):
        all_picks = self.blue_pick_trackers + self.red_pick_trackers
        for tr in all_picks:
            if tr.committed in banned_set:
                tr.reset()

        best_slot_for_bid = {}
        for idx, tr in enumerate(all_picks):
            bid = tr.committed
            if bid is None:
                continue
            prev = best_slot_for_bid.get(bid)
            if prev is None:
                best_slot_for_bid[bid] = (idx, tr.committed_score)
            else:
                prev_idx, prev_sc = prev
                if tr.committed_score > prev_sc:
                    all_picks[prev_idx].reset()
                    best_slot_for_bid[bid] = (idx, tr.committed_score)
                else:
                    tr.reset()

    def _resolve_ban_pick_conflicts(self, raw_six, all_ban_trackers):
        pick_strong_min = 0.88 if self.matcher.use_neural_picks else 0.72
        pick_margin_min = 0.18 if self.matcher.use_neural_picks else 0.06
        ban_weak_max = 0.75 if self.matcher.use_neural_bans else 0.58

        for cands in raw_six:
            if not cands:
                continue
            top_bid, top_sc = cands[0]
            margin = (top_sc - cands[1][1]) if len(cands) >= 2 else 0.25
            if top_sc >= pick_strong_min and margin >= pick_margin_min:
                for b_idx, b_tr in enumerate(all_ban_trackers):
                    if b_tr.committed == top_bid and b_tr.committed_score < ban_weak_max:
                        print(
                            f"[vision] Кросс-проверка: пик {self._brawler_name(top_bid)} ({top_sc:.2f}) отменил слабый бан #{b_idx+1} ({b_tr.committed_score:.2f})",
                            flush=True,
                        )
                        b_tr.reset()
                        self._ban_thumbs[b_idx] = None
                        self._ban_cached_ranked[b_idx] = None

    def _infer_first_pick_from_counts(self):
        if self.blue_picks_first is not None:
            return
        b_filled = [tr.committed is not None for tr in self.blue_pick_trackers]
        r_filled = [tr.committed is not None for tr in self.red_pick_trackers]
        b_cnt = sum(b_filled)
        r_cnt = sum(r_filled)
        if b_filled[0] and not r_filled[0]:
            self.blue_picks_first = True
        elif r_filled[0] and not b_filled[0]:
            self.blue_picks_first = False
        elif b_cnt >= 2 and r_cnt == 1:
            self.blue_picks_first = False
        elif r_cnt >= 2 and b_cnt == 1:
            self.blue_picks_first = True

    def _prepare_working_frame(self, raw_bgr):
        h, w = raw_bgr.shape[:2]
        if max(h, w) > 1200:
            scale = 1200.0 / float(max(h, w))
            small = cv2.resize(raw_bgr, (int(round(w * scale)), int(round(h * scale))), interpolation=cv2.INTER_AREA)
        else:
            small = raw_bgr

        bgr = strip_letterbox(small)
        bh, bw = bgr.shape[:2]
        if bw > bh:
            if self._cached_layout is not None and self._layout_age < 15 and quick_verify_layout(bgr, self._cached_layout):
                self._layout_age += 1
                return bgr, self._cached_layout
            layout = detect_draft_layout(bgr, self.cfg)
            self._cached_layout = layout
            self._layout_age = 0
            return bgr, layout

        rotations = [self._portrait_rot] if self._portrait_rot is not None else [
            cv2.ROTATE_90_COUNTERCLOCKWISE,
            cv2.ROTATE_90_CLOCKWISE,
        ]
        for rot in rotations:
            cand = cv2.rotate(bgr, rot)
            if self._cached_layout is not None and self._layout_age < 15 and quick_verify_layout(cand, self._cached_layout):
                self._layout_age += 1
                return cand, self._cached_layout
            layout = detect_draft_layout(cand, self.cfg)
            if layout is not None:
                self._portrait_rot = rot
                self._cached_layout = layout
                self._layout_age = 0
                return cand, layout

        if self._portrait_rot is not None:
            alt = cv2.ROTATE_90_CLOCKWISE if self._portrait_rot == cv2.ROTATE_90_COUNTERCLOCKWISE else cv2.ROTATE_90_COUNTERCLOCKWISE
            cand = cv2.rotate(bgr, alt)
            layout = detect_draft_layout(cand, self.cfg)
            if layout is not None:
                self._portrait_rot = alt
                self._cached_layout = layout
                self._layout_age = 0
                return cand, layout

        self._cached_layout = None
        return bgr, None

    def _apply_ocr_result(self, res, bgr, layout):
        if res is None:
            return
        map_obj = res.get("map_obj")
        phase = res.get("phase")
        blue_first = res.get("blue_first")

        if res.get("raw_map_txt") or res.get("raw_turn_txt"):
            self.last_ocr_raw = f"map=[{res.get('raw_map_txt', '')}] turn=[{res.get('raw_turn_txt', '')}]"
            if self.last_ocr_raw != self._last_ocr_logged:
                self._last_ocr_logged = self.last_ocr_raw
                print(
                    f"[vision] OCR {self.last_ocr_raw} -> map={map_obj['name'] if map_obj else (self.map_tracker.committed['name'] if self.map_tracker.committed else '?')}, phase={phase or self.phase_tracker.committed or '?'}",
                    flush=True,
                )

        if map_obj is not None:
            prev_map = self.map_tracker.committed
            self.map_tracker.committed = map_obj
            if prev_map is not None and prev_map["id"] != map_obj["id"]:
                self.reset()
                self.map_tracker.committed = map_obj

        if phase is not None:
            self.phase_tracker.committed = phase
            self.is_final_prep = bool(res.get("is_final_prep"))

        if blue_first is not None and self.blue_picks_first is None:
            self.blue_picks_first = blue_first

        names_out = res.get("names") or {}
        if names_out:
            old_names = list(self.blue_names)
            names_updated = False
            for r, nm in names_out.items():
                if not nm:
                    continue
                cur = self.blue_names[r]
                if not cur:
                    self.blue_names[r] = nm
                    self._name_cand[r] = ""
                    names_updated = True
                    continue

                sim_cur = _match_nick_score(nm, cur)
                if sim_cur >= 0.72:
                    self._name_cand[r] = ""
                    if len(nm) > len(cur):
                        self.blue_names[r] = nm
                        names_updated = True
                    continue

                is_known_swap = (
                    (self.my_player_name and _match_nick_score(nm, self.my_player_name) >= 0.65)
                    or any(_match_nick_score(nm, old_names[k]) >= 0.65 for k in range(3) if k != r and old_names[k])
                )
                if is_known_swap or (self._name_cand[r] and _match_nick_score(nm, self._name_cand[r]) >= 0.62):
                    self.blue_names[r] = nm
                    self._name_cand[r] = ""
                    names_updated = True
                else:
                    self._name_cand[r] = nm
                    self._pending_name_recheck_ts = time.time() + 0.55

            if names_updated:
                print(f"[vision] Ники синих: {self.blue_names}", flush=True)
                self._match_my_row_from_names()
                if self._has_duplicate_nicks():
                    self._pending_name_recheck_ts = time.time() + 0.55

        if res.get("is_my_turn") and self._my_blue_row_from_nick is None:
            my_row = detect_my_blue_row_yellow(bgr, layout)
            if my_row is not None:
                self.my_blue_row = my_row

    def process_frame(self, raw_bgr, one_shot=False):
        t0 = time.time()
        bgr, layout = self._prepare_working_frame(raw_bgr)

        if layout is None:
            self.in_draft = False
            if self.last_in_draft_ts and (time.time() - self.last_in_draft_ts) > float(self.cfg.get("outOfDraftResetSec", 10.0)):
                self.reset()
                self.last_in_draft_ts = 0.0
            else:
                self._commit_state()
            self._render_debug(bgr, None, {})
            return self.get_state()

        self.in_draft = True
        now = time.time()
        self.last_in_draft_ts = now

        # 1. Мгновенная проверка монетки первого пика
        coin_blue_first, b_coin_sc, r_coin_sc = detect_first_pick_coin(bgr, layout)
        self._last_coin_scores = (b_coin_sc, r_coin_sc)
        if coin_blue_first is not None:
            if one_shot:
                self.coin_tracker.committed = coin_blue_first
            else:
                self.coin_tracker.update(coin_blue_first, max(b_coin_sc, r_coin_sc), instant=(max(b_coin_sc, r_coin_sc) >= 0.24))
        if self.coin_tracker.committed is not None:
            self.blue_picks_first = self.coin_tracker.committed

        # 2. Забираем готовый результат фонового OCR (0 мс ожидания)
        with self._ocr_lock:
            ready_ocr = self._ocr_results
            self._ocr_results = None
        if ready_ocr is not None:
            self._apply_ocr_result(ready_ocr, bgr, layout)

        mx0, my0, mx1, my1 = layout["map_banner"]
        sx0, sy0, sx1, sy1 = layout["map_name_strip"]
        tx0, ty0, tx1, ty1 = layout["turn_banner"]
        map_crop = bgr[my0:my1, mx0:mx1]
        turn_crop = bgr[ty0:ty1, tx0:tx1]
        cur_map_th = _thumb24(map_crop)
        cur_turn_th = _thumb24(turn_crop)

        need_map = (self.map_tracker.committed is None) or _crop_changed(cur_map_th, self._map_thumb, thresh=14.0)
        need_phase = (self.phase_tracker.committed is None) or _crop_changed(cur_turn_th, self._turn_thumb, thresh=8.5)
        need_first = self.blue_picks_first is None

        cur_name_thumbs = []
        any_nick_visual_change = False
        for r in range(3):
            nx0, ny0, nx1, ny1 = layout["blue_names"][r]
            nth = _nick_text_thumb(bgr[ny0:ny1, nx0:nx1])
            cur_name_thumbs.append(nth)
            if self._name_thumbs[r] is None or _crop_changed(nth, self._name_thumbs[r], thresh=0.075):
                any_nick_visual_change = True

        due_recheck = self._pending_name_recheck_ts > 0 and now >= self._pending_name_recheck_ts
        periodic_name_check = (not self.is_final_prep) and ((now - self._last_names_refresh_ts) >= 2.2)
        if any_nick_visual_change or due_recheck or periodic_name_check or self._has_duplicate_nicks() or any(not n for n in self.blue_names):
            need_name_rows = [0, 1, 2]
        else:
            need_name_rows = []

        if one_shot:
            r2x0, r2y0, r2x1, r2y1 = layout["blue_pick_nums"][1]
            r3x0, r3y0, r3x1, r3y1 = layout["blue_pick_nums"][2]
            name_crops = {}
            for r in range(3):
                nx0, ny0, nx1, ny1 = layout["blue_names"][r]
                name_crops[r] = bgr[ny0:ny1, nx0:nx1].copy()
            job = {
                "need_map": True,
                "need_phase": True,
                "need_first": need_first,
                "map_banner": map_crop.copy(),
                "map_name_strip": bgr[sy0:sy1, sx0:sx1].copy(),
                "turn_banner": turn_crop.copy(),
                "num_row2": bgr[r2y0:r2y1, r2x0:r2x1].copy(),
                "num_row3": bgr[r3y0:r3y1, r3x0:r3x1].copy(),
                "name_crops": name_crops,
            }
            self._apply_ocr_result(self._execute_ocr_job(job), bgr, layout)
        elif (need_map or need_phase or need_first or need_name_rows) and (now - self._last_ocr_submit_ts >= 0.45):
            with self._ocr_lock:
                busy = self._ocr_busy
            if not busy:
                self._last_ocr_submit_ts = now
                self._map_thumb = cur_map_th
                self._turn_thumb = cur_turn_th
                if need_name_rows:
                    self._last_names_refresh_ts = now
                    if due_recheck:
                        self._pending_name_recheck_ts = 0.0
                    if any_nick_visual_change:
                        self._pending_name_recheck_ts = now + 1.1
                    for r in need_name_rows:
                        self._name_thumbs[r] = cur_name_thumbs[r]
                r2x0, r2y0, r2x1, r2y1 = layout["blue_pick_nums"][1]
                r3x0, r3y0, r3x1, r3y1 = layout["blue_pick_nums"][2]
                name_crops = {}
                for r in need_name_rows:
                    nx0, ny0, nx1, ny1 = layout["blue_names"][r]
                    name_crops[r] = bgr[ny0:ny1, nx0:nx1].copy()
                job = {
                    "need_map": need_map,
                    "need_phase": need_phase,
                    "need_first": need_first,
                    "map_banner": map_crop.copy(),
                    "map_name_strip": bgr[sy0:sy1, sx0:sx1].copy(),
                    "turn_banner": turn_crop.copy(),
                    "num_row2": bgr[r2y0:r2y1, r2x0:r2x1].copy(),
                    "num_row3": bgr[r3y0:r3y1, r3x0:r3x1].copy(),
                    "name_crops": name_crops,
                }
                with self._ocr_lock:
                    self._ocr_job = job
                self._ocr_event.set()

        if self._my_blue_row_from_nick is None:
            my_row = detect_my_blue_row_yellow(bgr, layout)
            if my_row is not None:
                self.my_blue_row = my_row

        min_margin = float(self.cfg.get("minMargin", 0.020))
        ban_thresh = float(self.cfg.get("banThreshold", 0.42))
        instant_ban_thresh = float(self.cfg.get("instantBanThreshold", 0.56))
        pick_thresh = float(self.cfg.get("pickThreshold", 0.45))
        instant_pick_thresh = float(self.cfg.get("instantPickThreshold", 0.62))

        if self.matcher.use_neural_bans:
            ban_thresh = max(ban_thresh, 0.52)
            instant_ban_thresh = max(instant_ban_thresh, 0.80)
            ban_margin = max(min_margin, 0.08)
            ban_high_conf = 0.78
            ban_ratio_floor = 0.30
        else:
            ban_margin = min_margin * 0.85
            ban_high_conf = 0.52
            ban_ratio_floor = None

        if self.matcher.use_neural_picks:
            pick_thresh = max(pick_thresh, 0.55)
            instant_pick_thresh = max(instant_pick_thresh, 0.82)
            pick_margin = max(min_margin, 0.08)
            pick_high_conf = 0.80
            strong_pick_min = 0.85
            pick_ratio_floor = 0.35
        else:
            pick_margin = min_margin
            pick_high_conf = 0.58
            strong_pick_min = 0.68
            pick_ratio_floor = None

        all_pick_trackers = self.blue_pick_trackers + self.red_pick_trackers
        strong_picked_ids = {tr.committed for tr in all_pick_trackers if tr.committed is not None and tr.committed_score >= strong_pick_min}

        # 3. Баны
        all_ban_boxes = layout["blue_bans"] + layout["red_bans"]
        all_ban_trackers = self.blue_ban_trackers + self.red_ban_trackers
        ban_crops_new, ban_idx_new = [], []
        ban_ranked_all = [None] * 6
        red_ban_badges = 0

        for idx, (x0, y0, x1, y1) in enumerate(all_ban_boxes):
            crop = bgr[y0:y1, x0:x1]
            if not has_ban_badge(crop):
                self._ban_thumbs[idx] = None
                self._ban_cached_ranked[idx] = None
                continue
            if idx >= 3:
                red_ban_badges += 1

            th = _thumb24(crop)
            unchanged = (self._ban_cached_ranked[idx] is not None) and (not _crop_changed(th, self._ban_thumbs[idx], thresh=5.5))
            stale = (all_ban_trackers[idx].committed is None) and ((now - self._ban_cached_ts[idx]) >= 1.5)
            if (not one_shot) and unchanged and (not stale):
                ban_ranked_all[idx] = self._ban_cached_ranked[idx]
            else:
                self._ban_thumbs[idx] = th
                ban_crops_new.append(crop)
                ban_idx_new.append(idx)

        if red_ban_badges >= 1:
            self.phase_tracker.committed = "picks"

        if ban_crops_new:
            new_res = self.matcher.match_bans(ban_crops_new, top_k=2, exclude_ids=strong_picked_ids)
            for idx, ranked in zip(ban_idx_new, new_res):
                ban_ranked_all[idx] = ranked
                self._ban_cached_ranked[idx] = ranked
                self._ban_cached_ts[idx] = now

        ban_map = {}
        ban_low_cand = {}
        for idx, ranked in enumerate(ban_ranked_all):
            if not ranked:
                continue
            if self._passes_confidence(ranked, ban_thresh, ban_margin, high_conf=ban_high_conf, ratio_floor=ban_ratio_floor):
                ban_map[idx] = ranked[0]
            else:
                ban_low_cand[idx] = ranked[0]

        debug_info = {"blue_picks": [None] * 3, "red_picks": [None] * 3, "blue_bans": [None] * 3, "red_bans": [None] * 3}
        for idx, tr in enumerate(all_ban_trackers):
            det = ban_map.get(idx)
            if one_shot:
                tr.committed = det[0] if det else None
                tr.committed_score = det[1] if det else 0.0
            else:
                is_instant = bool(det and det[1] >= instant_ban_thresh)
                tr.update(det[0] if det else None, det[1] if det else 0.0, instant=is_instant)
            if tr.committed:
                val = ("ok", tr.committed, tr.committed_score)
            elif det:
                val = ("cand", det[0], det[1])
            elif idx in ban_low_cand:
                val = ("low", ban_low_cand[idx][0], ban_low_cand[idx][1])
            else:
                val = None
            if idx < 3:
                debug_info["blue_bans"][idx] = val
            else:
                debug_info["red_bans"][idx - 3] = val

        # 4. Пики (только подтверждённые галочкой ✓ или на финальной подготовке)
        if self.phase_tracker.committed == "bans":
            for idx, tr in enumerate(all_pick_trackers):
                tr.reset()
                self._pick_thumbs[idx] = None
                self._pick_cached_ranked[idx] = None
        else:
            raw_six = [None] * 6
            pick_crops_new, pick_idx_new, pick_flags_new = [], [], []
            blue_prepick = [False, False, False]
            red_hover = [False, False, False]

            for i, (x0, y0, x1, y1) in enumerate(layout["blue_picks"]):
                crop = bgr[y0:y1, x0:x1]
                if is_empty_pick_slot(crop, "blue"):
                    self._pick_thumbs[i] = None
                    self._pick_cached_ranked[i] = None
                    continue
                locked = self.is_final_prep or has_lock_checkmark(bgr, layout["blue_checkmarks"][i])
                if not locked:
                    blue_prepick[i] = True
                    continue
                th = _thumb24(crop)
                unchanged = (self._pick_cached_ranked[i] is not None) and (not _crop_changed(th, self._pick_thumbs[i], thresh=5.0))
                stale = (all_pick_trackers[i].committed is None) and ((now - self._pick_cached_ts[i]) >= 1.5)
                if (not one_shot) and unchanged and (not stale):
                    raw_six[i] = self._pick_cached_ranked[i]
                else:
                    self._pick_thumbs[i] = th
                    pick_crops_new.append(crop)
                    pick_idx_new.append(i)
                    pick_flags_new.append((has_top_left_yellow_badge(crop), False, False))

            r1_has_red_coin = (self.blue_picks_first is False) or (r_coin_sc >= 0.12)
            for i, (x0, y0, x1, y1) in enumerate(layout["red_picks"]):
                idx = 3 + i
                crop = bgr[y0:y1, x0:x1]
                if is_empty_pick_slot(crop, "red"):
                    self._pick_thumbs[idx] = None
                    self._pick_cached_ranked[idx] = None
                    continue
                locked = self.is_final_prep or has_lock_checkmark(bgr, layout["red_checkmarks"][i])
                if not locked:
                    red_hover[i] = True
                    continue
                th = _thumb24(crop)
                unchanged = (self._pick_cached_ranked[idx] is not None) and (not _crop_changed(th, self._pick_thumbs[idx], thresh=5.0))
                stale = (all_pick_trackers[idx].committed is None) and ((now - self._pick_cached_ts[idx]) >= 1.5)
                if (not one_shot) and unchanged and (not stale):
                    raw_six[idx] = self._pick_cached_ranked[idx]
                else:
                    self._pick_thumbs[idx] = th
                    pick_crops_new.append(crop)
                    pick_idx_new.append(idx)
                    pick_flags_new.append((False, (i == 0 and r1_has_red_coin), True))

            if pick_crops_new:
                p_rnk = self.matcher.match_picks(pick_crops_new, pick_flags_new, top_k=3)
                for idx, rnk in zip(pick_idx_new, p_rnk):
                    raw_six[idx] = rnk
                    self._pick_cached_ranked[idx] = rnk
                    self._pick_cached_ts[idx] = now

            self._resolve_ban_pick_conflicts(raw_six, all_ban_trackers)
            banned_set = {tr.committed for tr in all_ban_trackers if tr.committed is not None}

            chosen_six, scores_six = self._resolve_unique_picks(
                raw_six, banned_set, pick_thresh, pick_margin, high_conf=pick_high_conf, ratio_floor=pick_ratio_floor
            )
            for idx, tr in enumerate(all_pick_trackers):
                bid, sc = chosen_six[idx], scores_six[idx]
                if one_shot:
                    tr.committed = bid
                    tr.committed_score = sc
                else:
                    tr.update(bid, sc, instant=bool(bid and sc >= instant_pick_thresh))

            self._deduplicate_committed_picks(banned_set)

            for idx, tr in enumerate(all_pick_trackers):
                bid, sc = chosen_six[idx], scores_six[idx]
                if tr.committed:
                    val = ("ok", tr.committed, tr.committed_score)
                elif bid:
                    val = ("cand", bid, sc)
                elif raw_six[idx]:
                    val = ("low", raw_six[idx][0][0], raw_six[idx][0][1])
                elif idx < 3 and blue_prepick[idx]:
                    val = ("prepick", None, 0.0)
                elif idx >= 3 and red_hover[idx - 3]:
                    val = ("hover", None, 0.0)
                else:
                    val = None
                if idx < 3:
                    debug_info["blue_picks"][idx] = val
                else:
                    debug_info["red_picks"][idx - 3] = val

            if self.phase_tracker.committed is None:
                if any(tr.committed is not None for tr in all_pick_trackers) or len(banned_set) >= 6:
                    self.phase_tracker.committed = "picks"

            self._infer_first_pick_from_counts()

        dt = max(1e-3, time.time() - t0)
        inst_fps = min(60.0, 1.0 / dt)
        self.fps = inst_fps if self.fps == 0 else (self.fps * 0.75 + inst_fps * 0.25)
        self._commit_state()
        self._render_debug(bgr, layout, debug_info)
        return self.get_state()

    def _render_debug(self, bgr, layout, debug_info):
        vis = bgr.copy()

        def draw_labeled(box, color, label):
            x0, y0, x1, y1 = box
            cv2.rectangle(vis, (x0, y0), (x1, y1), color, 2)
            if label:
                ly0 = max(0, y0 - 16) if y0 >= 16 else y1
                ly1 = ly0 + 16
                cv2.rectangle(vis, (x0, ly0), (min(vis.shape[1], x0 + len(label) * 7 + 6), min(vis.shape[0], ly1)), (15, 20, 35), -1)
                cv2.putText(vis, label, (x0 + 3, min(vis.shape[0] - 3, ly0 + 12)), cv2.FONT_HERSHEY_SIMPLEX, 0.40, color, 1, cv2.LINE_AA)

        if layout is None:
            cv2.putText(vis, "Waiting for Brawl Stars draft screen...", (18, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (0, 200, 255), 2, cv2.LINE_AA)
        else:
            draw_labeled(layout["map_banner"], (255, 190, 60), "MAP")
            draw_labeled(layout["turn_banner"], (200, 200, 200), "TURN")

            b_sc, r_sc = self._last_coin_scores
            draw_labeled(layout["blue_coin"], (255, 220, 80) if self.blue_picks_first is True else (90, 110, 140), f"CB {b_sc:.2f}")
            draw_labeled(layout["red_coin"], (80, 130, 255) if self.blue_picks_first is False else (90, 110, 140), f"CR {r_sc:.2f}")

            for i, box in enumerate(layout["blue_names"]):
                nm = self.blue_names[i]
                is_me = (self.my_blue_row == i)
                lbl = f"{'ME: ' if is_me else ''}{nm}" if nm else ""
                draw_labeled(box, (90, 255, 160) if is_me else (150, 185, 230), lbl)

            for i, box in enumerate(layout["blue_picks"]):
                info = debug_info.get("blue_picks", [None] * 3)[i]
                if not info:
                    draw_labeled(box, (255, 170, 50), f"B{i+1}: empty")
                elif info[0] == "prepick":
                    draw_labeled(box, (140, 210, 255), f"B{i+1}: prepick")
                elif info[0] == "low":
                    draw_labeled(box, (160, 160, 160), f"B{i+1}: ? {self._brawler_name(info[1])} ({info[2]:.2f})")
                else:
                    draw_labeled(box, (255, 170, 50), f"B{i+1}: {self._brawler_name(info[1])} ({info[2]:.2f})")

            for i, box in enumerate(layout["red_picks"]):
                info = debug_info.get("red_picks", [None] * 3)[i]
                if not info:
                    draw_labeled(box, (80, 95, 255), f"R{i+1}: empty")
                elif info[0] == "hover":
                    draw_labeled(box, (140, 180, 255), f"R{i+1}: hover")
                elif info[0] == "low":
                    draw_labeled(box, (160, 160, 160), f"R{i+1}: ? {self._brawler_name(info[1])} ({info[2]:.2f})")
                else:
                    draw_labeled(box, (80, 95, 255), f"R{i+1}: {self._brawler_name(info[1])} ({info[2]:.2f})")

            for i, box in enumerate(layout["blue_bans"]):
                info = debug_info.get("blue_bans", [None] * 3)[i]
                if not info:
                    draw_labeled(box, (235, 110, 245), "")
                elif info[0] == "low":
                    draw_labeled(box, (160, 160, 160), f"? {self._brawler_name(info[1])} {info[2]:.2f}")
                else:
                    draw_labeled(box, (235, 110, 245), f"{self._brawler_name(info[1])} {info[2]:.2f}")

            for i, box in enumerate(layout["red_bans"]):
                info = debug_info.get("red_bans", [None] * 3)[i]
                if not info:
                    draw_labeled(box, (40, 215, 255), "")
                elif info[0] == "low":
                    draw_labeled(box, (160, 160, 160), f"? {self._brawler_name(info[1])} {info[2]:.2f}")
                else:
                    draw_labeled(box, (40, 215, 255), f"{self._brawler_name(info[1])} {info[2]:.2f}")

            st = self.get_state()
            me_txt = f"ME=B{st['myBlueRow'] + 1}" if st["myBlueRow"] is not None else f"ME=?({st['myPlayerName'] or 'no-id'})"
            mode_tag = "NN" if (self.matcher.use_neural_picks and self.matcher.use_neural_bans) else "FB"
            footer = f"[{mode_tag}] {st.get('mapName') or '?'} | {st.get('mode') or '?'} | phase={st.get('phase') or '?'} | first={'BLUE' if st['bluePicksFirst'] else ('RED' if st['bluePicksFirst'] is False else '?')} | {me_txt} | {st['fps']}fps"
            vis = cv2.copyMakeBorder(vis, 0, 26, 0, 0, cv2.BORDER_CONSTANT, value=(12, 18, 34))
            cv2.putText(vis, footer, (10, vis.shape[0] - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (90, 240, 170), 1, cv2.LINE_AA)

        ok, enc = cv2.imencode(".jpg", vis, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
        if ok:
            with self._lock:
                self.last_debug_jpg = enc.tobytes()


# --------------------------------------------------------------------------------------
# HTTP-сервер состояния и живого превью (порт 8766)
# --------------------------------------------------------------------------------------

DEBUG_HTML = """<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<title>BS Draft Vision — Превью</title>
<style>
  body { margin:0; background:#0c1222; color:#f1f5ff; font-family:"Segoe UI",sans-serif; padding:14px; }
  .bar { display:flex; align-items:center; gap:12px; margin-bottom:10px; flex-wrap:wrap; }
  button { background:#2d8bff; color:#fff; border:0; border-radius:6px; padding:6px 12px; font-weight:700; cursor:pointer; }
  img { max-width:100%; border:1px solid #2c3e66; border-radius:8px; display:block; background:#060a14; }
  pre { background:#141d33; border:1px solid #2c3e66; border-radius:8px; padding:10px; font-size:12px; overflow:auto; }
</style>
</head>
<body>
  <div class="bar">
    <strong>BS Draft Vision (скрытый захват телефона)</strong>
    <button onclick="fetch('/reset',{method:'POST'})">Сбросить трекер</button>
    <span id="meta" style="color:#98a9cf;font-size:13px;">Загрузка...</span>
  </div>
  <img id="frame" src="/debug.jpg" alt="preview" />
  <pre id="json"></pre>
<script>
  async function tick() {
    document.getElementById('frame').src = '/debug.jpg?t=' + Date.now();
    try {
      const st = await (await fetch('/state', {cache:'no-store'})).json();
      const dev = st.window
        ? `телефон: ${st.window.title} (${st.window.width}x${st.window.height})`
        : (st.statusText || 'телефон не подключён');
      document.getElementById('meta').textContent =
        (st.inDraft ? '● В драфте' : '○ Ожидание драфта') + ' · ' + dev;
      document.getElementById('json').textContent = JSON.stringify(st, null, 2);
    } catch {}
  }
  tick();
  setInterval(tick, 350);
</script>
</body>
</html>
"""


def make_handler(engine):
    class VisionHandler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def _cors(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "*")

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors()
            self.end_headers()

        def do_POST(self):
            if self.path.startswith("/reset"):
                engine.reset()
                body = json.dumps({"ok": True}).encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path.startswith("/identity"):
                try:
                    length = int(self.headers.get("Content-Length", "0") or "0")
                    raw = self.rfile.read(min(length, 20000)).decode("utf-8", errors="replace") if length > 0 else "{}"
                    data = json.loads(raw)
                    engine.set_player_identity(data.get("playerTag", ""), data.get("playerName", ""), source="web")
                except Exception:
                    pass
                body = json.dumps({"ok": True, "myPlayerName": engine.my_player_name}, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(body)
                return

            self.send_response(404)
            self._cors()
            self.end_headers()

        def do_GET(self):
            if self.path.startswith("/state"):
                body = json.dumps(engine.get_state(), ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(body)
            elif self.path.startswith("/debug.jpg"):
                jpg = engine.get_debug_jpg()
                if not jpg:
                    self.send_response(204)
                    self._cors()
                    self.end_headers()
                    return
                self.send_response(200)
                self._cors()
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Type", "image/jpeg")
                self.send_header("Content-Length", str(len(jpg)))
                self.end_headers()
                self.wfile.write(jpg)
            elif self.path.startswith("/debug"):
                raw = DEBUG_HTML.encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(raw)
            else:
                self.send_response(200)
                self._cors()
                self.end_headers()
                self.wfile.write(b"BS Draft Vision running. Open /debug or /state")

    return VisionHandler


def capture_loop(engine, cfg):
    adb_path = ensure_adb_binary()
    adb_mode = str(cfg.get("adbMode") or "").strip().lower()
    serial_hint = os.environ.get("BS_ADB_SERIAL") or cfg.get("adbSerial", "")
    wifi_hint = os.environ.get("BS_ADB_CONNECT") or cfg.get("adbConnect", "")
    if adb_mode == "wifi":
        serial_hint = wifi_hint or serial_hint
    elif adb_mode == "usb":
        wifi_hint = ""
        if ":" in serial_hint:
            serial_hint = ""
    target_fps = max(1.0, min(12.0, float(cfg.get("fps", 6.0))))

    cap = AdbHeadlessCapture(adb_path, preferred_serial=serial_hint, wifi_connect=wifi_hint, mode=adb_mode)
    cap.start_background(target_fps=target_fps)

    last_seq = -1
    last_status_logged = ""
    last_warn_ts = 0.0

    try:
        while True:
            bgr, info, seq = cap.get_latest(last_seq)
            engine.status_text = cap.status_message
            if seq == last_seq:
                time.sleep(0.03)
                continue
            last_seq = seq

            if bgr is None:
                engine.window_info = info
                engine.in_draft = False
                engine._commit_state()
                now = time.time()
                if cap.status_message != last_status_logged or (now - last_warn_ts) > 10.0:
                    last_status_logged = cap.status_message
                    last_warn_ts = now
                    print(f"[vision] {cap.status_message}", flush=True)
                continue

            last_status_logged = ""
            engine.window_info = info
            try:
                engine.process_frame(bgr, one_shot=False)
            except Exception as e:
                print(f"[vision] Ошибка обработки кадра: {e}", flush=True)
    finally:
        cap.stop()


def main():
    parser = argparse.ArgumentParser(description="BS Draft Helper — Headless Phone Vision Module")
    parser.add_argument("--image", help="Проверить распознавание на одном файле-скриншоте и сохранить debug в logs/")
    parser.add_argument("--serial", help="Серийный номер устройства ADB (если подключено несколько телефонов)")
    parser.add_argument("--connect", help="Адрес Wi-Fi ADB, например 192.168.1.50:5555")
    parser.add_argument("--port", type=int, help="Порт HTTP-сервера (по умолчанию 8766)")
    args = parser.parse_args()

    cfg = load_vision_config()
    if args.serial:
        cfg["adbSerial"] = args.serial
    if args.connect:
        cfg["adbConnect"] = args.connect
    if args.port:
        cfg["port"] = args.port

    engine = DraftVisionEngine(cfg)

    if args.image:
        img = _imread_unicode(args.image)
        if img is None:
            print(f"Не удалось открыть изображение: {args.image}")
            sys.exit(1)
        st = engine.process_frame(img, one_shot=True)
        os.makedirs(LOGS_DIR, exist_ok=True)
        out_jpg = os.path.join(LOGS_DIR, "vision_test_debug.jpg")
        jpg = engine.get_debug_jpg()
        if jpg:
            with open(out_jpg, "wb") as f:
                f.write(jpg)
        print(json.dumps(st, ensure_ascii=False, indent=2))
        print(f"\nОтладочный кадр сохранён: {out_jpg}")
        return

    port = int(cfg.get("port", PORT))
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(engine))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"[vision] Сервер зрения запущен: http://127.0.0.1:{port}/state", flush=True)
    print(f"[vision] Живое превью рамок:    http://127.0.0.1:{port}/debug", flush=True)
    capture_loop(engine, cfg)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n[vision] Остановлено.")
