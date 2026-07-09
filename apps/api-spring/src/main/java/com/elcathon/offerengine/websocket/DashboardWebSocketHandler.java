package com.elcathon.offerengine.websocket;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class DashboardWebSocketHandler {

    private final SimpMessagingTemplate messagingTemplate;
    private final AtomicInteger liveUserCount = new AtomicInteger(0);
    private final AtomicInteger activeRunCount = new AtomicInteger(0);
    private final AtomicLong totalFeedbackToday = new AtomicLong(0);

    public DashboardWebSocketHandler(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void pushDashboardMetrics() {
        var payload = Map.of(
            "liveUsers", liveUserCount.get(),
            "activeRuns", activeRunCount.get(),
            "feedbackToday", totalFeedbackToday.get(),
            "systemStatus", "healthy",
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/dashboard/metrics", payload);
    }

    public void pushNewFeedbackEvent(String feedbackId, int rating, String runId) {
        var payload = Map.of(
            "type", "feedback_received",
            "feedbackId", feedbackId,
            "rating", rating,
            "runId", runId,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/dashboard/activity", payload);
        totalFeedbackToday.incrementAndGet();
    }

    public void pushSystemAlert(String severity, String message, String component) {
        var payload = Map.of(
            "type", "system_alert",
            "severity", severity,
            "message", message,
            "component", component,
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/dashboard/alerts", payload);
    }

    public void pushAuditEntry(String action, String entityType, String entityId, String username) {
        var payload = Map.of(
            "type", "audit_entry",
            "action", action,
            "entityType", entityType,
            "entityId", entityId,
            "username", username != null ? username : "system",
            "timestamp", Instant.now().toString()
        );
        messagingTemplate.convertAndSend("/topic/dashboard/activity", payload);
    }

    public void incrementActiveUsers() {
        liveUserCount.incrementAndGet();
        pushDashboardMetrics();
    }

    public void decrementActiveUsers() {
        liveUserCount.updateAndGet(v -> Math.max(0, v - 1));
        pushDashboardMetrics();
    }

    public void setActiveRunCount(int count) {
        activeRunCount.set(count);
        pushDashboardMetrics();
    }

    public int getLiveUserCount() {
        return liveUserCount.get();
    }
}
