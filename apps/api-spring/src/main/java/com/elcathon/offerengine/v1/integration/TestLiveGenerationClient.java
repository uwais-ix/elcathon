package com.elcathon.offerengine.v1.integration;

import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile({"test", "e2e"})
public final class TestLiveGenerationClient implements LiveGenerationClient {
    private final AtomicInteger invalidRemaining = new AtomicInteger();

    @Override
    public LiveResult generate(String prompt) {
        if (invalidRemaining.getAndUpdate(current -> Math.max(0, current - 1)) > 0) {
            return new LiveResult("test-live", "test-model", " ", 12, 20);
        }
        return new LiveResult("test-live", "test-model", "Live generated response for " + prompt, 12, 20);
    }

    public void invalidNext(int times) {
        if (times < 1) {
            throw new IllegalArgumentException("times must be positive");
        }
        invalidRemaining.set(times);
    }

    public void reset() {
        invalidRemaining.set(0);
    }
}
