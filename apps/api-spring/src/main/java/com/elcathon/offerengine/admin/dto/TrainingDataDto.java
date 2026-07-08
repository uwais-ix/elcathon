package com.elcathon.offerengine.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record TrainingDataDto(
    UUID id,
    String skillId,
    Integer version,
    String status,
    Instant createdAt
) {}
