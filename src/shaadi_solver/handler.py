"""AWS Lambda handler supporting API Gateway (v1/v2), Function URLs, and Step Functions."""

from __future__ import annotations

import base64
import json
from typing import Any

from pydantic import ValidationError

from . import __version__
from .models import SolveRequest
from .presets import build_demo_preset, build_stress_400_preset
from .solver import solve_seating

CORS_HEADERS: dict[str, str] = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}


def _http_response(status_code: int, payload: Any | None = None) -> dict[str, Any]:
    """Format an API Gateway / Function URL proxy response."""
    body = "" if payload is None else json.dumps(payload, default=str)
    return {
        "statusCode": status_code,
        "headers": dict(CORS_HEADERS),
        "body": body,
    }


def _extract_method_and_path(event: dict[str, Any]) -> tuple[str, str]:
    """Extract normalized HTTP method and path from API Gateway v1/v2 or Function URL events."""
    http_ctx = event.get("requestContext", {}).get("http", {})
    method = (
        event.get("httpMethod")
        or http_ctx.get("method")
        or "GET"
    ).upper()

    raw_path = (
        event.get("rawPath")
        or event.get("path")
        or http_ctx.get("path")
        or "/"
    )
    # Strip query string if present
    path = raw_path.split("?", 1)[0]
    # Normalize /api prefix used by local_server.py
    if path.startswith("/api/"):
        path = path[4:]
    elif path == "/api":
        path = "/"
    return method, path


def _parse_body(event: dict[str, Any]) -> dict[str, Any]:
    """Decode and parse JSON body from an HTTP proxy event."""
    raw_body = event.get("body")
    if raw_body is None or raw_body == "":
        raise ValueError("Request body is empty.")

    if isinstance(raw_body, dict):
        return raw_body

    if event.get("isBase64Encoded"):
        raw_body = base64.b64decode(raw_body).decode("utf-8")

    parsed = json.loads(raw_body)
    if not isinstance(parsed, dict):
        raise ValueError("JSON body must be an object.")
    return parsed


def lambda_handler(event: dict[str, Any] | None, context: Any = None) -> dict[str, Any]:
    """Unified entrypoint for API Gateway, Function URLs, and AWS Step Functions."""
    event = event or {}

    # Direct AWS Step Functions JSON invocation (no HTTP wrapper)
    is_http_event = (
        "httpMethod" in event
        or "rawPath" in event
        or "http" in event.get("requestContext", {})
    )
    if not is_http_event and "guests" in event:
        req = SolveRequest.model_validate(event)
        res = solve_seating(req)
        return res.model_dump()

    method, path = _extract_method_and_path(event)

    if method == "OPTIONS":
        return _http_response(204, None)

    if method == "GET" and path == "/health":
        return _http_response(
            200,
            {
                "status": "ok",
                "service": "shaadi-seating-solver",
                "version": __version__,
            },
        )

    if method == "GET" and path == "/preset/demo":
        return _http_response(200, build_demo_preset().model_dump())

    if method == "GET" and path == "/preset/stress400":
        return _http_response(200, build_stress_400_preset().model_dump())

    if method == "POST" and path == "/solve":
        try:
            payload = _parse_body(event)
        except (json.JSONDecodeError, ValueError, TypeError) as exc:
            return _http_response(
                400,
                {"error": "Invalid JSON request body", "detail": str(exc)},
            )

        try:
            req = SolveRequest.model_validate(payload)
        except ValidationError as exc:
            return _http_response(
                422,
                {"error": "Validation error", "detail": exc.errors()},
            )
        except ValueError as exc:
            return _http_response(
                422,
                {"error": "Validation error", "detail": str(exc)},
            )

        res = solve_seating(req)
        return _http_response(200, res.model_dump())

    return _http_response(
        404,
        {"error": "Not found", "method": method, "path": path},
    )
