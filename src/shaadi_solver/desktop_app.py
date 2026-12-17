"""Native Windows desktop entrypoint powered by pywebview and the local HTTP bridge."""

from __future__ import annotations

import sys
import tempfile
import threading
from pathlib import Path

import webview

from shaadi_solver.local_server import create_server


def get_base_dir() -> Path:
    """Return PyInstaller bundle directory when frozen, or repository root otherwise."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)  # type: ignore[attr-defined]
    return Path(__file__).resolve().parents[2]


class DesktopApi:
    """JavaScript-to-Python bridge exposed as window.pywebview.api."""

    def __init__(self) -> None:
        self._window: webview.Window | None = None

    def attach_window(self, window: webview.Window) -> None:
        self._window = window

    def save_csv(self, filename: str, content: str) -> dict[str, str | bool]:
        """Open a native Save File dialog and write CSV content to disk."""
        if self._window is None:
            return {"saved": False, "error": "Desktop window not initialized."}

        downloads_dir = Path.home() / "Downloads"
        initial_dir = downloads_dir if downloads_dir.is_dir() else Path(tempfile.gettempdir())

        result = self._window.create_file_dialog(
            webview.FileDialog.SAVE,
            directory=str(initial_dir),
            save_filename=filename or "shaadi_seating_plan.csv",
            file_types=("CSV files (*.csv)", "All files (*.*)"),
        )
        if not result:
            return {"saved": False, "cancelled": True}

        target_path = Path(result[0] if isinstance(result, (list, tuple)) else result)
        target_path.write_text(content, encoding="utf-8")
        return {"saved": True, "path": str(target_path)}


def main() -> None:
    """Start the local HTTP bridge on a free port and launch the pywebview window."""
    server = create_server(host="127.0.0.1", port=0)
    port = server.server_address[1]
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()

    storage_dir = Path(tempfile.gettempdir()) / "ShaadiSeatingSolver" / "webview"
    storage_dir.mkdir(parents=True, exist_ok=True)

    icon_candidate = get_base_dir() / "assets" / "shaadi_solver.ico"
    icon_path = str(icon_candidate) if icon_candidate.is_file() else None

    api = DesktopApi()
    window = webview.create_window(
        title="Shaadi Seating Solver",
        url=f"http://127.0.0.1:{port}/",
        js_api=api,
        width=1360,
        height=860,
        min_size=(1024, 680),
    )
    api.attach_window(window)

    try:
        start_kwargs: dict[str, object] = {"storage_path": str(storage_dir)}
        if icon_path is not None:
            start_kwargs["icon"] = icon_path
        webview.start(**start_kwargs)  # type: ignore[arg-type]
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
