package com.elcathon.offerengine.v1.integration;

import com.elcathon.offerengine.v1.common.Hashes;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@Profile("!test")
public final class HttpRenderClient implements RenderClient {
    private final RestClient client;

    public HttpRenderClient(@Value("${app.fastapi.base-url}") String baseUrl) {
        this.client = RestClient.builder().baseUrl(baseUrl).build();
    }

    @Override
    @SuppressWarnings("unchecked")
    public RenderedAsset render(String kind, Map<String, Object> request, UUID correlationId) {
        Map<String, Object> response = client.post().uri("/v1/render")
            .header("X-Correlation-Id", correlationId.toString())
            .body(request).retrieve().body(Map.class);
        if (response == null) {
            throw new IllegalStateException("Renderer returned no response");
        }
        require("1.0".equals(response.get("contractVersion")), "Renderer contract version mismatch");
        require(request.get("payloadSha256").equals(response.get("payloadSha256")),
            "Renderer payload hash mismatch");
        byte[] bytes = Base64.getDecoder().decode(String.valueOf(response.get("bytesBase64")));
        String checksum = Hashes.sha256(bytes);
        require(checksum.equals(response.get("assetSha256")), "Renderer asset hash mismatch");
        require(((Number) response.get("sizeBytes")).longValue() == bytes.length, "Renderer size mismatch");
        return new RenderedAsset(String.valueOf(response.get("rendererVersion")),
            ((Number) response.get("templateVersion")).intValue(), String.valueOf(response.get("payloadSha256")),
            String.valueOf(response.get("fileName")), String.valueOf(response.get("mediaType")), bytes, checksum);
    }

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new IllegalStateException(message);
        }
    }
}
