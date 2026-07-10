package com.elcathon.offerengine.v1.config;

import com.elcathon.offerengine.v1.common.ApiProblemHandler;
import com.elcathon.offerengine.v1.common.CorrelationFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

@Component
public final class SecurityProblemWriter {
    private final ObjectMapper objectMapper;

    public SecurityProblemWriter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public void unauthorized(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED",
            "Authentication is missing or invalid.");
    }

    public void forbidden(HttpServletRequest request, HttpServletResponse response) throws IOException {
        write(request, response, HttpStatus.FORBIDDEN, "FORBIDDEN",
            "The authenticated actor is not allowed to access this resource.");
    }

    private void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status,
                       String code, String detail) throws IOException {
        Object value = request.getAttribute(CorrelationFilter.ATTRIBUTE);
        UUID correlationId = value instanceof UUID id ? id : UUID.randomUUID();
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setHeader(CorrelationFilter.HEADER, correlationId.toString());
        objectMapper.writeValue(response.getOutputStream(), Map.of(
            "type", "urn:elcathon:problem:" + code.toLowerCase(),
            "title", status.getReasonPhrase(),
            "status", status.value(),
            "code", code,
            "detail", detail,
            "correlationId", correlationId.toString(),
            "recovery", "Authenticate with an active platform identity and retry.",
            "violations", List.of()));
    }
}
