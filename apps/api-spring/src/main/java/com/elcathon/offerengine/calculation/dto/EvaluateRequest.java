package com.elcathon.offerengine.calculation.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public record EvaluateRequest(
    @NotBlank String formula,
    Map<String, Object> values
) {}
