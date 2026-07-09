package com.elcathon.offerengine.calculation.dto;

import java.util.UUID;

public record CalculationNodeDto(
    UUID id,
    UUID graphId,
    String nodeType,
    String label,
    Double posX,
    Double posY,
    String config,
    String inputMapping
) {}
