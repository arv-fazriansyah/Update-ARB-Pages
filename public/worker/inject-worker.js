// Web Worker: jalankan inject() di luar main thread supaya UI tidak freeze.
// File 26 MB butuh ~10 s (unzip 169 MB mentah + deflate ulang), jadi ini
// penting agar progress bar dan tombol tetap hidup.
import { unzipSync } from "../vendor/fflate.js";
import { inject } from "../lib/inject.js";

self.onmessage = (event) => {
  const { target, source } = event.data || {};
  if (!(target instanceof ArrayBuffer) || !(source instanceof ArrayBuffer)) {
    self.postMessage({ error: "Data tidak lengkap." });
    return;
  }

  try {
    // unzip source zip di worker (di luar main thread)
    const sourceFiles = unzipSync(new Uint8Array(source));
    if (!Object.keys(sourceFiles).length) throw new Error("Source kosong.");

    const { bytes, replaced, added } = inject(new Uint8Array(target), sourceFiles);

    // salin ke buffer sendiri agar bisa di-transfer tanpa menyentuh memori fflate
    const out = bytes.slice().buffer;
    self.postMessage({ bytes: out, replaced, added }, [out]);
  } catch (err) {
    self.postMessage({ error: err && err.message ? err.message : String(err) });
  }
};
