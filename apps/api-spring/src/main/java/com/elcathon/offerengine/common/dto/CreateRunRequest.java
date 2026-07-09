package com.elcathon.offerengine.common.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateRunRequest(
    @NotBlank(message = "streamKey is required")
    String streamKey
) {}
