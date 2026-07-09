package com.elcathon.offerengine.document.dto;

import java.util.List;
import java.util.Map;

public record AnalyzeCellResponse(
    String analysis,
    List<Map<String, Object>> suggestions
) {}
