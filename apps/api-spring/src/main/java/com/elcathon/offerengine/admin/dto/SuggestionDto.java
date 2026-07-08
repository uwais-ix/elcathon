package com.elcathon.offerengine.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record SuggestionDto(
    UUID id,
    String type,
    String content,
    Double relevanceScore,
    Boolean accepted,
    Instant createdAt
) {}
