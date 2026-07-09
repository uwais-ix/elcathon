package com.elcathon.offerengine.document.dto;

import java.util.List;

public record SheetData(
    String name,
    List<List<CellContent>> rows
) {}
