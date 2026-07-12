package com.elcathon.offerengine.v1.integration;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@Profile("!test & !e2e")
public final class OllamaLiveGenerationClient implements LiveGenerationClient {
    private final RestClient client;
    private final String baseUrl;
    private final String provider;
    private final String model;

    public OllamaLiveGenerationClient(@Value("${app.ai.live.base-url:}") String baseUrl,
                                      @Value("${app.ai.live.provider:ollama}") String provider,
                                      @Value("${app.ai.live.model:llama3.2}") String model) {
        if (baseUrl == null || baseUrl.isBlank()) {
            this.baseUrl = null;
            this.client = null;
        } else {
            this.baseUrl = baseUrl;
            this.client = client(baseUrl, 120);
        }
        this.provider = provider;
        this.model = model;
    }

    @Override
    @SuppressWarnings("unchecked")
    public LiveResult generate(String prompt) {
        return generate(prompt, Map.of());
    }

    @Override
    @SuppressWarnings("unchecked")
    public LiveResult generate(String prompt, Map<String, Object> runtime) {
        if (client == null) {
            throw new IllegalStateException("No live AI provider base URL is configured");
        }
        Map<String, Object> parameters = runtime.get("parameters") instanceof Map<?, ?> values
            ? values.entrySet().stream().collect(java.util.stream.Collectors.toMap(
                entry -> String.valueOf(entry.getKey()), Map.Entry::getValue)) : Map.of();
        Map<String, Object> options = new java.util.LinkedHashMap<>();
        if (parameters.get("temperature") instanceof Number temperature) {
            options.put("temperature", temperature.doubleValue());
        }
        if (parameters.get("maxTokens") instanceof Number maximum) {
            options.put("num_predict", maximum.intValue());
        }
        int timeoutSeconds = parameters.get("timeoutSeconds") instanceof Number timeout
            ? timeout.intValue() : 120;
        String pinnedProvider = runtime.get("provider") instanceof String value && !value.isBlank()
            ? value : provider;
        String pinnedModel = runtime.get("model") instanceof String value && !value.isBlank() ? value : model;
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("model", pinnedModel);
        body.put("prompt", prompt);
        body.put("stream", false);
        if (!options.isEmpty()) {
            body.put("options", options);
        }
        RestClient requestClient = timeoutSeconds == 120 ? client : client(baseUrl, timeoutSeconds);
        Map<String, Object> response = requestClient.post().uri("/api/generate")
            .body(body)
            .retrieve().body(Map.class);
        return toLiveResult(response, pinnedProvider, pinnedModel);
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
            if (!configuredModel.equals(returnedModel)) {
                throw LiveGenerationException.invalidOutput();
            }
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

    private static RestClient client(String baseUrl, int timeoutSeconds) {
        Duration timeout = Duration.ofSeconds(Math.max(1, timeoutSeconds));
        HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(timeout.compareTo(Duration.ofSeconds(5)) < 0 ? timeout : Duration.ofSeconds(5))
            .version(HttpClient.Version.HTTP_1_1)
            .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(timeout);
        return RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }
}
