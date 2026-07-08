package com.elcathon.offerengine.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record AuditLogDto(
    UUID id,
    Instant timestamp,
    String action,
    String entityType,
    String entityId,
    UUID userId,
    String details,
    String ipAddress
) {}
