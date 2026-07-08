package com.elcathon.offerengine.common.dto;

import java.time.Instant;
import java.util.UUID;

public record RunDto(
    UUID id,
    String streamKey,
    String status,
    Instant createdAt
) {}
