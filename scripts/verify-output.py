"""Verifikasi silang hasil inject JS (fflate) memakai Python zipfile.

Jalankan: python scripts/verify-output.py "hasil.xlsb" "asli.xlsb" "public/source/arb-source.zip"

Membandingkan struktur zip hasil dengan harapan:
  - semua entry asli yang tidak ada di source tetap identik (hash + CRC)
  - semua entry source identik byte-per-byte
  - [Content_Types].xml dan relasi paket tidak berubah
"""
from __future__ import annotations

import hashlib
import sys
import zipfile
from pathlib import Path


def hashes(zf: zipfile.ZipFile) -> dict[str, str]:
    return {
        i.filename: hashlib.sha256(zf.read(i)).hexdigest() for i in zf.infolist()
    }


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)

    out, orig, src = (Path(p) for p in sys.argv[1:4])
    problems: list[str] = []

    with zipfile.ZipFile(out) as zout:
        bad = zout.testzip()
        if bad is not None:
            problems.append(f"CRC rusak: {bad}")
        else:
            print(f"OK   testzip() bersih ({len(zout.infolist())} entry)")

        out_h = hashes(zout)

    with zipfile.ZipFile(orig) as zorig:
        orig_h = hashes(zorig)

    with zipfile.ZipFile(src) as zsrc:
        src_h = hashes(zsrc)

    missing = [n for n in src_h if n not in out_h]
    if missing:
        problems.append(f"entry source hilang: {missing}")

    diff_src = [n for n in src_h if n in out_h and out_h[n] != src_h[n]]
    if diff_src:
        problems.append(f"isi entry source beda: {diff_src}")

    kept = [n for n in orig_h if n not in src_h]
    missing_orig = [n for n in kept if n not in out_h]
    if missing_orig:
        problems.append(f"entry asli hilang: {missing_orig}")

    diff_orig = [n for n in kept if n in out_h and out_h[n] != orig_h[n]]
    if diff_orig:
        problems.append(f"isi entry asli berubah: {diff_orig}")

    extra = [n for n in out_h if n not in orig_h and n not in src_h]
    if extra:
        problems.append(f"entry tak terduga: {extra}")

    print(f"OK   {len(kept)} entry asli dipertahankan identik")
    print(f"OK   {len(src_h)} entry source ditulis identik")

    for name in ("[Content_Types].xml", "_rels/.rels", "xl/workbook.bin"):
        if name in out_h and out_h.get(name) != orig_h.get(name):
            problems.append(f"{name} berubah")

    if problems:
        print("\nGAGAL")
        for p in problems:
            print(f"  - {p}")
        raise SystemExit(1)

    print("\nSEMUA CEK LULUS")


if __name__ == "__main__":
    main()
