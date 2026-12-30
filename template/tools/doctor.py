"""檢查環境缺什麼。在專案根目錄執行：python tools/doctor.py"""
import importlib.util
import shutil
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
node = shutil.which("node")
major = int(subprocess.run([node, "-v"], capture_output=True, text=True).stdout[1:].split(".")[0]) if node else 0
checks = [
    ("Python 3.10 以上", sys.version_info >= (3, 10), "https://www.python.org"),
    ("Node.js 20 以上", major >= 20, "https://nodejs.org"),
    ("ffmpeg、ffprobe", bool(shutil.which("ffmpeg") and shutil.which("ffprobe")), "https://ffmpeg.org，裝完要在 PATH 裡"),
    ("Python 套件", all(importlib.util.find_spec(m) for m in ("numpy", "faster_whisper")), "python -m pip install -r requirements.txt"),
    ("Remotion", (Path(__file__).resolve().parents[1] / "node_modules" / "remotion").exists(), "npm ci"),
]
for name, ok, fix in checks:
    print("OK  " if ok else "缺少", name, "" if ok else f"→ {fix}")
sys.exit(not all(ok for _, ok, _ in checks))
