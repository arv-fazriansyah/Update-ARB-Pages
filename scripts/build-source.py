#!/usr/bin/env python3
"""Bangun public/source/arb-source.zip dari repo GitHub updateARB.

Legacy wrapper yang memanggil modul baru scripts.build_source.
Jalankan: python scripts/build-source.py
"""
import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS_DIR))

from build_source.cli import main


if __name__ == "__main__":
    sys.exit(main())