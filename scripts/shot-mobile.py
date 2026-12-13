# Screenshot mobile (390x844) + uji state error.
# Jalankan: Get-Content scripts/shot-mobile.py | python -m browser_use
import time

URL = "http://127.0.0.1:8080/"
BAD = r"C:\Users\Fazriansyah\Project-AI\arb-web\public\source\source.json"
OUT_MOBILE = r"C:\Users\Fazriansyah\Project-AI\arb-web\.test-out\ui-mobile.png"
OUT_ERROR = r"C:\Users\Fazriansyah\Project-AI\arb-web\.test-out\ui-error.png"

goto_url(URL)
wait_for_load()

cdp(
    "Emulation.setDeviceMetricsOverride",
    width=390,
    height=844,
    deviceScaleFactor=2,
    mobile=True,
)
time.sleep(1)
print("lebar scroll:", js("document.documentElement.scrollWidth"), "px (target 390)")
print("tinggi kartu :", js("document.querySelector('.sheet').offsetHeight"), "px")
print("mobile:", capture_screenshot(OUT_MOBILE))

# berkas salah -> state error
doc = cdp("DOM.getDocument", depth=-1)
node_id = cdp("DOM.querySelector", nodeId=doc["root"]["nodeId"], selector="input#file")["nodeId"]
cdp("DOM.setFileInputFiles", files=[BAD], nodeId=node_id)
time.sleep(0.5)
print("err tampil:", js("!document.getElementById('err').hidden"))
print("err judul :", js("document.getElementById('errTitle').textContent"))
print("err pesan :", js("document.getElementById('errText').textContent"))
print("error:", capture_screenshot(OUT_ERROR))

cdp("Emulation.clearDeviceMetricsOverride")
