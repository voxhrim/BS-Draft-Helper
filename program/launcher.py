#!/usr/bin/env python3
"""BS Draft Helper — главное меню (лаунчер).

Запускает и останавливает модули программы (пикер, голосовое управление,
компьютерное зрение), устанавливает необходимые библиотеки, модель Vosk,
ONNX-модель и встроенный пакет scrcpy/ADB, обновляет мета-данные,
хранит настройки BS API.
"""

import base64
import importlib.util
import io
import ipaddress
import json
import os
import queue
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import webbrowser
import zipfile

from version import VERSION

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))  # program/
BASE_DIR = os.path.dirname(SCRIPT_DIR)                   # корень проекта
REQUIREMENTS_PATH = os.path.join(SCRIPT_DIR, "requirements.txt")
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config.json")
VISION_CONFIG_PATH = os.path.join(BASE_DIR, "data", "vision_config.json")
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
BUNDLED_VOICE_MODEL_DIR = os.path.join(BASE_DIR, "data", "voice_model")

VISION_MODELS_DIR = os.path.join(BASE_DIR, "data", "models")
VISION_MODEL_FILES = ("bs_pick_cls.onnx", "bs_ban_cls.onnx")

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
    if model_ready(BUNDLED_VOICE_MODEL_DIR):
        return BUNDLED_VOICE_MODEL_DIR
    if os.name == "nt":
        return DEFAULT_VOICE_MODEL_DIR
    return os.path.join(os.path.expanduser("~"), ".local", "share", "bs-draft-helper", "vosk-model-ru")


def model_ready(path):
    """Папка модели Vosk считается готовой, если в ней есть распакованные am/ и conf/."""
    return os.path.isdir(os.path.join(path, "am")) and os.path.isdir(os.path.join(path, "conf"))


def vision_model_ready(models_dir=VISION_MODELS_DIR):
    return all(
        os.path.isfile(os.path.join(models_dir, name))
        and os.path.getsize(os.path.join(models_dir, name)) > 1_000_000
        for name in VISION_MODEL_FILES
    )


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


def download_vision_model(on_line, models_dir=VISION_MODELS_DIR):
    """Проверяет встроенные ONNX-классификаторы (они уже идут в сборке, скачивать нечего)."""
    if vision_model_ready(models_dir):
        return models_dir, f"ONNX-модели зрения уже на месте: {models_dir}"
    return None, (
        "Не найдены встроенные ONNX-модели bs_pick_cls.onnx / bs_ban_cls.onnx. "
        "Распакуйте portable-архив заново или обновите программу."
    )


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


# ---------- подключение телефона: USB / Wi-Fi ADB ----------
def normalize_adb_mode(value):
    mode = str(value or "").strip().lower()
    return "wifi" if mode in ("wifi", "wi-fi", "wireless", "tcp") else "usb"


def find_adb():
    local = os.path.join(SCRCPY_DIR, "adb.exe" if os.name == "nt" else "adb")
    if os.path.isfile(local):
        return local
    return shutil.which("adb")


def _run_adb(args, adb_path=None, timeout=20, env=None):
    adb = adb_path or find_adb()
    if not adb:
        return 127, "", "adb не найден"
    flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
    env_vars = None
    if env:
        env_vars = os.environ.copy()
        env_vars.update(env)
    try:
        res = subprocess.run(
            [adb, *args], cwd=BASE_DIR, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            stdin=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
            timeout=timeout, creationflags=flags, env=env_vars,
        )
        return res.returncode, res.stdout.strip(), ""
    except (OSError, subprocess.SubprocessError) as e:
        return 1, "", str(e)


def list_adb_devices(adb_path=None):
    code, out, err = _run_adb(["devices"], adb_path)
    if code != 0:
        return [], err or out or "adb devices завершился с ошибкой"
    devices = []
    for line in out.splitlines()[1:]:
        parts = line.split()
        if len(parts) >= 2:
            devices.append((parts[0], parts[1]))
    return devices, ""


def parse_wifi_address(raw, default_port=5555):
    text = str(raw or "").strip()
    if not text:
        return None
    if ":" not in text:
        text = f"{text}:{default_port}"
    host, _, port_text = text.rpartition(":")
    try:
        ipaddress.ip_address(host)
        port = int(port_text)
    except (ValueError, TypeError):
        return None
    if not 1 <= port <= 65535:
        return None
    return f"{host}:{port}"


def _is_lan_ipv4(ip):
    if ip.version != 4 or ip.is_loopback or ip.is_unspecified or ip.is_link_local:
        return False
    return bool(ip.is_private or ip in ipaddress.ip_network("100.64.0.0/10"))


def _extract_device_ip(output, lan_only=False):
    def acceptable(ip):
        if ip.version != 4 or ip.is_loopback or ip.is_unspecified:
            return False
        return not lan_only or _is_lan_ipv4(ip)

    lines = output.splitlines()
    for line in lines:
        parts = line.split()
        for i, part in enumerate(parts[:-1]):
            if part in ("src", "inet"):
                candidate = parts[i + 1].split("/")[0]
                try:
                    ip = ipaddress.ip_address(candidate)
                except ValueError:
                    continue
                if acceptable(ip):
                    return str(ip)
    for match in re.findall(r"(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?:/\d+)?", output):
        try:
            ip = ipaddress.ip_address(match)
        except ValueError:
            continue
        if acceptable(ip):
            return str(ip)
    return ""


def detect_adb_device_ip(serial, adb_path=None):
    # Сначала берём адрес именно Wi-Fi-интерфейса: при VPN маршрут по умолчанию
    # может вести через tun0 и дать внешний/VPN-адрес вместо адреса телефона в LAN.
    commands = (
        (["-s", serial, "shell", "ip", "-f", "inet", "addr", "show", "wlan0"], False),
        (["-s", serial, "shell", "getprop", "dhcp.wlan0.ipaddress"], False),
        (["-s", serial, "shell", "ip", "route"], True),
    )
    for args, lan_only in commands:
        code, out, _ = _run_adb(args, adb_path, timeout=8)
        if code == 0:
            ip = _extract_device_ip(out, lan_only=lan_only)
            if ip:
                return ip
    return ""


def connect_wifi_adb(address, adb_path=None, port=5555):
    addr = parse_wifi_address(address, port)
    if not addr:
        return False, "Укажите IP телефона в виде 192.168.1.50:5555."
    code, out, err = _run_adb(["connect", addr], adb_path, timeout=15)
    if code != 0:
        return False, f"ADB не смог подключиться к {addr}: {err or out}"
    last_status = ""
    for _ in range(4):
        devices, dev_err = list_adb_devices(adb_path)
        if dev_err:
            return False, dev_err
        status = next((st for serial, st in devices if serial == addr), "")
        if status == "device":
            return True, f"Wi-Fi ADB подключён: {addr}"
        if status == "unauthorized":
            return False, "Подтвердите подключение по отладке на экране телефона."
        last_status = status
        time.sleep(0.7)
    detail = f" (статус: {last_status})" if last_status else ""
    return False, f"Не удалось подключиться к {addr}{detail}. {out}".strip()


