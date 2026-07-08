from datetime import datetime, timezone
from pydantic import BaseModel, Field
from typing import Optional


class ArtifactItem(BaseModel):
    type: str
    content: str
    source_trace: Optional[str] = None
    confidence: Optional[float] = None


class TemplateConfig(BaseModel):
    name: Optional[str] = None
    variant: Optional[str] = None
    options: Optional[dict] = None


class RenderPayload(BaseModel):
    run_id: str
    stream_key: str
    stream_version: int
    artifacts: list[ArtifactItem] = Field(default_factory=list)
    template: Optional[TemplateConfig] = None


class ProduceRequest(BaseModel):
    payload: RenderPayload


class Manifest(BaseModel):
    filename: str
    mime_type: str
    size_bytes: int
    generated_at: str
    run_id: str
    stream_key: str
    stream_version: int


class ProduceResponse(BaseModel):
    bytes: str
    manifest: Manifest
    checksum: str
    suggested_object_key: str
