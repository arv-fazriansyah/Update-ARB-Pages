// UPDATE ARB 2027 — UI browser (dark violet theme, glassmorphism).
// Semua pemrosesan berkas terjadi di perangkat pengguna.
import { unzipSync } from "./vendor/fflate.js";
import { FOLDER, YEAR } from "./config.js";
import {
  MIME_XLSB,
  NPSN,
  VERSION_URL,
  buildFileName,
  cleanVersi,
  inject,
  parseVersion,
} from "./lib/inject.js";

const SOURCE_ZIP = "./source/arb-source.zip";

const $ = (id) => document.getElementById(id);
const ui = {
  dropZone: $("dropZone"),
  fileInput: $("fileInput"),
  dropIcon: $("dropIcon"),
  dropCheck: $("dropCheck"),
  dropLabel: $("dropLabel"),
  dropFile: $("dropFile"),
  runBtn: $("runBtn"),
  runLabel: $("runLabel"),
  clearBtn: $("clearBtn"),
  progressWrap: $("progressWrap"),
  progressBar: $("progressBar"),
  progressStatus: $("progressStatus"),
  progressPct: $("progressPct"),
  result: $("result"),
  resultName: $("resultName"),
  resultMeta: $("resultMeta"),
  downloadLink: $("downloadLink"),
  againBtn: $("againBtn"),
  error: $("error"),
  errorTitle: $("errorTitle"),
  errorText: $("errorText"),
  srcInfo: $("srcInfo"),
  srcFolder: $("srcFolder"),
  appTitle: $("appTitle"),
  versionBadge: $("versionBadge"),
  versionText: $("versionText"),
};

let selectedFile = null;
let sourcePromise = null;
let versionPromise = null;
let busy = false;
let lastBlobUrl = null;

/* ---------- util ---------- */

const tick = () => new Promise((r) => setTimeout(r, 16));

function fmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/* ---------- versi ---------- */

async function fetchVersion() {
  try {
    const resp = await fetch("./api/version", { cache: "no-store" });
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.version) return cleanVersi(data.version);
    }
  } catch { /* fallback */ }
  try {
    const resp = await fetch(`${VERSION_URL}?npsn=${encodeURIComponent(NPSN)}`);
    if (resp.ok) return parseVersion(await resp.text());
  } catch { /* fallback */ }
  return YEAR;
}

function getVersion() {
  if (!versionPromise) {
    versionPromise = fetchVersion().then((v) => {
      if (ui.versionBadge && ui.versionText) {
        ui.versionText.textContent = v;
        ui.versionBadge.hidden = false;
        ui.versionBadge.classList.remove("is-skeleton");
      }
      return v;
    });
  }
  return versionPromise;
}

/* ---------- source ---------- */

function loadSource() {
  if (!sourcePromise) {
    sourcePromise = (async () => {
      const resp = await fetch(SOURCE_ZIP, { cache: "force-cache" });
      if (!resp.ok) throw new Error(`Gagal memuat source (HTTP ${resp.status}).`);
      const buf = await resp.arrayBuffer();
      if (buf.byteLength < 1024) throw new Error("Source kosong.");
      return buf;
    })().catch((e) => {
      sourcePromise = null;
      throw e;
    });
  }
  return sourcePromise;
}

/* ---------- worker ---------- */

let worker = null;

function getWorker() {
  if (worker === null) {
    try {
      worker = new Worker("./worker/inject-worker.js", { type: "module" });
    } catch {
      worker = false;
    }
  }
  return worker || null;
}

function runInject(targetBytes, sourceBytes) {
  const w = getWorker();
  if (!w) {
    const sourceFiles = unzipSync(new Uint8Array(sourceBytes));
    return Promise.resolve(inject(targetBytes, sourceFiles));
  }
  return new Promise((resolve, reject) => {
    const onMessage = (event) => {
      cleanup();
      const d = event.data || {};
      if (d.error) reject(new Error(d.error));
      else resolve({ bytes: new Uint8Array(d.bytes), replaced: d.replaced, added: d.added });
    };
    const onError = (event) => {
      cleanup();
      reject(new Error(event.message || "Worker gagal."));
    };
    const cleanup = () => {
      w.removeEventListener("message", onMessage);
      w.removeEventListener("error", onError);
    };
    w.addEventListener("message", onMessage);
    w.addEventListener("error", onError);
    const copy = targetBytes.slice();
    w.postMessage({ target: copy.buffer, source: sourceBytes }, [copy.buffer]);
  });
}

/* ---------- UI ---------- */

function setProgress(pct, text, state = "") {
  ui.progressWrap.hidden = false;
  ui.progressBar.style.width = `${pct}%`;
  ui.progressBar.className = `progress-bar${state ? ` ${state}` : ""}`;
  ui.progressPct.textContent = `${pct}%`;
  if (text) ui.progressStatus.textContent = text;
}

function resetProgress() {
  ui.progressWrap.hidden = true;
  ui.progressBar.style.width = "0%";
  ui.progressBar.className = "progress-bar";
  ui.progressPct.textContent = "0%";
  ui.progressStatus.textContent = "Siap";
}

function clearMessages() {
  ui.error.hidden = true;
  ui.errorText.textContent = "";
  ui.result.hidden = true;
  ui.downloadLink.removeAttribute("href");
}

function showIdle() {
  ui.dropZone.hidden = false;
  ui.runBtn.hidden = false;
  ui.clearBtn.hidden = true;
  ui.progressWrap.hidden = true;
}

