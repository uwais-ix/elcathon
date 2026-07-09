package com.elcathon.offerengine.document.dto;

import java.util.Map;

public record EvaluateFormulaRequest(
    String formula,
    Map<String, String> cellValues
) {}
