# Smoke test UI: upload .xlsb, klik Update, tunggu selesai.
# Jalankan: Get-Content scripts/smoke-browser.py | python -m browser_use
#
# Catatan: inject berjalan sinkron di main thread (~10-20 s untuk file 26 MB),
# jadi jangan panggil js() selama proses; tunggu dulu, baru baca status.
import time

SAMPLE = r"C:\Users\Fazriansyah\Documents\Aplikasi Excel - Mentahan\v12.12.2026 - ARB - BOS 2027_final-SD_Cikalongwetan.xlsb"
URL = "http://127.0.0.1:8080/"


def safe_js(expr, tries=5):
    for _ in range(tries):
        try:
            return js(expr)
        except Exception as exc:  # main thread masih sibuk
            print("  (main thread sibuk:", type(exc).__name__, ")")
            time.sleep(5)
    return "<timeout>"


new_tab(URL)
wait_for_load()
time.sleep(1)

print("title :", safe_js("document.title"))
print("src   :", safe_js("document.getElementById('srcInfo').textContent"))

doc = cdp("DOM.getDocument", depth=-1)
node_id = cdp("DOM.querySelector", nodeId=doc["root"]["nodeId"], selector="input#file")["nodeId"]
cdp("DOM.setFileInputFiles", files=[SAMPLE], nodeId=node_id)
time.sleep(0.3)
print("file  :", safe_js("document.getElementById('trayFile').textContent"))
print("meta  :", safe_js("document.getElementById('factUkuran').textContent"))
print("btn   :", safe_js("document.getElementById('run').disabled"))

js("document.getElementById('run').click()")

# main thread harus tetap responsif karena inject jalan di worker
seen = []
for _ in range(60):
    try:
        cur = (
            js("document.getElementById('status').textContent"),
            js("document.getElementById('pct').textContent"),
        )
    except Exception:
        cur = ("<busy>", "?")
    if not seen or seen[-1] != cur:
        seen.append(cur)
        print("  ..", cur)
    if cur[0] in ("Selesai — unduhan dimulai", "Gagal"):
        break
    time.sleep(1)

print("status:", safe_js("document.getElementById('status').textContent"))
print("pct   :", safe_js("document.getElementById('pct').textContent"))
print("result:", safe_js("document.getElementById('result').innerText"))
print("err   :", safe_js("document.getElementById('err').innerText"))
print(
    "dl    :",
    safe_js(
        "(() => { const a = document.getElementById('dl');"
        " return a ? a.getAttribute('download') + ' | ' + a.href.slice(0, 12) : null })()"
    ),
)
