import io
from datetime import UTC
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.worksheet.worksheet import Worksheet

from app.canonical_ooxml import XLSX_MEDIA_TYPE, RenderedAsset, finalize_ooxml, safe_offer_file_name
from app.contracts import (
    RenderRequest,
    canonical_json,
    ordered_citations,
    ordered_content_units,
    ordered_gates,
)


def render_xlsx(request: RenderRequest) -> RenderedAsset:
    workbook = Workbook()
    workbook.iso_dates = True
    _set_core_properties(workbook, request)

    summary = workbook.active
    summary.title = "Summary"
    _append_header(summary, ["Field", "Value"])
    summary_rows = [
        ("offer_id", str(request.offer.id)),
        ("offer_reference", request.offer.reference),
        ("offer_title", request.offer.title),
        ("stream_version_id", str(request.stream_version.id)),
        ("stream_key", request.stream_version.key),
        ("stream_version", request.stream_version.version),
        ("revision_id", str(request.revision.id)),
        ("revision_number", request.revision.number),
        ("approval_id", str(request.approval.id)),
        ("approved_at", _iso_utc(request.approval.decided_at)),
        ("approved_by", str(request.approval.decided_by)),
        ("template_key", request.template.key),
        ("template_version", request.template.version),
        ("payload_sha256", request.payload_sha256),
    ]
    for row in summary_rows:
        summary.append(row)

    content = workbook.create_sheet("Content")
    _append_header(
        content,
        ["Stable key", "Display order", "Type", "Support status", "Content JSON"],
    )
    for unit in ordered_content_units(request):
        content.append(
            [
                _safe_cell(unit.stable_key),
                unit.display_order,
                _safe_cell(unit.type),
                unit.support_status.value,
                _safe_cell(canonical_json(unit.content)),
            ]
        )

    citations = workbook.create_sheet("Citations")
    _append_header(
        citations,
        ["Content key", "Source version", "Source SHA-256", "Locator JSON", "Excerpt"],
    )
    for unit in ordered_content_units(request):
        for citation in ordered_citations(unit):
            citations.append(
                [
                    _safe_cell(unit.stable_key),
                    str(citation.source_version_id),
                    citation.source_sha256,
                    _safe_cell(canonical_json(citation.locator)),
                    _safe_cell(citation.excerpt),
                ]
            )

    gates = workbook.create_sheet("Gates")
    _append_header(gates, ["Key", "Severity", "Outcome", "Result SHA-256"])
    for gate in ordered_gates(request):
        gates.append([gate.key, gate.severity.value, gate.outcome.value, gate.result_sha256])

    trace = workbook.create_sheet("Trace")
    _append_header(trace, ["Key", "Value JSON"])
    for key in sorted(request.trace_summary):
        trace.append([_safe_cell(key), _safe_cell(canonical_json(request.trace_summary[key]))])

    for sheet in workbook.worksheets:
        _format_sheet(sheet)

    buffer = io.BytesIO()
    workbook.save(buffer)
    file_name = safe_offer_file_name(
        request.offer.reference,
        request.revision.number,
        "xlsx",
    )
    return finalize_ooxml(
        buffer.getvalue(),
        file_name,
        XLSX_MEDIA_TYPE,
        request.payload_sha256,
        request.approval.decided_at,
    )


def _set_core_properties(workbook: Workbook, request: RenderRequest) -> None:
    approved_at = request.approval.decided_at.astimezone(UTC).replace(tzinfo=None)
    workbook.properties.creator = "Elcathon Offer Engine"
    workbook.properties.lastModifiedBy = "Elcathon Deterministic Renderer"
    workbook.properties.title = request.offer.title
    workbook.properties.subject = request.offer.reference
    workbook.properties.description = (
        f"Approved revision {request.revision.id}; template "
        f"{request.template.key}:{request.template.version}"
    )
    workbook.properties.created = approved_at
    workbook.properties.modified = approved_at


def _append_header(sheet: Worksheet, values: list[str]) -> None:
    sheet.append(values)
    for cell in sheet[1]:
        cell.font = Font(bold=True)


def _format_sheet(sheet: Worksheet) -> None:
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions
    for column_cells in sheet.columns:
        max_length = max(len(str(cell.value or "")) for cell in column_cells)
        sheet.column_dimensions[column_cells[0].column_letter].width = min(
            max(max_length + 2, 12), 80
        )


def _safe_cell(value: Any) -> str:
    text = "" if value is None else str(value)
    if text.startswith(("=", "+", "-", "@")):
        return "'" + text
    return text


def _iso_utc(value) -> str:
    return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
