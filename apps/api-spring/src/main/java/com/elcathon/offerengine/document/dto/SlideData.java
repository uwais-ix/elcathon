package com.elcathon.offerengine.document.dto;

import java.util.List;
import java.util.Map;

public record SlideData(
    int id,
    String title,
    List<Map<String, Object>> elements
) {}
