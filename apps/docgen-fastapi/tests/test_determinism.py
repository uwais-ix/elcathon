import io
import zipfile

import pytest

from app.contracts import RenderRequest
from app.renderers.docx_renderer import render_docx
from app.renderers.xlsx_renderer import render_xlsx
from tests.conftest import build_render_payload


@pytest.mark.parametrize(
    ("kind", "renderer"),
    [("DOCX", render_docx), ("XLSX", render_xlsx)],
)
def test_identical_payload_has_one_checksum_across_100_renders(kind, renderer) -> None:
    payload = build_render_payload(kind)
    request = RenderRequest.model_validate(payload)
    results = [renderer(request) for _ in range(100)]

    assert len({result.asset_sha256 for result in results}) == 1
    assert len({result.bytes for result in results}) == 1
    assert all(result.payload_sha256 == payload["payloadSha256"] for result in results)

    with zipfile.ZipFile(io.BytesIO(results[0].bytes)) as archive:
        infos = archive.infolist()
        assert [info.filename for info in infos] == sorted(info.filename for info in infos)
        assert {info.date_time for info in infos} == {(1980, 1, 1, 0, 0, 0)}
