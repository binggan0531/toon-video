"""渲染與檢查。在專案根目錄執行：

  python tools/render.py still intro:30 intro:120   單張截圖（場景:場景內格數）→ out/preview/
  python tools/render.py clip intro 0 45            連續畫面拼圖，看動作用 → out/preview/
  python tools/render.py final v1                   整支：大檔、小檔、檢查、縮圖總覽 → out/v1/
"""
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT, PRE = ROOT / "out", ROOT / "out" / "preview"
NPX = shutil.which("npx")
RENDER = ["--log=error"]
if sys.platform != "linux":
    RENDER.append("--gl=angle")  # 用顯示卡畫抖動濾鏡，快很多；Linux 主機常沒有顯示卡
if os.environ.get("REMOTION_LICENSE_KEY"):
    RENDER.append(f"--license-key={os.environ['REMOTION_LICENSE_KEY']}")


def run(*args, check=True):
    r = subprocess.run([str(a) for a in args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and r.returncode:
        sys.exit(f"失敗：{' '.join(map(str, args))}\n{(r.stdout + r.stderr)[-3000:]}")
    return r


def bundle(name):
    """每個版本用自己的 bundle，背景渲染時才能同時改程式、看預覽。"""
    run(NPX, "tsc", "--noEmit")
    run(NPX, "eslint", "src")
    dest = OUT / f"bundle-{name}"
    shutil.rmtree(dest, ignore_errors=True)
    # 關掉快取：同時打包兩個版本時，共用快取會互搶而崩潰
    run(NPX, "remotion", "bundle", "--out-dir", dest, "--bundle-cache=false", "--log=error")
    return dest


def render(b, mp4, want, *extra):
    """用格數判斷成敗：Node 在 Windows 收尾時偶爾崩潰，回傳錯誤碼但影片其實完整。"""
    mp4.unlink(missing_ok=True)
    r = run(NPX, "remotion", "render", b, "Toon", mp4, *extra, *RENDER, check=False)
    probe = run("ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", mp4, check=False)
    got = int((re.search(r"\d+", probe.stdout) or ["0"])[0])
    if got != want:
        sys.exit(f"渲染不完整：{got}/{want} 格\n{(r.stdout + r.stderr)[-3000:]}")


def data():
    return json.loads((ROOT / "src" / "data.json").read_text(encoding="utf-8"))


def scenes():
    return data()["scenes"]


def absolute(scene, frame):
    start = 0
    for s in scenes():
        if s["name"] == scene:
            assert 0 <= frame < s["durationInFrames"], f"{scene} 只有 {s['durationInFrames']} 格"
            return start + frame
        start += s["durationInFrames"]
    sys.exit(f"沒有場景 {scene}")


def still(specs):
    jobs = [(n, int(q), absolute(n, int(q))) for n, q in (s.split(":") for s in specs)]
    b = bundle("still")

    def one(job):
        n, q, at = job
        png = PRE / f"{n}_{q}.png"
        cmd = (NPX, "remotion", "still", b, "Toon", png, f"--frame={at}", *RENDER)
        if run(*cmd, check=False).returncode:  # 平行截圖偶爾連線失敗，重試一次
            run(*cmd)
        print(png)
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(one, jobs))


def clip(scene, a, b):
    lo, hi = absolute(scene, int(a)), absolute(scene, int(b))
    mp4, png = PRE / f"{scene}_{a}-{b}.mp4", PRE / f"{scene}_{a}-{b}.png"
    render(bundle("clip"), mp4, hi - lo + 1, f"--frames={lo}-{hi}")
    n = (hi - lo) // 2 + 1  # 一拍二，每兩格取一格
    run("ffmpeg", "-v", "error", "-y", "-i", mp4, "-vf", f"select='not(mod(n,2))',scale=640:-1,tile=4x{-(-n // 4)}:padding=6", "-frames:v", 1, png)
    print(png)


def final(version):
    dest = OUT / version
    raw, big, small = dest / "raw.mp4", dest / f"{version}.mp4", dest / f"{version}_小檔.mp4"
    if big.exists():
        sys.exit(f"{big} 已存在，請用新的版本號")
    want = sum(s["durationInFrames"] for s in scenes())
    b = bundle(version)
    dest.mkdir(exist_ok=True)
    render(b, raw, want)
    x264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    run("ffmpeg", "-v", "error", "-i", raw, *x264, "-crf", 24, "-c:a", "copy", big)
    run("ffmpeg", "-v", "error", "-i", raw, *x264, "-vf", "scale=1280:-2", "-crf", 27, "-tune", "animation", "-c:a", "aac", "-b:a", "128k", small)
    for f in ("final.srt", "script.txt"):
        shutil.copy(OUT / f, dest / f)
    log = run("ffmpeg", "-hide_banner", "-i", big, "-af", "volumedetect,silencedetect=n=-45dB:d=1.6",
              "-vf", "scale=320:-1,blackdetect=d=0.05:pix_th=0.1,freezedetect=n=0.0005:d=1.5", "-f", "null", "-").stderr
    secs = want / data()["fps"]
    run("ffmpeg", "-v", "error", "-y", "-i", big, "-vf", f"fps={48 / secs:.5f},scale=480:-1,tile=6x8", "-frames:v", 1, dest / "sheet.png")
    print(f"長度 {secs:.1f} 秒；大檔 {big.stat().st_size / 1e6:.0f} MB、小檔 {small.stat().st_size / 1e6:.0f} MB")
    print("\n".join(re.findall(r"(?:mean_volume|max_volume|silence_start|silence_end|black_start|lavfi\.freezedetect\.freeze_\w+).*", log)))
    print(dest / "sheet.png")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    PRE.mkdir(parents=True, exist_ok=True)
    cmd, *rest = sys.argv[1:] or [""]
    if not (ROOT / "src" / "data.json").exists():
        sys.exit("沒有 src/data.json，先跑 tools/build_data.py")
    if cmd not in ("still", "clip", "final") or not rest:
        sys.exit(__doc__)
    still(rest) if cmd == "still" else {"clip": clip, "final": final}[cmd](*rest)
