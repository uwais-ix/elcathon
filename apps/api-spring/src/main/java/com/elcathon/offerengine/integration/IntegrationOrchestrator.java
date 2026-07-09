package com.elcathon.offerengine.integration;

import com.elcathon.offerengine.admin.model.Feedback;
import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.admin.service.SuggestionEngine;
import com.elcathon.offerengine.integration.dto.ActivityEvent;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.StreamRunRepository;
import com.elcathon.offerengine.websocket.DashboardWebSocketHandler;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class IntegrationOrchestrator {

    private final StreamRunRepository streamRunRepository;
    private final ArtifactRepository artifactRepository;
    private final SuggestionEngine suggestionEngine;
    private final SuggestionRepository suggestionRepository;
    private final FeedbackRepository feedbackRepository;
    private final AuditService auditService;
    private final DashboardWebSocketHandler dashboardWebSocket;
    private final ActivityStreamService activityStreamService;

    public IntegrationOrchestrator(StreamRunRepository streamRunRepository,
                                   ArtifactRepository artifactRepository,
                                   SuggestionEngine suggestionEngine,
                                   SuggestionRepository suggestionRepository,
                                   FeedbackRepository feedbackRepository,
                                   AuditService auditService,
                                   DashboardWebSocketHandler dashboardWebSocket,
                                   ActivityStreamService activityStreamService) {
        this.streamRunRepository = streamRunRepository;
        this.artifactRepository = artifactRepository;
        this.suggestionEngine = suggestionEngine;
        this.suggestionRepository = suggestionRepository;
        this.feedbackRepository = feedbackRepository;
        this.auditService = auditService;
        this.dashboardWebSocket = dashboardWebSocket;
        this.activityStreamService = activityStreamService;
    }

    @Async
    @Transactional
    public void onRunAnalyzed(UUID runId) {
        log.info("Orchestrating post-analysis for run: {}", runId);

        streamRunRepository.findById(runId).ifPresent(run -> {
            run.setStatus("COMPLETED");
            streamRunRepository.save(run);
        });

        try {
            var suggestions = suggestionEngine.generateForRun(runId);
            log.info("Generated {} suggestions for run {}", suggestions.size(), runId);
        } catch (Exception e) {
            log.warn("Suggestion generation failed for run {}: {}", runId, e.getMessage());
        }

        auditService.record("ANALYZE", "StreamRun", runId.toString(), null,
            "Run analyzed, suggestions generated", null);

        dashboardWebSocket.pushAuditEntry("ANALYZE", "StreamRun", runId.toString(), null);

        var artifacts = artifactRepository.findByRunId(runId);
        for (var artifact : artifacts) {
            dashboardWebSocket.pushNewFeedbackEvent(
                "artifact-" + artifact.getId(),
                0,
                runId.toString()
            );
        }
    }

    @Async
    @Transactional
    public void onFeedbackSubmitted(UUID feedbackId) {
        log.info("Orchestrating post-feedback for: {}", feedbackId);

        feedbackRepository.findById(feedbackId).ifPresent(feedback -> {
            var suggestionCount = suggestionRepository.findByRunId(feedback.getRunId()).size();
            log.info("Run {} has {} suggestions available for relevance update",
                feedback.getRunId(), suggestionCount);

            var feedbackEvent = activityStreamService.toEvent(
                new com.elcathon.offerengine.admin.model.Feedback(
                    feedback.getRunId(),
                    feedback.getArtifactId(),
                    feedback.getUserId(),
                    feedback.getRating(),
                    feedback.getComment()
                )
            );
            dashboardWebSocket.pushNewFeedbackEvent(
                feedbackEvent.id(),
                feedback.getRating(),
                feedback.getRunId().toString()
            );
        });
    }

    @Async
    @Transactional
    public void onSuggestionFeedback(UUID suggestionId, boolean accepted) {
        log.info("Orchestrating suggestion feedback for: {} (accepted: {})", suggestionId, accepted);

        suggestionRepository.findById(suggestionId).ifPresent(suggestion -> {
            suggestion.setAccepted(accepted);
            suggestion.setDismissed(!accepted);
            suggestionRepository.save(suggestion);

            auditService.record(
                accepted ? "ACCEPT" : "DISMISS",
                "Suggestion",
                suggestionId.toString(),
                null,
                "Suggestion " + (accepted ? "accepted" : "dismissed"),
                null
            );

            dashboardWebSocket.pushAuditEntry(
                accepted ? "ACCEPT" : "DISMISS",
                "Suggestion",
                suggestionId.toString(),
                null
            );
        });
    }

    @Async
    @Transactional
    public void onBlueprintSaved(UUID blueprintId, String blueprintJson, String streamKey) {
        log.info("Orchestrating blueprint registration for: {}", blueprintId);

        auditService.record("SAVE", "Blueprint", blueprintId.toString(), null,
            "Blueprint saved, registering execution bridge", null);

        dashboardWebSocket.pushAuditEntry("SAVE", "Blueprint", blueprintId.toString(), null);
    }
}
