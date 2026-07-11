package com.elcathon.offerengine.v1.integration;

import java.util.Map;
import java.util.UUID;

public interface RenderClient {
    RenderedAsset render(String kind, Map<String, Object> request, UUID correlationId);

    record RenderedAsset(String rendererVersion, int templateVersion, String payloadSha256,
                         String fileName, String mediaType, byte[] bytes, String assetSha256) {
    }
}
