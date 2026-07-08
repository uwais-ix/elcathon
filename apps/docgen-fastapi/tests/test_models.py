import pytest
from pydantic import ValidationError

from app.models import (
    ArtifactItem,
    TemplateConfig,
    RenderPayload,
    ProduceRequest,
    ProduceResponse,
    Manifest,
)


class TestArtifactItem:
    def test_minimal_construction(self):
        item = ArtifactItem(type="finding", content="test")
        assert item.type == "finding"
        assert item.content == "test"
        assert item.source_trace is None
        assert item.confidence is None

    def test_full_construction(self):
        item = ArtifactItem(
            type="finding",
            content="test",
            source_trace="source",
            confidence=0.95,
        )
        assert item.source_trace == "source"
        assert item.confidence == 0.95

    def test_type_is_required(self):
        with pytest.raises(ValidationError):
            ArtifactItem(content="test")

    def test_content_is_required(self):
        with pytest.raises(ValidationError):
            ArtifactItem(type="finding")


class TestTemplateConfig:
    def test_empty_config(self):
        config = TemplateConfig()
        assert config.name is None
        assert config.variant is None
        assert config.options is None

    def test_full_config(self):
        config = TemplateConfig(
            name="standard", variant="detailed", options={"color": "blue"}
        )
        assert config.name == "standard"
        assert config.options == {"color": "blue"}


class TestRenderPayload:
    def test_minimal_payload(self):
        payload = RenderPayload(
            run_id="r1", stream_key="sk", stream_version=1
        )
        assert payload.run_id == "r1"
        assert payload.artifacts == []
        assert payload.template is None

    def test_with_artifacts(self):
        art = ArtifactItem(type="finding", content="test")
        payload = RenderPayload(
            run_id="r1",
            stream_key="sk",
            stream_version=1,
            artifacts=[art],
            template=TemplateConfig(name="standard"),
        )
        assert len(payload.artifacts) == 1
        assert payload.template.name == "standard"

    def test_stream_version_must_be_int(self):
        with pytest.raises(ValidationError):
            RenderPayload(
                run_id="r1",
                stream_key="sk",
                stream_version="one",
            )


class TestProduceRequest:
    def test_nesting(self):
        req = ProduceRequest(
            payload=RenderPayload(
                run_id="r1", stream_key="sk", stream_version=1
            )
        )
        assert req.payload.run_id == "r1"
        assert req.payload.stream_key == "sk"


class TestManifest:
    def test_construction(self):
        m = Manifest(
            filename="test.xlsx",
            mime_type="application/octet-stream",
            size_bytes=100,
            generated_at="2025-01-01T00:00:00Z",
            run_id="r1",
            stream_key="sk",
            stream_version=1,
        )
        assert m.filename == "test.xlsx"
        assert m.size_bytes == 100


class TestProduceResponse:
    def test_serialization(self):
        m = Manifest(
            filename="test.xlsx",
            mime_type="application/octet-stream",
            size_bytes=100,
            generated_at="2025-01-01T00:00:00Z",
            run_id="r1",
            stream_key="sk",
            stream_version=1,
        )
        resp = ProduceResponse(
            bytes="AAAA",
            manifest=m,
            checksum="abc123",
            suggested_object_key="sk/v1/r1.xlsx",
        )
        d = resp.model_dump()
        assert d["bytes"] == "AAAA"
        assert d["checksum"] == "abc123"
        assert d["manifest"]["filename"] == "test.xlsx"
        assert d["suggested_object_key"] == "sk/v1/r1.xlsx"

    def test_bytes_is_required(self):
        m = Manifest(
            filename="test.xlsx",
            mime_type="application/octet-stream",
            size_bytes=100,
            generated_at="2025-01-01T00:00:00Z",
            run_id="r1",
            stream_key="sk",
            stream_version=1,
        )
        with pytest.raises(ValidationError):
            ProduceResponse(
                manifest=m,
                checksum="abc123",
                suggested_object_key="sk/v1/r1.xlsx",
            )
