"""辨識 voice/<場景>.mp3 每個字的時間，存成 voice/<場景>.words.json。只處理新的或重錄過的音檔。

在專案根目錄執行：python tools/align.py。第一次會下載約 3 GB 的 large-v3 模型。
"""
import json
import sys
from pathlib import Path

from faster_whisper import WhisperModel

sys.stdout.reconfigure(encoding="utf-8")
V = Path(__file__).resolve().parents[1] / "voice"
todo = [m for m in sorted(V.glob("*.mp3"))
        if not (w := m.with_suffix(".words.json")).exists() or w.stat().st_mtime < m.stat().st_mtime]
if todo:
    # 用 CPU：GPU 要另外裝 CUDA 函式庫，缺了會直接失敗
    model = WhisperModel("large-v3", device="cpu", compute_type="int8")
for m in todo:
    segs, _ = model.transcribe(str(m), language="zh", word_timestamps=True, condition_on_previous_text=False)
    words = [[w.word, round(w.start, 2), round(w.end, 2)] for s in segs for w in s.words]
    m.with_suffix(".words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    print(m.stem, "".join(w[0] for w in words), flush=True)
print(f"處理 {len(todo)} 段")
