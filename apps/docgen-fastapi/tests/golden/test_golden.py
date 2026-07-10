import json
from pathlib import Path

import pytest

from app.contracts import RenderRequest
from app.renderers.docx_renderer import render_docx
from app.renderers.xlsx_renderer import render_xlsx
from tests.conftest import build_render_payload


@pytest.mark.parametrize(
    ("kind", "renderer"),
    [("DOCX", render_docx), ("XLSX", render_xlsx)],
)
def test_rendering_matches_reviewed_golden_checksum(kind, renderer) -> None:
    expected_path = Path(__file__).with_name("expected-rendering.json")
    expected = json.loads(expected_path.read_text(encoding="utf-8"))[kind]
    result = renderer(RenderRequest.model_validate(build_render_payload(kind)))
    assert result.file_name == expected["fileName"]
    assert result.asset_sha256 == expected["assetSha256"]
