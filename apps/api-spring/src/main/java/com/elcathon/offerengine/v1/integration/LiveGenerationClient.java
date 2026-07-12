package com.elcathon.offerengine.v1.integration;

import java.util.Map;

public interface LiveGenerationClient {
    LiveResult generate(String prompt);

    default LiveResult generate(String prompt, Map<String, Object> runtime) {
        return generate(prompt);
    }

    record LiveResult(String provider, String model, String content, long promptTokens, long completionTokens) {
        public LiveResult {
            requireNonBlank(provider);
            requireNonBlank(model);
            requireNonBlank(content);
            if (promptTokens < 0 || completionTokens < 0) {
                throw LiveGenerationException.invalidOutput();
            }
        }

        private static void requireNonBlank(String value) {
            if (value == null || value.isBlank()) {
                throw LiveGenerationException.invalidOutput();
            }
        }
    }
}
