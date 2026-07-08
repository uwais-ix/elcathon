package com.elcathon.offerengine.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record StreamVersionDto(
    UUID id,
    Integer version,
    String changelog,
    Instant createdAt
) {}
