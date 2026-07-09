package com.elcathon.offerengine.common;

import jakarta.validation.ConstraintViolationException;
import java.time.Instant;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@ControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex, WebRequest request) {
        var messages = ex.getBindingResult().getFieldErrors().stream()
            .map(e -> e.getField() + ": " + e.getDefaultMessage())
            .toList();
        log.warn("Validation error: {} for path: {}", messages, getPath(request));
        return ResponseEntity.badRequest()
            .body(new ErrorResponse(400, "Validation failed: " + String.join("; ", messages), getPath(request)));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(ConstraintViolationException ex, WebRequest request) {
        log.warn("Constraint violation: {} for path: {}", ex.getMessage(), getPath(request));
        return ResponseEntity.badRequest()
            .body(new ErrorResponse(400, "Validation failed: " + ex.getMessage(), getPath(request)));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgument(IllegalArgumentException ex, WebRequest request) {
        log.warn("Bad request: {} for path: {}", ex.getMessage(), getPath(request));
        return ResponseEntity.badRequest()
            .body(new ErrorResponse(400, ex.getMessage(), getPath(request)));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex, WebRequest request) {
        log.warn("Type mismatch: parameter '{}' with value '{}' for path: {}", ex.getName(), ex.getValue(), getPath(request));
        return ResponseEntity.badRequest()
            .body(new ErrorResponse(400, "Invalid parameter: " + ex.getName(), getPath(request)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleMessageNotReadable(HttpMessageNotReadableException ex, WebRequest request) {
        log.warn("Message not readable: {} for path: {}", ex.getMessage(), getPath(request));
        return ResponseEntity.badRequest()
            .body(new ErrorResponse(400, "Request body is missing or malformed", getPath(request)));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGeneric(Exception ex, WebRequest request) {
        var correlationId = UUID.randomUUID().toString();
        log.error("Unhandled exception (correlationId: {}): {}", correlationId, ex.getMessage(), ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(new ErrorResponse(500, "An unexpected error occurred. Reference: " + correlationId, getPath(request)));
    }

    private String getPath(WebRequest request) {
        var desc = request.getDescription(false);
        return desc != null ? desc.replace("uri=", "") : "unknown";
    }
}
