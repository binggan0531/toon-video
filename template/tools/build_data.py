"""講稿＋旁白 → src/data.json（每句開始的格數、字幕）、public/audio/*.wav、out/final.srt、out/script.txt。

在專案根目錄執行：
  python tools/build_data.py           正式版，先跑 align.py
  python tools/build_data.py --draft   還沒有旁白：無聲，用字數估時間，只用來試跑和看構圖
"""
import json
import re
import subprocess
import sys
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FPS, LEAD, TAIL, MAX_CHARS = 30, 0.35, 0.6, 22
CHARS_PER_SEC = 4.5
LOUD = "loudnorm=I=-18:TP=-2"


def run(*args):
    r = subprocess.run([str(a) for a in args], capture_output=True, text=True, encoding="utf-8")
    assert r.returncode == 0, r.stderr[-2000:]
    return r


def char_times(name, text, words):
    """講稿每個字的開始時間。辨識結果有簡體和同音字，所以只拿相同的字當錨點，其餘內插。"""
    heard = []
    for w, a, b in words:
        w = re.sub(r"\W", "", w)
        heard += [(c, a + (b - a) * i / len(w)) for i, c in enumerate(w)]
    idx = [i for i, c in enumerate(text) if re.match(r"\w", c)]
    blocks = SequenceMatcher(None, "".join(text[i] for i in idx), "".join(c for c, _ in heard),
                             autojunk=False).get_matching_blocks()
    anchors = [(idx[m.a + n], heard[m.b + n][1]) for m in blocks for n in range(m.size)]
    assert len(anchors) > 0.4 * len(idx), f"{name}: 旁白和講稿對不起來（{len(anchors)}/{len(idx)}）"
    pts = [(0, words[0][1])] + [p for p in anchors if p[0] > 0] + [(len(text), words[-1][2])]
    return np.interp(range(len(text) + 1), *zip(*pts))


def onset_snapper(mp3):
    """辨識會把停頓算進下一個字，讓字幕偏早；時間落在靜音附近時，改成靜音結束、真正出聲的時刻。"""
    log = run("ffmpeg", "-hide_banner", "-i", mp3, "-af", f"{LOUD},silencedetect=n=-38dB:d=0.2", "-f", "null", "-").stderr
    gaps = list(zip(*[[float(x) for x in re.findall(rf"silence_{n}: (-?[\d.]+)", log)] for n in ("start", "end")]))
    return lambda t: next((e for b, e in gaps if b - 0.3 <= t <= e + 0.1), t)


def split_line(line):
    """句號、問號、驚嘆號一定換字幕；太長再依逗號等標點切。"""
    out = []
    for sent in re.findall(r"[^。？！]+[。？！]*", line):
        cur = ""
        for part in re.split(r"(?<=[，、：；])", sent):
            if cur and len(cur) + len(part) > MAX_CHARS:
                out.append(cur)
                cur = ""
            cur += part
        out.append(cur)
    return out


def draft_cues(lines):
    t, starts, cues = 0.0, [], []
    for line in lines:
        starts.append(t)
        for chunk in split_line(line):
            end = t + len(chunk) / CHARS_PER_SEC
            cues.append([t, end, chunk.strip().rstrip("，、：；。")])
            t = end
    return starts, cues


def cues_for(name, lines, mp3):
    """回傳 (每句開始秒數, [[開始, 結束, 字幕]])。"""
    text = "".join(lines)
    words = json.loads(mp3.with_suffix(".words.json").read_text(encoding="utf-8"))
    at, snap, starts, cues, pos = char_times(name, text, words), onset_snapper(mp3), [], [], 0
    for line in lines:
        starts.append(float(snap(at[pos])))
        for chunk in split_line(line):
            cues.append([float(snap(at[pos])), float(at[pos + len(chunk)]), chunk.strip().rstrip("，、：；。")])
            pos += len(chunk)
    for c, nxt in zip(cues, cues[1:]):
        c[1] = nxt[0]
    assert all(a < b for a, b, _ in cues), f"{name}: 字幕時間順序錯誤"
    return starts, cues


def stamp(s):
    ms = round(s * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    draft = "--draft" in sys.argv
    cfg = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
    audio, out = ROOT / "public" / "audio", ROOT / "out"
    audio.mkdir(parents=True, exist_ok=True)
    out.mkdir(exist_ok=True)
    scenes, srt, clock = [], [], 0
    for s in cfg["scenes"]:
        name, lines = s["name"], s["lines"]
        starts, cues, wav, frames = [], [], None, round(s.get("holdSeconds", 0) * FPS)
        if lines and draft:
            starts, cues = draft_cues(lines)
            frames = round((LEAD + cues[-1][1] + TAIL) * FPS)
        elif lines:
            mp3, wav = ROOT / "voice" / f"{name}.mp3", audio / f"{name}.wav"
            assert mp3.with_suffix(".words.json").exists(), f"缺 {mp3.name} 或它的 .words.json，先放旁白並跑 align.py（試跑用 --draft）"
            starts, cues = cues_for(name, lines, mp3)
            run("ffmpeg", "-y", "-v", "error", "-i", mp3, "-af",
                f"{LOUD},adelay={int(LEAD * 1000)}:all=1,apad=pad_dur={TAIL}", "-ar", 48000, "-ac", 2, wav)
            frames = round(float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav).stdout) * FPS)
        assert frames > 0, f"{name}: 沒有旁白的場景要給 holdSeconds"
        srt += [(clock / FPS + a + LEAD, clock / FPS + b + LEAD, t) for a, b, t in cues]
        scenes.append({"name": name, "audio": f"audio/{name}.wav" if wav else None, "durationInFrames": frames,
                       "lines": [round((t + LEAD) * FPS) for t in starts],
                       "cues": [{"text": t, "startMs": round((a + LEAD) * 1000), "endMs": round((b + LEAD) * 1000)} for a, b, t in cues]})
        clock += frames
        print(f"{name:10} {frames / FPS:6.1f}s  每句開始格 {scenes[-1]['lines']}")
    assert clock / FPS <= cfg["maxSeconds"], f"總長 {clock / FPS:.0f} 秒，超過上限 {cfg['maxSeconds']} 秒"
    (ROOT / "src" / "data.json").write_text(json.dumps({"fps": FPS, "scenes": scenes}, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "final.srt").write_text("".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{t}\n\n" for i, (a, b, t) in enumerate(srt, 1)), encoding="utf-8")
    (out / "script.txt").write_text("\n\n".join("\n".join(s["lines"]) for s in cfg["scenes"] if s["lines"]), encoding="utf-8")
    print(f"總長 {clock / FPS:.1f} 秒" + ("（草稿：無聲，時間是估的）" if draft else ""))


if __name__ == "__main__":
    main()
