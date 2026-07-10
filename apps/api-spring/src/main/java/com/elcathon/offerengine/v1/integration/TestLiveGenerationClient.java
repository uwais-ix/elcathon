package com.elcathon.offerengine.v1.integration;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile({"test", "e2e"})
public final class TestLiveGenerationClient implements LiveGenerationClient {
    @Override
    public LiveResult generate(String prompt) {
        return new LiveResult("test-live", "test-model", "Live generated response for " + prompt, 12, 20);
    }
}
