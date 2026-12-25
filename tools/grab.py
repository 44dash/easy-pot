"""Pull what is needed to write a recipe from a cooking video link.

    python tools/grab.py <tiktok/instagram/youtube link>

Writes to work/<id>/ (never published): info.txt (caption, creator), speech.txt
(words with times) and sheet_*.jpg (stills with times, so on-screen text can be read).
"""
import json, re, subprocess, sys, textwrap
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
FRAMES_PER_SHEET = 12


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True, encoding="utf-8", errors="replace").stdout


def main(url):
    info = json.loads(run("yt-dlp", "--no-update", "--no-warnings", "-J", "--no-playlist", url))
    out = ROOT / "work" / re.sub(r"\W+", "_", info["id"])
    out.mkdir(parents=True, exist_ok=True)
    video = out / "video.mp4"
    if not video.exists():
        run("yt-dlp", "--no-update", "--no-warnings", "--no-playlist", "-f", "b[ext=mp4]/bv*+ba/b",
            "--merge-output-format", "mp4", "-o", str(video), url)

    summary = "\n".join([
        f"id: {info['id']}", f"site: {info.get('extractor_key')}", f"link: {info.get('webpage_url')}",
        f"creator: @{info.get('uploader') or info.get('channel')}", f"seconds: {info.get('duration')}",
        "caption:", info.get("description") or info.get("title") or "(none)"])
    (out / "info.txt").write_text(summary, encoding="utf-8")
    print(summary)

    from faster_whisper import WhisperModel
    try:
        model = WhisperModel("large-v3", device="cuda", compute_type="float16")
        segments = list(model.transcribe(str(video), vad_filter=True)[0])
    except Exception as err:  # no GPU libraries: slower, still fine for a short video
        print(f"(GPU speech model unavailable: {err}; using the small one)")
        model = WhisperModel("small", device="cpu", compute_type="int8")
        segments = list(model.transcribe(str(video), vad_filter=True)[0])
    speech = "\n".join(f"[{s.start:5.1f}-{s.end:5.1f}] {s.text.strip()}" for s in segments) or "(no speech)"
    (out / "speech.txt").write_text(speech, encoding="utf-8")
    print("\nspeech:\n" + speech)

    make_sheets(video, out, float(info.get("duration") or 60))


def make_sheets(video, out, seconds):
    from PIL import Image, ImageDraw, ImageFont
    step = max(1.0, seconds / 36)
    for old in out.glob("f_*.jpg"):
        old.unlink()
    run("ffmpeg", "-y", "-v", "error", "-i", str(video), "-vf", f"fps=1/{step},scale=360:-2", str(out / "f_%03d.jpg"))
    frames = sorted(out.glob("f_*.jpg"))
    font = ImageFont.load_default(size=26)
    for n in range(0, len(frames), FRAMES_PER_SHEET):
        chunk = [Image.open(f) for f in frames[n:n + FRAMES_PER_SHEET]]
        w, h = chunk[0].size
        sheet = Image.new("RGB", (w * 6, h * -(-len(chunk) // 6)))
        for k, img in enumerate(chunk):
            x, y = (k % 6) * w, (k // 6) * h
            sheet.paste(img, (x, y))
            draw = ImageDraw.Draw(sheet)
            draw.rectangle((x, y, x + 84, y + 34), fill="black")
            draw.text((x + 6, y + 2), f"{(n + k) * step:.0f}s", fill="yellow", font=font)
        path = out / f"sheet_{n // FRAMES_PER_SHEET + 1}.jpg"
        sheet.save(path, quality=85)
        print("stills:", path)
    for f in frames:
        f.unlink()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(textwrap.dedent(__doc__))
    main(sys.argv[1])
