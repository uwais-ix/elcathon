package com.elcathon.offerengine.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record FeedbackDto(
    UUID id,
    UUID runId,
    UUID artifactId,
    UUID userId,
    Integer rating,
    String comment,
    Instant createdAt
) {}
