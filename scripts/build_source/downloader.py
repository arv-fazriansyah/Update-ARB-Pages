"""Download and extract GitHub repository archive."""
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from . import Config


class DownloadError(Exception):
    pass


def download_archive(url: str, dest: Path) -> None:
    try:
        urllib.request.urlretrieve(url, dest)
    except urllib.error.HTTPError as e:
        raise DownloadError(f"HTTP {e.code}: {e.reason}") from e
    except urllib.error.URLError as e:
        raise DownloadError(f"Network error: {e.reason}") from e


def extract_archive(zip_path: Path, extract_dir: Path) -> Path:
    with zipfile.ZipFile(zip_path) as zf:
        zf.extractall(extract_dir)
    roots = [p for p in extract_dir.iterdir() if p.is_dir()]
    if not roots:
        raise DownloadError("No root directory found in archive")
    return roots[0]


def fetch_repo_root(config: Config) -> Path:
    with tempfile.TemporaryDirectory(prefix="arb-src-") as td:
        td_path = Path(td)
        zip_path = td_path / "repo.zip"
        download_archive(config.archive_url, zip_path)
        repo_root = extract_archive(zip_path, td_path)
        src_folder = repo_root / config.arb_folder
        if not src_folder.is_dir():
            raise DownloadError(f"Folder '{config.arb_folder}' not found in repo")
        persistent = Path(tempfile.mkdtemp(prefix="arb-persist-")) / config.arb_folder
        import shutil
        shutil.copytree(src_folder, persistent)
        return persistent