"""CLI entry point for build_source."""
import sys
import shutil
from pathlib import Path

from . import load_config
from .downloader import fetch_repo_root, DownloadError
from .builder import build_source, BuildError


def main() -> int:
    config = load_config()
    print(f"Fetching {config.github_repo} (branch: {config.github_branch})...")

    source_dir = None
    try:
        source_dir = fetch_repo_root(config)
        print(f"  source: {source_dir}")

        result = build_source(config, source_dir)
        print(f"Done: {result.zip_path.name} ({result.file_count} files, {result.zip_bytes:,} bytes)")
        print(f"Manifest: {result.json_path.name}")
        return 0

    except (DownloadError, BuildError) as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1
    except Exception as e:
        print(f"Unexpected error: {e}", file=sys.stderr)
        return 1
    finally:
        if source_dir and source_dir.exists():
            shutil.rmtree(source_dir.parent, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())