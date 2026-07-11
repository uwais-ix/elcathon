package com.elcathon.offerengine.v1.integration;

public interface LiveGenerationClient {
    LiveResult generate(String prompt);

    record LiveResult(String provider, String model, String content, long promptTokens, long completionTokens) {
    }
}
