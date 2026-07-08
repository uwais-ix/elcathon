package com.elcathon.offerengine.admin.dto;

import java.util.List;

public record BatchTrainingRequest(
    List<TrainingEntry> entries
) {
    public record TrainingEntry(
        String skillId,
        String inputData,
        String expectedOutput
    ) {}
}
