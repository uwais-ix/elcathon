import io
import pytest
from openpyxl import load_workbook

from app.models import RenderPayload, ArtifactItem
from app.renderers.xlsx_renderer import generate_xlsx
from app.renderers.docx_renderer import generate_docx


@pytest.fixture
def payload():
    return RenderPayload(
        run_id="renderer-test-001",
        stream_key="test-stream",
        stream_version=3,
        artifacts=[
            ArtifactItem(
                type="finding",
                content="Critical security vulnerability",
                source_trace="scan-agent",
                confidence=0.99,
            ),
            ArtifactItem(
                type="note",
                content="Minor formatting issue",
                source_trace="linter",
                confidence=0.75,
            ),
        ],
        template={"name": "standard", "variant": "detailed"},
    )


class TestXlsxRenderer:
    def test_produces_valid_xlsx(self, payload):
        raw, manifest = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        assert wb is not None

    def test_summary_sheet_has_run_info(self, payload):
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        ws = wb["Summary"]
        rows = {row[0]: row[1] for row in ws.iter_rows(min_row=2, values_only=True)}
        assert rows["run_id"] == "renderer-test-001"
        assert rows["stream_key"] == "test-stream"
        assert rows["stream_version"] == 3
        assert "template_name" in rows
        assert "template_variant" in rows

    def test_artifacts_sheet_has_data_rows(self, payload):
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        ws = wb["Artifacts"]
        data_rows = list(ws.iter_rows(min_row=2, values_only=True))
        assert len(data_rows) == 2
        assert data_rows[0][0] == "finding"
        assert data_rows[0][1] == "Critical security vulnerability"
        assert data_rows[1][0] == "note"

    def test_manifest_fields(self, payload):
        raw, manifest = generate_xlsx(payload)
        assert manifest["filename"] == "run-renderer-test-001.xlsx"
        assert (
            manifest["mime_type"]
            == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        assert manifest["size_bytes"] == len(raw)
        assert "generated_at" in manifest

    def test_all_sheets_present(self, payload):
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        assert set(wb.sheetnames) == {"Summary", "Artifacts", "Gates"}

    def test_gates_sheet_has_pending_statuses(self, payload):
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        ws = wb["Gates"]
        rows = list(ws.iter_rows(min_row=2, values_only=True))
        assert all(row[1] == "pending" for row in rows)

    def test_empty_artifacts(self):
        payload = RenderPayload(
            run_id="empty",
            stream_key="sk",
            stream_version=1,
            artifacts=[],
        )
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        ws = wb["Artifacts"]
        data_rows = list(ws.iter_rows(min_row=2, values_only=True))
        assert len(data_rows) == 0

    def test_no_template(self):
        payload = RenderPayload(
            run_id="no-tmpl",
            stream_key="sk",
            stream_version=1,
            artifacts=[],
            template=None,
        )
        raw, _ = generate_xlsx(payload)
        wb = load_workbook(io.BytesIO(raw))
        ws = wb["Summary"]
        rows = {row[0]: row[1] for row in ws.iter_rows(min_row=2, values_only=True)}
        assert "template_name" not in rows


class TestDocxRenderer:
    def test_docx_renderer_produces_bytes(self, payload):
        raw, manifest = generate_docx(payload)
        assert isinstance(raw, bytes)
        assert len(raw) > 0

    def test_docx_renderer_manifest(self, payload):
        raw, manifest = generate_docx(payload)
        assert manifest["filename"] == "run-renderer-test-001.docx"
        assert manifest["size_bytes"] == len(raw)
        assert "generated_at" in manifest

    def test_docx_renderer_fallback_on_missing_library(self, payload):
        raw, manifest = generate_docx(payload)
        assert manifest["size_bytes"] == len(raw)
        # Without python-docx installed, should return text/plain fallback
        assert manifest["mime_type"] in (
            "text/plain",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