function showProcessing() {
  ui.dropZone.hidden = true;
  ui.runBtn.hidden = true;
  ui.clearBtn.hidden = true;
  ui.progressWrap.hidden = false;
}

function showResult(newName, versi, size, replaced, added, url) {
  ui.resultName.textContent = newName;
  ui.resultMeta.textContent = `${fmtBytes(size)} · ${replaced} entri diganti, ${added} ditambah`;
  ui.downloadLink.href = url;
  ui.downloadLink.setAttribute("download", newName);
  ui.result.hidden = false;
  ui.result.focus();
}

function showError(title, msg) {
  ui.errorTitle.textContent = title;
  ui.errorText.textContent = msg;
  ui.error.hidden = false;
  ui.error.focus();
}

function setFile(file) {
  if (!file.name.toLowerCase().endsWith(".xlsb")) {
    clearMessages();
    showError("Format tidak sesuai", "Pilih berkas Excel berakhiran .xlsb.");
    resetProgress();
    return;
  }
  selectedFile = file;
  ui.dropFile.textContent = file.name;
  ui.dropZone.classList.add("has-file");
  ui.dropIcon.hidden = true;
  ui.dropCheck.hidden = false;
  ui.runBtn.disabled = false;
  ui.runLabel.textContent = "Update berkas";
  ui.clearBtn.hidden = false;
  clearMessages();
  resetProgress();
}

function resetAll() {
  selectedFile = null;
  ui.fileInput.value = "";
  ui.dropFile.textContent = "Belum ada berkas dipilih";
  ui.dropZone.classList.remove("has-file");
  ui.dropIcon.hidden = false;
  ui.dropCheck.hidden = true;
  ui.runBtn.disabled = true;
  ui.runLabel.textContent = "Update berkas";
  ui.clearBtn.hidden = true;
  ui.downloadLink.removeAttribute("href");
  clearMessages();
  resetProgress();
  showIdle();
  ui.dropZone.focus();
}

/* ---------- proses ---------- */

async function run() {
  if (!selectedFile || busy) return;
  busy = true;
  ui.runBtn.disabled = true;
  ui.runLabel.textContent = "Memproses…";
  clearMessages();
  showProcessing();
  setProgress(5, "Memeriksa versi…");

  try {
    const versi = await getVersion();

    setProgress(15, "Menyiapkan source…");
    const sourceBytes = await loadSource();
    await tick();

    setProgress(25, "Membaca berkas…");
    const targetBytes = new Uint8Array(await selectedFile.arrayBuffer());
    await tick();

    setProgress(40, "Update VBA dan ribbon — jangan tutup tab ini…", "processing");
    let hasil;
    try {
      hasil = await runInject(targetBytes, sourceBytes);
    } catch (err) {
      if (!getWorker()) throw err;
      console.warn("Worker gagal, fallback ke main thread:", err);
      worker = false;
      const sourceFiles = unzipSync(new Uint8Array(sourceBytes));
      hasil = inject(targetBytes, sourceFiles);
    }
    const { bytes, replaced, added } = hasil;

    setProgress(85, "Menyusun berkas hasil…");
    await tick();

    const newName = buildFileName(versi, selectedFile.name);
    const blob = new Blob([bytes], { type: MIME_XLSB });
    if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl);
    const url = URL.createObjectURL(blob);
    lastBlobUrl = url;

    setProgress(100, "Selesai", "complete");
    showResult(newName, versi, bytes.length, replaced, added, url);
  } catch (err) {
    console.error(err);
    setProgress(100, "Gagal", "error");
    showError(
      "Update gagal",
      `${err && err.message ? err.message : err}\n\n` +
        "Pastikan berkas .xlsb tidak rusak atau sedang dibuka di Excel, lalu coba lagi."
    );
  } finally {
    busy = false;
    ui.runBtn.disabled = !selectedFile;
    ui.runLabel.textContent = "Update berkas";
  }
}

/* ---------- events ---------- */

ui.dropZone.addEventListener("click", () => ui.fileInput.click());
ui.dropZone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    ui.fileInput.click();
  }
});
ui.fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) setFile(e.target.files[0]);
});
ui.dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  ui.dropZone.classList.add("drag");
});
ui.dropZone.addEventListener("dragleave", () => ui.dropZone.classList.remove("drag"));
ui.dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  ui.dropZone.classList.remove("drag");
  if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
});
ui.runBtn.addEventListener("click", run);
ui.clearBtn.addEventListener("click", resetAll);
ui.againBtn.addEventListener("click", resetAll);

// init
document.title = `ARB ${YEAR} Updater`;
if (ui.appTitle) ui.appTitle.textContent = `ARB ${YEAR} Updater`;
if (ui.srcFolder) ui.srcFolder.textContent = FOLDER;
getVersion();

// source info
fetch("./source/source.json", { cache: "force-cache" })
  .then((r) => (r.ok ? r.json() : null))
  .then((meta) => {
    if (!meta) return;
    if (ui.srcFolder && meta.folder) ui.srcFolder.textContent = meta.folder;
    const built = meta.built ? meta.built.slice(0, 10) : "";
    ui.srcInfo.textContent = `${meta.files.length} berkas${built ? ` · ${built}` : ""}`;
  })
  .catch(() => { ui.srcInfo.textContent = "35 berkas"; });