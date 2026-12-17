"""Pure-Python packager for dist/shaadi_solver_lambda.zip (AWS Lambda Python 3.12 x86_64)."""

from __future__ import annotations

import argparse
import importlib.util
import json
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
SRC_PKG_DIR = ROOT_DIR / "src" / "shaadi_solver"
DIST_ZIP = ROOT_DIR / "dist" / "shaadi_solver_lambda.zip"

PYPI_PACKAGES = [
    "pydantic",
    "pydantic-core",
    "annotated-types",
    "typing-extensions",
]
LOCAL_MODULES = [
    "pydantic",
    "pydantic_core",
    "annotated_types",
    "typing_extensions",
]


def _pick_wheel_url(pkg_name: str, python_tag: str = "cp312") -> tuple[str, str] | None:
    """Query PyPI JSON metadata for a Linux x86_64 or pure-Python wheel."""
    url = f"https://pypi.org/pypi/{pkg_name}/json"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.load(resp)

    version = data["info"]["version"]
    files = data.get("releases", {}).get(version, [])

    # Prefer manylinux x86_64 wheel for cp312, else py3-none-any
    for item in files:
        fname: str = item.get("filename", "")
        if not fname.endswith(".whl"):
            continue
        if python_tag in fname and "manylinux" in fname and "x86_64" in fname:
            return item["url"], fname

    for item in files:
        fname = item.get("filename", "")
        if fname.endswith("-py3-none-any.whl"):
            return item["url"], fname

    return None


def _download_and_extract_wheels(stage_dir: Path) -> bool:
    """Download Linux x86_64 wheels from PyPI into stage_dir. Returns True on success."""
    try:
        for pkg in PYPI_PACKAGES:
            picked = _pick_wheel_url(pkg)
            if not picked:
                print(f"[warn] No matching Linux x86_64 wheel found on PyPI for {pkg}")
                return False
            wheel_url, fname = picked
            print(f"[download] {fname}")
            whl_path = stage_dir / fname
            urllib.request.urlretrieve(wheel_url, whl_path)
            with zipfile.ZipFile(whl_path, "r") as zf:
                zf.extractall(stage_dir)
            whl_path.unlink()
        return True
    except Exception as exc:  # noqa: BLE001
        print(f"[warn] PyPI wheel download failed ({exc}); falling back to local site-packages.")
        return False


def _copy_local_site_packages(stage_dir: Path) -> None:
    """Copy installed dependency packages from local Python environment as fallback."""
    for mod_name in LOCAL_MODULES:
        spec = importlib.util.find_spec(mod_name)
        if spec is None or spec.origin is None:
            print(f"[warn] Local module '{mod_name}' not found; skipping.")
            continue

        origin = Path(spec.origin)
        if origin.name == "__init__.py":
            src_path = origin.parent
            dst_path = stage_dir / mod_name
            shutil.copytree(
                src_path,
                dst_path,
                dirs_exist_ok=True,
                ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
            )
            print(f"[local] Copied package {mod_name} from {src_path}")
        else:
            shutil.copy2(origin, stage_dir / origin.name)
            print(f"[local] Copied module {origin.name} from {origin}")


def build_lambda_zip(local_only: bool = False) -> Path:
    """Build dist/shaadi_solver_lambda.zip and return its path."""
    if not SRC_PKG_DIR.is_dir():
        raise FileNotFoundError(f"Source package not found: {SRC_PKG_DIR}")

    DIST_ZIP.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        stage_dir = Path(tmp)

        downloaded = False if local_only else _download_and_extract_wheels(stage_dir)
        if not downloaded:
            # Clean any partial files before fallback
            for item in stage_dir.iterdir():
                if item.is_dir():
                    shutil.rmtree(item)
                else:
                    item.unlink()
            _copy_local_site_packages(stage_dir)

        shutil.copytree(
            SRC_PKG_DIR,
            stage_dir / "shaadi_solver",
            dirs_exist_ok=True,
            ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
        )

        if DIST_ZIP.exists():
            DIST_ZIP.unlink()

        with zipfile.ZipFile(DIST_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for file_path in sorted(stage_dir.rglob("*")):
                if file_path.is_dir():
                    continue
                if "__pycache__" in file_path.parts or file_path.suffix == ".pyc":
                    continue
                arcname = file_path.relative_to(stage_dir).as_posix()
                zf.write(file_path, arcname)

    size_mb = DIST_ZIP.stat().st_size / (1024 * 1024)
    print(f"[done] Built {DIST_ZIP} ({size_mb:.2f} MB)")
    return DIST_ZIP


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build AWS Lambda deployment ZIP.")
    parser.add_argument(
        "--local-only",
        action="store_true",
        help="Skip PyPI Linux wheel download and package local site-packages directly.",
    )
    args = parser.parse_args()
    build_lambda_zip(local_only=args.local_only)
