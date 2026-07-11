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
        return toLiveResult(response, provider, model);
    }

    static LiveResult toLiveResult(Map<String, ?> response, String provider, String configuredModel) {
        if (response == null) {
            throw LiveGenerationException.invalidOutput();
        }
        Object contentValue = response.get("response");
        if (!(contentValue instanceof String content) || content.isBlank()) {
            throw LiveGenerationException.invalidOutput();
        }
        Object modelValue = response.get("model");
        String resolvedModel;
        if (modelValue == null) {
            resolvedModel = configuredModel;
        } else if (modelValue instanceof String returnedModel) {
            resolvedModel = returnedModel;
        } else {
            throw LiveGenerationException.invalidOutput();
        }
        return new LiveResult(provider, resolvedModel, content, number(response.get("prompt_eval_count")),
            number(response.get("eval_count")));
    }

    private static long number(Object value) {
        if (!(value instanceof Number number)) {
            return 0L;
        }
        if (number.doubleValue() < 0) {
            throw LiveGenerationException.invalidOutput();
        }
        return number.longValue();
    }
}
