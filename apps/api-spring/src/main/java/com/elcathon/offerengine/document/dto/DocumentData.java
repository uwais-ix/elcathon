package com.elcathon.offerengine.document.dto;

import java.util.List;
import java.util.Map;

public record DocumentData(
    String id,
    String name,
    String type,
    List<SheetData> sheets,
    List<ParagraphData> paragraphs,
    List<SlideData> slides,
    Map<String, Object> metadata
) {}
