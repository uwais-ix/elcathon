import base64
import hashlib
import io

from docx import Document
from openpyxl import load_workbook


def test_health_matches_the_versioned_contract(client) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "rendererVersion": "1.0.0",
        "contractVersion": "1.0",
    }


def test_render_docx_returns_valid_verified_asset(
    client, correlation_headers, render_payload
) -> None:
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "contractVersion",
        "rendererVersion",
        "templateVersion",
        "payloadSha256",
        "fileName",
        "mediaType",
        "sizeBytes",
        "assetSha256",
        "bytesBase64",
    }
    raw = base64.b64decode(body["bytesBase64"], validate=True)
    assert body["sizeBytes"] == len(raw)
    assert body["assetSha256"] == hashlib.sha256(raw).hexdigest()
    assert body["payloadSha256"] == render_payload["payloadSha256"]
    assert body["fileName"] == "LMR-2026-001-r4.docx"
    assert body["mediaType"].endswith("wordprocessingml.document")

    document = Document(io.BytesIO(raw))
    text = "\n".join(paragraph.text for paragraph in document.paragraphs)
    assert text.index("Executive Summary") < text.index("Pricing")
    assert "Critical incidents require a response within four hours." in text
    assert "commercial-review: WARNING (ADVISORY)" in text


def test_render_xlsx_returns_valid_verified_asset(
    client, correlation_headers, render_payload
) -> None:
    render_payload["deliverableKind"] = "XLSX"
    from tests.conftest import canonical_payload_sha256

    render_payload["payloadSha256"] = canonical_payload_sha256(render_payload)
    response = client.post("/v1/render", headers=correlation_headers, json=render_payload)
    assert response.status_code == 200
    body = response.json()
    raw = base64.b64decode(body["bytesBase64"], validate=True)
    assert body["assetSha256"] == hashlib.sha256(raw).hexdigest()
    assert body["fileName"] == "LMR-2026-001-r4.xlsx"
    assert body["mediaType"].endswith("spreadsheetml.sheet")

    workbook = load_workbook(io.BytesIO(raw), data_only=False)
    assert workbook.sheetnames == ["Summary", "Content", "Citations", "Gates", "Trace"]
    content_rows = list(workbook["Content"].iter_rows(min_row=2, values_only=True))
    assert [row[0] for row in content_rows] == ["executive-summary", "pricing"]
    gate_rows = list(workbook["Gates"].iter_rows(min_row=2, values_only=True))
    assert gate_rows[0][0] == "commercial-review"
    assert gate_rows[1][0] == "source-support"
