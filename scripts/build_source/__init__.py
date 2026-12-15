"""Configuration for build_source - reads from centralized config.json."""
import json
import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Config:
    year: int
    github_repo: str
    github_branch: str
    compress_level: int

    # Derived
    arb_folder: str = ""

    # Paths
    root: Path = Path()
    out_dir: Path = Path()
    out_zip: Path = Path()
    out_json: Path = Path()

    def __post_init__(self):
        object.__setattr__(self, "arb_folder", f"ARB {self.year}")
        object.__setattr__(self, "root", Path(__file__).resolve().parent.parent.parent)
        object.__setattr__(self, "out_dir", self.root / "public" / "source")
        object.__setattr__(self, "out_zip", self.out_dir / "arb-source.zip")
        object.__setattr__(self, "out_json", self.out_dir / "source.json")

    @property
    def archive_url(self) -> str:
        return f"https://github.com/{self.github_repo}/archive/refs/heads/{self.github_branch}.zip"


def load_config() -> Config:
    root = Path(__file__).resolve().parent.parent.parent
    config_file = root / "config.json"

    if config_file.is_file():
        with open(config_file, encoding="utf-8") as f:
            data = json.load(f)
    else:
        data = {}

    year = int(os.environ.get("ARB_YEAR", data.get("year", 2027)))
    github_repo = os.environ.get("ARB_REPO", data.get("repo", "arv-fazriansyah/updateARB"))
    github_branch = data.get("branch", "main")
    compress_level = 9

    return Config(
        year=year,
        github_repo=github_repo,
        github_branch=github_branch,
        compress_level=compress_level,
    )