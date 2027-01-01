#!/usr/bin/env python3
"""Сборка портативной Windows-версии BS Draft Helper в dist/BS-Draft-Helper-portable.

Нужны:
  • готовый "BS Draft Helper.exe" (см. программу launcher_stub.c в program/);
  • распакованный Windows-Python 3.12 (python-build-standalone, install_only).
Запуск:
  python build_portable.py --python-win /path/to/windows-python
"""
import argparse
import os
import shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "dist", "BS-Draft-Helper-portable")
EXE = os.path.join(ROOT, "dist", "BS Draft Helper.exe")

SKIP_NAMES = {
    "__pycache__",
    "config.json",
    "vision_config.json",
    "brawler_embeddings.npz",
    "mobilenetv2-12.onnx",
    "train_vision_models.py",
    "logs",
}


def copy_tree(src, dst, skip=SKIP_NAMES):
    def ignore(_dir, names):
        return [n for n in names if n in skip or n.endswith((".pyc", ".pdb", ".tmp"))]
    shutil.copytree(src, dst, dirs_exist_ok=True, ignore=ignore)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--python-win", required=True, help="папка Windows-Python (где pythonw.exe)")
    ap.add_argument("--site-packages", help="папка с заранее установленными Windows-пакетами (numpy, cv2, vosk, onnxruntime…)")
    ap.add_argument("--voice-model", help="распакованная модель Vosk (папка с am/ и conf/)")
    args = ap.parse_args()

    if not os.path.isfile(os.path.join(args.python_win, "pythonw.exe")):
        raise SystemExit(f"В {args.python_win} нет pythonw.exe")
    if not os.path.isfile(EXE):
        raise SystemExit(f"Нет {EXE}: сначала собери его из program/launcher_stub.c")

    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    shutil.copy2(EXE, os.path.join(OUT, "BS Draft Helper.exe"))
    for name in ("LICENSE.md", "NOTICE.md"):
        shutil.copy2(os.path.join(ROOT, name), os.path.join(OUT, name))
    copy_tree(os.path.join(ROOT, "program"), os.path.join(OUT, "program"))
    copy_tree(os.path.join(ROOT, "web"), os.path.join(OUT, "web"))
    copy_tree(os.path.join(ROOT, "docs"), os.path.join(OUT, "docs"))
    copy_tree(os.path.join(ROOT, "maps"), os.path.join(OUT, "maps"))

    data_dst = os.path.join(OUT, "data")
    os.makedirs(data_dst)
    for item in ("meta.json", "brawlers", "brawlers_pins", "models", "scrcpy", "config.example.json"):
        src = os.path.join(ROOT, "data", item)
        if os.path.isdir(src):
            copy_tree(src, os.path.join(data_dst, item))
        elif os.path.isfile(src):
            shutil.copy2(src, os.path.join(data_dst, item))

    copy_tree(args.python_win, os.path.join(OUT, "runtime"))
    shutil.copy2(os.path.join(ROOT, "README.md"), os.path.join(OUT, "README.md"))

    if args.site_packages:
        if not os.path.isdir(args.site_packages):
            raise SystemExit(f"Нет папки с пакетами: {args.site_packages}")
        pkg_dst = os.path.join(OUT, "runtime", "Lib", "site-packages")
        if not os.path.isdir(pkg_dst):
            raise SystemExit(f"В runtime нет {pkg_dst}")
        copy_tree(args.site_packages, pkg_dst, skip={"__pycache__"})

    if args.voice_model:
        if not (os.path.isdir(os.path.join(args.voice_model, "am"))
                and os.path.isdir(os.path.join(args.voice_model, "conf"))):
            raise SystemExit(f"Модель Vosk неполная (нужны am/ и conf/): {args.voice_model}")
        copy_tree(args.voice_model, os.path.join(data_dst, "voice_model"), skip={"__pycache__"})

    # В релиз не должны попасть пользовательские настройки и токены.
    forbidden = [os.path.join(data_dst, n) for n in ("config.json", "vision_config.json")]
    leaked = [p for p in forbidden if os.path.exists(p)]
    if leaked:
        raise SystemExit(f"В сборку попали локальные настройки: {leaked}")
    print("OK:", OUT)


if __name__ == "__main__":
    main()