def setup_wifi_adb_via_usb(preferred_serial="", adb_path=None, port=5555):
    """Переводит USB-подключённый телефон в режим ADB по Wi-Fi и подключается к нему."""
    devices, err = list_adb_devices(adb_path)
    if err:
        return False, err, ""
    usb = [(serial, status) for serial, status in devices if ":" not in serial]
    if not usb:
        return False, "USB-телефон не найден. Подключите его кабелем и включите отладку по USB.", ""
    unauthorized = [serial for serial, status in usb if status == "unauthorized"]
    if unauthorized:
        return False, "Подтвердите разрешение на отладку по USB на экране телефона.", ""
    online = [serial for serial, status in usb if status == "device"]
    if not online:
        return False, "USB-телефон найден, но ADB не готов: " + ", ".join(f"{s}={st}" for s, st in usb), ""
    serial = preferred_serial if preferred_serial in online else online[0]
    ip = detect_adb_device_ip(serial, adb_path)
    if not ip:
        return False, "Не удалось определить Wi-Fi IP телефона. Отключите VPN на телефоне, проверьте подключение к Wi-Fi и повторите.", ""
    code, out, err = _run_adb(["-s", serial, "tcpip", str(port)], adb_path, timeout=15)
    if code != 0:
        return False, f"Не удалось включить ADB по Wi-Fi: {err or out}", ""
    time.sleep(1.2)
    address = f"{ip}:{port}"
    ok, message = connect_wifi_adb(address, adb_path, port)
    return ok, message, address


ADB_MDNS_ENV = {"ADB_MDNS_OPENSCREEN": "1"}


def make_qr_pair_payload():
    """Данные для QR-сопряжения ADB: имя mDNS-сервиса телефона и одноразовый пароль."""
    service_name = "adb-bsdh-" + secrets.token_hex(4)
    password = "".join(secrets.choice("0123456789") for _ in range(6))
    payload = f"WIFI:T:ADB;S:{service_name};P:{password};;"
    return service_name, password, payload


def adb_mdns_services(adb_path=None):
    code, out, err = _run_adb(["mdns", "services"], adb_path, timeout=12, env=ADB_MDNS_ENV)
    if code != 0:
        return {}, err or out or "adb mdns services завершился с ошибкой"
    services = {}
    for line in out.splitlines():
        parts = line.split()
        if len(parts) < 3:
            continue
        name, service, address = parts[0], parts[1], parts[2]
        if service.startswith("_adb-tls-"):
            services.setdefault(name, {})[service.rstrip(".")] = address
    return services, ""


def _ensure_adb_mdns(adb_path=None):
    code, out, _ = _run_adb(["mdns", "check"], adb_path, timeout=8, env=ADB_MDNS_ENV)
    if code != 0 or "mdns daemon version" not in out.lower():
        _run_adb(["kill-server"], adb_path, timeout=8, env=ADB_MDNS_ENV)
        _run_adb(["start-server"], adb_path, timeout=20, env=ADB_MDNS_ENV)


def pair_and_connect_wifi_qr(service_name, password, adb_path=None, report=None, timeout=90, cancel=None):
    """Ждёт телефон, отсканировавший QR, спаривается с ним и подключает Wi-Fi ADB."""
    report = report or (lambda _msg: None)
    if not (adb_path or find_adb()):
        return False, "adb не найден. Установите scrcpy/ADB или нажмите «Установить зависимости».", ""
    _ensure_adb_mdns(adb_path)

    deadline = time.time() + timeout
    pair_addr = ""
    while time.time() < deadline:
        if cancel is not None and cancel.is_set():
            return False, "Отменено.", ""
        services, err = adb_mdns_services(adb_path)
        if err:
            time.sleep(1.0)
            continue
        pair_addr = services.get(service_name, {}).get("_adb-tls-pairing._tcp.", "")
        if not pair_addr:
            pairing = [
                info["_adb-tls-pairing._tcp."]
                for info in services.values()
                if info.get("_adb-tls-pairing._tcp.")
            ]
            if len(pairing) == 1:
                pair_addr = pairing[0]
        if pair_addr:
            break
        time.sleep(1.0)
    if not pair_addr:
        return False, (
            "Телефон не найден в сети. Убедитесь, что ПК и телефон в одной локальной сети "
            "(Wi-Fi или LAN), на телефоне включена «Отладка по Wi-Fi» и QR отсканирован."
        ), ""

    report(f"Телефон найден: {pair_addr}. Сопрягаю…")
    code, out, err = _run_adb(["pair", pair_addr, password], adb_path, timeout=30, env=ADB_MDNS_ENV)
    pair_text = (out or err or "").strip()
    if code != 0 or "successfully paired" not in pair_text.lower():
        return False, f"Не удалось сопрячь телефон: {pair_text or 'adb pair завершился с ошибкой'}", ""

    report("Сопряжение выполнено. Подключаю ADB по Wi-Fi…")
    connect_deadline = time.time() + min(35, max(15, int(deadline - time.time())))
    while time.time() < connect_deadline:
        if cancel is not None and cancel.is_set():
            return False, "Отменено.", ""
        devices, _ = list_adb_devices(adb_path)
        services, err = adb_mdns_services(adb_path)
        if not err:
            candidates = []
            exact = services.get(service_name, {})
            if exact.get("_adb-tls-connect._tcp."):
                candidates.append(exact["_adb-tls-connect._tcp."])
            for info in services.values():
                addr = info.get("_adb-tls-connect._tcp.")
                if addr and addr not in candidates:
                    candidates.append(addr)
            for addr in candidates:
                if any(serial == addr and status == "device" for serial, status in devices):
                    return True, f"Wi-Fi ADB подключён: {addr}", addr
                code, out, err = _run_adb(["connect", addr], adb_path, timeout=15, env=ADB_MDNS_ENV)
                devices, _ = list_adb_devices(adb_path)
                if any(serial == addr and status == "device" for serial, status in devices):
                    return True, f"Wi-Fi ADB подключён: {addr}", addr
                if "unauthorized" in str(devices):
                    return False, "Подтвердите разрешение на отладку на экране телефона.", addr
        time.sleep(1.0)
    return False, (
        "Телефон спарен, но ADB не подключился автоматически. "
        "Нажмите «Проверить» с IP телефона или повторите QR-подключение."
    ), ""


def probe_phone_connection(mode, address="", adb_path=None, port=5555):
    mode = normalize_adb_mode(mode)
    if mode == "wifi":
        addr = parse_wifi_address(address, port)
        if addr:
            return connect_wifi_adb(addr, adb_path, port)
        devices, err = list_adb_devices(adb_path)
        if err:
            return False, err
        wifi = [serial for serial, status in devices if ":" in serial and status == "device"]
        if wifi:
            return True, "Wi-Fi ADB уже подключён: " + ", ".join(wifi)
        return False, "Укажите IP:порт телефона или включите Wi-Fi ADB через USB."
    devices, err = list_adb_devices(adb_path)
    if err:
        return False, err
    usb = [(serial, status) for serial, status in devices if ":" not in serial]
    online = [serial for serial, status in usb if status == "device"]
    if online:
        return True, "USB-телефон подключён: " + ", ".join(online)
    if any(status == "unauthorized" for _, status in usb):
        return False, "Подтвердите разрешение на отладку по USB на экране телефона."
    return False, "USB-телефон не найден. Проверьте кабель и отладку по USB."


