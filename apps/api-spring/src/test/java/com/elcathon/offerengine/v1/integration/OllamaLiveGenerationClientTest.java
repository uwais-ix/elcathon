package com.elcathon.offerengine.v1.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import org.junit.jupiter.api.Test;

class OllamaLiveGenerationClientTest {
    @Test
    void mapsAValidOllamaResponse() {
        LiveGenerationClient.LiveResult result = OllamaLiveGenerationClient.toLiveResult(Map.of(
            "model", "llama3.2:latest",
            "response", "Resolved offer content",
            "prompt_eval_count", 12,
            "eval_count", 20
        ), "ollama", "llama3.2:latest");

        assertThat(result.provider()).isEqualTo("ollama");
        assertThat(result.model()).isEqualTo("llama3.2:latest");
        assertThat(result.content()).isEqualTo("Resolved offer content");
        assertThat(result.promptTokens()).isEqualTo(12);
        assertThat(result.completionTokens()).isEqualTo(20);
    }

    @Test
    void rejectsMissingBlankAndNonStringContent() {
        assertInvalid(Map.of());
        assertInvalid(Map.of("response", "  "));
        assertInvalid(Map.of("response", 42));
        assertInvalid(Map.of("response", "content", "prompt_eval_count", -0.5));
        assertThatThrownBy(() -> OllamaLiveGenerationClient.toLiveResult(Map.of(
            "response", "content", "model", "different-model"), "ollama", "llama3.2"))
            .isInstanceOfSatisfying(LiveGenerationException.class,
                exception -> assertThat(exception.code()).isEqualTo("LIVE_PROVIDER_INVALID_OUTPUT"));
    }

    private void assertInvalid(Map<String, Object> response) {
        assertThatThrownBy(() -> OllamaLiveGenerationClient.toLiveResult(response, "ollama", "llama3.2"))
            .isInstanceOfSatisfying(LiveGenerationException.class,
                exception -> assertThat(exception.code()).isEqualTo("LIVE_PROVIDER_INVALID_OUTPUT"));
    }
}
