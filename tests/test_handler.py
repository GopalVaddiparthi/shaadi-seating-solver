"""Tests for AWS Lambda handler (API Gateway, Function URL, Step Functions, CORS)."""

from __future__ import annotations

import json

from shaadi_solver import build_demo_preset
from shaadi_solver.handler import lambda_handler


def test_health_endpoint() -> None:
    """GET /health returns 200 with service metadata."""
    event = {"httpMethod": "GET", "path": "/health"}
    resp = lambda_handler(event, None)

    assert resp["statusCode"] == 200
    body = json.loads(resp["body"])
    assert body == {
        "status": "ok",
        "service": "shaadi-seating-solver",
        "version": "1.0.0",
    }


def test_preset_demo_endpoint() -> None:
    """GET /preset/demo returns 200 with 32 guests and 12 rules."""
    event = {
        "version": "2.0",
        "rawPath": "/api/preset/demo",
        "requestContext": {"http": {"method": "GET", "path": "/api/preset/demo"}},
    }
    resp = lambda_handler(event, None)

    assert resp["statusCode"] == 200
    body = json.loads(resp["body"])
    assert len(body["guests"]) == 32
    assert len(body["rules"]) == 12


def test_solve_via_api_gateway_event() -> None:
    """POST /solve via API Gateway proxy event returns 200 with SolveResponse."""
    demo_payload = build_demo_preset(seed=42).model_dump()
    event = {
        "httpMethod": "POST",
        "path": "/solve",
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(demo_payload),
        "isBase64Encoded": False,
    }
    resp = lambda_handler(event, None)

    assert resp["statusCode"] == 200
    body = json.loads(resp["body"])
    assert body["status"] in ("optimal", "feasible")
    assert body["metrics"]["hard_violations"] == 0
    assert sum(a["occupancy"] for a in body["assignments"]) == 32


def test_solve_via_direct_step_functions_invocation() -> None:
    """Direct Step Functions JSON payload returns SolveResponse dict without HTTP wrapper."""
    demo_payload = build_demo_preset(seed=42).model_dump()
    res = lambda_handler(demo_payload, None)

    assert "statusCode" not in res
    assert res["status"] in ("optimal", "feasible")
    assert res["metrics"]["hard_violations"] == 0
    assert len(res["assignments"]) == 5


def test_cors_options_preflight() -> None:
    """OPTIONS * returns 204 with required CORS headers."""
    event = {
        "httpMethod": "OPTIONS",
        "path": "/solve",
    }
    resp = lambda_handler(event, None)

    assert resp["statusCode"] == 204
    assert resp["headers"]["Access-Control-Allow-Origin"] == "*"
    assert "Content-Type" in resp["headers"]["Access-Control-Allow-Headers"]
    assert "GET,POST,OPTIONS" in resp["headers"]["Access-Control-Allow-Methods"]


def test_solve_validation_error_returns_422() -> None:
    """Invalid SolveRequest payload returns 422 with validation details."""
    event = {
        "httpMethod": "POST",
        "path": "/solve",
        "body": json.dumps({"guests": []}),
        "isBase64Encoded": False,
    }
    resp = lambda_handler(event, None)

    assert resp["statusCode"] == 422
    body = json.loads(resp["body"])
    assert body["error"] == "Validation error"
    assert "detail" in body
