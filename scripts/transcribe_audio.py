#!/usr/bin/env python3
"""Download audio (direct URLs or RSS feeds), cut into 16 kHz mono chunks,
transcribe with faster-whisper, write CSV + Markdown (text only).
For the owner's personal learning/testing only. Audio is NOT committed."""
import csv, hashlib, os, re, subprocess, sys, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

UA = {"User-Agent": "Mozilla/5.0 (personal-learning-test)"}


MAX_FILE = int(float(os.environ.get("MAX_FILE_MB", "100")) * 1048576)
MAX_TOTAL = int(float(os.environ.get("MAX_TOTAL_MB", "100")) * 1048576)
used = 0  # bytes downloaded in this run (audio + feeds)


def fetch(url, dest, limit=None):
    """Download with hard limits: checked via Content-Length before reading
    and again while streaming (servers may omit or lie about the header)."""
    global used
    limit = min(limit or MAX_FILE, MAX_FILE, MAX_TOTAL - used)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        cl = r.headers.get("Content-Length")
        if cl and int(cl) > limit:
            raise RuntimeError(f"too large by Content-Length: {int(cl)} > {limit} bytes")
        n = 0
        with open(dest, "wb") as f:
            while chunk := r.read(1 << 20):
                n += len(chunk)
                if n > limit:
                    f.close(); Path(dest).unlink(missing_ok=True)
                    raise RuntimeError(f"too large while streaming (> {limit} bytes)")
                f.write(chunk)
    used += n


def resolve(url, max_eps, tmp):
    """Return list of (audio_url, label). RSS feeds expand to enclosures."""
    if re.search(r"\.(xml|rss)(\?|$)|/feed/", url):
        p = tmp / "feed.xml"
        fetch(url, p)
        items = ET.parse(p).getroot().iter("item")
        out = []
        for it in items:
            enc = it.find("enclosure")
            if enc is not None and enc.get("url"):
                out.append((enc.get("url"), (it.findtext("title") or "")[:80]))
            if len(out) >= max_eps:
                break
        return out
    return [(url, "")]


def load_wav(path):
    """16 kHz mono PCM16 wav -> float32 array (avoids PyAV version issues)."""
    import wave
    import numpy as np
    with wave.open(str(path), "rb") as w:
        data = w.readframes(w.getnframes())
    return np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0


def main():
    urls, model_name, max_min, max_eps, out_dir = sys.argv[1:6]
    max_min, max_eps = int(max_min), int(max_eps)
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    audio_dir = Path("audio_work"); audio_dir.mkdir(exist_ok=True)
    tmp = Path("tmp_work"); tmp.mkdir(exist_ok=True)
    from faster_whisper import WhisperModel
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    rows = []
    for line in urls.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            targets = resolve(line, max_eps, tmp)
        except Exception as e:
            print("FAILED resolve", line, e); continue
        for aurl, label in targets:
            sid = hashlib.sha1(aurl.encode()).hexdigest()[:8]
            raw = audio_dir / f"{sid}.src"
            try:
                fetch(aurl, raw)
            except Exception as e:
                print("FAILED download", aurl, e); continue
            wav = audio_dir / f"{sid}.wav"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw),
                            "-t", str(max_min * 60), "-ar", "16000", "-ac", "1", str(wav)], check=True)
            chunk = 30
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-f", "segment",
                            "-segment_time", str(chunk), "-c", "copy",
                            str(audio_dir / f"{sid}_%04d.wav")], check=True)
            for i, c in enumerate(sorted(audio_dir.glob(f"{sid}_*.wav"))):
                segs, _ = model.transcribe(load_wav(c), language="de", beam_size=5, vad_filter=True)
                text = " ".join(s.text.strip() for s in segs).strip()
                t0 = i * chunk
                rows.append({"id": f"{sid}-{i:04d}", "text": text,
                             "time": f"{t0//60:02d}:{t0%60:02d}-{(t0+chunk)//60:02d}:{(t0+chunk)%60:02d}",
                             "source_url": aurl, "episode": label, "model": model_name,
                             "reliability": "не проверено на слух"})
                print(rows[-1]["id"], text[:80], flush=True)
            raw.unlink(missing_ok=True)
    fields = ["id", "text", "time", "source_url", "episode", "model", "reliability"]
    with open(out / "transcripts.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader(); w.writerows(rows)
    with open(out / "transcripts.md", "w", encoding="utf-8") as f:
        f.write(f"# Расшифровка (модель {model_name})\n\nДля личного обучения. Качество на швейцарском диалекте низкое, "
                "метка по умолчанию: не проверено на слух.\n\n| id | время | текст | источник | метка |\n|---|---|---|---|---|\n")
        for r in rows:
            f.write(f"| {r['id']} | {r['time']} | {r['text'].replace('|','/')} | {r['source_url']} | {r['reliability']} |\n")
    if not rows:
        sys.exit("No audio was transcribed")


main()
