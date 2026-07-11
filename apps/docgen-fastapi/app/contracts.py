import hashlib
import json
from collections.abc import Mapping
from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import AnyUrl, BaseModel, ConfigDict, Field, StringConstraints, field_validator

CONTRACT_VERSION = "1.0"
RENDERER_VERSION = "1.0.0"
SHA256_PATTERN = r"^[a-f0-9]{64}$"

Sha256 = Annotated[str, StringConstraints(pattern=SHA256_PATTERN)]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class DeliverableKind(StrEnum):
    DOCX = "DOCX"
    XLSX = "XLSX"


class SupportStatus(StrEnum):
    SUPPORTED = "SUPPORTED"
    PARTIAL = "PARTIAL"
    UNSUPPORTED = "UNSUPPORTED"


class GateSeverity(StrEnum):
    BLOCKING = "BLOCKING"
    ADVISORY = "ADVISORY"


class GateOutcome(StrEnum):
    PASS = "PASS"
    WARNING = "WARNING"


class OfferIdentity(ContractModel):
    id: UUID
    reference: str
    title: str


class StreamIdentity(ContractModel):
    id: UUID
    key: str
    version: Annotated[int, Field(ge=1)]
    definition_sha256: Sha256 = Field(alias="definitionSha256")


class RevisionIdentity(ContractModel):
    id: UUID
    number: Annotated[int, Field(ge=1)]
    content_sha256: Sha256 = Field(alias="contentSha256")


class ApprovalIdentity(ContractModel):
    id: UUID
    decided_at: datetime = Field(alias="decidedAt")
    decided_by: UUID = Field(alias="decidedBy")

    @field_validator("decided_at")
    @classmethod
    def require_frozen_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("decidedAt must include a UTC offset")
        return value


class TemplateIdentity(ContractModel):
    key: str
    version: Annotated[int, Field(ge=1)]
    content_sha256: Sha256 = Field(alias="contentSha256")
    options: dict[str, Any] | None = None


class RenderCitation(ContractModel):
    source_version_id: UUID = Field(alias="sourceVersionId")
    source_sha256: Sha256 = Field(alias="sourceSha256")
    locator: dict[str, Any]
    excerpt: str


class RenderContentUnit(ContractModel):
    stable_key: str = Field(alias="stableKey")
    type: str
    display_order: Annotated[int, Field(ge=0)] = Field(alias="displayOrder")
    content: dict[str, Any]
    support_status: SupportStatus = Field(alias="supportStatus")
    citations: list[RenderCitation]


class RenderGate(ContractModel):
    key: str
    severity: GateSeverity
    outcome: GateOutcome
    result_sha256: Sha256 = Field(alias="resultSha256")


class RenderRequest(ContractModel):
    contract_version: Literal["1.0"] = Field(alias="contractVersion")
    deliverable_kind: DeliverableKind = Field(alias="deliverableKind")
    payload_sha256: Sha256 = Field(alias="payloadSha256")
    offer: OfferIdentity
    stream_version: StreamIdentity = Field(alias="streamVersion")
    revision: RevisionIdentity
    approval: ApprovalIdentity
    template: TemplateIdentity
    content_units: Annotated[list[RenderContentUnit], Field(min_length=1)] = Field(
        alias="contentUnits"
    )
    gate_summary: list[RenderGate] = Field(default_factory=list, alias="gateSummary")
    trace_summary: dict[str, Any] = Field(default_factory=dict, alias="traceSummary")


class RenderResponse(ContractModel):
    contract_version: Literal["1.0"] = Field(alias="contractVersion")
    renderer_version: str = Field(alias="rendererVersion")
    template_version: int = Field(alias="templateVersion")
    payload_sha256: Sha256 = Field(alias="payloadSha256")
    file_name: str = Field(alias="fileName", pattern=r"^[A-Za-z0-9._-]+$")
    media_type: Literal[
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ] = Field(alias="mediaType")
    size_bytes: Annotated[int, Field(gt=0)] = Field(alias="sizeBytes")
    asset_sha256: Sha256 = Field(alias="assetSha256")
    bytes_base64: str = Field(alias="bytesBase64")


class RenderProblem(ContractModel):
    type: AnyUrl
    title: str
    status: int
    code: str
    detail: str
    correlation_id: UUID = Field(alias="correlationId")


class HealthResponse(ContractModel):
    status: Literal["ok"]
    renderer_version: str = Field(alias="rendererVersion")
    contract_version: Literal["1.0"] = Field(alias="contractVersion")


def canonical_json(value: Any) -> str:
    return json.dumps(
        value,
        allow_nan=False,
        ensure_ascii=False,
        separators=(",", ":"),
        sort_keys=True,
    )


def canonical_payload_sha256(payload: Mapping[str, Any]) -> str:
    content = {key: value for key, value in payload.items() if key != "payloadSha256"}
    return hashlib.sha256(canonical_json(content).encode("utf-8")).hexdigest()


def ordered_content_units(request: RenderRequest) -> list[RenderContentUnit]:
    return sorted(request.content_units, key=lambda unit: (unit.display_order, unit.stable_key))


def ordered_citations(unit: RenderContentUnit) -> list[RenderCitation]:
    return sorted(
        unit.citations,
        key=lambda citation: (
            str(citation.source_version_id),
            canonical_json(citation.locator),
            citation.excerpt,
        ),
    )


def ordered_gates(request: RenderRequest) -> list[RenderGate]:
    return sorted(request.gate_summary, key=lambda gate: gate.key)
