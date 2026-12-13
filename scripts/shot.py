# Screenshot idle + selesai, sekaligus ukur tinggi kartu sebelum/sesudah.
# Jalankan: Get-Content scripts/shot.py | python -m browser_use
import time

URL = "http://127.0.0.1:8080/"
SAMPLE = r"C:\Users\Fazriansyah\Documents\Aplikasi Excel - Mentahan\v12.12.2026 - ARB - BOS 2027_final-SD_Cikalongwetan.xlsb"
OUT_HOME = r"C:\Users\Fazriansyah\Project-AI\arb-web\.test-out\ui-home.png"
OUT_DONE = r"C:\Users\Fazriansyah\Project-AI\arb-web\.test-out\ui-done.png"


def safe_js(expr, tries=3):
    for _ in range(tries):
        try:
            return js(expr)
        except Exception as exc:
            print("  (busy:", type(exc).__name__, ")")
            time.sleep(4)
    return "<timeout>"


HEIGHT = "document.querySelector('.sheet').getBoundingClientRect().height"

goto_url(URL)
wait_for_load()
time.sleep(1.5)
print("tinggi idle :", safe_js(HEIGHT), "px")
print("scrollH idle:", safe_js("document.documentElement.scrollHeight"), "px")
print("home:", capture_screenshot(OUT_HOME))

doc = cdp("DOM.getDocument", depth=-1)
node_id = cdp("DOM.querySelector", nodeId=doc["root"]["nodeId"], selector="input#file")["nodeId"]
cdp("DOM.setFileInputFiles", files=[SAMPLE], nodeId=node_id)
time.sleep(0.4)
print("nama :", safe_js("document.getElementById('trayFile').textContent"))

js("document.getElementById('run').click()")
for _ in range(60):
    status = safe_js("document.getElementById('status').textContent")
    if status in ("Selesai", "Gagal") or status == "<timeout>":
        break
    time.sleep(1)

print("status      :", status)
print("result nama :", safe_js("document.getElementById('resultName').textContent"))
print("result meta :", safe_js("document.getElementById('resultMeta').textContent"))
print("idle hidden :", safe_js("document.getElementById('idleView').hidden"))
time.sleep(0.8)
print("tinggi done :", safe_js(HEIGHT), "px")
print("scrollH done:", safe_js("document.documentElement.scrollHeight"), "px")
print("done :", capture_screenshot(OUT_DONE))
