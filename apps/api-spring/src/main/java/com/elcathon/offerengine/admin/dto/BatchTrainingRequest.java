package com.elcathon.offerengine.admin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record BatchTrainingRequest(
    @NotEmpty(message = "entries list must not be empty")
    @Valid
    List<@Valid TrainingEntry> entries
) {
    public record TrainingEntry(
        String skillId,
        String inputData,
        String expectedOutput
    ) {}
}
