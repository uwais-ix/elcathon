package com.elcathon.offerengine.calculation.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record CalculationResultDto(
    UUID id,
    UUID runId,
    UUID graphId,
    UUID nodeId,
    String resultValue,
    String status,
    Double duration,
    LocalDateTime createdAt
) {}
