package com.elcathon.offerengine.websocket;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class StreamRunWebSocketHandler {

    private final SimpMessagingTemplate messagingTemplate;

    public StreamRunWebSocketHandler(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void pushRunStatus(UUID runId, String previousStatus, String newStatus) {
        var payload = new RunStatusEvent(runId, previousStatus, newStatus, Instant.now());
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/status", payload);
    }

    public void pushArtifactProgress(UUID runId, String artifactType, int completed, int total) {
        var payload = Map.of(
            "runId", runId.toString(),
            "artifactType", artifactType,
            "completed", completed,
            "total", total,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/artifacts", payload);
    }

    public void pushGateResult(UUID runId, String gateName, String status, String message) {
        var payload = Map.of(
            "runId", runId.toString(),
            "gateName", gateName,
            "status", status,
            "message", message != null ? message : "",
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/gates", payload);
    }

    public void pushExportCompletion(UUID runId, String downloadUrl) {
        var payload = Map.of(
            "runId", runId.toString(),
            "downloadUrl", downloadUrl,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/export", payload);
    }

    public void pushFeedbackReceived(UUID runId, UUID feedbackId, int rating) {
        var payload = Map.of(
            "runId", runId.toString(),
            "feedbackId", feedbackId.toString(),
            "rating", rating,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/feedback", payload);
    }

    public void pushSuggestionGenerated(UUID runId, UUID suggestionId, String type, String content) {
        var payload = Map.of(
            "runId", runId.toString(),
            "suggestionId", suggestionId.toString(),
            "type", type,
            "content", content,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/runs/" + runId + "/suggestions", payload);
    }

    public record RunStatusEvent(UUID runId, String previousStatus, String newStatus, Instant timestamp) {}
}
