package com.elcathon.offerengine.calculation.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record CalculationGraphDto(
    UUID id,
    String name,
    String description,
    String streamKey,
    String nodesJson,
    String connectionsJson,
    Integer version,
    String status,
    LocalDateTime createdAt,
    LocalDateTime updatedAt,
    List<CalculationNodeDto> nodes
) {}
