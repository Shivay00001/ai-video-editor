#!/usr/bin/env python3
"""Live checks for AI Video Editor — curl the deployed app + hub and verify real markers.
Usage: python3 test_live.py [base_url]  (default https://apps.visionquantech.com)
Exit 0 only if every check passes."""
import subprocess, sys, hashlib, os

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "https://apps.visionquantech.com"
LOCAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html")

def curl(url):
    r = subprocess.run(["curl", "-s", "-o", "-", "-w", "\n%{http_code}", url],
                       capture_output=True, text=True, timeout=60)
    body, _, code = r.stdout.rpartition("\n")
    return body, int(code)

checks = []
def check(name, cond):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name)

# 1. live page
body, code = curl(BASE + "/ai-video-editor/")
check("live page 200", code == 200)
check("live title is the editor, not hub fallback",
      "AI Video Editor" in body and "VisionQuantech — Free AI Apps" not in body)
for marker in ["Timeline", "Export video", "Kinetic subtitles", "Break into scenes",
               "Ken Burns", "canvas", "MediaRecorder", "HTML Scene", "HyperFrames"]:
    check(f"live marker: {marker}", marker in body)
# 2. byte-identical to local build
local = open(LOCAL, "rb").read()
check("live page byte-identical to local index.html",
      hashlib.md5(body.encode()).hexdigest() == hashlib.md5(local).hexdigest())
check("local build size > 40KB", len(local) > 40000)
# 3. hub card + sitemap
hub, hcode = curl(BASE + "/")
check("hub 200", hcode == 200)
check("hub card present", "ai-video-editor" in hub)
sm, scode = curl(BASE + "/sitemap.xml")
check("sitemap 200", scode == 200)
check("sitemap entry present", "ai-video-editor" in sm)
# 4. no paid/external deps in the page (only the optional Groq endpoint, key-gated)
check("no other external fetch targets", body.count("https://") <= 2)

fails = [n for n, ok in checks if not ok]
print(f"LIVE: {len(checks) - len(fails)}/{len(checks)} passed")
sys.exit(1 if fails else 0)
