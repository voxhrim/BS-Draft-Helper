#!/usr/bin/env python3
"""Локальный сервер и прокси для BS Draft Helper."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlparse
from urllib.request import Request, urlopen
import json
import os
import re

from version import VERSION

HOST = "127.0.0.1"
PORT = 8000
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)   # корень проекта: data/, maps/, web/, logs/
WEB_DIR = os.path.join(BASE_DIR, "web")
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config.json")
BS_API_BASE = "https://api.brawlstars.com/v1"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) BS-Draft-Helper/1.0"

DEFAULT_CONFIG = {
    "apiToken": "",
    "playerTag": "",
    "allowedIp": "",
    "settings": {
        "uiLang": "en",
        "gameLang": "en",
        "strictPower11": True,
        "penalizeHypercharge": True,
        "penalizeBuffies": False,
        "useSeasonalRotation": True,
        "compactScale": 0.92,
        "sortMode": "power",
        "showAllInRecs": False,
        "bluePicksFirst": True,
        "mySlotIndex": 0,
        "favorites": [],
        "seasonalMaps": [],
    },
}


def load_config():
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    merged = dict(DEFAULT_CONFIG)
                    merged.update(data)
                    settings = dict(DEFAULT_CONFIG["settings"])
                    if isinstance(data.get("settings"), dict):
                        settings.update(data["settings"])
                    merged["settings"] = settings
                    return merged
        except (OSError, json.JSONDecodeError):
            pass
    return json.loads(json.dumps(DEFAULT_CONFIG))


def save_config(cfg):
    os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
    tmp = CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp, CONFIG_PATH)
    try:
        os.chmod(CONFIG_PATH, 0o600)  # в config.json лежит API-токен
    except OSError:
        pass


def clean_token(raw):
    token = str(raw or "").strip().strip('"').strip("'")
    if token.lower().startswith("bearer "):
        token = token[7:]
    return re.sub(r"\s+", "", token)


def is_placeholder_token(token):
    # Маска из веб-формы и текст-заглушка не должны попадать в config.json как токен.
    return "•" in token or "ВСТАВЬТЕ_СЮДА" in token


def get_token(headers):
    for raw in (
        headers.get("X-BS-Token", ""),
        os.environ.get("BS_API_TOKEN", ""),
        load_config().get("apiToken", ""),
    ):
        cleaned = clean_token(raw)
        if cleaned and not is_placeholder_token(cleaned):
            return cleaned
    return ""


def normalize_tag(raw_tag):
    tag = str(raw_tag or "").strip().upper().lstrip("#")
    if not tag or not re.fullmatch(r"[0-9A-Z]+", tag):
        return ""
    return f"#{tag}"


def fetch_upstream(url, headers=None, timeout=15):
    req_headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    req = Request(url, headers=req_headers, method="GET")
    try:
        with urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read().decode("utf-8", errors="replace")
    except HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="replace")
    except (URLError, TimeoutError, OSError) as e:
        err = json.dumps(
            {"error": "upstream_error", "message": str(e)}, ensure_ascii=False
        )
        return 502, err


class DraftHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def translate_path(self, path):
        # статика лежит в web/, а meta.json и картинки карт — в data/ и maps/ корня проекта
        rel = unquote(urlparse(path).path).lstrip("/")
        if rel == "data/meta.json":
            return os.path.join(BASE_DIR, "data", "meta.json")
        if rel.startswith("maps/"):
            full = os.path.normpath(os.path.join(BASE_DIR, rel))
            if os.path.dirname(full) == os.path.join(BASE_DIR, "maps"):
                return full
        return super().translate_path(path)

    def send_json(self, status, payload):
        text = (
            json.dumps(payload, ensure_ascii=False, indent=2)
            if isinstance(payload, (dict, list))
            else str(payload)
        )
        raw = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self._cache_control_sent = True
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def end_headers(self):
        # Статика (html/js/css) всегда перепроверяется у сервера: после обновления
        # файлов браузер не должен показывать закешированную старую версию.
        if not getattr(self, "_cache_control_sent", False):
            self.send_header("Cache-Control", "no-cache")
        self._cache_control_sent = False
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def _host_ok(self):
        # Защита от DNS-rebinding: сервер слушает только localhost и не должен
        # отвечать на запросы, пришедшие под чужим именем хоста.
        host = (self.headers.get("Host") or "").strip().lower()
        return host in ("127.0.0.1:8000", "localhost:8000", "[::1]:8000")

    def _origin_ok(self):
        # Защита от CSRF: браузер шлёт Origin на POST; чужой сайт его не подделает.
        origin = (self.headers.get("Origin") or "").strip().lower()
        if not origin:
            return True
        host = (self.headers.get("Host") or "").strip().lower()
        return origin in (f"http://{host}", f"https://{host}")

    def _guard(self, post=False):
        if not self._host_ok():
            self.send_json(403, {"error": "forbidden_host"})
            return False
        if post:
            if not self._origin_ok():
                self.send_json(403, {"error": "forbidden_origin"})
                return False
            ctype = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if ctype != "application/json":
                self.send_json(415, {"error": "json_required"})
                return False
        return True

    def require_bs_headers(self):
        token = get_token(self.headers)
        if not token:
            self.send_json(
                400,
                {
                    "error": "missing_token",
                    "message": "Set API token in config.json or Settings.",
                },
            )
            return None
        return {"Authorization": f"Bearer {token}"}

    def do_GET(self):
        if not self._guard():
            return
        path = urlparse(self.path).path

        if os.path.basename(path).lower() == "config.json":
            return self.send_json(403, {"error": "forbidden"})

        if path == "/api/config":
            cfg = load_config()
            token = clean_token(cfg.get("apiToken", ""))
            has_token = bool(token and "ВСТАВЬТЕ_СЮДА" not in token)
            return self.send_json(
                200,
                {
                    "playerTag": cfg.get("playerTag", ""),
                    "allowedIp": cfg.get("allowedIp", ""),
                    "hasToken": has_token,
                    "settings": cfg.get("settings", {}),
                },
            )

        if path == "/api/ip":
            status, body = fetch_upstream("https://api.ipify.org?format=json")
            return self.send_json(status, body)

        if path.startswith("/api/bs/player/"):
            headers = self.require_bs_headers()
            if headers is None:
                return
            raw_tag = unquote(path[len("/api/bs/player/") :])
            tag = normalize_tag(raw_tag)
            if not tag:
                return self.send_json(400, {"error": "invalid_tag"})
            status, body = fetch_upstream(
                f"{BS_API_BASE}/players/{quote(tag, safe='')}", headers
            )
            return self.send_json(status, body)

        if path == "/api/bs/brawlers":
            headers = self.require_bs_headers()
            if headers is None:
                return
            status, body = fetch_upstream(f"{BS_API_BASE}/brawlers", headers)
            return self.send_json(status, body)

        if path == "/api/bs/events":
            headers = self.require_bs_headers()
            if headers is None:
                return
            status, body = fetch_upstream(f"{BS_API_BASE}/events/rotation", headers)
            return self.send_json(status, body)

        if path == "/":
            self.path = "/index.html"

        return super().do_GET()

    def do_POST(self):
        if not self._guard(post=True):
            return
        path = urlparse(self.path).path
        if path != "/api/config":
            return self.send_json(404, {"error": "not_found"})

        try:
            length = int(self.headers.get("Content-Length", "0") or "0")
        except ValueError:
            return self.send_json(400, {"error": "invalid_body"})
        if length <= 0 or length > 200_000:
            return self.send_json(400, {"error": "invalid_body"})

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError):
            return self.send_json(400, {"error": "invalid_json"})
        if not isinstance(body, dict):
            return self.send_json(400, {"error": "invalid_body"})

        cfg = load_config()
        if isinstance(body.get("playerTag"), str):
            cfg["playerTag"] = body["playerTag"].strip()
        if isinstance(body.get("allowedIp"), str):
            cfg["allowedIp"] = body["allowedIp"].strip()
        if isinstance(body.get("apiToken"), str):
            new_tok = clean_token(body["apiToken"])
            if new_tok and not is_placeholder_token(new_tok):
                cfg["apiToken"] = new_tok
        if isinstance(body.get("settings"), dict):
            cfg["settings"].update(body["settings"])

        save_config(cfg)
        return self.send_json(200, {"ok": True})

    def log_message(self, format, *args):
        print(f"[{self.address_string()}] {format % args}")


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), DraftHandler)
    print(f"BS Draft Helper v{VERSION} running at http://{HOST}:{PORT}/")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...")
        server.server_close()