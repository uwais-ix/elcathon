package com.elcathon.offerengine.v1.integration;

import com.elcathon.offerengine.v1.common.Hashes;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("test")
public final class TestRenderClient implements RenderClient {
    @Override
    public RenderedAsset render(String kind, Map<String, Object> request, UUID correlationId) {
        byte[] bytes = (kind + ":" + request.get("payloadSha256")).getBytes(StandardCharsets.UTF_8);
        String extension = "DOCX".equals(kind) ? "docx" : "xlsx";
        String mediaType = "DOCX".equals(kind)
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return new RenderedAsset("test-renderer-1", 1, String.valueOf(request.get("payloadSha256")),
            "offer." + extension, mediaType, bytes, Hashes.sha256(bytes));
    }
}
