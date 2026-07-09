package com.elcathon.offerengine.document.dto;

import java.util.Map;

public record CellContent(
    int row,
    int col,
    String value,
    String formula,
    Map<String, Object> style
) {}