def load_vision_connection():
    data = {}
    if os.path.exists(VISION_CONFIG_PATH):
        try:
            with open(VISION_CONFIG_PATH, "r", encoding="utf-8-sig") as f:
                loaded = json.load(f)
            if isinstance(loaded, dict):
                data = loaded
        except (OSError, json.JSONDecodeError):
            pass
    mode = normalize_adb_mode(data.get("adbMode"))
    serial = str(data.get("adbSerial") or "").strip()
    connect = str(data.get("adbConnect") or "").strip()
    if not connect and ":" in serial:
        connect = serial
    return {"adbMode": mode, "adbSerial": serial, "adbConnect": connect}


def save_vision_connection(mode=None, address=None, serial=None):
    data = {}
    if os.path.exists(VISION_CONFIG_PATH):
        try:
            with open(VISION_CONFIG_PATH, "r", encoding="utf-8-sig") as f:
                loaded = json.load(f)
            if isinstance(loaded, dict):
                data = loaded
        except (OSError, json.JSONDecodeError):
            pass
    if mode is not None:
        data["adbMode"] = normalize_adb_mode(mode)
    if address is not None:
        data["adbConnect"] = str(address or "").strip()
    if serial is not None:
        data["adbSerial"] = str(serial or "").strip()
    try:
        os.makedirs(os.path.dirname(VISION_CONFIG_PATH), exist_ok=True)
        with open(VISION_CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        return True, ""
    except OSError as e:
        return False, str(e)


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


def should_show_setup():
    """Мастер первого запуска показывается один раз; старым установкам не докучает."""
    cfg = load_config()
    if cfg.get("setupCompleted"):
        return False
    if os.path.exists(CONFIG_PATH) and (clean_token(cfg.get("apiToken")) or cfg.get("playerTag")):
        cfg["setupCompleted"] = True
        cfg["setupVersion"] = 1
        try:
            _write_config(cfg)
        except OSError:
            pass
        return False
    return True


def mark_setup_completed():
    cfg = load_config()
    cfg["setupCompleted"] = True
    cfg["setupVersion"] = 1
    try:
        _write_config(cfg)
        return True
    except OSError:
        return False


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


def _qr_pair_dialog_class(tk, messagebox):
    """Окно «Подключение по QR»: QR для сопряжения ADB по Wi-Fi и инструкция снизу."""

    class QrPairDialog(tk.Toplevel):
        STEPS = (
            "1. На телефоне откройте «Настройки» → «Параметры разработчика» → «Отладка по Wi-Fi».\n"
            "2. Нажмите «Сопряжение устройства по QR-коду».\n"
            "3. Наведите камеру телефона на код выше. ПК и телефон должны быть в одной локальной сети "
            "(достаточно Wi-Fi на телефоне и LAN на ПК).\n"
            "4. После сопряжения ADB подключится автоматически, и окно закроется."
        )

        def __init__(self, app, on_connected=None):
            super().__init__(app)
            self.app = app
            self.on_connected = on_connected
            self.cancel_event = threading.Event()
            self.events = queue.Queue()
            self._worker = None
            self._img = None
            self.title("Подключение по QR")
            self.configure(bg=app.C["bg"])
            self.resizable(False, False)
            self.transient(app)
            self.protocol("WM_DELETE_WINDOW", self._close)

            pad = tk.Frame(self, bg=app.C["bg"])
            pad.pack(fill="both", expand=True, padx=18, pady=14)

            tk.Label(pad, text="Подключение по QR", bg=app.C["bg"], fg=app.C["text"],
                     font=(app.FONT, 16, "bold"), anchor="w").pack(fill="x")
            tk.Label(pad, text="Отсканируйте код камерой телефона в меню «Отладка по Wi-Fi».",
                     bg=app.C["bg"], fg=app.C["muted"], font=(app.FONT, 10), anchor="w").pack(
                fill="x", pady=(2, 10))

            self.service_name, self.password, payload = make_qr_pair_payload()
            qr_box = tk.Frame(pad, bg="#ffffff", highlightbackground=app.C["border"],
                              highlightthickness=1, padx=10, pady=10)
            qr_box.pack(pady=(0, 10))
            try:
                import segno  # вендорен в program/segno
                qr = segno.make(payload, error="m")
                buf = io.BytesIO()
                qr.save(buf, kind="png", scale=8, border=4, dark="#000000", light="#ffffff")
                self._img = tk.PhotoImage(data=base64.b64encode(buf.getvalue()).decode("ascii"))
                tk.Label(qr_box, image=self._img, bg="#ffffff").pack()
            except Exception as e:  # noqa: BLE001
                tk.Label(qr_box, text=f"Не удалось построить QR: {e}", bg="#ffffff", fg="#b42334",
                         font=(app.FONT, 10), wraplength=360, justify="left").pack(padx=12, pady=12)

            tk.Label(pad, text=self.STEPS, bg=app.C["bg"], fg=app.C["text"], font=(app.FONT, 10),
                     justify="left", anchor="w", wraplength=420).pack(fill="x")

            self.status_label = tk.Label(pad, text="Ожидаю сканирование QR…", bg=app.C["bg"],
                                         fg=app.C["muted"], font=(app.FONT, 10, "bold"),
                                         justify="left", anchor="w", wraplength=420)
            self.status_label.pack(fill="x", pady=(10, 10))

            row = tk.Frame(pad, bg=app.C["bg"])
            row.pack(fill="x")
            self.close_btn = app._button(row, "Отмена", self._close, "chip")
            self.close_btn.pack(side="right")

            self.after(100, self._poll_events)
            self.after(150, self._start)
            self._center(app)

        def _center(self, app):
            self.update_idletasks()
            try:
                x = app.winfo_rootx() + max(0, (app.winfo_width() - self.winfo_width()) // 2)
                y = app.winfo_rooty() + max(0, (app.winfo_height() - self.winfo_height()) // 2)
                self.geometry(f"+{x}+{y}")
            except tk.TclError:
                pass

        def _start(self):
            if self.cancel_event.is_set() or not self.winfo_exists():
                return

            def report(msg):
                self.events.put(("status", msg))

            def work():
                try:
                    ok, msg, address = pair_and_connect_wifi_qr(
                        self.service_name, self.password, report=report, cancel=self.cancel_event)
                except Exception as e:  # noqa: BLE001
                    ok, msg, address = False, f"Ошибка QR-подключения: {e}", ""
                self.events.put(("done", ok, msg, address))

            self._worker = threading.Thread(target=work, daemon=True)
            self._worker.start()

        def _poll_events(self):
            if not self.winfo_exists():
                return
            try:
                while True:
                    ev = self.events.get_nowait()
                    if ev[0] == "status":
                        self.status_label.configure(text=ev[1], fg=self.app.C["text"])
                    elif ev[0] == "done":
                        _, ok, msg, address = ev
                        if not self.winfo_exists():
                            return
                        if ok:
                            self.status_label.configure(text=msg, fg=self.app.C["green"])
                            if self.on_connected:
                                self.on_connected(msg, address)
                            self._close()
                            return
                        self.status_label.configure(text=msg, fg=self.app.C["red"])
                        self.close_btn.configure(text="Закрыть")
            except queue.Empty:
                pass
            self.after(100, self._poll_events)

        def _close(self):
            self.cancel_event.set()
            try:
                self.destroy()
            except tk.TclError:
                pass

    return QrPairDialog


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

        def __init__(self, app, token_entry=None, tag_entry=None, on_saved=None):
            super().__init__(app)
            self.app = app
            self.token_entry = token_entry
            self.dialog_tag_entry = tag_entry
            self.on_saved = on_saved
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
            tag_source = self.dialog_tag_entry or self.app.tag_entry
            ok, msg = save_api_settings(tag_source.get(), token)
            if not ok:
                messagebox.showwarning("Создать токен", msg, parent=self)
                return
            self.app._apply_saved_token(msg)
            if self.token_entry is not None:
                self.token_entry.delete(0, "end")
                self.token_entry.insert(0, token)
            if self.on_saved:
                self.on_saved(msg)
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

    class SetupWizard(tk.Toplevel):
        """Одноразовый мастер первичной настройки после первого запуска."""

        PREP_STEPS = (
            ("packages", "Библиотеки Python", "Vosk, ONNX Runtime, OpenCV, Pillow, NumPy"),
            ("voice", "Модель Vosk", "Офлайн-распознавание голосовых команд"),
            ("vision", "ONNX-модели зрения", "Встроенные классификаторы пиков и банов"),
            ("scrcpy", "scrcpy и ADB", "Скрытый захват экрана телефона"),
            ("meta", "Мета-данные", "Тир-лист, карты и статистика"),
        )

        def __init__(self, app):
            super().__init__(app)
            self.app = app
            self.C = C
            self.FONT = FONT
            self.title("Первый запуск — настройка BS Draft Helper")
            self.configure(bg=C["bg"])
            self.transient(app)
            self.protocol("WM_DELETE_WINDOW", self._skip)

            sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
            w = min(860, max(700, sw - 48))
            h = min(760, max(600, sh - 80))
            x = app.winfo_rootx() + max(0, (app.winfo_width() - w) // 2)
            y = app.winfo_rooty() + max(0, (app.winfo_height() - h) // 2)
            x = max(8, min(x, sw - w - 8))
            y = max(8, min(y, sh - h - 56))
            self.geometry(f"{w}x{h}+{x}+{y}")
            self.minsize(700, 580)

            cfg = load_config()
            settings = cfg.get("settings") if isinstance(cfg.get("settings"), dict) else {}
            self.tag_var = tk.StringVar(value=cfg.get("playerTag", "") or "")
            self.token_var = tk.StringVar(value=clean_token(cfg.get("apiToken", "")))
            self.ui_lang = settings.get("uiLang") if settings.get("uiLang") in ("en", "ru") else "en"
            self.game_lang = settings.get("gameLang") if settings.get("gameLang") in ("en", "ru") else "en"
            self.step = 1
            self.profile_message = ""
            self.prepare_started = False
            self.prepare_running = False
            self.prepare_queue = queue.Queue()
            self.prepare_state = {key: {"state": "idle", "text": "Ожидает"} for key, _t, _d in self.PREP_STEPS}
            self.prepare_messages = []
            self.prepare_log = None
            self.prepare_labels = {}
            self.prepare_run_btn = None

            header = tk.Frame(self, bg=C["panel"])
            header.pack(fill="x")
            head_in = tk.Frame(header, bg=C["panel"])
            head_in.pack(fill="x", padx=20, pady=(16, 12))
            tk.Label(head_in, text="Настройка перед первым запуском", bg=C["panel"], fg=C["text"],
                     font=(FONT, 17, "bold"), anchor="w").pack(side="left")
            self.step_label = tk.Label(head_in, text="Шаг 1 из 4", bg=C["panel"], fg=C["muted"],
                                      font=(FONT, 10, "bold"))
            self.step_label.pack(side="right")
            tk.Frame(header, bg=C["border"], height=1).pack(fill="x")

            self.body = tk.Frame(self, bg=C["bg"])
            self.body.pack(fill="both", expand=True, padx=20, pady=16)

            footer = tk.Frame(self, bg=C["bg"])
            footer.pack(fill="x", padx=20, pady=(0, 16))
            self.skip_btn = app._button(footer, "Пропустить мастер", self._skip, "chip")
            self.skip_btn.pack(side="left")
            self.next_btn = app._button(footer, "Далее", self._next, "primary")
            self.next_btn.pack(side="right")
            self.back_btn = app._button(footer, "Назад", self._back, "chip")
            self.back_btn.pack(side="right", padx=(0, 8))

            self._render_step()
            self.update_idletasks()
            self.grab_set()

        def _close(self):
            try:
                self.grab_release()
            except tk.TclError:
                pass
            self.destroy()

        def _skip(self):
            mark_setup_completed()
            self.app.log("Мастер первичной настройки пропущен; повторно он не покажется.")
            self._close()

        def _remember_profile(self):
            if getattr(self, "tag_entry", None) is not None and self.tag_entry.winfo_exists():
                self.tag_var.set(self.tag_entry.get())
            if getattr(self, "token_entry", None) is not None and self.token_entry.winfo_exists():
                self.token_var.set(self.token_entry.get())

        def _show_step(self, step):
            self._remember_profile()
            self.step = max(1, min(4, step))
            self._render_step()

        def _back(self):
            if self.step > 1:
                self._show_step(self.step - 1)

        def _next(self):
            if self.step < 4:
                self._show_step(self.step + 1)
            else:
                self._finish()

        def _clear_body(self):
            for widget in self.body.winfo_children():
                widget.destroy()
            self.prepare_labels = {}
            self.prepare_log = None
            self.prepare_run_btn = None
            self.tag_entry = None
            self.token_entry = None
            self.profile_status = None

        def _render_step(self):
            self._clear_body()
            self.step_label.configure(text=f"Шаг {self.step} из 4")
            self.back_btn.configure(state="normal" if self.step > 1 else "disabled")
            self.next_btn.configure(text="Завершить" if self.step == 4 else "Далее")
            {
                1: self._render_profile,
                2: self._render_prepare,
                3: self._render_languages,
                4: self._render_summary,
            }[self.step]()

        def _section_title(self, text, subtitle=""):
            tk.Label(self.body, text=text, bg=C["bg"], fg=C["text"],
                     font=(FONT, 14, "bold"), anchor="w").pack(fill="x")
            if subtitle:
                tk.Label(self.body, text=subtitle, bg=C["bg"], fg=C["muted"],
                         font=(FONT, 10), anchor="w", justify="left", wraplength=780).pack(fill="x", pady=(2, 10))
            else:
                tk.Frame(self.body, bg=C["bg"], height=8).pack()

        def _render_profile(self):
            self._section_title(
                "Профиль и API-токен",
                "Тег нужен для Profile Sync и определения твоего слота. Токен — для запросов к официальному API Brawl Stars.",
            )
            card = tk.Frame(self.body, bg=C["panel"], highlightbackground=C["border"], highlightthickness=1)
            card.pack(fill="x")
            pad = tk.Frame(card, bg=C["panel"])
            pad.pack(fill="x", padx=16, pady=16)
            pad.grid_columnconfigure(1, weight=1)

            tk.Label(pad, text="Тег игрока", bg=C["panel"], fg=C["text"], font=(FONT, 10, "bold")).grid(
                row=0, column=0, sticky="w", padx=(0, 12), pady=5)
            self.tag_entry = self.app._entry(pad, width=22)
            self.tag_entry.grid(row=0, column=1, sticky="w", pady=5)
            self.tag_entry.insert(0, self.tag_var.get())
            tk.Label(pad, text="например #ABC123", bg=C["panel"], fg=C["muted"], font=(FONT, 9)).grid(
                row=0, column=2, sticky="w", padx=(10, 0))

            tk.Label(pad, text="API токен", bg=C["panel"], fg=C["text"], font=(FONT, 10, "bold")).grid(
                row=1, column=0, sticky="w", padx=(0, 12), pady=5)
            row = tk.Frame(pad, bg=C["panel"])
            row.grid(row=1, column=1, columnspan=2, sticky="we", pady=5)
            self.token_entry = self.app._entry(row, width=48, show="•")
            self.token_entry.pack(side="left", fill="x", expand=True)
            self.token_entry.insert(0, self.token_var.get())
            self.app._button(row, "Создать токен", self._open_token_dialog, "chip").pack(side="left", padx=(8, 0))

            self.profile_status = tk.Label(
                pad, text=self.profile_message or "Ключ хранится в data/config.json и подставляется в поле под звёздочками.",
                bg=C["panel"], fg=C["muted"], font=(FONT, 9), anchor="w", justify="left", wraplength=740,
            )
            self.profile_status.grid(row=2, column=1, columnspan=2, sticky="w", pady=(4, 0))

            tk.Label(
                self.body,
                text="Можно оставить поля пустыми и заполнить позже в главном меню. Мастер больше не появится.",
                bg=C["bg"], fg=C["muted"], font=(FONT, 9), anchor="w", justify="left", wraplength=780,
            ).pack(fill="x", pady=(10, 0))

        def _open_token_dialog(self):
            self._remember_profile()
            self.app._show_token_dialog(
                token_entry=self.token_entry, tag_entry=self.tag_entry, on_saved=self._on_token_saved,
            )

        def _on_token_saved(self, msg):
            if self.token_entry is not None and self.token_entry.winfo_exists():
                self.token_var.set(self.token_entry.get())
            if self.tag_entry is not None and self.tag_entry.winfo_exists():
                self.tag_var.set(self.tag_entry.get())
            self.profile_message = "Ключ сохранён и подставлен в поле (скрыт •)."
            if self.profile_status is not None and self.profile_status.winfo_exists():
                self.profile_status.configure(text=self.profile_message, fg=C["green"])
            try:
                self.grab_set()
            except tk.TclError:
                pass

        def _render_prepare(self):
            self._section_title(
                "Подготовка программы",
                "Проверим и доустановим библиотеки, модель Vosk, scrcpy/ADB и обновим мета-данные. "
                "Это можно пропустить и запустить позже в главном меню.",
            )
            card = tk.Frame(self.body, bg=C["panel"], highlightbackground=C["border"], highlightthickness=1)
            card.pack(fill="x")
            pad = tk.Frame(card, bg=C["panel"])
            pad.pack(fill="x", padx=16, pady=14)
            for key, title, desc in self.PREP_STEPS:
                row = tk.Frame(pad, bg=C["panel"])
                row.pack(fill="x", pady=4)
                left = tk.Frame(row, bg=C["panel"])
                left.pack(side="left", fill="x", expand=True)
                tk.Label(left, text=title, bg=C["panel"], fg=C["text"], font=(FONT, 10, "bold"), anchor="w").pack(fill="x")
                tk.Label(left, text=desc, bg=C["panel"], fg=C["muted"], font=(FONT, 9), anchor="w").pack(fill="x")
                lbl = tk.Label(row, text="Ожидает", bg=C["panel"], fg=C["muted"], font=(FONT, 9, "bold"))
                lbl.pack(side="right")
                self.prepare_labels[key] = lbl

            actions = tk.Frame(self.body, bg=C["bg"])
            actions.pack(fill="x", pady=(10, 8))
            self.prepare_run_btn = self.app._button(actions, "Запустить подготовку", self._start_prepare, "primary")
            self.prepare_run_btn.pack(side="left")
            tk.Label(actions, text="Можно нажать «Далее» — подготовка продолжится в фоне.",
                     bg=C["bg"], fg=C["muted"], font=(FONT, 9)).pack(side="left", padx=(12, 0))

            log_wrap = tk.Frame(self.body, bg=C["bg"])
            log_wrap.pack(fill="both", expand=True)
            self.prepare_log = tk.Text(
                log_wrap, height=9, bg=C["logbg"], fg=C["logfg"], insertbackground=C["logfg"],
                relief="flat", bd=0, highlightthickness=1, highlightbackground=C["border"],
                font=("Consolas", 9), wrap="word", state="disabled",
            )
            scroll = tk.Scrollbar(log_wrap, command=self.prepare_log.yview, bg=C["panel2"],
                                  troughcolor=C["panel"], activebackground=C["border"],
                                  highlightthickness=0, bd=0, width=12)
            self.prepare_log.configure(yscrollcommand=scroll.set)
            scroll.pack(side="right", fill="y")
            self.prepare_log.pack(side="left", fill="both", expand=True)

            self._sync_prepare_view()
            if self.prepare_started:
                for msg in self.prepare_messages:
                    self._append_prepare_log(msg)
            elif not self.prepare_running:
                self.after(200, self._start_prepare)

        def _sync_prepare_view(self):
            colors = {"idle": C["muted"], "run": C["orange"], "ok": C["green"], "fail": C["red"]}
            for key, state in self.prepare_state.items():
                lbl = self.prepare_labels.get(key)
                if lbl is not None and lbl.winfo_exists():
                    lbl.configure(text=state["text"], fg=colors[state["state"]])
            if self.prepare_run_btn is not None and self.prepare_run_btn.winfo_exists():
                self.prepare_run_btn.configure(
                    state="disabled" if self.prepare_running else "normal",
                    text="Выполняется…" if self.prepare_running
                    else ("Повторить подготовку" if self.prepare_started else "Запустить подготовку"),
                )

        def _append_prepare_log(self, text):
            if self.prepare_log is None or not self.prepare_log.winfo_exists():
                return
            self.prepare_log.configure(state="normal")
            self.prepare_log.insert("end", str(text) + "\n")
            self.prepare_log.see("end")
            self.prepare_log.configure(state="disabled")

        def _put_prepare_event(self, *event):
            # Вызывается и из рабочего потока: никаких Tk-вызовов здесь быть не должно.
            self.prepare_queue.put(event)

        def _start_prepare(self):
            if not self.winfo_exists():
                return
            if self.prepare_running:
                return
            self._remember_profile()
            self.prepare_started = True
            self.prepare_running = True
            self.prepare_messages = []
            for key in self.prepare_state:
                self.prepare_state[key] = {"state": "idle", "text": "Ожидает"}
            self._sync_prepare_view()
            if self.prepare_log is not None and self.prepare_log.winfo_exists():
                self.prepare_log.configure(state="normal")
                self.prepare_log.delete("1.0", "end")
                self.prepare_log.configure(state="disabled")

            def line(text):
                text = str(text)
                self._put_prepare_event("line", text)

            def step(key, ok, msg):
                self._put_prepare_event("step", key, ok, msg)

            def work():
                try:
                    ok, msg = pip_install_packages(line)
                    step("packages", ok, "Готово" if ok else "Ошибка")

                    line("Проверяю модель Vosk…")
                    path, msg = download_voice_model(line)
                    step("voice", bool(path), "Готово" if path else "Ошибка")

                    line("Проверяю ONNX-модели зрения…")
                    path, msg = download_vision_model(line)
                    step("vision", bool(path), "Готово" if path else "Ошибка")

                    line("Проверяю scrcpy/ADB…")
                    path, msg = download_scrcpy_bundle(line)
                    step("scrcpy", bool(path), "Готово" if path else "Ошибка")

                    line("Обновляю мета-данные (тир-лист, карты, статистика)…")
                    code = run_streaming(
                        [resolve_python(), "-u", os.path.join(SCRIPT_DIR, UPDATE_SCRIPT)], BASE_DIR, line,
                    )
                    step("meta", code == 0, "Готово" if code == 0 else f"Код {code}")
                    self._put_prepare_event("done")
                except Exception as e:  # noqa: BLE001
                    line(f"Подготовка прервалась: {e}")
                    self._put_prepare_event("done")

            threading.Thread(target=work, daemon=True).start()
            self.after(100, self._poll_prepare)

        def _poll_prepare(self):
            if not self.winfo_exists():
                return
            done = False
            try:
                while True:
                    event = self.prepare_queue.get_nowait()
                    if event[0] == "line":
                        self.prepare_messages.append(event[1])
                        self._append_prepare_log(event[1])
                    elif event[0] == "step":
                        _, key, ok, text = event
                        self.prepare_state[key] = {"state": "ok" if ok else "fail", "text": text}
                        self._sync_prepare_view()
                    elif event[0] == "done":
                        done = True
            except queue.Empty:
                pass
            if done:
                self.prepare_running = False
                self._sync_prepare_view()
            else:
                self.after(100, self._poll_prepare)

        def _flag_card(self, parent, kind, label, selected, command):
            bg = C["panel2"] if selected else C["panel"]
            border = C["blue"] if selected else C["border"]
            card = tk.Frame(parent, bg=bg, highlightbackground=border, highlightthickness=2, cursor="hand2")
            canvas = tk.Canvas(card, width=38, height=24, bg=bg, highlightthickness=0, cursor="hand2")
            canvas.pack(side="left", padx=(12, 10), pady=10)
            if kind == "gb":
                canvas.configure(bg="#012169")
                canvas.create_line(0, 0, 38, 24, fill="#ffffff", width=5)
                canvas.create_line(38, 0, 0, 24, fill="#ffffff", width=5)
                canvas.create_line(0, 0, 38, 24, fill="#C8102E", width=2)
                canvas.create_line(38, 0, 0, 24, fill="#C8102E", width=2)
                canvas.create_rectangle(15, 0, 23, 24, fill="#ffffff", outline="")
                canvas.create_rectangle(0, 8, 38, 16, fill="#ffffff", outline="")
                canvas.create_rectangle(17, 0, 21, 24, fill="#C8102E", outline="")
                canvas.create_rectangle(0, 10, 38, 14, fill="#C8102E", outline="")
            else:
                canvas.create_rectangle(0, 0, 38, 8, fill="#ffffff", outline="")
                canvas.create_rectangle(0, 8, 38, 16, fill="#0039A6", outline="")
                canvas.create_rectangle(0, 16, 38, 24, fill="#D52B1E", outline="")
            text = tk.Label(card, text=label, bg=bg, fg=C["text"], font=(FONT, 11, "bold"), cursor="hand2")
            text.pack(side="left", padx=(0, 14), pady=10)
            for widget in (card, canvas, text):
                widget.bind("<Button-1>", lambda _e: command())
            return card

        def _set_lang(self, kind, value):
            if kind == "ui":
                self.ui_lang = value
            else:
                self.game_lang = value
            self._render_step()

        def _render_languages(self):
            self._section_title(
                "Языки программы и игры",
                "Флаги задают язык интерфейса веб-пикера и язык игровых названий, которые распознаёт программа.",
            )
            for kind, title, note, current in (
                ("ui", "Язык интерфейса программы", "Применяется в веб-пикере после сохранения.", self.ui_lang),
                ("game", "Язык игры", "Язык названий бойцов и рекомендаций. Доступны English и Русский.", self.game_lang),
            ):
                tk.Label(self.body, text=title, bg=C["bg"], fg=C["text"], font=(FONT, 11, "bold"), anchor="w").pack(fill="x")
                tk.Label(self.body, text=note, bg=C["bg"], fg=C["muted"], font=(FONT, 9), anchor="w").pack(fill="x")
                row = tk.Frame(self.body, bg=C["bg"])
                row.pack(fill="x", pady=(8, 16))
                for code, label in (("en", "English"), ("ru", "Русский")):
                    self._flag_card(
                        row, "gb" if code == "en" else "ru", label, current == code,
                        lambda c=code, k=kind: self._set_lang(k, c),
                    ).pack(side="left", padx=(0, 10))

        def _render_summary(self):
            self._section_title("Всё готово", "Проверь итог и нажми «Завершить». Мастер больше не появится после первого запуска.")
            self._remember_profile()
            cfg = load_config()
            token = clean_token(self.token_var.get()) or clean_token(cfg.get("apiToken", ""))
            tag = normalize_tag(self.tag_var.get())
            prep_ok = sum(1 for st in self.prepare_state.values() if st["state"] == "ok")
            prep_fail = sum(1 for st in self.prepare_state.values() if st["state"] == "fail")
            if not self.prepare_started:
                prep = "не запускалась"
            elif self.prepare_running:
                prep = "выполняется в фоне"
            elif prep_fail:
                prep = f"завершена с ошибками ({prep_ok} из {len(self.PREP_STEPS)} готово)"
            else:
                prep = "выполнена"
            card = tk.Frame(self.body, bg=C["panel"], highlightbackground=C["border"], highlightthickness=1)
            card.pack(fill="x")
            pad = tk.Frame(card, bg=C["panel"])
            pad.pack(fill="x", padx=16, pady=14)
            rows = (
                ("Профиль", (tag or "не задан") + (" · токен задан" if token else " · токен не задан")),
                ("Подготовка", prep),
                ("Язык интерфейса", "English" if self.ui_lang == "en" else "Русский"),
                ("Язык игры", "English" if self.game_lang == "en" else "Русский"),
            )
            for title, value in rows:
                row = tk.Frame(pad, bg=C["panel"])
                row.pack(fill="x", pady=4)
                tk.Label(row, text=title, bg=C["panel"], fg=C["muted"], font=(FONT, 10), width=18, anchor="w").pack(side="left")
                tk.Label(row, text=value, bg=C["panel"], fg=C["text"], font=(FONT, 10, "bold"), anchor="w").pack(side="left")
            tk.Label(
                self.body,
                text="После завершения откроется главное меню. Настройки телефона (USB/Wi-Fi) находятся в карточке «Подключение телефона».",
                bg=C["bg"], fg=C["muted"], font=(FONT, 9), anchor="w", justify="left", wraplength=780,
            ).pack(fill="x", pady=(12, 0))

        def _finish(self):
            self._remember_profile()
            tag = normalize_tag(self.tag_var.get())
            if tag is None:
                messagebox.showwarning("Проверьте тег", "Тег игрока — только латинские буквы и цифры.", parent=self)
                self._show_step(1)
                return
            ok, msg = save_api_settings(tag, self.token_var.get())
            if not ok:
                messagebox.showerror("Настройка", msg, parent=self)
                return
            cfg = load_config()
            settings = cfg.get("settings") if isinstance(cfg.get("settings"), dict) else {}
            settings["uiLang"] = self.ui_lang
            settings["gameLang"] = self.game_lang
            cfg["settings"] = settings
            cfg["setupCompleted"] = True
            cfg["setupVersion"] = 1
            try:
                _write_config(cfg)
            except OSError as e:
                messagebox.showerror("Настройка", f"Не удалось сохранить настройки: {e}", parent=self)
                return
            self.app._apply_saved_token(msg)
            self.app.log("Мастер первичной настройки завершён. " + msg)
            self._close()

    class _Tooltip:
        """Small delayed hover hint that never blocks clicks."""

        def __init__(self, widget, text):
            self.widget = widget
            self.text = text
            self.tip = None
            self._after = None
            widget.bind("<Enter>", self._schedule, add="+")
            widget.bind("<Leave>", self._hide, add="+")
            widget.bind("<ButtonPress>", self._hide, add="+")

        def _schedule(self, _event=None):
            self._cancel()
            self._after = self.widget.after(350, self._show)

        def _cancel(self):
            if self._after is not None:
                try:
                    self.widget.after_cancel(self._after)
                except tk.TclError:
                    pass
                self._after = None

        def _show(self):
            self._after = None
            if self.tip is not None:
                return
            x = self.widget.winfo_rootx() + 12
            y = self.widget.winfo_rooty() + self.widget.winfo_height() + 6
            sw, sh = self.widget.winfo_screenwidth(), self.widget.winfo_screenheight()
            x = max(4, min(x, sw - 396))
            y = max(4, min(y, sh - 90))
            self.tip = tk.Toplevel(self.widget)
            self.tip.wm_overrideredirect(True)
            self.tip.wm_geometry(f"+{x}+{y}")
            tk.Label(self.tip, text=self.text, bg="#1b2438", fg="#e6edf7",
                     font=(FONT, 9), justify="left", wraplength=360,
                     padx=10, pady=7, highlightthickness=1,
                     highlightbackground="#44506b").pack()

        def _hide(self, _event=None):
            self._cancel()
            if self.tip is not None:
                self.tip.destroy()
                self.tip = None

    class Launcher(tk.Tk):
        MODULES = [
            ("picker", "Пикер бравлеров", "Веб-интерфейс драфта в браузере · 127.0.0.1:8000", PICKER_SCRIPT, "Открыть", PICKER_URL),
            ("voice", "Голосовое управление", "Команды голосом, офлайн-распознавание Vosk · порт 8765", VOICE_SCRIPT, None, None),
            ("vision", "Компьютерное зрение (телефон)", "Скрытый захват экрана через встроенный scrcpy/ADB · порт 8766", VISION_SCRIPT, "Превью", VISION_PREVIEW_URL),
        ]

        def __init__(self):
            super().__init__()
            self.title(f"BS Draft Helper {VERSION}")
            sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
            w = min(940, max(640, sw - 32))
            h = min(980, max(520, sh - 32))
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
            if should_show_setup():
                self.after(300, self._show_setup_wizard)

        def _show_setup_wizard(self):
            if getattr(self, "setup_wizard", None) is not None and self.setup_wizard.winfo_exists():
                self.setup_wizard.lift()
                return
            self.setup_wizard = SetupWizard(self)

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
            card.pack(fill="both" if expand else "x", expand=expand, padx=18, pady=(0, 8))
            head = tk.Frame(card, bg=C["panel"])
            head.pack(fill="x", padx=16, pady=(8, 4))
            tk.Label(head, text=title.upper(), bg=C["panel"], fg=C["muted"],
                     font=(FONT, 9, "bold")).pack(anchor="w")
            body = tk.Frame(card, bg=C["panel"])
            body.pack(fill="both" if expand else "x", expand=expand, padx=16, pady=(0, 8))
            return body

        # ---------- сборка окна ----------
        def _build_ui(self):
            header = tk.Frame(self, bg=C["panel"])
            header.pack(fill="x")
            inner = tk.Frame(header, bg=C["panel"])
            inner.pack(fill="x", padx=18, pady=(10, 8))
            row = tk.Frame(inner, bg=C["panel"])
            row.pack(fill="x")
            tk.Label(row, text="BS Draft Helper", bg=C["panel"], fg=C["text"],
                     font=(FONT, 20, "bold")).pack(side="left")
            tk.Label(row, text=f"v{VERSION}", bg=C["blue"], fg="#ffffff",
                     font=(FONT, 9, "bold"), padx=8, pady=2).pack(side="left", padx=(10, 0), pady=(6, 0))
            tk.Frame(header, bg=C["border"], height=1).pack(fill="x")
            tk.Frame(self, bg=C["bg"], height=8).pack(fill="x")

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
                    tk.Frame(body, bg=C["border"], height=1).pack(fill="x", pady=4)
                rowf = tk.Frame(body, bg=C["panel"])
                rowf.pack(fill="x", pady=1)
                left = tk.Frame(rowf, bg=C["panel"])
                left.pack(side="left", fill="x", expand=True)
                title_lbl = tk.Label(left, text=title, bg=C["panel"], fg=C["text"],
                                     font=(FONT, 12, "bold"))
                title_lbl.pack(anchor="w")
                _Tooltip(title_lbl, desc)
                btns = tk.Frame(rowf, bg=C["panel"])
                btns.pack(side="right")
                if extra_btn_text and extra_url:
                    self._button(btns, extra_btn_text, lambda u=extra_url: self._open_url(u), "chip").pack(side="left", padx=(0, 8))
                btn = self._button(btns, "Запустить", lambda m=mid: self._on_toggle(m), "primary")
                btn.pack(side="left")
                _Tooltip(btn, desc)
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

            tag_lbl = self._label(body, "Тег игрока")
            tag_lbl.grid(row=0, column=0, sticky="w", pady=5, padx=(0, 12))
            _Tooltip(tag_lbl, "Свой тег из профиля Brawl Stars, например #ABC123.")
            self.tag_entry = self._entry(body, width=18)
            self.tag_entry.grid(row=0, column=1, sticky="w", pady=5)
            self.tag_entry.insert(0, cfg.get("playerTag", "") or "")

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
                "" if has_token else "Токен не задан",
                size=9, fg=C["muted"])
            self.token_hint.grid(row=2, column=1, columnspan=2, sticky="w")

            r3 = tk.Frame(body, bg=C["panel"])
            r3.grid(row=3, column=0, columnspan=3, sticky="w", pady=(10, 0))
            self._button(r3, "Сохранить", self._on_save_settings, "primary").pack(side="left")
            self.save_label = tk.Label(r3, text="", bg=C["panel"], fg=C["muted"], font=(FONT, 9))
            self.save_label.pack(side="left", padx=(12, 0))

            # --- подключение телефона ---
            body = self._card(content, "Подключение телефона")
            conn = load_vision_connection()
            self.adb_mode_var = tk.StringVar(value=conn["adbMode"])
            mode_row = tk.Frame(body, bg=C["panel"])
            mode_row.pack(fill="x")
            self._label(mode_row, "Способ подключения").pack(side="left", padx=(0, 12))
            self.adb_mode_usb_btn = self._button(mode_row, "USB", lambda: self._set_adb_mode("usb"), "chip")
            self.adb_mode_usb_btn.pack(side="left")
            _Tooltip(self.adb_mode_usb_btn, "USB: подключите телефон кабелем, включите «Отладка по USB» и подтвердите разрешение на экране.")
            self.adb_mode_wifi_btn = self._button(mode_row, "Wi-Fi ADB", lambda: self._set_adb_mode("wifi"), "chip")
            self.adb_mode_wifi_btn.pack(side="left", padx=(6, 0))
            _Tooltip(self.adb_mode_wifi_btn, "Wi-Fi ADB: телефон и ПК в одной Wi-Fi сети. Введите IP:порт (обычно :5555) и нажмите «Проверить».")
            self.adb_mode_hint = self._label(body, "", size=9, fg=C["muted"])  # only used for state updates, hidden to reduce clutter

            addr_row = tk.Frame(body, bg=C["panel"])
            addr_row.pack(fill="x")
            self._label(addr_row, "IP:порт телефона").pack(side="left", padx=(0, 12))
            self.adb_address_entry = self._entry(addr_row, width=24)
            self.adb_address_entry.pack(side="left")
            if conn["adbConnect"]:
                self.adb_address_entry.insert(0, conn["adbConnect"])
            self._button(addr_row, "Проверить", self._on_phone_check, "primary").pack(side="left", padx=(10, 0))
            self._button(addr_row, "Настроить Wi-Fi через USB", self._on_phone_setup_wifi, "chip").pack(side="left", padx=(8, 0))
            self.adb_qr_btn = self._button(addr_row, "Подключение по QR", self._on_phone_qr, "chip")
            _Tooltip(self.adb_qr_btn, "Показывает QR-код для сопряжения ADB по Wi-Fi. На телефоне откройте «Отладка по Wi-Fi» → «Сопряжение устройства по QR-коду».")

            self.phone_status = self._label(body, "Подключение не проверено", size=9, fg=C["muted"])
            self.phone_status.pack(fill="x", pady=(8, 0))
            self._sync_adb_mode_buttons()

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
            self.log_text = tk.Text(body, height=5, bg=C["logbg"], fg=C["logfg"],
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
                    elif kind == "phone_result":
                        _, mode, ok, msg, address = ev
                        self._apply_phone_result(mode, ok, msg, address)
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
                mode = normalize_adb_mode(self.adb_mode_var.get())
                if mode == "wifi":
                    address = parse_wifi_address(self.adb_address_entry.get().strip())
                    if not address:
                        messagebox.showwarning(
                            "Wi-Fi ADB",
                            "Укажите IP телефона в виде 192.168.1.50:5555 или включите Wi-Fi ADB через USB.",
                        )
                        return
                    save_vision_connection(mode="wifi", address=address, serial=address)
                else:
                    save_vision_connection(mode="usb")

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
                self.token_hint.configure(text="")
            else:
                self.token_hint.configure(text="Токен не задан")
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

        # ---------- подключение телефона ----------
        def _sync_adb_mode_buttons(self):
            mode = normalize_adb_mode(self.adb_mode_var.get())
            for btn, selected in (
                (self.adb_mode_usb_btn, mode == "usb"),
                (self.adb_mode_wifi_btn, mode == "wifi"),
            ):
                btn.configure(
                    bg=C["blue"] if selected else C["panel2"],
                    activebackground=C["blue_active"] if selected else C["border"],
                    fg="#ffffff" if selected else C["text"],
                )
            if mode == "wifi":
                self.adb_mode_hint.configure(
                    text="Wi-Fi ADB: телефон и ПК в одной Wi-Fi сети. Введите IP:порт (обычно :5555) и нажмите «Проверить».")
                self.adb_address_entry.configure(state="normal")
                if not self.adb_qr_btn.winfo_manager():
                    self.adb_qr_btn.pack(side="left", padx=(8, 0))
            else:
                self.adb_mode_hint.configure(
                    text="USB: подключите телефон кабелем, включите «Отладка по USB» и подтвердите разрешение на экране.")
                self.adb_address_entry.configure(state="disabled")
                if self.adb_qr_btn.winfo_manager():
                    self.adb_qr_btn.pack_forget()

        def _set_adb_mode(self, mode):
            mode = normalize_adb_mode(mode)
            self.adb_mode_var.set(mode)
            self._sync_adb_mode_buttons()
            ok, err = save_vision_connection(mode=mode)
            if not ok:
                self._set_phone_status(False, f"Не удалось сохранить режим подключения: {err}")
                return
            self._set_phone_status(True, "Режим подключения сохранён: " + ("USB" if mode == "usb" else "Wi-Fi ADB"))

        def _set_phone_status(self, ok, text):
            self.phone_status.configure(text=text, fg=C["green"] if ok else C["red"])
            self.log("[phone] " + text)

        def _on_phone_check(self):
            mode = normalize_adb_mode(self.adb_mode_var.get())
            raw = self.adb_address_entry.get().strip()
            address = ""
            if mode == "wifi":
                address = parse_wifi_address(raw) or ""
                if not address:
                    self._set_phone_status(False, "Укажите IP телефона в виде 192.168.1.50:5555.")
                    return
            self._set_phone_status(True, "Проверяю подключение…")

            def work():
                try:
                    ok, msg = probe_phone_connection(mode, address)
                except Exception as e:  # noqa: BLE001
                    ok, msg = False, f"Ошибка проверки подключения: {e}"
                self._push(("phone_result", mode, ok, msg, address))

            threading.Thread(target=work, daemon=True).start()

        def _on_phone_setup_wifi(self):
            self._set_phone_status(True, "Перевожу телефон в режим ADB по Wi-Fi (подключите его кабелем на время настройки)…")

            def work():
                try:
                    preferred = load_vision_connection().get("adbSerial", "")
                    ok, msg, address = setup_wifi_adb_via_usb(preferred_serial=preferred)
                except Exception as e:  # noqa: BLE001
                    ok, msg, address = False, f"Ошибка настройки Wi-Fi ADB: {e}", ""
                self._push(("phone_result", "wifi", ok, msg, address))

            threading.Thread(target=work, daemon=True).start()

        def _on_phone_qr(self):
            existing = getattr(self, "qr_dialog", None)
            if existing is not None and existing.winfo_exists():
                existing.lift()
                existing.focus_set()
                return
            if normalize_adb_mode(self.adb_mode_var.get()) != "wifi":
                self._set_adb_mode("wifi")
            self._set_phone_status(True, "Ожидаю сканирование QR-кода на телефоне…")
            QrPairDialog = _qr_pair_dialog_class(tk, messagebox)

            def connected(msg, address):
                self._apply_phone_result("wifi", True, msg, address)

            self.qr_dialog = QrPairDialog(self, on_connected=connected)

        def _apply_phone_result(self, mode, ok, msg, address):
            mode = normalize_adb_mode(mode)
            self.adb_mode_var.set(mode)
            if mode == "wifi" and address:
                self.adb_address_entry.configure(state="normal")
                self.adb_address_entry.delete(0, "end")
                self.adb_address_entry.insert(0, address)
                saved, err = save_vision_connection(mode="wifi", address=address, serial=address)
            else:
                saved, err = save_vision_connection(mode=mode)
            self._sync_adb_mode_buttons()
            if not saved:
                self._set_phone_status(False, f"Не удалось сохранить подключение: {err}")
                return
            self._set_phone_status(ok, msg)

        def _show_token_dialog(self, token_entry=None, tag_entry=None, on_saved=None):
            TokenHelpDialog = _token_help_dialog_class(tk, messagebox)
            return TokenHelpDialog(self, token_entry=token_entry, tag_entry=tag_entry, on_saved=on_saved)

        def _on_create_token(self):
            self._show_token_dialog()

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