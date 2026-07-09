import io
from datetime import datetime, timezone

from openpyxl import Workbook

from app.models import RenderPayload


def generate_xlsx(payload: RenderPayload) -> tuple[bytes, dict]:
    wb = Workbook()

    # --- Summary sheet ---
    ws_summary = wb.active
    ws_summary.title = "Summary"
    ws_summary.append(["Field", "Value"])
    ws_summary.append(["run_id", payload.run_id])
    ws_summary.append(["stream_key", payload.stream_key])
    ws_summary.append(["stream_version", payload.stream_version])
    ws_summary.append(["generated_at", datetime.now(timezone.utc).isoformat()])

    if payload.template:
        ws_summary.append(["template_name", payload.template.name or ""])
        ws_summary.append(["template_variant", payload.template.variant or ""])

    ws_summary.column_dimensions["A"].width = 20
    ws_summary.column_dimensions["B"].width = 60

    # --- Artifacts sheet ---
    MAX_CELL_LENGTH = 32767
    ws_artifacts = wb.create_sheet("Artifacts")
    ws_artifacts.append(["Type", "Content", "Source Trace", "Confidence"])

    for art in payload.artifacts:
        content = art.content
        if content and len(content) > MAX_CELL_LENGTH:
            content = content[:MAX_CELL_LENGTH] + "… [truncated]"
        ws_artifacts.append([
            art.type,
            content,
            (art.source_trace[:MAX_CELL_LENGTH] + "…" if art.source_trace and len(art.source_trace) > MAX_CELL_LENGTH else art.source_trace or ""),
            art.confidence if art.confidence is not None else "",
        ])

    ws_artifacts.column_dimensions["A"].width = 24
    ws_artifacts.column_dimensions["B"].width = 80
    ws_artifacts.column_dimensions["C"].width = 40
    ws_artifacts.column_dimensions["D"].width = 12

    # --- Gates sheet (placeholder) ---
    ws_gates = wb.create_sheet("Gates")
    ws_gates.append(["Gate", "Status", "Detail"])
    ws_gates.append(["content_review", "pending", "Not yet evaluated"])
    ws_gates.append(["compliance_check", "pending", "Not yet evaluated"])
    ws_gates.append(["approval", "pending", "Not yet evaluated"])

    ws_gates.column_dimensions["A"].width = 20
    ws_gates.column_dimensions["B"].width = 16
    ws_gates.column_dimensions["C"].width = 40

    # --- Serialize ---
    raw = _save_to_bytes(wb)

    manifest = {
        "filename": f"run-{payload.run_id}.xlsx",
        "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "size_bytes": len(raw),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    return raw, manifest


def _save_to_bytes(wb: Workbook) -> bytes:
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.read()
