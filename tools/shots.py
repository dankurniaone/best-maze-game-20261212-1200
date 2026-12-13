#!/usr/bin/env python3
"""Render Floodline screenshots with headless Chrome: real renders of the
game's own code via its ?shot= poses, saved as JPEGs under the 256 KiB
gate. Run with a python that has Pillow."""
import functools
import http.server
import os
import subprocess
import threading

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.path.expanduser(
    "~/.cache/ms-playwright/chromium_headless_shell-1255/"
    "chrome-headless-shell-linux64/chrome-headless-shell")
SHOTS = [
    ("1-cover.jpg", "cover"),
    ("2-drain.jpg", "drain"),
    ("3-deep.jpg", "deep"),
    ("4-win.jpg", "win"),
]


def main():
    handler = functools.partial(
        http.server.SimpleHTTPRequestHandler, directory=os.path.join(ROOT, "game"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    out_dir = os.path.join(ROOT, "screenshots")
    os.makedirs(out_dir, exist_ok=True)
    for old in os.listdir(out_dir):
        os.remove(os.path.join(out_dir, old))
    for name, pose in SHOTS:
        png = os.path.join(out_dir, name + ".png")
        subprocess.run([
            CHROME, "--headless", "--disable-gpu", "--no-sandbox",
            "--hide-scrollbars", "--window-size=1280,800",
            "--virtual-time-budget=4000",
            f"--screenshot={png}",
            f"http://127.0.0.1:{port}/index.html?shot={pose}",
        ], check=True, capture_output=True)
        img = Image.open(png).convert("RGB")
        os.remove(png)
        dest = os.path.join(out_dir, name)
        for quality in (88, 80, 72, 64):
            img.save(dest, "JPEG", quality=quality)
            if os.path.getsize(dest) <= 250 * 1024:
                break
        print(name, img.size, os.path.getsize(dest), "bytes")
    server.shutdown()


if __name__ == "__main__":
    main()
