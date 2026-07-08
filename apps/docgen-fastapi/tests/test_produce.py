import base64
import hashlib

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from app.main import app
from app.models import ArtifactItem, RenderPayload, ProduceRequest


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def valid_payload():
    return {
        "payload": {
            "run_id": "test-run-001",
            "stream_key": "test-stream",
            "stream_version": 1,
            "artifacts": [
                {
                    "type": "finding",
                    "content": "Test finding content",
                    "source_trace": "test-source",
                    "confidence": 0.95,
                }
            ],
            "template": {"name": "standard", "variant": "default"},
        }
    }


class TestProduce:
    def test_produce_with_valid_payload_returns_200(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        assert resp.status_code == 200

    def test_response_has_required_fields(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        assert "bytes" in body
        assert "checksum" in body
        assert "manifest" in body
        assert "suggested_object_key" in body

    def test_checksum_matches_bytes(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        decoded = base64.b64decode(body["bytes"])
        expected_checksum = hashlib.sha256(decoded).hexdigest()
        assert body["checksum"] == expected_checksum

    def test_manifest_mime_type(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        assert (
            body["manifest"]["mime_type"]
            == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    def test_manifest_size_matches_bytes(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        decoded = base64.b64decode(body["bytes"])
        assert body["manifest"]["size_bytes"] == len(decoded)

    def test_manifest_has_run_info(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        assert body["manifest"]["run_id"] == "test-run-001"
        assert body["manifest"]["stream_key"] == "test-stream"
        assert body["manifest"]["stream_version"] == 1

    def test_suggested_object_key_format(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        assert body["suggested_object_key"] == "test-stream/v1/test-run-001.xlsx"

    def test_produced_xlsx_can_be_opened(self, client, valid_payload):
        resp = client.post("/produce", json=valid_payload)
        body = resp.json()
        decoded = base64.b64decode(body["bytes"])
        from io import BytesIO
        wb = load_workbook(BytesIO(decoded))
        assert "Summary" in wb.sheetnames
        assert "Artifacts" in wb.sheetnames
        assert "Gates" in wb.sheetnames

    def test_produce_empty_artifacts(self, client):
        payload = {
            "payload": {
                "run_id": "empty-run",
                "stream_key": "empty-stream",
                "stream_version": 2,
                "artifacts": [],
            }
        }
        resp = client.post("/produce", json=payload)
        assert resp.status_code == 200
        body = resp.json()
        decoded = base64.b64decode(body["bytes"])
        from io import BytesIO
        wb = load_workbook(BytesIO(decoded))
        # Artifacts sheet should exist but have only header row
        ws = wb["Artifacts"]
        data_rows = list(ws.iter_rows(min_row=2, values_only=True))
        assert len(data_rows) == 0
