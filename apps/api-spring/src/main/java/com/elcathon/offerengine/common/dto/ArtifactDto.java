package com.elcathon.offerengine.common.dto;

import java.util.UUID;

public record ArtifactDto(
    UUID id,
    String type,
    String content,
    String sourceTrace,
    Double confidence
) {}
