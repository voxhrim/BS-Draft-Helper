#!/usr/bin/env python3
"""BS Draft Helper — главное меню (лаунчер).

Запускает и останавливает модули программы (пикер, голосовое управление,
компьютерное зрение), устанавливает необходимые библиотеки, модель Vosk,
ONNX-модель и встроенный пакет scrcpy/ADB, обновляет мета-данные,
хранит настройки BS API.
"""

import importlib.util
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.request
import webbrowser
import zipfile

from version import VERSION

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))  # program/
BASE_DIR = os.path.dirname(SCRIPT_DIR)                   # корень проекта
REQUIREMENTS_PATH = os.path.join(SCRIPT_DIR, "requirements.txt")
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config.json")
TOKEN_HELP_IMG = os.path.join(BASE_DIR, "web", "token-help.png")
DEVELOPER_URL = "https://developer.brawlstars.com/"

VOICE_PACKAGES = ["vosk", "sounddevice", "numpy"]
VISION_PACKAGES = ["onnxruntime", "opencv-python", "Pillow", "numpy"]
ALL_PACKAGES = list(dict.fromkeys(VOICE_PACKAGES + VISION_PACKAGES))

PACKAGE_IMPORT_MAP = {
    "opencv-python": "cv2",
    "Pillow": "PIL",
}

VOICE_MODEL_URL = "https://alphacephei.com/vosk/models/vosk-model-small-ru-0.22.zip"
VOICE_MODEL_ENV = "BS_VOSK_MODEL"
DEFAULT_VOICE_MODEL_DIR = r"C:\vosk\model-ru"

VISION_MODEL_URL = "https://huggingface.co/onnxmodelzoo/mobilenetv2-12/resolve/main/mobilenetv2-12.onnx"
VISION_MODEL_PATH = os.path.join(BASE_DIR, "data", "models", "mobilenetv2-12.onnx")

SCRCPY_DIR = os.path.join(BASE_DIR, "data", "scrcpy")
SCRCPY_LATEST_API = "https://api.github.com/repos/Genymobile/scrcpy/releases/latest"
PLATFORM_TOOLS_WIN_URL = "https://dl.google.com/android/repository/platform-tools-latest-windows.zip"

PICKER_SCRIPT = "server.py"
VOICE_SCRIPT = "voice_vosk.py"
VISION_SCRIPT = "vision_scrcpy.py"
UPDATE_SCRIPT = "update_meta.py"
PICKER_URL = "http://127.0.0.1:8000/"
VISION_PREVIEW_URL = "http://127.0.0.1:8766/debug"


def _plain_python(exe):
    """pythonw.exe не отдаёт stdout/stdin дочерним процессам — берём обычный python.exe."""
    if os.name == "nt" and exe.lower().endswith("pythonw.exe"):
        candidate = exe[: -len("pythonw.exe")] + "python.exe"
        if os.path.exists(candidate):
            return candidate
    return exe


def resolve_python():
    """Интерпретатор для модулей — тот же, что запустил лаунчер."""
    return _plain_python(sys.executable)


def pip_available(exe=None):
    exe = exe or resolve_python()
    try:
        res = subprocess.run(
            [exe, "-m", "pip", "--version"],
            cwd=BASE_DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30,
        )
        return res.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


_PKG_OK = {}  # имя модуля -> импортируется ли он


def package_installed(name):
    """Пакет не просто найден на диске, а импортируется (битая установка = не готов)."""
    mod = PACKAGE_IMPORT_MAP.get(name, name.replace("-", "_"))
    if mod not in _PKG_OK:
        ok = False
        try:
            if importlib.util.find_spec(mod) is not None:
                importlib.import_module(mod)
                ok = True
        except Exception:  # noqa: BLE001
            ok = False
        _PKG_OK[mod] = ok
        importlib.invalidate_caches()
    return _PKG_OK[mod]


def _clear_package_cache():
    _PKG_OK.clear()


def missing_packages(packages=None):
    return [p for p in (packages or ALL_PACKAGES) if not package_installed(p)]


def voice_model_dir():
    env = os.environ.get(VOICE_MODEL_ENV)
    if env:
        return env
    if os.name == "nt":
        return DEFAULT_VOICE_MODEL_DIR
    return os.path.join(os.path.expanduser("~"), ".local", "share", "bs-draft-helper", "vosk-model-ru")


def model_ready(path):
    """Папка модели Vosk считается готовой, если в ней есть распакованные am/ и conf/."""
    return os.path.isdir(os.path.join(path, "am")) and os.path.isdir(os.path.join(path, "conf"))


def vision_model_ready(path=VISION_MODEL_PATH):
    return os.path.isfile(path) and os.path.getsize(path) > 1_000_000


def adb_ready(scrcpy_dir=SCRCPY_DIR):
    if os.name == "nt":
        return os.path.isfile(os.path.join(scrcpy_dir, "adb.exe")) or bool(shutil.which("adb"))
    return os.path.isfile(os.path.join(scrcpy_dir, "adb")) or bool(shutil.which("adb"))


def run_streaming(cmd, cwd, on_line, env=None):
    """Запускает команду и построчно отдаёт вывод в on_line; возвращает код возврата."""
    full_env = os.environ.copy()
    full_env["PYTHONUNBUFFERED"] = "1"
    full_env["PYTHONIOENCODING"] = "utf-8"
    if env:
        full_env.update(env)
    flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
    proc = subprocess.Popen(
        cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        stdin=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
        bufsize=1, env=full_env, creationflags=flags,
    )
    assert proc.stdout is not None
    for line in proc.stdout:
        on_line(line.rstrip())
    return proc.wait()


def pip_install_packages(on_line):
    """Ставит только недостающие библиотеки (уже установленные не скачивает заново)."""
    missing = missing_packages(ALL_PACKAGES)
    if not missing:
        msg = "Библиотеки уже установлены: " + ", ".join(ALL_PACKAGES) + " — пропускаю."
        on_line(msg)
        return True, msg
    exe = resolve_python()
    if not pip_available(exe):
        msg = "pip недоступен. Установи Python с python.org (с галочкой «Add python.exe to PATH»)."
        return False, msg
    on_line("Не хватает: " + ", ".join(missing))
    cmd = [exe, "-m", "pip", "install", "--disable-pip-version-check", *missing]
    on_line("> " + " ".join(cmd))
    try:
        code = run_streaming(cmd, BASE_DIR, on_line)
    except OSError as e:
        return False, f"Не удалось запустить pip: {e}"
    _clear_package_cache()
    if code != 0:
        return False, f"pip завершился с кодом {code}. Смотри лог выше."
    missing = missing_packages(ALL_PACKAGES)
    if missing:
        return False, "pip отработал, но пакеты не импортируются: " + ", ".join(missing)
    return True, "Библиотеки установлены: " + ", ".join(ALL_PACKAGES) + "."


