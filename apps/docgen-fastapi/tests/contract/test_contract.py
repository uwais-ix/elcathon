from pathlib import Path

import yaml
from openapi_spec_validator import validate

from app.main import app


def test_checked_in_renderer_contract_is_valid() -> None:
    contract_path = Path(__file__).parents[2] / "openapi" / "docgen-api.yaml"
    contract = yaml.safe_load(contract_path.read_text(encoding="utf-8"))
    validate(contract)


def test_runtime_exposes_only_the_versioned_render_operation_and_health() -> None:
    paths = app.openapi()["paths"]
    assert set(paths) == {"/health", "/v1/render"}
    assert "/produce" not in paths


def test_runtime_render_schema_uses_contract_field_names() -> None:
    schema = app.openapi()
    operation = schema["paths"]["/v1/render"]["post"]
    assert operation["operationId"] == "renderApprovedRevision"
    header = operation["parameters"][0]
    assert header["name"] == "X-Correlation-Id"
    assert header["required"] is True
    assert set(operation["responses"]) == {"200", "400", "422", "500"}
    for status in ("400", "422", "500"):
        assert set(operation["responses"][status]["content"]) == {"application/problem+json"}

    request_schema = schema["components"]["schemas"]["RenderRequest"]
    assert set(request_schema["required"]) == {
        "contractVersion",
        "deliverableKind",
        "payloadSha256",
        "offer",
        "streamVersion",
        "revision",
        "approval",
        "template",
        "contentUnits",
    }
