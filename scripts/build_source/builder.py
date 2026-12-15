"""Build the source zip and manifest."""
import hashlib
import json
import zipfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from . import Config


@dataclass
class BuildResult:
    zip_path: Path
    json_path: Path
    file_count: int
    zip_bytes: int
    built_at: str


class BuildError(Exception):
    pass


def build_zip(source_dir: Path, out_zip: Path, compress_level: int = 9) -> list[dict]:
    files = []
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED, compresslevel=compress_level) as zout:
        for p in sorted(source_dir.rglob("*")):
            if not p.is_file():
                continue
            arc = p.relative_to(source_dir).as_posix()
            data = p.read_bytes()
            zout.writestr(arc, data)
            files.append({
                "path": arc,
                "size": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
            })
    return files


def write_manifest(config: Config, files: list[dict], zip_bytes: int) -> None:
    built_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    meta = {
        "folder": config.arb_folder,
        "repo": config.github_repo,
        "branch": config.github_branch,
        "built": built_at,
        "zip_bytes": zip_bytes,
        "files": files,
    }
    config.out_json.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


def build_source(config: Config, source_dir: Path) -> BuildResult:
    files = build_zip(source_dir, config.out_zip, config.compress_level)
    zip_bytes = config.out_zip.stat().st_size
    write_manifest(config, files, zip_bytes)
    return BuildResult(
        zip_path=config.out_zip,
        json_path=config.out_json,
        file_count=len(files),
        zip_bytes=zip_bytes,
        built_at=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    )