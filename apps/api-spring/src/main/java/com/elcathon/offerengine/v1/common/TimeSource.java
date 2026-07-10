package com.elcathon.offerengine.v1.common;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.stereotype.Component;

@Component
public final class TimeSource {
    private final AtomicReference<Instant> fixed = new AtomicReference<>();

    public Instant now() {
        Instant value = fixed.get();
        return value == null ? Instant.now() : value;
    }

    public void fix(Instant instant) {
        fixed.set(instant);
    }

    public void reset() {
        fixed.set(null);
    }
}
