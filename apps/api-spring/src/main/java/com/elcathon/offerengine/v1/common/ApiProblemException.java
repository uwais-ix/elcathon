package com.elcathon.offerengine.v1.common;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;

public final class ApiProblemException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final String recovery;
    private final List<Map<String, String>> violations;

    public ApiProblemException(HttpStatus status, String code, String detail) {
        this(status, code, detail, null);
    }

    public ApiProblemException(HttpStatus status, String code, String detail, String recovery) {
        this(status, code, detail, recovery, List.of());
    }

    public ApiProblemException(HttpStatus status, String code, String detail, String recovery,
                               List<Map<String, String>> violations) {
        super(detail);
        this.status = status;
        this.code = code;
        this.recovery = recovery;
        this.violations = violations.stream().map(Map::copyOf).toList();
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public String recovery() {
        return recovery;
    }

    public List<Map<String, String>> violations() {
        return violations;
    }
}
