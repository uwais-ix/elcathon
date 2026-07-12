package com.elcathon.offerengine.v1.integration;

public final class LiveGenerationException extends RuntimeException {
    public static final String INVALID_OUTPUT_CODE = "LIVE_PROVIDER_INVALID_OUTPUT";
    public static final String INVALID_OUTPUT_DETAIL = "Invalid live provider content.";

    private final String code;

    private LiveGenerationException(String code, String message) {
        super(message);
        this.code = code;
    }

    public static LiveGenerationException invalidOutput() {
        return new LiveGenerationException(INVALID_OUTPUT_CODE, INVALID_OUTPUT_DETAIL);
    }

    public String code() {
        return code;
    }
}
