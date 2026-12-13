"""Bandingkan ukuran & metode kompresi tiap entry zip (asli vs hasil inject).

Jalankan: python scripts/zip-stats.py "asli.xlsb" "hasil.xlsb"
"""
from __future__ import annotations

import sys
import zipfile
from collections import Counter
from pathlib import Path

METHOD = {0: "STORED", 8: "DEFLATE", 12: "BZIP2", 14: "LZMA", 93: "ZSTD"}


def stats(path: Path) -> None:
    with zipfile.ZipFile(path) as zf:
        infos = zf.infolist()
    methods = Counter(METHOD.get(i.compress_type, str(i.compress_type)) for i in infos)
    raw = sum(i.file_size for i in infos)
    comp = sum(i.compress_size for i in infos)
    print(f"{path.name}")
    print(f"  ukuran file di disk : {path.stat().st_size:>12,} byte")
    print(f"  total isi (mentah)  : {raw:>12,} byte")
    print(f"  total terkompresi   : {comp:>12,} byte")
    print(f"  rasio kompresi      : {comp / raw * 100:.1f}%")
    print(f"  metode              : {dict(methods)}")


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    for p in sys.argv[1:3]:
        stats(Path(p))
        print()


if __name__ == "__main__":
    main()