def _download_with_progress(url, dst_path, on_line, label):
    req = urllib.request.Request(url, headers={"User-Agent": "BS-Draft-Helper-Launcher/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp, open(dst_path, "wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        last_pct = -20
        while True:
            chunk = resp.read(256 * 1024)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if total:
                pct = done * 100 // total
                if pct >= last_pct + 20:
                    last_pct = pct
                    on_line(f" … {label}: {pct}% ({done // (1024 * 1024)} из {total // (1024 * 1024)} МБ)")


def download_voice_model(on_line, target_dir=None):
    """Скачивает и распаковывает vosk-model-small-ru-0.22. Возвращает (path|None, message)."""
    target = target_dir or voice_model_dir()
    if model_ready(target):
        return target, f"Модель Vosk уже на месте: {target}"

    parent = os.path.dirname(os.path.abspath(target)) or "."
    try:
        os.makedirs(parent, exist_ok=True)
    except OSError as e:
        return None, f"Не удалось создать папку {parent}: {e}"

    tmp_root = tempfile.mkdtemp(prefix="bs_voice_model_")
    zip_path = os.path.join(tmp_root, "model.zip")
    try:
        on_line(f"Скачиваю модель Vosk: {VOICE_MODEL_URL}")
        _download_with_progress(VOICE_MODEL_URL, zip_path, on_line, "Vosk")
        on_line("Распаковываю модель…")
        extract_dir = os.path.join(tmp_root, "x")
        with zipfile.ZipFile(zip_path) as zf:
            zf.extractall(extract_dir)
        entries = [os.path.join(extract_dir, n) for n in os.listdir(extract_dir)]
        src = next((e for e in entries if os.path.isdir(e)), extract_dir)
        if os.path.isdir(target):
            shutil.rmtree(target)
        shutil.move(src, target)
        if not model_ready(target):
            return None, f"Модель распакована в {target}, но папки am/conf не найдены."
        return target, f"Модель Vosk установлена: {target}"
    except (OSError, zipfile.BadZipFile, ValueError) as e:
        return None, f"Не удалось установить модель Vosk: {e}"
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)


def download_vision_model(on_line, target_path=VISION_MODEL_PATH):
    """Скачивает лёгкую ONNX-модель MobileNetV2 (~14 МБ) для распознавания бравлеров."""
    if vision_model_ready(target_path):
        return target_path, f"ONNX-модель зрения уже на месте: {target_path}"

    parent = os.path.dirname(os.path.abspath(target_path))
    tmp_path = target_path + ".part"
    try:
        os.makedirs(parent, exist_ok=True)
        on_line(f"Скачиваю ONNX-модель зрения: {VISION_MODEL_URL}")
        _download_with_progress(VISION_MODEL_URL, tmp_path, on_line, "ONNX")
        os.replace(tmp_path, target_path)
        if not vision_model_ready(target_path):
            return None, "Файл ONNX-модели скачан не полностью."
        return target_path, f"ONNX-модель зрения установлена: {target_path}"
    except OSError as e:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        return None, f"Не удалось скачать ONNX-модель зрения: {e}"


def _resolve_scrcpy_zip_url():
    try:
        req = urllib.request.Request(
            SCRCPY_LATEST_API,
            headers={"User-Agent": "BS-Draft-Helper-Launcher/1.0", "Accept": "application/vnd.github+json"},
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


def download_scrcpy_bundle(on_line, target_dir=SCRCPY_DIR):
    """Скачивает встроенный пакет scrcpy + adb в data/scrcpy/ (Windows)."""
    if adb_ready(target_dir):
        return target_dir, f"Встроенный scrcpy/ADB уже готов: {target_dir}"
    if os.name != "nt":
        return None, "На Linux/macOS установи системный пакет adb (например: sudo apt install adb)."

    parent = os.path.dirname(os.path.abspath(target_dir))
    os.makedirs(parent, exist_ok=True)
    tmp_root = tempfile.mkdtemp(prefix="bs_scrcpy_")
    zip_path = os.path.join(tmp_root, "bundle.zip")

    urls = []
    scrcpy_url = _resolve_scrcpy_zip_url()
    if scrcpy_url:
        urls.append(("scrcpy", scrcpy_url))
    urls.append(("platform-tools", PLATFORM_TOOLS_WIN_URL))

    last_err = None
    try:
        for label, url in urls:
            try:
                on_line(f"Скачиваю {label} (встроенный ADB/scrcpy): {url}")
                _download_with_progress(url, zip_path, on_line, label)
                on_line(f"Распаковываю {label} в {target_dir}…")
                extract_dir = os.path.join(tmp_root, "x")
                if os.path.isdir(extract_dir):
                    shutil.rmtree(extract_dir)
                with zipfile.ZipFile(zip_path) as zf:
                    zf.extractall(extract_dir)
                entries = [os.path.join(extract_dir, n) for n in os.listdir(extract_dir)]
                src = next((e for e in entries if os.path.isdir(e)), extract_dir)
                if os.path.isdir(target_dir):
                    shutil.rmtree(target_dir)
                shutil.move(src, target_dir)
                if os.path.isfile(os.path.join(target_dir, "adb.exe")):
                    return target_dir, f"Встроенный scrcpy/ADB установлен: {target_dir}"
            except Exception as e:  # noqa: BLE001
                last_err = e
                on_line(f" Не удалось скачать {label}: {e}")
        return None, f"Не удалось установить scrcpy/ADB: {last_err}"
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)


# ---------- настройки BS API (data/config.json) ----------
def load_config():
    default = {"apiToken": "", "playerTag": "", "allowedIp": "", "settings": {}}
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
            if isinstance(data, dict):
                merged = dict(default)
                merged.update(data)
                if not isinstance(merged.get("settings"), dict):
                    merged["settings"] = {}
                return merged
        except (OSError, json.JSONDecodeError):
            pass
    return default


def clean_token(raw):
    token = str(raw or "").strip().strip('"').strip("'")
    if token.lower().startswith("bearer "):
        token = token[7:]
    return re.sub(r"\s+", "", token)


def normalize_tag(raw_tag):
    tag = str(raw_tag or "").strip().upper().lstrip("#")
    if not tag:
        return ""
    if not re.fullmatch(r"[0-9A-Z]+", tag):
        return None
    return f"#{tag}"


def _write_config(cfg):
    os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    try:
        os.chmod(CONFIG_PATH, 0o600)  # токен не должен быть доступен другим пользователям ПК
    except OSError:
        pass


def save_api_settings(raw_tag, raw_token):
    """Сохраняет тег игрока и (если введён) API-токен в data/config.json. Возвращает (ok, message)."""
    tag = normalize_tag(raw_tag)
    if tag is None:
        return False, "Тег игрока — только латинские буквы и цифры."
    cfg = load_config()
    cfg["playerTag"] = tag
    new_token = clean_token(raw_token)
    if new_token and "•" not in new_token and "ВСТАВЬТЕ_СЮДА" not in new_token:
        cfg["apiToken"] = new_token
    try:
        _write_config(cfg)
    except OSError as e:
        return False, f"Не удалось сохранить настройки: {e}"
    has_token = bool(clean_token(cfg.get("apiToken", "")))
    parts = ["Тег сохранён: " + (tag or "не задан")]
    parts.append("токен сохранён" if has_token else "токен не задан")
    return True, "Настройки BS API сохранены (" + ", ".join(parts) + "). Перезапусти пикер, если он открыт."


class ModuleProcess:
    """Один дочерний процесс модуля с построчным логом."""

    def __init__(self, module_id, script, post_event, env_extra=None):
        self.module_id = module_id
        self.script = script
        self.post_event = post_event
        self.env_extra = env_extra or {}
        self.proc = None
        self._lock = threading.Lock()

    @property
    def running(self):
        return self.proc is not None and self.proc.poll() is None

    def start(self):
        exe = resolve_python()
        env = os.environ.copy()
        env["PYTHONUNBUFFERED"] = "1"
        env["PYTHONIOENCODING"] = "utf-8"
        env.update(self.env_extra)
        flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        self.proc = subprocess.Popen(
            [exe, "-u", os.path.join(SCRIPT_DIR, self.script)],
            cwd=BASE_DIR, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            stdin=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
            bufsize=1, env=env, creationflags=flags,
        )
        threading.Thread(target=self._pump, args=(self.proc,), daemon=True).start()

    def _pump(self, proc):
        assert proc.stdout is not None
        for line in proc.stdout:
            self.post_event(("log", f"[{self.module_id}] {line.rstrip()}"))
        code = proc.wait()
        self.post_event(("exit", self.module_id, code, proc))

    def stop(self):
        with self._lock:
            proc = self.proc
        if proc is not None and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()


def _token_help_dialog_class(tk, messagebox):
    """Окно «Создать токен»: пошаговая инструкция, скриншот формы и поле для ключа."""
    import threading

    class TokenHelpDialog(tk.Toplevel):
        STEPS = (
            "1. Открой сайт developer.brawlstars.com и войди через Supercell ID.\n\n"
            "2. В разделе API Keys нажми «Create Key».\n\n"
            "3. Заполни KEY NAME (например, BS Draft Helper) и DESCRIPTION.\n\n"
            "4. В ALLOWED IP ADDRESSES нажми «+ ADD IP ADDRESS» и добавь свой IP "
            "(кнопка «Мой IP» ниже покажет его). Если IP не указать, ключ будет "
            "действовать только 24 часа.\n\n"
            "5. Нажми «Create Key» и скопируй ключ — он показывается один раз.\n\n"
            "6. Вставь ключ в поле ниже и нажми «ОК»: он сохранится в data/config.json "
            "и сразу появится в поле программы."
        )

        def __init__(self, app):
            super().__init__(app)
            self.app = app
            self.title("Создать API-токен")
            self.configure(bg=app.C["bg"])
            self.resizable(True, True)
            self.minsize(860, 560)
            self.transient(app)
            self.protocol("WM_DELETE_WINDOW", self.destroy)

            pad = tk.Frame(self, bg=app.C["bg"])
            pad.pack(fill="both", expand=True, padx=18, pady=14)

            tk.Label(pad, text="Как создать API-ключ Brawl Stars", bg=app.C["bg"], fg=app.C["text"],
                     font=(app.FONT, 16, "bold"), anchor="w").pack(fill="x")
            tk.Label(pad, text="Ключ бесплатный и выдаётся на developer.brawlstars.com за пару минут.",
                     bg=app.C["bg"], fg=app.C["muted"], font=(app.FONT, 10), anchor="w").pack(fill="x", pady=(2, 10))

            # Инструкция и скриншот прокручиваются, а поле ключа и кнопки всегда видны.
            mid_wrap = tk.Frame(pad, bg=app.C["bg"])
            mid_wrap.pack(fill="both", expand=True)
            mid_canvas = tk.Canvas(mid_wrap, bg=app.C["bg"], highlightthickness=0)
            mid_scroll = tk.Scrollbar(mid_wrap, orient="vertical", command=mid_canvas.yview,
                                      bg=app.C["panel2"], troughcolor=app.C["panel"],
                                      activebackground=app.C["border"], highlightthickness=0, bd=0, width=12)
            mid_canvas.configure(yscrollcommand=mid_scroll.set)
            mid_scroll.pack(side="right", fill="y")
            mid_canvas.pack(side="left", fill="both", expand=True)
            mid = tk.Frame(mid_canvas, bg=app.C["bg"])
            mid_win = mid_canvas.create_window((0, 0), window=mid, anchor="nw")

            def _sync_scroll(_event=None):
                mid_canvas.configure(scrollregion=mid_canvas.bbox("all"))
                mid_canvas.itemconfigure(mid_win, width=mid_canvas.winfo_width())

            mid.bind("<Configure>", _sync_scroll)
            mid_canvas.bind("<Configure>", _sync_scroll)

            top = tk.Frame(mid, bg=app.C["bg"])
            top.pack(fill="x")
            steps_box = tk.Frame(top, bg=app.C["panel"], highlightbackground=app.C["border"], highlightthickness=1)
            steps_box.pack(side="left", fill="both", expand=True, padx=(0, 12))
            tk.Label(steps_box, text=self.STEPS, bg=app.C["panel"], fg=app.C["text"],
                     font=(app.FONT, 10), justify="left", anchor="nw", wraplength=340).pack(
                fill="both", expand=True, padx=14, pady=12)

            img_box = tk.Frame(top, bg=app.C["panel"], highlightbackground=app.C["border"], highlightthickness=1)
            img_box.pack(side="left", fill="y")
            self._img = None
            try:
                self._img = tk.PhotoImage(file=TOKEN_HELP_IMG)
                tk.Label(img_box, image=self._img, bg=app.C["panel"]).pack(padx=10, pady=10)
            except Exception:  # noqa: BLE001
                tk.Label(img_box, text="Скриншот формы: docs/developer-portal.png",
                         bg=app.C["panel"], fg=app.C["muted"], font=(app.FONT, 9)).pack(padx=20, pady=20)
            tk.Label(img_box, text="Так выглядит форма Create Key", bg=app.C["panel"], fg=app.C["muted"],
                     font=(app.FONT, 9)).pack(pady=(0, 8))

            ip_row = tk.Frame(mid, bg=app.C["bg"])
            ip_row.pack(fill="x", pady=(12, 0))
            app._button(ip_row, "Открыть developer.brawlstars.com",
                        lambda: webbrowser.open(DEVELOPER_URL), "chip").pack(side="left")
            ip_btn = app._button(ip_row, "Мой IP", self._fetch_ip, "chip")
            ip_btn.pack(side="left", padx=(8, 0))
            self.ip_label = tk.Label(ip_row, text="IP не запрошен", bg=app.C["bg"], fg=app.C["muted"],
                                     font=(app.FONT, 9), anchor="w")
            self.ip_label.pack(side="left", padx=(10, 0))

            def _scroll_wheel(event):
                if getattr(event, "num", None) == 4:
                    mid_canvas.yview_scroll(-3, "units")
                elif getattr(event, "num", None) == 5:
                    mid_canvas.yview_scroll(3, "units")
                else:
                    d = getattr(event, "delta", 0)
                    if d:
                        mid_canvas.yview_scroll(-3 if d > 0 else 3, "units")
                return "break"

            def _bind_wheel(widget):
                for seq in ("<MouseWheel>", "<Button-4>", "<Button-5>"):
                    widget.bind(seq, _scroll_wheel, add="+")
                for child in widget.winfo_children():
                    _bind_wheel(child)

            _bind_wheel(mid)

            key_row = tk.Frame(pad, bg=app.C["bg"])
            key_row.pack(fill="x", pady=(12, 0))
            tk.Label(key_row, text="Ключ API:", bg=app.C["bg"], fg=app.C["text"],
                     font=(app.FONT, 10, "bold")).pack(side="left", padx=(0, 8))
            self.key_entry = app._entry(key_row, width=54, show="•")
            self.key_entry.pack(side="left", fill="x", expand=True)
            self.key_entry.focus_set()

            btns = tk.Frame(pad, bg=app.C["bg"])
            btns.pack(fill="x", pady=(12, 0))
            app._button(btns, "ОК", self._on_ok, "primary").pack(side="right")
            app._button(btns, "Отмена", self.destroy, "chip").pack(side="right", padx=(0, 8))
            tk.Label(btns, text="Ключ хранится только на этом ПК в data/config.json",
                     bg=app.C["bg"], fg=app.C["muted"], font=(app.FONT, 9)).pack(side="left")

            self.bind("<Return>", lambda _e: self._on_ok())
            self.bind("<Escape>", lambda _e: self.destroy())
            self.update_idletasks()
            sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
            w = min(880, max(560, sw - 48), max(320, sw - 16))
            h = min(700, max(520, sh - 96), max(320, sh - 48))
            self.minsize(min(680, w), min(460, h))
            x = app.winfo_rootx() + max(0, (app.winfo_width() - w) // 2)
            y = app.winfo_rooty() + max(0, (app.winfo_height() - h) // 2)
            x = max(8, min(x, sw - w - 8))
            y = max(8, min(y, sh - h - 56))
            self.geometry(f"{w}x{h}+{x}+{y}")
            self.grab_set()

        def _fetch_ip(self):
            self.ip_label.configure(text="Запрашиваю IP…")
            result = {}

            def work():
                ip = ""
                try:
                    with urllib.request.urlopen("https://api.ipify.org", timeout=8) as r:
                        ip = r.read(64).decode("ascii", "ignore").strip()
                except Exception:  # noqa: BLE001
                    ip = ""
                result["ip"] = ip

            threading.Thread(target=work, daemon=True).start()

            # Опрос из главного потока: обращаться к Tk из рабочего потока небезопасно.
            def poll():
                if not self.winfo_exists():
                    return
                if "ip" in result:
                    self._show_ip(result["ip"])
                else:
                    self.after(100, poll)

            self.after(100, poll)

        def _show_ip(self, ip):
            if not self.winfo_exists():
                return
            if not ip:
                self.ip_label.configure(text="Не удалось узнать IP — проверь интернет")
                return
            self.ip_label.configure(text=f"Твой IP: {ip} (скопирован)")
            try:
                self.clipboard_clear()
                self.clipboard_append(ip)
            except Exception:  # noqa: BLE001
                pass

        def _on_ok(self):
            token = clean_token(self.key_entry.get())
            if len(token) < 20:
                messagebox.showwarning("Создать токен", "Вставь ключ API, полученный на developer.brawlstars.com.", parent=self)
                return
            ok, msg = save_api_settings(self.app.tag_entry.get(), token)
            if not ok:
                messagebox.showwarning("Создать токен", msg, parent=self)
                return
            self.app._apply_saved_token(msg)
            self.destroy()

    return TokenHelpDialog


def build_launcher_class(tk, messagebox):
    """Создаёт класс главного окна."""
    C = {
        "bg": "#0c1222", "panel": "#141d33", "panel2": "#1a2642", "border": "#2c3e66",
        "text": "#f1f5ff", "muted": "#98a9cf", "blue": "#2d8bff", "blue_active": "#1f6fe0",
        "red": "#e54355", "red_active": "#c22f40", "green": "#32d583", "orange": "#f59220",
        "logbg": "#0a1020", "logfg": "#cfe0ff",
    }
    FONT = "Segoe UI"

    class Launcher(tk.Tk):
        MODULES = [
            ("picker", "Пикер бравлеров", "Веб-интерфейс драфта в браузере · 127.0.0.1:8000", PICKER_SCRIPT, "Открыть", PICKER_URL),
            ("voice", "Голосовое управление", "Команды голосом, офлайн-распознавание Vosk · порт 8765", VOICE_SCRIPT, None, None),
            ("vision", "Компьютерное зрение (телефон)", "Скрытый захват экрана через встроенный scrcpy/ADB · порт 8766", VISION_SCRIPT, "Превью", VISION_PREVIEW_URL),
        ]

        def __init__(self):
            super().__init__()
            self.title(f"BS Draft Helper {VERSION} — главное меню")
            sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
            w = min(940, max(640, sw - 48))
            h = min(880, max(520, sh - 96))
            w = min(w, max(480, sw - 16))
            h = min(h, max(420, sh - 48))
            x = max(0, (sw - w) // 2)
            y = max(0, (sh - h) // 2)
            self.geometry(f"{w}x{h}+{x}+{y}")
            self.minsize(min(820, w), min(560, h))
            self.configure(bg=C["bg"])

            self.events = queue.Queue()
            self.processes = {}
            self.status_labels = {}
            self.action_btns = {}
            self.stopping = set()
            self.busy = False
            self.voice_model_path = voice_model_dir()
            self._build_ui()
            self.bind_all("<MouseWheel>", self._on_content_wheel, add="+")
            self.bind_all("<Button-4>", self._on_content_wheel, add="+")
            self.bind_all("<Button-5>", self._on_content_wheel, add="+")

            self.protocol("WM_DELETE_WINDOW", self.on_close)
            self.after(100, self._drain_events)
            self.after(250, self._refresh_statuses)
            self.log(f"Главное меню запущено (версия {VERSION}). Включай нужные модули или нажми «Установить зависимости».")

        # ---------- виджеты в стиле сайта ----------
        def _label(self, parent, text, size=11, bold=False, fg=None, bg=None, **kw):
            return tk.Label(parent, text=text, bg=bg or C["panel"], fg=fg or C["text"],
                            font=(FONT, size, "bold" if bold else "normal"), anchor="w", justify="left", **kw)

        def _button(self, parent, text, command, kind="chip", **kw):
            styles = {
                "primary": (C["blue"], "#ffffff", C["blue_active"]),
                "chip": (C["panel2"], C["text"], C["border"]),
                "danger": (C["red"], "#ffffff", C["red_active"]),
            }
            bg, fg, active = styles[kind]
            return tk.Button(parent, text=text, command=command, bg=bg, fg=fg,
                             activebackground=active, activeforeground=fg, relief="flat", bd=0,
                             highlightthickness=0, cursor="hand2", font=(FONT, 10, "bold"),
                             padx=14, pady=7, **kw)

        def _entry(self, parent, width=20, show=None):
            opts = {"show": show} if show else {}
            entry = tk.Entry(parent, width=width, bg=C["panel2"], fg=C["text"],
                             insertbackground=C["text"], relief="flat", highlightthickness=1,
                             highlightbackground=C["border"], highlightcolor=C["blue"],
                             font=(FONT, 11), **opts)
            self._enable_paste(entry)
            return entry

        def _paste_entry(self, entry):
            try:
                text = entry.clipboard_get()
            except tk.TclError:
                return "break"
            try:
                if entry.selection_present():
                    entry.delete("sel.first", "sel.last")
            except tk.TclError:
                pass
            if text:
                entry.insert("insert", text)
            entry.focus_set()
            return "break"

        def _select_all_entry(self, entry):
            entry.selection_range(0, "end")
            entry.icursor("end")
            entry.focus_set()
            return "break"

        def _enable_paste(self, entry):
            menu = tk.Menu(entry, tearoff=0)
            menu.add_command(label="Вставить", command=lambda: self._paste_entry(entry))
            menu.add_command(label="Копировать", command=lambda: entry.event_generate("<<Copy>>"))
            menu.add_command(label="Вырезать", command=lambda: entry.event_generate("<<Cut>>"))
            menu.add_separator()
            menu.add_command(label="Выделить всё", command=lambda: self._select_all_entry(entry))

            def show_menu(event):
                entry.focus_set()
                try:
                    menu.tk_popup(event.x_root, event.y_root)
                finally:
                    menu.grab_release()
                return "break"

            entry.bind("<Button-3>", show_menu)
            entry.bind("<<Paste>>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-v>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-V>", lambda _e: self._paste_entry(entry))
            # В русской раскладке Ctrl+V приходит как Ctrl+в (Cyrillic_ve).
            entry.bind("<Control-Cyrillic_ve>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-Cyrillic_VE>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-Shift-v>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-Shift-V>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-Shift-Cyrillic_ve>", lambda _e: self._paste_entry(entry))
            entry.bind("<Control-Shift-Cyrillic_VE>", lambda _e: self._paste_entry(entry))
            entry.bind("<Shift-Insert>", lambda _e: self._paste_entry(entry))

        def _on_content_wheel(self, event):
            canvas = getattr(self, "_content_canvas", None)
            if canvas is None:
                return
            widget = self.winfo_containing(event.x_root, event.y_root)
            inside = False
            while widget is not None:
                if widget is canvas:
                    inside = True
                    break
                widget = getattr(widget, "master", None)
            if not inside:
                return
            if getattr(event, "num", None) == 4:
                delta = -3
            elif getattr(event, "num", None) == 5:
                delta = 3
            else:
                d = getattr(event, "delta", 0)
                if not d:
                    return
                delta = -3 if d > 0 else 3
            canvas.yview_scroll(delta, "units")

        def _card(self, parent, title, expand=False):
            card = tk.Frame(parent, bg=C["panel"], highlightbackground=C["border"], highlightthickness=1)
            card.pack(fill="both" if expand else "x", expand=expand, padx=18, pady=(0, 12))
            head = tk.Frame(card, bg=C["panel"])
            head.pack(fill="x", padx=16, pady=(12, 6))
            tk.Label(head, text=title.upper(), bg=C["panel"], fg=C["muted"],
                     font=(FONT, 9, "bold")).pack(anchor="w")
            body = tk.Frame(card, bg=C["panel"])
            body.pack(fill="both" if expand else "x", expand=expand, padx=16, pady=(0, 14))
            return body

        # ---------- сборка окна ----------
        def _build_ui(self):
            header = tk.Frame(self, bg=C["panel"])
            header.pack(fill="x")
            inner = tk.Frame(header, bg=C["panel"])
            inner.pack(fill="x", padx=18, pady=(16, 14))
            row = tk.Frame(inner, bg=C["panel"])
            row.pack(fill="x")
            tk.Label(row, text="BS Draft Helper", bg=C["panel"], fg=C["text"],
                     font=(FONT, 20, "bold")).pack(side="left")
            tk.Label(row, text=f"v{VERSION}", bg=C["blue"], fg="#ffffff",
                     font=(FONT, 9, "bold"), padx=8, pady=2).pack(side="left", padx=(10, 0), pady=(6, 0))
            tk.Label(row, text="Подсказки пиков и банов Brawl Stars", bg=C["panel"], fg=C["muted"],
                     font=(FONT, 10)).pack(side="right", pady=(8, 0))
            tk.Frame(header, bg=C["border"], height=1).pack(fill="x")
            tk.Frame(self, bg=C["bg"], height=14).pack(fill="x")

            scroll_wrap = tk.Frame(self, bg=C["bg"])
            scroll_wrap.pack(fill="both", expand=True)
            self._content_canvas = tk.Canvas(scroll_wrap, bg=C["bg"], highlightthickness=0)
            content_scroll = tk.Scrollbar(scroll_wrap, orient="vertical", command=self._content_canvas.yview,
                                          bg=C["panel2"], troughcolor=C["panel"],
                                          activebackground=C["border"], highlightthickness=0, bd=0, width=12)
            self._content_canvas.configure(yscrollcommand=content_scroll.set)
            content_scroll.pack(side="right", fill="y")
            self._content_canvas.pack(side="left", fill="both", expand=True)
            content = tk.Frame(self._content_canvas, bg=C["bg"])
            content_win = self._content_canvas.create_window((0, 0), window=content, anchor="nw")

            def _sync_content_scroll(_event=None):
                self._content_canvas.configure(scrollregion=self._content_canvas.bbox("all"))
                self._content_canvas.itemconfigure(content_win, width=self._content_canvas.winfo_width())

            content.bind("<Configure>", _sync_content_scroll)
            self._content_canvas.bind("<Configure>", _sync_content_scroll)

            # --- модули ---
            body = self._card(content, "Модули")
            for i, (mid, title, desc, _script, extra_btn_text, extra_url) in enumerate(self.MODULES):
                if i:
                    tk.Frame(body, bg=C["border"], height=1).pack(fill="x", pady=8)
                rowf = tk.Frame(body, bg=C["panel"])
                rowf.pack(fill="x", pady=2)
                left = tk.Frame(rowf, bg=C["panel"])
                left.pack(side="left", fill="x", expand=True)
                tk.Label(left, text=title, bg=C["panel"], fg=C["text"],
                         font=(FONT, 12, "bold")).pack(anchor="w")
                tk.Label(left, text=desc, bg=C["panel"], fg=C["muted"],
                         font=(FONT, 9)).pack(anchor="w", pady=(2, 0))
                btns = tk.Frame(rowf, bg=C["panel"])
                btns.pack(side="right")
                if extra_btn_text and extra_url:
                    self._button(btns, extra_btn_text, lambda u=extra_url: self._open_url(u), "chip").pack(side="left", padx=(0, 8))
                btn = self._button(btns, "Запустить", lambda m=mid: self._on_toggle(m), "primary")
                btn.pack(side="left")
                self.action_btns[mid] = btn
                status = tk.Label(rowf, text="○ Остановлен", bg=C["panel"], fg=C["muted"],
                                  font=(FONT, 9, "bold"), anchor="e")
                status.pack(side="right", padx=(0, 12))
                self.status_labels[mid] = status

            # --- BS API ---
            body = self._card(content, "BS API и профиль")
            body.grid_columnconfigure(1, weight=1)
            cfg = load_config()
            has_token = bool(clean_token(cfg.get("apiToken", "")))

            self._label(body, "Тег игрока").grid(row=0, column=0, sticky="w", pady=5, padx=(0, 12))
            self.tag_entry = self._entry(body, width=18)
            self.tag_entry.grid(row=0, column=1, sticky="w", pady=5)
            self.tag_entry.insert(0, cfg.get("playerTag", "") or "")
            self._label(body, "свой тег из профиля Brawl Stars", size=9, fg=C["muted"]).grid(
                row=0, column=2, sticky="w", padx=(10, 0))

            self._label(body, "API токен").grid(row=1, column=0, sticky="w", pady=5, padx=(0, 12))
            token_row = tk.Frame(body, bg=C["panel"])
            token_row.grid(row=1, column=1, columnspan=2, sticky="we", pady=5)
            self.token_entry = self._entry(token_row, width=44, show="•")
            self.token_entry.pack(side="left", fill="x", expand=True)
            if has_token:
                self.token_entry.insert(0, clean_token(cfg.get("apiToken", "")))
            self._button(token_row, "Создать токен", self._on_create_token, "chip").pack(side="left", padx=(8, 0))

            self.token_hint = self._label(
                body,
                "Токен сохранён в data/config.json и подставлен в поле (скрыт •)." if has_token
                else "Токен не задан — нажми «Создать токен» или вставь ключ с developer.brawlstars.com.",
                size=9, fg=C["muted"])
            self.token_hint.grid(row=2, column=1, columnspan=2, sticky="w")

            r3 = tk.Frame(body, bg=C["panel"])
            r3.grid(row=3, column=0, columnspan=3, sticky="w", pady=(10, 0))
            self._button(r3, "Сохранить", self._on_save_settings, "primary").pack(side="left")
            self.save_label = tk.Label(r3, text="", bg=C["panel"], fg=C["muted"], font=(FONT, 9))
            self.save_label.pack(side="left", padx=(12, 0))

            # --- сервис ---
            body = self._card(content, "Сервис")
            row = tk.Frame(body, bg=C["panel"])
            row.pack(fill="x")
            self.install_btn = self._button(row, "Установить зависимости", self._on_install, "primary")
            self.install_btn.pack(side="left")
            self.update_btn = self._button(row, "Обновить мета-данные", self._on_update, "chip")
            self.update_btn.pack(side="left", padx=(10, 0))
            self._button(row, "Логи", self._open_logs, "chip").pack(side="left", padx=(10, 0))
            self.task_label = tk.Label(row, text="", bg=C["panel"], fg=C["orange"], font=(FONT, 10, "bold"))
            self.task_label.pack(side="left", padx=(14, 0))

            # --- журнал ---
            body = self._card(content, "Журнал", expand=True)
            self.log_text = tk.Text(body, height=8, bg=C["logbg"], fg=C["logfg"],
                                    insertbackground=C["logfg"], relief="flat", bd=0,
                                    highlightthickness=1, highlightbackground=C["border"],
                                    font=("Consolas", 10), wrap="word", state="disabled")
            scroll = tk.Scrollbar(body, command=self.log_text.yview, bg=C["panel2"],
                                  troughcolor=C["panel"], activebackground=C["border"],
                                  highlightthickness=0, bd=0, width=12)
            self.log_text.configure(yscrollcommand=scroll.set)
            scroll.pack(side="right", fill="y")
            self.log_text.pack(side="left", fill="both", expand=True)

            # --- подвал ---
            footer = tk.Frame(self, bg=C["bg"])
            footer.pack(fill="x", padx=18, pady=(0, 10))
            tk.Label(footer, text=f"Python: {resolve_python()}", bg=C["bg"], fg=C["muted"],
                     font=(FONT, 9)).pack(side="left")
            tk.Label(footer, text=f"BS Draft Helper v{VERSION}", bg=C["bg"], fg=C["muted"],
                     font=(FONT, 9)).pack(side="right")

        # ---------- журнал ----------
        def log(self, text):
            self.log_text.configure(state="normal")
            self.log_text.insert("end", text + "\n")
            self.log_text.see("end")
            self.log_text.configure(state="disabled")

        def _push(self, event):
            self.events.put(event)

        def _drain_events(self):
            try:
                while True:
                    ev = self.events.get_nowait()
                    kind = ev[0]
                    if kind == "log":
                        self.log(ev[1])
                    elif kind == "exit":
                        _, mid, code, proc = ev
                        current = self.processes.get(mid)
                        if current is None or current.proc is proc:
                            self.processes.pop(mid, None)
                            self.stopping.discard(mid)
                        self.log(f"[{mid}] процесс завершился (код {code}).")
                        self._refresh_statuses()
                    elif kind == "task_done":
                        _, text, ok = ev
                        self.task_label.configure(text=text, fg=C["green"] if ok else C["red"])
                        self._set_busy(False)
                        self._refresh_statuses()
            except queue.Empty:
                pass
            self.after(100, self._drain_events)

        # ---------- модули ----------
        def _module_state(self, mid):
            proc = self.processes.get(mid)
            if mid == "picker":
                return ("running", "● Работает") if proc and proc.running else ("idle", "○ Остановлен")
            if mid == "voice":
                if missing_packages(VOICE_PACKAGES):
                    return ("warn", "● Нужны библиотеки — установи зависимости")
                if not model_ready(self.voice_model_path):
                    return ("warn", "● Нужна модель Vosk — установи зависимости")
                return ("running", "● Работает") if proc and proc.running else ("idle", "○ Остановлен")
            if mid == "vision":
                if missing_packages(VISION_PACKAGES):
                    return ("warn", "● Нужны библиотеки — установи зависимости")
                if not vision_model_ready():
                    return ("warn", "● Нужна ONNX-модель — установи зависимости")
                if not adb_ready():
                    return ("warn", "● Нужен встроенный scrcpy/ADB — установи зависимости")
                return ("running", "● Работает") if proc and proc.running else ("idle", "○ Остановлен")
            return ("idle", "○ Остановлен")

        def _refresh_statuses(self):
            colors = {"running": C["green"], "warn": C["orange"], "idle": C["muted"]}
            for mid, _title, _desc, _script, _extra_txt, _extra_url in self.MODULES:
                state, text = self._module_state(mid)
                self.status_labels[mid].configure(text=text, fg=colors[state])
                btn = self.action_btns[mid]
                if state == "running":
                    btn.configure(text="Остановить", bg=C["red"], activebackground=C["red_active"])
                else:
                    btn.configure(text="Запустить", bg=C["blue"], activebackground=C["blue_active"])

        def _on_toggle(self, mid):
            proc = self.processes.get(mid)
            if proc and proc.running:
                self._stop_module(mid)
            else:
                self._start_module(mid)

        def _start_module(self, mid):
            if mid in self.stopping:
                return
            proc = self.processes.get(mid)
            if proc and proc.running:
                self._refresh_statuses()
                return
            if mid == "voice":
                missing = missing_packages(VOICE_PACKAGES)
                if missing:
                    messagebox.showwarning(
                        "Не хватает библиотек",
                        "Для голосового модуля не установлены: " + ", ".join(missing) + ".\n"
                        "Нажми «Установить зависимости».",
                    )
                    return
                if not model_ready(self.voice_model_path):
                    messagebox.showwarning(
                        "Нет модели Vosk",
                        f"Модель не найдена в {self.voice_model_path}.\n"
                        "Нажми «Установить зависимости» — она скачается автоматически.",
                    )
                    return
            elif mid == "vision":
                missing = missing_packages(VISION_PACKAGES)
                if missing:
                    messagebox.showwarning(
                        "Не хватает библиотек",
                        "Для модуля зрения не установлены: " + ", ".join(missing) + ".\n"
                        "Нажми «Установить зависимости».",
                    )
                    return

            script = dict((m[0], m[3]) for m in self.MODULES)[mid]
            env_extra = {"BS_VOSK_MODEL": self.voice_model_path} if mid == "voice" else None
            module = ModuleProcess(mid, script, self._push, env_extra=env_extra)
            self.processes[mid] = module
            try:
                module.start()
            except OSError as e:
                self.processes.pop(mid, None)
                self.log(f"[{mid}] не удалось запустить: {e}")
                messagebox.showerror("Ошибка запуска", f"Не удалось запустить {script}: {e}")
                return
            self.log(f"Запущен модуль {mid} ({script}).")
            self._refresh_statuses()
            if mid == "picker":
                self.after(1200, self._open_picker_if_running)

        def _stop_module(self, mid):
            module = self.processes.get(mid)
            if not module or not module.running:
                self.processes.pop(mid, None)
                self._refresh_statuses()
                return
            self.stopping.add(mid)
            self.log(f"Останавливаю {mid}…")
            self._refresh_statuses()
            threading.Thread(target=self._stop_worker, args=(mid, module), daemon=True).start()

        def _stop_worker(self, mid, module):
            module.stop()

        def _open_picker_if_running(self):
            proc = self.processes.get("picker")
            if proc and proc.running:
                self._open_url(PICKER_URL)

        def _open_url(self, url):
            try:
                webbrowser.open(url)
            except Exception as e:  # noqa: BLE001
                self.log(f"Не удалось открыть браузер: {e}")

        def _open_logs(self):
            logs_dir = os.path.join(BASE_DIR, "logs")
            try:
                os.makedirs(logs_dir, exist_ok=True)
                if os.name == "nt":
                    os.startfile(logs_dir)  # type: ignore[attr-defined]
                elif sys.platform == "darwin":
                    subprocess.Popen(["open", logs_dir])
                else:
                    subprocess.Popen(["xdg-open", logs_dir])
            except Exception as e:  # noqa: BLE001
                self.log(f"Не удалось открыть папку логов: {e}")
                messagebox.showinfo("Логи", logs_dir)

        # ---------- настройки BS API ----------
        def _apply_saved_token(self, msg=""):
            cfg = load_config()
            token = clean_token(cfg.get("apiToken", ""))
            self.token_entry.delete(0, "end")
            if token and "•" not in token and "ВСТАВЬТЕ_СЮДА" not in token:
                self.token_entry.insert(0, token)
                self.token_hint.configure(text="Токен сохранён в data/config.json и подставлен в поле (скрыт •).")
            else:
                self.token_hint.configure(text="Токен не задан — нажми «Создать токен» или вставь ключ с developer.brawlstars.com.")
            self.tag_entry.delete(0, "end")
            self.tag_entry.insert(0, cfg.get("playerTag", "") or "")
            if msg:
                self.save_label.configure(text=msg, fg=C["green"])
                self.log(msg)

        def _on_save_settings(self):
            ok, msg = save_api_settings(self.tag_entry.get(), self.token_entry.get())
            self.save_label.configure(text=msg, fg=C["green"] if ok else C["red"])
            self.log(msg)
            if ok:
                self._apply_saved_token()
            else:
                messagebox.showwarning("Настройки BS API", msg)

        def _on_create_token(self):
            TokenHelpDialog = _token_help_dialog_class(tk, messagebox)
            TokenHelpDialog(self)

        # ---------- долгие операции (установка/обновление) ----------
        def _set_busy(self, busy):
            self.busy = busy
            state = "disabled" if busy else "normal"
            self.install_btn.configure(state=state)
            self.update_btn.configure(state=state)

        def _on_install(self):
            if self.busy:
                return
            self._set_busy(True)
            self.task_label.configure(text="Установка зависимостей…", fg=C["orange"])
            threading.Thread(target=self._install_worker, daemon=True).start()

        def _install_worker(self):
            ok_all = True
            try:
                ok, msg = pip_install_packages(self._push_line)
                self._push(("log", " → " + msg))
                if not ok:
                    ok_all = False
                else:
                    path, msg2 = download_voice_model(self._push_line)
                    self._push(("log", f" → {msg2}"))
                    if path is None:
                        ok_all = False
                    else:
                        self.voice_model_path = path

                    vpath, msg3 = download_vision_model(self._push_line)
                    self._push(("log", f" → {msg3}"))
                    if vpath is None:
                        ok_all = False

                    spath, msg4 = download_scrcpy_bundle(self._push_line)
                    self._push(("log", f" → {msg4}"))
                    if spath is None:
                        ok_all = False
            except Exception as e:  # noqa: BLE001
                self._push(("log", f" → Ошибка установки: {e}"))
                ok_all = False
            self._push(("task_done", "Готово" if ok_all else "Установка не удалась", ok_all))

        def _on_update(self):
            if self.busy:
                return
            self._set_busy(True)
            self.task_label.configure(text="Обновляю мета-данные…", fg=C["orange"])
            threading.Thread(target=self._update_worker, daemon=True).start()

        def _update_worker(self):
            ok = False
            try:
                script = os.path.join(SCRIPT_DIR, UPDATE_SCRIPT)
                code = run_streaming([resolve_python(), "-u", script], BASE_DIR, self._push_line)
                ok = code == 0
            except OSError as e:
                self._push(("log", f" → Не удалось запустить обновление: {e}"))
            self._push(("task_done", "Мета-данные обновлены" if ok else "Обновление не удалось", ok))

        def _push_line(self, line):
            self._push(("log", " " + line))

        # ---------- закрытие ----------
        def on_close(self):
            running = [m for m in self.processes.values() if m.running]
            for m in running:
                m.stop()
            self.destroy()

    # Диалог TokenHelpDialog читает app.C/app.FONT; задаём их после создания класса,
    # т.к. в теле вложенного класса имя C=C разрешается не в локальную область функции.
    Launcher.C = C
    Launcher.FONT = FONT
    return Launcher


def run_launcher():
    try:
        import tkinter as tk
        from tkinter import messagebox
    except ImportError:
        print("tkinter недоступен — установи Python с официального сайта python.org (с Tcl/Tk).")
        return 1
    try:
        Launcher = build_launcher_class(tk, messagebox)
        app = Launcher()
        app.mainloop()
        return 0
    except Exception as e:  # noqa: BLE001
        try:
            messagebox.showerror("BS Draft Helper", f"Лаунчер упал при запуске:\n{e}")
        except Exception:  # noqa: BLE001
            pass
        print(f"Лаунчер упал при запуске: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(run_launcher())