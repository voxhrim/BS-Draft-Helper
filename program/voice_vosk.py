import json
import os
import queue
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import sounddevice as sd
    from vosk import KaldiRecognizer, Model, SetLogLevel
except (ImportError, OSError) as e:
    print("Не удалось загрузить библиотеки голосового модуля:", e)
    print("Запусти launcher.py и нажми «Установить зависимости» (или: pip install -r requirements.txt).")
    if "PortAudio" in str(e):
        print("На Linux также нужен системный пакет PortAudio: sudo apt install libportaudio2")
    sys.exit(1)

SetLogLevel(-1)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # корень проекта


def model_candidates():
    """Папки, где ищем модель Vosk: переменная BS_VOSK_MODEL, дальше стандартные места (лаунчер ставит в первое)."""
    if os.name == "nt":
        default = r"C:\vosk\model-ru"
    else:
        default = os.path.join(os.path.expanduser("~"), ".local", "share", "bs-draft-helper", "vosk-model-ru")
    paths = []
    env = os.environ.get("BS_VOSK_MODEL")
    if env:
        paths.append(env)
    paths += [default, os.path.join(BASE_DIR, "data", "voice_model"), os.path.join(BASE_DIR, "data", "model-ru")]
    return paths


def resolve_model_dir():
    for p in model_candidates():
        if os.path.isdir(p):
            return p
    return None


MODEL_DIR = resolve_model_dir() or model_candidates()[0]
META_PATH = os.path.join(BASE_DIR, "data", "meta.json")
PORT = 8765
SAMPLE_RATE = 16000

# Очередь команд для всех подключённых вкладок браузера
cmd_queue = queue.Queue()
audio_queue = queue.Queue()

COMMANDS_WORDS = [
    "бан", "баны", "забань", "забанили", "разбан", "разбань", "убери", "сними",
    "пик", "пики", "пикай", "пикнули", "взяли", "бери", "выбери",
    "замени", "поменяй", "вместо", "на",
    "пикает", "красная", "красные", "синяя", "синие", "команда", "первые", "первый",
    "я", "пикаю", "мой", "слот", "буду",
    "первым", "вторым", "третьим", "четвертым", "пятым", "шестым",
    "один", "два", "три", "четыре", "пять", "шесть",
    "карта", "мапа", "фаза", "банов", "пиков", "готово",
    "совет", "рекомендация", "возьми",
    "отмена", "отмени", "назад", "шаг", "сброс", "новый", "драфт",
    "вольт", "сурдж", "сердж", "гейл", "гэйл", "брок", "шелли", "мипл", "байрон",
    "пайпер", "гас", "мель", "мелоди", "бель", "белль", "мистер", "пи", "эль", "примо",
    "ларри", "лори", "джуджу", "анджело", "корделиус", "кэндзи", "кенджи", "шейд",
    "лу", "бо", "мо", "эш", "мэг", "болт", "венди", "винс", "рей", "космо",
    "громовые", "лягушки", "старр", "нова", "дэмиан", "нори", "глоуи", "сириус",
    "наджия", "пирс", "джиджи", "кадзэ", "алли", "транк", "мина", "зигги", "луми",
    "финкс", "олли", "берри", "клэнси", "лили", "драко", "кит", "мико", "чарли",
    "чак", "перл", "даг", "хэнк", "мэйси", "виллоу", "мэнди", "грэй", "честер",
    "бастер", "сэм", "отис", "бонни", "джанет", "ева", "фэнг", "лола", "грифф",
    "базз", "гром", "сквик", "сту", "гавс", "эдгар", "нани", "беа", "сэнди",
    "бит", "восемь", "биби", "карл", "роза", "леон", "тик", "джин", "фрэнк",
    "пенни", "дэррил", "тара", "пэм", "поко", "ворон", "мортис", "динамайк",
    "нита", "джесси", "барли", "спайк", "рико", "булл", "кольт", "эмз", "макс",
    "джеки", "колетт", "амбер", "спраут", "арти",
]


def build_grammar():
    words = set(COMMANDS_WORDS)
    if os.path.exists(META_PATH):
        with open(META_PATH, "r", encoding="utf-8") as f:
            meta = json.load(f)
        for b in meta.get("brawlers", []):
            for field in ("nameRu",):
                val = (b.get(field) or "").lower().replace("ё", "е")
                for tok in val.replace("-", " ").replace(".", " ").split():
                    if len(tok) >= 2:
                        words.add(tok)
        for m in meta.get("maps", []):
            val = (m.get("nameRu") or "").lower().replace("ё", "е")
            for tok in val.replace("-", " ").replace("'", "").split():
                if len(tok) >= 2:
                    words.add(tok)
    words.add("[unk]")
    return json.dumps(sorted(words), ensure_ascii=False)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/poll"):
            items = []
            while True:
                try:
                    items.append(cmd_queue.get_nowait())
                except queue.Empty:
                    break
            body = json.dumps({"commands": items}, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(200)
            self._cors()
            self.end_headers()
            self.wfile.write(b"Vosk voice server running")


def audio_callback(indata, frames, time_info, status):
    audio_queue.put(bytes(indata))


def main():
    if MODEL_DIR is None or not os.path.isdir(MODEL_DIR):
        print("Не найдена папка модели Vosk. Проверены места:")
        for p in model_candidates():
            print("  -", p)
        print("Запусти launcher.py и нажми «Установить зависимости» (или распакуй vosk-model-small-ru-0.22 сюда).")
        sys.exit(1)

    print("Загружаю модель Vosk...")
    model = Model(MODEL_DIR)
    grammar = build_grammar()
    rec = KaldiRecognizer(model, SAMPLE_RATE, grammar)
    rec.SetWords(False)

    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"Локальный голосовой сервер запущен: http://127.0.0.1:{PORT}/poll")
    print("Говори команды (например: 'бан вольт эш мэг' или 'пикает красная команда')...")

    with sd.RawInputStream(
        samplerate=SAMPLE_RATE,
        blocksize=4000,
        dtype="int16",
        channels=1,
        callback=audio_callback,
    ):
        while True:
            data = audio_queue.get()
            if rec.AcceptWaveform(data):
                res = json.loads(rec.Result())
                text = res.get("text", "").replace("[unk]", "").strip()
                if text:
                    print(f"[>>] {text}")
                    cmd_queue.put(text)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nОстановлено.")