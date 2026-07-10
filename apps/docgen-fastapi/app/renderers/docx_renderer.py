import io
from datetime import UTC
from typing import Any

from docx import Document
from docx.document import Document as DocumentObject

from app.canonical_ooxml import DOCX_MEDIA_TYPE, RenderedAsset, finalize_ooxml, safe_offer_file_name
from app.contracts import (
    RenderContentUnit,
    RenderRequest,
    canonical_json,
    ordered_citations,
    ordered_content_units,
    ordered_gates,
)


def render_docx(request: RenderRequest) -> RenderedAsset:
    document = Document()
    _set_core_properties(document, request)
    document.add_heading(request.offer.title, level=0)
    document.add_paragraph(f"Offer reference: {request.offer.reference}")
    document.add_paragraph(
        f"Stream: {request.stream_version.key} v{request.stream_version.version}"
    )
    document.add_paragraph(f"Revision: {request.revision.number}")
    document.add_paragraph(
        f"Approved at: {_iso_utc(request.approval.decided_at)} by {request.approval.decided_by}"
    )

    for unit in ordered_content_units(request):
        _render_content_unit(document, unit)

    document.add_heading("Gate Summary", level=1)
    if request.gate_summary:
        for gate in ordered_gates(request):
            document.add_paragraph(f"{gate.key}: {gate.outcome.value} ({gate.severity.value})")
    else:
        document.add_paragraph("No gate summary supplied.")

    if request.trace_summary:
        document.add_heading("Trace Summary", level=1)
        document.add_paragraph(canonical_json(request.trace_summary))

    buffer = io.BytesIO()
    document.save(buffer)
    file_name = safe_offer_file_name(
        request.offer.reference,
        request.revision.number,
        "docx",
    )
    return finalize_ooxml(
        buffer.getvalue(),
        file_name,
        DOCX_MEDIA_TYPE,
        request.payload_sha256,
        request.approval.decided_at,
    )


def _set_core_properties(document: DocumentObject, request: RenderRequest) -> None:
    approved_at = request.approval.decided_at.astimezone(UTC).replace(tzinfo=None)
    properties = document.core_properties
    properties.author = "Elcathon Offer Engine"
    properties.last_modified_by = "Elcathon Deterministic Renderer"
    properties.title = request.offer.title
    properties.subject = request.offer.reference
    properties.keywords = (
        f"stream={request.stream_version.key};revision={request.revision.id};"
        f"template={request.template.key}:{request.template.version}"
    )
    properties.created = approved_at
    properties.modified = approved_at
    properties.revision = request.revision.number


def _render_content_unit(document: DocumentObject, unit: RenderContentUnit) -> None:
    title = str(unit.content.get("title") or unit.stable_key)
    document.add_heading(title, level=1)
    document.add_paragraph(f"Support: {unit.support_status.value}")

    body = unit.content.get("body")
    if body is not None:
        document.add_paragraph(_display_value(body))

    columns = unit.content.get("columns")
    rows = unit.content.get("rows")
    if isinstance(columns, list) and isinstance(rows, list) and columns:
        table = document.add_table(rows=1, cols=len(columns))
        for index, column in enumerate(columns):
            table.rows[0].cells[index].text = _display_value(column)
        for row in rows:
            cells = table.add_row().cells
            for index, column in enumerate(columns):
                cells[index].text = _display_value(_column_value(row, str(column)))

    summary = unit.content.get("summary")
    if summary is not None:
        document.add_paragraph(_display_value(summary))

    rendered_keys = {"title", "body", "columns", "rows", "summary"}
    for key in sorted(set(unit.content) - rendered_keys):
        document.add_paragraph(f"{key}: {_display_value(unit.content[key])}")

    if unit.citations:
        document.add_heading("Evidence", level=2)
        for citation in ordered_citations(unit):
            document.add_paragraph(
                f"{citation.excerpt} [source {citation.source_version_id}; "
                f"sha256 {citation.source_sha256}; locator {canonical_json(citation.locator)}]"
            )


def _column_value(row: Any, column: str) -> Any:
    if not isinstance(row, dict):
        return row
    if column in row:
        return row[column]
    words = re_split_words(column)
    camel_case = words[0].lower() + "".join(word.title() for word in words[1:])
    return row.get(camel_case, "")


def re_split_words(value: str) -> list[str]:
    words = [word for word in value.replace("_", " ").replace("-", " ").split() if word]
    return words or [value]


def _display_value(value: Any) -> str:
    if isinstance(value, (dict, list)):
        return canonical_json(value)
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def _iso_utc(value) -> str:
    return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
