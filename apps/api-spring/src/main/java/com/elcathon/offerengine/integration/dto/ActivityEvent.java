package com.elcathon.offerengine.integration.dto;

import java.time.Instant;

public record ActivityEvent(
    String id,
    String type,
    String action,
    String summary,
    String entityType,
    String entityId,
    String userId,
    Instant timestamp
) {}
