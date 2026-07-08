import base64
import hashlib
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models import ProduceRequest, ProduceResponse, Manifest
from app.renderers.xlsx_renderer import generate_xlsx

app = FastAPI(
    title="Elcathon Document Producer",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "version": "0.1.0"}


@app.post("/produce", response_model=ProduceResponse)
def produce(req: ProduceRequest):
    payload = req.payload

    # Default renderer is XLSX; future versions can switch on payload.template
    raw_bytes, raw_manifest = generate_xlsx(payload)

    checksum = hashlib.sha256(raw_bytes).hexdigest()
    b64 = base64.b64encode(raw_bytes).decode("ascii")

    manifest = Manifest(
        filename=raw_manifest["filename"],
        mime_type=raw_manifest["mime_type"],
        size_bytes=raw_manifest["size_bytes"],
        generated_at=raw_manifest["generated_at"],
        run_id=payload.run_id,
        stream_key=payload.stream_key,
        stream_version=payload.stream_version,
    )

    suggested_object_key = (
        f"{payload.stream_key}/v{payload.stream_version}/{payload.run_id}.xlsx"
    )

    return ProduceResponse(
        bytes=b64,
        manifest=manifest,
        checksum=checksum,
        suggested_object_key=suggested_object_key,
    )
