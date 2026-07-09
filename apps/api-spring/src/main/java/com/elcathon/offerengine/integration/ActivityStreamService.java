package com.elcathon.offerengine.integration;

import com.elcathon.offerengine.admin.model.AuditLog;
import com.elcathon.offerengine.admin.model.Feedback;
import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.repository.AuditLogRepository;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.integration.dto.ActivityEvent;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class ActivityStreamService {

    private final AuditLogRepository auditLogRepository;
    private final FeedbackRepository feedbackRepository;
    private final SuggestionRepository suggestionRepository;
    private final ArtifactRepository artifactRepository;

    public ActivityStreamService(AuditLogRepository auditLogRepository,
                                 FeedbackRepository feedbackRepository,
                                 SuggestionRepository suggestionRepository,
                                 ArtifactRepository artifactRepository) {
        this.auditLogRepository = auditLogRepository;
        this.feedbackRepository = feedbackRepository;
        this.suggestionRepository = suggestionRepository;
        this.artifactRepository = artifactRepository;
    }

    public List<ActivityEvent> getRecentActivity(int limit) {
        var events = new ArrayList<ActivityEvent>();

        var auditLogs = auditLogRepository.findAll();
        auditLogs.stream()
            .sorted(Comparator.<AuditLog, Instant>comparing(AuditLog::getTimestamp).reversed())
            .limit(limit)
            .map(this::toEvent)
            .forEach(events::add);

        var feedbacks = feedbackRepository.findAll();
        feedbacks.stream()
            .sorted(Comparator.<Feedback, Instant>comparing(Feedback::getCreatedAt).reversed())
            .limit(limit)
            .map(this::toEvent)
            .forEach(events::add);

        var suggestions = suggestionRepository.findAll();
        suggestions.stream()
            .sorted(Comparator.<Suggestion, Instant>comparing(Suggestion::getCreatedAt).reversed())
            .limit(limit)
            .map(this::toEvent)
            .forEach(events::add);

        events.sort(Comparator.<ActivityEvent, Instant>comparing(ActivityEvent::timestamp).reversed());

        return events.stream().limit(limit).toList();
    }

    public ActivityEvent toEvent(AuditLog log) {
        return new ActivityEvent(
            log.getId().toString(),
            "AUDIT",
            log.getAction(),
            log.getEntityType() + " " + log.getAction(),
            log.getEntityType(),
            log.getEntityId(),
            log.getUserId() != null ? log.getUserId().toString() : null,
            log.getTimestamp()
        );
    }

    public ActivityEvent toEvent(Feedback feedback) {
        return new ActivityEvent(
            feedback.getId().toString(),
            "FEEDBACK",
            "RATING_" + feedback.getRating(),
            "Feedback rating " + feedback.getRating() + " on artifact " + feedback.getArtifactId(),
            "Feedback",
            feedback.getArtifactId() != null ? feedback.getArtifactId().toString() : feedback.getRunId().toString(),
            feedback.getUserId() != null ? feedback.getUserId().toString() : null,
            feedback.getCreatedAt()
        );
    }

    public ActivityEvent toEvent(Suggestion suggestion) {
        String action = suggestion.getAccepted() ? "ACCEPTED"
            : suggestion.getDismissed() ? "DISMISSED" : "GENERATED";
        return new ActivityEvent(
            suggestion.getId().toString(),
            "SUGGESTION",
            action,
            suggestion.getType() + " suggestion (" + String.format("%.0f", suggestion.getRelevanceScore() * 100) + "% relevance)",
            "Suggestion",
            suggestion.getRunId() != null ? suggestion.getRunId().toString() : null,
            suggestion.getUserId() != null ? suggestion.getUserId().toString() : null,
            suggestion.getCreatedAt()
        );
    }
}
