package com.elcathon.offerengine.common.dto;

import jakarta.validation.constraints.Size;

public record AnalyzeRequest(
    @Size(max = 100000)
    String content
) {}
