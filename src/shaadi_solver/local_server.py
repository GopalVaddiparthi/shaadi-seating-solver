"""Local HTTP bridge serving static frontend assets and routing /api/* through lambda_handler."""

from __future__ import annotations

import argparse
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .handler import lambda_handler


def get_base_dir() -> Path:
    """Return PyInstaller bundle directory when frozen, or repository root otherwise."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)  # type: ignore[attr-defined]
    return Path(__file__).resolve().parents[2]


class LocalBridgeHandler(BaseHTTPRequestHandler):
    """HTTP handler forwarding /api/* to lambda_handler and serving frontend/dist."""

    server_version = "ShaadiLocalBridge/1.0"

    def log_message(self, format: str, *args: object) -> None:  # noqa: A003
        # Suppress noisy default stderr logging during desktop/test runs
        return

    def _handle_api(self, method: str) -> None:
        path = self.path.split("?", 1)[0]
        content_len = int(self.headers.get("Content-Length", "0") or "0")
        body_str = ""
        if content_len > 0:
            body_str = self.rfile.read(content_len).decode("utf-8")

        event = {
            "version": "2.0",
            "rawPath": path,
            "requestContext": {
                "http": {
                    "method": method,
                    "path": path,
                }
            },
            "headers": {k.lower(): v for k, v in self.headers.items()},
            "body": body_str,
            "isBase64Encoded": False,
        }

        resp = lambda_handler(event, None)
        status_code = int(resp.get("statusCode", 200))
        headers = resp.get("headers", {})
        body_bytes = str(resp.get("body", "")).encode("utf-8")

        self.send_response(status_code)
        for key, value in headers.items():
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(body_bytes)))
        self.end_headers()
        if body_bytes:
            self.wfile.write(body_bytes)

    def _serve_static(self) -> None:
        dist_dir = (get_base_dir() / "frontend" / "dist").resolve()
        if not dist_dir.exists():
            msg = b'{"error": "frontend/dist not found"}'
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(msg)))
            self.end_headers()
            self.wfile.write(msg)
            return

        req_path = self.path.split("?", 1)[0].lstrip("/")
        candidate = (dist_dir / req_path).resolve() if req_path else (dist_dir / "index.html")

        # Prevent path traversal outside dist_dir
        if not candidate.is_relative_to(dist_dir) or not candidate.is_file():
            candidate = dist_dir / "index.html"

        if not candidate.is_file():
            self.send_response(404)
            self.end_headers()
            return

        mime_type, _ = mimetypes.guess_type(str(candidate))
        content = candidate.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime_type or "application/octet-stream")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._handle_api("OPTIONS")

    def do_GET(self) -> None:  # noqa: N802
        req_path = self.path.split("?", 1)[0]
        if req_path.startswith("/api/"):
            self._handle_api("GET")
        else:
            self._serve_static()

    def do_POST(self) -> None:  # noqa: N802
        req_path = self.path.split("?", 1)[0]
        if req_path.startswith("/api/"):
            self._handle_api("POST")
        else:
            self.send_response(405)
            self.end_headers()


def create_server(host: str = "127.0.0.1", port: int = 8000) -> ThreadingHTTPServer:
    """Create a configured ThreadingHTTPServer bound to host:port (port=0 for dynamic)."""
    return ThreadingHTTPServer((host, port), LocalBridgeHandler)


def run_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    """Start the local HTTP bridge and serve forever."""
    server = create_server(host=host, port=port)
    actual_port = server.server_address[1]
    print(f"Shaadi Seating Solver local server listening on http://{host}:{actual_port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Shaadi Seating Solver Local HTTP Bridge")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    run_server(host=args.host, port=args.port)
