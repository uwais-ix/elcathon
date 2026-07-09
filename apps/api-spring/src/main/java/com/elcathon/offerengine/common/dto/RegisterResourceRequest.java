package com.elcathon.offerengine.common.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record RegisterResourceRequest(
    @NotBlank(message = "fileName is required")
    String fileName,
    @NotBlank(message = "fileType is required")
    String fileType,
    @NotNull @PositiveOrZero
    Long fileSize,
    @NotBlank(message = "storageKey is required")
    String storageKey
) {}
