package com.elcathon.offerengine.calculation.dto;

import java.util.List;

public record ValidateFormulaResponse(
    boolean valid,
    String error,
    List<String> references
) {}
