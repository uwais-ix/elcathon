package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.CreateFeedbackRequest;
import com.elcathon.offerengine.admin.dto.FeedbackDto;
import com.elcathon.offerengine.admin.dto.FeedbackStats;
import com.elcathon.offerengine.admin.model.Feedback;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.admin.service.FeedbackAggregator;
import com.elcathon.offerengine.integration.IntegrationOrchestrator;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/feedback")
@Slf4j
public class FeedbackController {

    private final FeedbackRepository feedbackRepository;
    private final FeedbackAggregator feedbackAggregator;
    private final AuditService auditService;
    private final IntegrationOrchestrator integrationOrchestrator;

    public FeedbackController(FeedbackRepository feedbackRepository,
                              FeedbackAggregator feedbackAggregator,
                              AuditService auditService,
                              IntegrationOrchestrator integrationOrchestrator) {
        this.feedbackRepository = feedbackRepository;
        this.feedbackAggregator = feedbackAggregator;
        this.auditService = auditService;
        this.integrationOrchestrator = integrationOrchestrator;
    }

    @GetMapping
    public ResponseEntity<List<FeedbackDto>> listFeedback(
            @RequestParam(required = false) UUID runId,
            @RequestParam(required = false) UUID artifactId,
            @RequestParam(required = false) UUID userId) {
        log.info("Listing feedback - runId: {}, artifactId: {}, userId: {}", runId, artifactId, userId);
        List<Feedback> feedbacks;
        if (runId != null) {
            feedbacks = feedbackRepository.findByRunId(runId);
        } else if (artifactId != null) {
            feedbacks = feedbackRepository.findByArtifactId(artifactId);
        } else if (userId != null) {
            feedbacks = feedbackRepository.findByUserId(userId);
        } else {
            feedbacks = feedbackRepository.findAll();
        }
        return ResponseEntity.ok(feedbacks.stream().map(this::toDto).toList());
    }

    @PostMapping
    public ResponseEntity<FeedbackDto> createFeedback(@Valid @RequestBody CreateFeedbackRequest request) {
        log.info("Creating feedback for artifact {}: rating {}", request.artifactId(), request.rating());
        var feedback = new Feedback(request.runId(), request.artifactId(), null, request.rating(), request.comment());
        feedback = feedbackRepository.save(feedback);
        auditService.record("CREATE", "Feedback", feedback.getId().toString(), null,
            "Rating: " + request.rating(), null);
        integrationOrchestrator.onFeedbackSubmitted(feedback.getId());
        return ResponseEntity.ok(toDto(feedback));
    }

    @GetMapping("/stats/{artifactId}")
    public ResponseEntity<FeedbackStats> getStats(@PathVariable UUID artifactId) {
        log.info("Fetching feedback stats for artifact: {}", artifactId);
        return ResponseEntity.ok(feedbackAggregator.getStats(artifactId));
    }

    @GetMapping("/runs/{runId}")
    public ResponseEntity<List<FeedbackDto>> getFeedbackForRun(@PathVariable UUID runId) {
        log.info("Fetching feedback for run: {}", runId);
        var feedbacks = feedbackRepository.findByRunId(runId).stream()
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(feedbacks);
    }

    private FeedbackDto toDto(Feedback f) {
        return new FeedbackDto(f.getId(), f.getRunId(), f.getArtifactId(), f.getUserId(),
            f.getRating(), f.getComment(), f.getCreatedAt());
    }
}
