package com.elcathon.offerengine.admin.service;

import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.admin.repository.TrainingDataRepository;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class SuggestionEngine {

    private final SuggestionRepository suggestionRepository;
    private final FeedbackRepository feedbackRepository;
    private final ArtifactRepository artifactRepository;
    private final TrainingDataRepository trainingDataRepository;

    public SuggestionEngine(SuggestionRepository suggestionRepository,
                            FeedbackRepository feedbackRepository,
                            ArtifactRepository artifactRepository,
                            TrainingDataRepository trainingDataRepository) {
        this.suggestionRepository = suggestionRepository;
        this.feedbackRepository = feedbackRepository;
        this.artifactRepository = artifactRepository;
        this.trainingDataRepository = trainingDataRepository;
    }

    public List<Suggestion> generateForRun(UUID runId) {
        log.info("Generating suggestions for run: {}", runId);
        var suggestions = new ArrayList<Suggestion>();

        var allArtifacts = artifactRepository.findByRunId(runId);
        for (var artifact : allArtifacts) {
            var avgRating = feedbackRepository.avgRatingByArtifactId(artifact.getId());
            if (avgRating != null && avgRating >= 4.0) {
                suggestions.add(new Suggestion(
                    runId, null, "ARTIFACT",
                    "{\"reason\":\"High-rated artifact type\",\"type\":\"" + artifact.getType() + "\",\"avgRating\":" + avgRating + "}",
                    avgRating / 5.0
                ));
            }
        }

        log.info("Generated {} suggestions for run {}", suggestions.size(), runId);
        return suggestionRepository.saveAll(suggestions);
    }
}
