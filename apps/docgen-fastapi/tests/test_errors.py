from copy import deepcopy

from tests.conftest import CORRELATION_ID


def assert_problem(response, status: int, code: str) -> None:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/problem+json")
    problem = response.json()
    assert problem["status"] == status
    assert problem["code"] == code
    assert problem["correlationId"] == CORRELATION_ID
    assert "bytesBase64" not in problem


def test_hash_mismatch_is_a_typed_bad_request(client, correlation_headers, render_payload) -> None:
    render_payload["payloadSha256"] = "0" * 64
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert_problem(response, 400, "PAYLOAD_HASH_MISMATCH")


def test_missing_correlation_header_is_a_typed_bad_request(client, render_payload) -> None:
    response = client.post("/v1/render", json=render_payload)
    assert response.status_code == 400
    assert response.headers["content-type"].startswith("application/problem+json")
    problem = response.json()
    assert problem["code"] == "INVALID_REQUEST"
    assert problem["correlationId"] == "00000000-0000-0000-0000-000000000000"


def test_malformed_payload_is_a_typed_bad_request(
    client, correlation_headers, render_payload
) -> None:
    malformed = deepcopy(render_payload)
    del malformed["approval"]
    response = client.post("/v1/render", headers=correlation_headers, json=malformed)
    assert_problem(response, 400, "INVALID_REQUEST")


def test_unknown_fields_are_rejected(client, correlation_headers, render_payload) -> None:
    render_payload["rendererMakesApprovalDecision"] = True
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert_problem(response, 400, "INVALID_REQUEST")


def test_timestamp_without_timezone_is_rejected(
    client, correlation_headers, render_payload
) -> None:
    render_payload["approval"]["decidedAt"] = "2026-07-10T12:30:00"
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert_problem(response, 400, "INVALID_REQUEST")


def test_renderer_failure_returns_no_placeholder_bytes(
    client, correlation_headers, render_payload, monkeypatch
) -> None:
    def fail(_request):
        raise RuntimeError("injected renderer failure")

    monkeypatch.setattr("app.main.render_docx", fail)
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert_problem(response, 500, "RENDER_FAILED")
    assert "injected renderer failure" not in response.json()["detail"]
