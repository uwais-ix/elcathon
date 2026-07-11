import base64
from typing import Annotated
from uuid import UUID

from fastapi import FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse

from app.contracts import (
    CONTRACT_VERSION,
    RENDERER_VERSION,
    DeliverableKind,
    HealthResponse,
    RenderProblem,
    RenderRequest,
    RenderResponse,
    canonical_payload_sha256,
)
from app.renderers.docx_renderer import render_docx
from app.renderers.xlsx_renderer import render_xlsx

NIL_UUID = UUID("00000000-0000-0000-0000-000000000000")


class RendererProblem(Exception):
    def __init__(self, status: int, code: str, title: str, detail: str) -> None:
        super().__init__(detail)
        self.status = status
        self.code = code
        self.title = title
        self.detail = detail


app = FastAPI(
    title="Elcathon Deterministic Renderer API",
    version=RENDERER_VERSION,
    openapi_version="3.1.0",
)

PROBLEM_RESPONSES = {
    400: {
        "description": "Invalid or hash-mismatched payload",
        "content": {
            "application/problem+json": {"schema": {"$ref": "#/components/schemas/RenderProblem"}}
        },
    },
    422: {
        "description": "Payload is structurally valid but cannot be rendered",
        "content": {
            "application/problem+json": {"schema": {"$ref": "#/components/schemas/RenderProblem"}}
        },
    },
    500: {
        "description": "Renderer failed; no placeholder bytes are returned",
        "content": {
            "application/problem+json": {"schema": {"$ref": "#/components/schemas/RenderProblem"}}
        },
    },
}


@app.exception_handler(RequestValidationError)
async def request_validation_problem(request: Request, exc: RequestValidationError) -> JSONResponse:
    details = "; ".join(
        f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}" for error in exc.errors()
    )
    return _problem_response(
        request,
        status=400,
        code="INVALID_REQUEST",
        title="Invalid render request",
        detail=details,
    )


@app.exception_handler(RendererProblem)
async def renderer_problem(request: Request, exc: RendererProblem) -> JSONResponse:
    return _problem_response(request, exc.status, exc.code, exc.title, exc.detail)


@app.exception_handler(Exception)
async def unexpected_renderer_problem(request: Request, _exc: Exception) -> JSONResponse:
    return _problem_response(
        request,
        status=500,
        code="RENDER_FAILED",
        title="Rendering failed",
        detail="The renderer failed before producing a deliverable.",
    )


@app.get(
    "/health",
    operation_id="rendererHealth",
    response_model=HealthResponse,
    response_model_by_alias=True,
    response_description="Renderer health and immutable build version",
)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        renderer_version=RENDERER_VERSION,
        contract_version=CONTRACT_VERSION,
    )


@app.post(
    "/v1/render",
    response_model=RenderResponse,
    response_model_by_alias=True,
    operation_id="renderApprovedRevision",
    response_description="Deterministic asset bytes and verified metadata",
    responses=PROBLEM_RESPONSES,
)
async def render_approved_revision(
    request: Request,
    render_request: RenderRequest,
    _correlation_id: Annotated[UUID, Header(alias="X-Correlation-Id")],
) -> RenderResponse:
    raw_payload = await request.json()
    actual_payload_sha256 = canonical_payload_sha256(raw_payload)
    if actual_payload_sha256 != render_request.payload_sha256:
        raise RendererProblem(
            status=400,
            code="PAYLOAD_HASH_MISMATCH",
            title="Render payload hash mismatch",
            detail="payloadSha256 does not match the canonical request content.",
        )

    if render_request.deliverable_kind is DeliverableKind.DOCX:
        asset = render_docx(render_request)
    elif render_request.deliverable_kind is DeliverableKind.XLSX:
        asset = render_xlsx(render_request)
    else:
        raise RendererProblem(
            status=422,
            code="UNSUPPORTED_DELIVERABLE",
            title="Unsupported deliverable",
            detail="The requested deliverable kind cannot be rendered.",
        )

    return RenderResponse(
        contract_version=CONTRACT_VERSION,
        renderer_version=RENDERER_VERSION,
        template_version=render_request.template.version,
        payload_sha256=asset.payload_sha256,
        file_name=asset.file_name,
        media_type=asset.media_type,
        size_bytes=len(asset.bytes),
        asset_sha256=asset.asset_sha256,
        bytes_base64=base64.b64encode(asset.bytes).decode("ascii"),
    )


def _problem_response(
    request: Request,
    status: int,
    code: str,
    title: str,
    detail: str,
) -> JSONResponse:
    problem = RenderProblem(
        type=f"https://elcathon.local/problems/{code.lower().replace('_', '-')}",
        title=title,
        status=status,
        code=code,
        detail=detail,
        correlation_id=_correlation_id(request),
    )
    return JSONResponse(
        status_code=status,
        content=problem.model_dump(mode="json", by_alias=True),
        media_type="application/problem+json",
    )


def _correlation_id(request: Request) -> UUID:
    raw = request.headers.get("X-Correlation-Id")
    if raw is None:
        return NIL_UUID
    try:
        return UUID(raw)
    except ValueError:
        return NIL_UUID


def renderer_openapi() -> dict:
    if app.openapi_schema is None:
        schema = get_openapi(
            title=app.title,
            version=app.version,
            openapi_version=app.openapi_version,
            description=app.description,
            routes=app.routes,
        )
        schema.setdefault("components", {}).setdefault("schemas", {})["RenderProblem"] = (
            RenderProblem.model_json_schema(by_alias=True)
        )
        app.openapi_schema = schema
    return app.openapi_schema


app.openapi = renderer_openapi
