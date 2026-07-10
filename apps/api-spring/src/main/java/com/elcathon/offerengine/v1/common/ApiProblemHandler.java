package com.elcathon.offerengine.v1.common;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestControllerAdvice(basePackages = "com.elcathon.offerengine.v1")
public final class ApiProblemHandler {
    private static final Logger LOG = LoggerFactory.getLogger(ApiProblemHandler.class);
    @ExceptionHandler(ApiProblemException.class)
    ResponseEntity<Map<String, Object>> problem(ApiProblemException exception, HttpServletRequest request) {
        return response(exception.status(), exception.code(), exception.getMessage(), exception.recovery(),
            exception.violations(), request);
    }

    @ExceptionHandler({AccessDeniedException.class})
    ResponseEntity<Map<String, Object>> forbidden(Exception exception, HttpServletRequest request) {
        return response(HttpStatus.FORBIDDEN, "FORBIDDEN", "The actor is not allowed to perform this action.",
            "Use an actor with the required role and responsibility separation.", List.of(), request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException exception,
                                                    HttpServletRequest request) {
        List<Map<String, String>> violations = exception.getBindingResult().getFieldErrors().stream()
            .map(error -> Map.of("field", error.getField(), "message", String.valueOf(error.getDefaultMessage())))
            .toList();
        return response(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_FAILED", "Request validation failed.",
            "Correct the listed fields and retry with a new idempotency key.", violations, request);
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    ResponseEntity<Map<String, Object>> missingHeader(MissingRequestHeaderException exception,
                                                       HttpServletRequest request) {
        var violations = List.of(Map.of("field", exception.getHeaderName(), "message", "is required"));
        return response(HttpStatus.UNPROCESSABLE_ENTITY, "MISSING_REQUIRED_HEADER",
            "A required request header is missing.", "Supply the required header and retry.", violations, request);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<Map<String, Object>> uploadTooLarge(MaxUploadSizeExceededException exception,
                                                        HttpServletRequest request) {
        return response(HttpStatus.UNPROCESSABLE_ENTITY, "SOURCE_TOO_LARGE",
            "The source exceeds the configured upload limit.", "Upload a smaller source file.", List.of(), request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, Object>> unexpected(Exception exception, HttpServletRequest request) {
        LOG.error("Unhandled API failure correlationId={}", correlationId(request), exception);
        return response(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR",
            "The operation failed unexpectedly.", "Use the correlation ID when reporting the failure.",
            List.of(), request);
    }

    private ResponseEntity<Map<String, Object>> response(HttpStatus status, String code, String detail,
                                                          String recovery, List<Map<String, String>> violations,
                                                          HttpServletRequest request) {
        UUID correlationId = correlationId(request);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", URI.create("urn:elcathon:problem:" + code.toLowerCase()).toString());
        body.put("title", status.getReasonPhrase());
        body.put("status", status.value());
        body.put("code", code);
        body.put("detail", detail);
        body.put("correlationId", correlationId.toString());
        body.put("recovery", recovery);
        body.put("violations", new ArrayList<>(violations));
        return ResponseEntity.status(status)
            .header(CorrelationFilter.HEADER, correlationId.toString())
            .contentType(MediaType.parseMediaType("application/problem+json"))
            .body(body);
    }

    public static UUID correlationId(HttpServletRequest request) {
        Object value = request.getAttribute(CorrelationFilter.ATTRIBUTE);
        return value instanceof UUID id ? id : UUID.randomUUID();
    }
}
