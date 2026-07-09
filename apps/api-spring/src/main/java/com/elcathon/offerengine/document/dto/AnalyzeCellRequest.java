package com.elcathon.offerengine.document.dto;

public record AnalyzeCellRequest(
    String sheet,
    int row,
    int col,
    String value,
    String query
) {}
