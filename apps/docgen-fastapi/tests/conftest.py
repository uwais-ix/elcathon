import hashlib
import json
from copy import deepcopy

import pytest
from fastapi.testclient import TestClient

from app.main import app

CORRELATION_ID = "77777777-7777-4777-8777-777777777777"


def canonical_payload_sha256(payload: dict) -> str:
    content = {key: value for key, value in payload.items() if key != "payloadSha256"}
    canonical = json.dumps(
        content,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
        sort_keys=True,
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def build_render_payload(deliverable_kind: str = "DOCX") -> dict:
    payload = {
        "contractVersion": "1.0",
        "deliverableKind": deliverable_kind,
        "offer": {
            "id": "11111111-1111-4111-8111-111111111111",
            "reference": "LMR-2026-001",
            "title": "Light Maintenance Response",
        },
        "streamVersion": {
            "id": "22222222-2222-4222-8222-222222222222",
            "key": "light_maintenance_response",
            "version": 1,
            "definitionSha256": "a" * 64,
        },
        "revision": {
            "id": "33333333-3333-4333-8333-333333333333",
            "number": 4,
            "contentSha256": "b" * 64,
        },
        "approval": {
            "id": "44444444-4444-4444-8444-444444444444",
            "decidedAt": "2026-07-10T12:30:00Z",
            "decidedBy": "55555555-5555-4555-8555-555555555555",
        },
        "template": {
            "key": "light-maintenance-offer",
            "version": 3,
            "contentSha256": "c" * 64,
            "options": {"locale": "en", "showTrace": True},
        },
        "contentUnits": [
            {
                "stableKey": "pricing",
                "type": "PRICING_TABLE",
                "displayOrder": 20,
                "content": {
                    "title": "Pricing",
                    "columns": ["Item", "Quantity", "Unit price"],
                    "rows": [
                        {"item": "Preventive visit", "quantity": 2, "unitPrice": 125.5},
                        {"item": "Critical response", "quantity": 1, "unitPrice": 240},
                    ],
                    "summary": "Total excl. tax: 491.00",
                },
                "supportStatus": "PARTIAL",
                "citations": [
                    {
                        "sourceVersionId": "66666666-6666-4666-8666-666666666666",
                        "sourceSha256": "d" * 64,
                        "locator": {"sheet": "Pricing", "cellRange": "B12:D14"},
                        "excerpt": "Two preventive visits and a four-hour critical response.",
                    }
                ],
            },
            {
                "stableKey": "executive-summary",
                "type": "TEXT",
                "displayOrder": 10,
                "content": {
                    "title": "Executive Summary",
                    "body": "A source-grounded maintenance response with clear service levels.",
                },
                "supportStatus": "SUPPORTED",
                "citations": [
                    {
                        "sourceVersionId": "66666666-6666-4666-8666-666666666666",
                        "sourceSha256": "d" * 64,
                        "locator": {"paragraph": 7, "page": 2},
                        "excerpt": "Critical incidents require a response within four hours.",
                    }
                ],
            },
        ],
        "gateSummary": [
            {
                "key": "source-support",
                "severity": "BLOCKING",
                "outcome": "PASS",
                "resultSha256": "e" * 64,
            },
            {
                "key": "commercial-review",
                "severity": "ADVISORY",
                "outcome": "WARNING",
                "resultSha256": "f" * 64,
            },
        ],
        "traceSummary": {
            "generationAttemptId": "88888888-8888-4888-8888-888888888888",
            "sourceVersionCount": 1,
        },
    }
    payload["payloadSha256"] = canonical_payload_sha256(payload)
    return payload


@pytest.fixture
def client() -> TestClient:
    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def correlation_headers() -> dict[str, str]:
    return {"X-Correlation-Id": CORRELATION_ID}


@pytest.fixture
def render_payload() -> dict:
    return deepcopy(build_render_payload())
