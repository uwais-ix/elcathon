import io
import hashlib
from datetime import datetime, timezone

from app.models import RenderPayload


def generate_docx(payload: RenderPayload) -> tuple[bytes, dict]:
    try:
        from docx import Document
        from docx.shared import Pt
    except ImportError:
        return _fallback_placeholder(payload)

    doc = Document()

    h = doc.add_heading("Elcathon Document", level=1)
    h.runs[0].font.size = Pt(18)

    doc.add_paragraph(f"Run ID:       {payload.run_id}")
    doc.add_paragraph(f"Stream Key:   {payload.stream_key}")
    doc.add_paragraph(f"Stream Ver:   {payload.stream_version}")
    doc.add_paragraph(f"Generated at: {datetime.now(timezone.utc).isoformat()}")

    if payload.artifacts:
        doc.add_heading("Artifacts", level=2)
        for i, art in enumerate(payload.artifacts, 1):
            doc.add_paragraph(f"{i}. [{art.type}] {art.content[:200]}")

    doc.add_heading("Gates", level=2)
    doc.add_paragraph("content_review  — pending")
    doc.add_paragraph("compliance     — pending")
    doc.add_paragraph("approval       — pending")

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    raw = buf.read()

    manifest = {
        "filename": f"run-{payload.run_id}.docx",
        "mime_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "size_bytes": len(raw),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    return raw, manifest


def _fallback_placeholder(payload: RenderPayload) -> tuple[bytes, dict]:
    content = (
        f"Elcathon Document\n"
        f"=================\n"
        f"Run ID:       {payload.run_id}\n"
        f"Stream Key:   {payload.stream_key}\n"
        f"Stream Ver:   {payload.stream_version}\n"
        f"Generated at: {datetime.now(timezone.utc).isoformat()}\n"
    )
    raw = content.encode("utf-8")
    manifest = {
        "filename": f"run-{payload.run_id}.docx",
        "mime_type": "text/plain",
        "size_bytes": len(raw),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
    return raw, manifest
