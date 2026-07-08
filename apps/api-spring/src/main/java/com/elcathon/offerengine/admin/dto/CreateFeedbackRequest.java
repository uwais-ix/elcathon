package com.elcathon.offerengine.admin.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;

public record CreateFeedbackRequest(
    UUID runId,
    UUID artifactId,
    @Min(1) @Max(5) Integer rating,
    String comment
) {}
