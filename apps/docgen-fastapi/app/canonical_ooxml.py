import hashlib
import io
import re
import zipfile
from dataclasses import dataclass
from datetime import UTC, datetime

DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
ZIP_TIMESTAMP = (1980, 1, 1, 0, 0, 0)


@dataclass(frozen=True, slots=True)
class RenderedAsset:
    bytes: bytes
    file_name: str
    media_type: str
    payload_sha256: str
    asset_sha256: str


def normalize_ooxml(raw_bytes: bytes, frozen_at: datetime) -> bytes:
    frozen_timestamp = _iso_utc(frozen_at).encode("ascii")
    source = io.BytesIO(raw_bytes)
    target = io.BytesIO()
    with zipfile.ZipFile(source, "r") as source_zip, zipfile.ZipFile(target, "w") as target_zip:
        for member_name in sorted(source_zip.namelist()):
            member_bytes = source_zip.read(member_name)
            if member_name == "docProps/core.xml":
                member_bytes = _freeze_core_timestamps(member_bytes, frozen_timestamp)
            info = zipfile.ZipInfo(member_name, date_time=ZIP_TIMESTAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 0
            info.external_attr = 0
            info.extra = b""
            info.comment = b""
            target_zip.writestr(
                info,
                member_bytes,
                compress_type=zipfile.ZIP_DEFLATED,
                compresslevel=9,
            )
    return target.getvalue()


def finalize_ooxml(
    raw_bytes: bytes,
    file_name: str,
    media_type: str,
    payload_sha256: str,
    frozen_at: datetime,
) -> RenderedAsset:
    normalized = normalize_ooxml(raw_bytes, frozen_at)
    return RenderedAsset(
        bytes=normalized,
        file_name=file_name,
        media_type=media_type,
        payload_sha256=payload_sha256,
        asset_sha256=hashlib.sha256(normalized).hexdigest(),
    )


def safe_offer_file_name(reference: str, revision_number: int, extension: str) -> str:
    safe_reference = re.sub(r"[^A-Za-z0-9._-]+", "-", reference).strip("-._")
    if not safe_reference:
        safe_reference = "offer"
    return f"{safe_reference}-r{revision_number}.{extension}"


def _freeze_core_timestamps(core_xml: bytes, frozen_timestamp: bytes) -> bytes:
    for property_name in (b"created", b"modified"):
        pattern = re.compile(
            rb"(<dcterms:" + property_name + rb"\b[^>]*>)[^<]*(</dcterms:" + property_name + rb">)"
        )
        core_xml = pattern.sub(rb"\g<1>" + frozen_timestamp + rb"\g<2>", core_xml)
    return core_xml


def _iso_utc(value: datetime) -> str:
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
