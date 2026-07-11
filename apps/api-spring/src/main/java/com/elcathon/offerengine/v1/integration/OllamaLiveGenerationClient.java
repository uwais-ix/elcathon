package com.elcathon.offerengine.v1.integration;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@Profile("!test & !e2e")
public final class OllamaLiveGenerationClient implements LiveGenerationClient {
    private final RestClient client;
    private final String provider;
    private final String model;

    public OllamaLiveGenerationClient(@Value("${app.ai.live.base-url:}") String baseUrl,
                                      @Value("${app.ai.live.provider:ollama}") String provider,
                                      @Value("${app.ai.live.model:llama3.2}") String model) {
        if (baseUrl == null || baseUrl.isBlank()) {
            this.client = null;
        } else {
            this.client = RestClient.builder().baseUrl(baseUrl).build();
        }
        this.provider = provider;
        this.model = model;
    }

    @Override
    @SuppressWarnings("unchecked")
    public LiveResult generate(String prompt) {
        if (client == null) {
            throw new IllegalStateException("No live AI provider base URL is configured");
        }
        Map<String, Object> response = client.post().uri("/api/generate")
            .body(Map.of("model", model, "prompt", prompt, "stream", false))
            .retrieve().body(Map.class);
        if (response == null || response.get("response") == null) {
            throw new IllegalStateException("Live AI provider returned no content");
        }
        return new LiveResult(provider, String.valueOf(response.getOrDefault("model", model)),
            String.valueOf(response.get("response")), number(response.get("prompt_eval_count")),
            number(response.get("eval_count")));
    }

    private long number(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }
}
