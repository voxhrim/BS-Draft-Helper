#!/usr/bin/env python3
"""Сборка архива мягкого обновления BS Draft Helper.

В архив попадают update.bat, BS Draft Helper.exe, LICENSE.md, NOTICE.md, код
приложения (program/, web/, docs/, maps/) и новые ONNX-классификаторы в
data/models/. Пользовательские data/config.json, data/vision_config.json, логи
и runtime/ не копируются, поэтому настройки и токен при обновлении не
затрагиваются.

Запуск: python build_update.py
"""
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
EXE = DIST / "BS Draft Helper.exe"
UPDATE_BAT = ROOT / "packaging" / "update.bat"
PAYLOAD_DIRS = ("program", "web", "docs", "maps")
PAYLOAD_FILES = (
    "data/meta.json",
    "data/models/bs_pick_cls.onnx",
    "data/models/bs_pick_cls.json",
    "data/models/bs_ban_cls.onnx",
    "data/models/bs_ban_cls.json",
)
SKIP_NAMES = {
    "__pycache__",
    "config.json",
    "vision_config.json",
    "brawler_embeddings.npz",
    "mobilenetv2-12.onnx",
    "train_vision_models.py",
    "logs",
}


def read_version():
    text = (ROOT / "program" / "version.py").read_text(encoding="utf-8")
    match = re.search(r'^VERSION\s*=\s*"([^"]+)"', text, re.MULTILINE)
    if not match:
        raise SystemExit("Не удалось прочитать VERSION из program/version.py")
    return match.group(1)


def ignore(_dir, names):
    return [name for name in names if name in SKIP_NAMES or name.endswith((".pyc", ".pdb", ".tmp"))]


def main():
    version = read_version()
    stage = ROOT / "build" / f"BS-Draft-Helper-update-v{version}"
    payload = stage / "payload"

    if not UPDATE_BAT.is_file():
        raise SystemExit(f"Нет {UPDATE_BAT}")
    if not EXE.is_file():
        raise SystemExit(f"Нет {EXE}: сначала соберите портативную сборку")
    for name in ("LICENSE.md", "NOTICE.md"):
        if not (ROOT / name).is_file():
            raise SystemExit(f"Нет {ROOT / name}")
    for name in PAYLOAD_DIRS:
        if not (ROOT / name).is_dir():
            raise SystemExit(f"Нет папки {ROOT / name}")
    for name in PAYLOAD_FILES:
        if not (ROOT / name).is_file():
            raise SystemExit(f"Нет файла {ROOT / name}")

    if stage.exists():
        shutil.rmtree(stage)
    payload.mkdir(parents=True)
    bat_bytes = UPDATE_BAT.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    (stage / "update.bat").write_bytes(bat_bytes)
    shutil.copy2(EXE, payload / "BS Draft Helper.exe")
    for name in ("LICENSE.md", "NOTICE.md"):
        shutil.copy2(ROOT / name, payload / name)
    for name in PAYLOAD_DIRS:
        shutil.copytree(ROOT / name, payload / name, ignore=ignore)
    for name in PAYLOAD_FILES:
        dst = payload / name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / name, dst)

    DIST.mkdir(exist_ok=True)
    zip_path = DIST / f"BS-Draft-Helper-update-v{version}.zip"
    files = sorted(p for p in stage.rglob("*") if p.is_file())
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in files:
            zf.write(path, path.relative_to(stage).as_posix())

    print("OK:", zip_path)


if __name__ == "__main__":
    main()
