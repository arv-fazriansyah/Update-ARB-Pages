"""Bangun public/source/arb-source.zip dari repo GitHub updateARB.

Isi zip = seluruh isi folder ARB {YEAR} (customUI + xl/vbaProject.bin),
path relatif terhadap folder tersebut. Dipakai oleh app browser-side.

Jalankan: python scripts/build-source.py
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "source"
OUT_ZIP = OUT_DIR / "arb-source.zip"
OUT_JSON = OUT_DIR / "source.json"


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    if not path.is_file():
        return env
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        env[key.strip()] = val.strip().strip('"').strip("'")
    return env


_ENV = load_env(ROOT / ".env")
GITHUB_REPO = os.environ.get("ARB_REPO") or _ENV.get("ARB_REPO", "arv-fazriansyah/updateARB")
GITHUB_BRANCHES = ["main", "master"]
ARB_FOLDER = os.environ.get("ARB_FOLDER") or _ENV.get("ARB_FOLDER", f"ARB {os.environ.get('ARB_YEAR') or _ENV.get('ARB_YEAR', '2027')}")


def download_repo() -> tuple[Path, str]:
    work = Path(tempfile.mkdtemp(prefix="arb-src-"))
    repo_zip = work / "repo.zip"
    for branch in GITHUB_BRANCHES:
        url = f"https://github.com/{GITHUB_REPO}/archive/refs/heads/{branch}.zip"
        try:
            urllib.request.urlretrieve(url, repo_zip)
        except Exception as exc:  # coba branch berikutnya
            print(f"  gagal {branch}: {exc}")
            continue
        print(f"  terunduh dari branch {branch}")
        with zipfile.ZipFile(repo_zip) as zf:
            zf.extractall(work / "x")
        roots = [p for p in (work / "x").iterdir() if p.is_dir()]
        if roots:
            return roots[0], branch
    raise SystemExit("Gagal mengunduh source dari GitHub.")


def main() -> None:
    print(f"Ambil {GITHUB_REPO} ...")
    repo_root, branch = download_repo()

    src = repo_root / ARB_FOLDER
    if not src.is_dir():
        raise SystemExit(f"Folder '{ARB_FOLDER}' tidak ada di repo.")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    tmp_zip = OUT_ZIP.with_suffix(".tmp.zip")

    files: list[dict] = []
    with zipfile.ZipFile(tmp_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
        for path in sorted(src.rglob("*")):
            if not path.is_file():
                continue
            arc = path.relative_to(src).as_posix()
            data = path.read_bytes()
            zout.writestr(arc, data)
            files.append(
                {
                    "path": arc,
                    "size": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(),
                }
            )

    shutil.move(str(tmp_zip), str(OUT_ZIP))
    shutil.rmtree(repo_root.parent, ignore_errors=True)

    meta = {
        "folder": ARB_FOLDER,
        "repo": GITHUB_REPO,
        "branch": branch,
        "built": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "zip_bytes": OUT_ZIP.stat().st_size,
        "files": files,
    }
    OUT_JSON.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    print(f"Selesai: {OUT_ZIP.name} ({len(files)} file, {OUT_ZIP.stat().st_size:,} byte)")
    print(f"Manifest: {OUT_JSON.name}")


if __name__ == "__main__":
    main()