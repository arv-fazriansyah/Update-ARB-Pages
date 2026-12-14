import time

SAMPLE = r"C:\Users\Fazriansyah\Documents\Aplikasi Excel - Mentahan\v12.12.2026 - ARB - BOS 2027_final-SD_Cikalongwetan.xlsb"
URL = "http://127.0.0.1:8788/"


def safe_js(expr, tries=5):
    for _ in range(tries):
        try:
            return js(expr)
        except Exception as exc:
            print("  (busy:", type(exc).__name__, ")")
            time.sleep(4)
    return "<timeout>"


new_tab(URL)
wait_for_load()
time.sleep(1)

print("title :", safe_js("document.title"))
print("ver   :", safe_js("document.getElementById('versionText').textContent"))

doc = cdp("DOM.getDocument", depth=-1)
node_id = cdp("DOM.querySelector", nodeId=doc["root"]["nodeId"], selector="input#fileInput")["nodeId"]
cdp("DOM.setFileInputFiles", files=[SAMPLE], nodeId=node_id)
time.sleep(0.4)
print("file  :", safe_js("document.getElementById('dropFile').textContent"))
print("btn   :", safe_js("document.getElementById('runBtn').disabled"))

js("document.getElementById('runBtn').click()")

for _ in range(90):
    try:
        st = js("document.getElementById('progressStatus').textContent")
        pct = js("document.getElementById('progressPct').textContent")
    except Exception:
        st, pct = "<busy>", "?"
    if pct in ("100%",) and st in ("Selesai", "Gagal"):
        break
    time.sleep(1)

print("status:", safe_js("document.getElementById('progressStatus').textContent"))
print("pct   :", safe_js("document.getElementById('progressPct').textContent"))
print("result:", safe_js("document.getElementById('result').innerText"))
print("err   :", safe_js("document.getElementById('errorText').textContent"))
print("note-visible:", safe_js("(() => { const n = document.querySelector('.note'); return n ? getComputedStyle(n).display + ' | ' + n.innerText : 'MISSING'; })()"))
print("dl    :", safe_js("(() => { const a = document.getElementById('downloadLink'); return a ? a.getAttribute('download') : null })()"))
