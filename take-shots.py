#!/usr/bin/env python3
"""Take Letter Heist's screenshots with headless Chromium: serve game/ via
serve.ts, open each ?shot= state from shots.json at 1280x800, and save JPEGs
(<=256 KiB, long side <=1280, short side >=480) into screenshots/.

The game renders its DOM synchronously, so plain --screenshot works; the
?shot= states drive the real state functions (see game/src/shots.js).
"""
import json
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
CHROME = str(Path.home() / ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome")
NODE = "/home/hatch/workspace/tools/node22/bin/node"
PORT = 8124

SHOTS = json.loads((ROOT / "shots.json").read_text())
(ROOT / "screenshots").mkdir(exist_ok=True)
tmp = ROOT / ".shots-tmp"
tmp.mkdir(exist_ok=True)

server = subprocess.Popen(
    [NODE, "serve.ts", "--port", str(PORT)], cwd=ROOT,
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
try:
    time.sleep(1.0)
    for shot in SHOTS:
        name = shot["name"]
        png = tmp / (name + ".png")
        url = f"http://127.0.0.1:{PORT}/{shot['query']}"
        r = subprocess.run(
            [CHROME, "--headless=new", "--no-sandbox", "--disable-gpu",
             "--hide-scrollbars", "--window-size=1280,800",
             "--virtual-time-budget=4000", f"--screenshot={png}", url],
            capture_output=True, text=True, timeout=120,
        )
        if not png.exists():
            print(f"FAILED {name}: {r.stdout[-300:]} {r.stderr[-300:]}")
            sys.exit(1)
        im = Image.open(png).convert("RGB")
        out = ROOT / "screenshots" / name
        quality = 88
        while quality >= 40:
            im.save(out, "JPEG", quality=quality, optimize=True)
            if out.stat().st_size <= 250 * 1024:
                break
            quality -= 8
        print(f"{name}: {im.size[0]}x{im.size[1]} {out.stat().st_size} bytes quality={quality}")
        png.unlink()
finally:
    server.terminate()

print("done")
