package com.elcathon.offerengine.common;

import java.time.Instant;

public record ErrorResponse(
    int status,
    String message,
    Instant timestamp,
    String path
) {
    public ErrorResponse(int status, String message, String path) {
        this(status, message, Instant.now(), path);
    }
}
