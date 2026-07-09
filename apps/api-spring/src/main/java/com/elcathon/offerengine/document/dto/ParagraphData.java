package com.elcathon.offerengine.document.dto;

import java.util.List;

public record ParagraphData(
    String id,
    String text,
    String style,
    int level,
    List<String> comments
) {}
