package com.elcathon.offerengine.admin.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.elcathon.offerengine.admin.dto.DashboardSummary;
import com.elcathon.offerengine.admin.dto.FeedbackTrend;
import com.elcathon.offerengine.admin.dto.PopularStream;
import com.elcathon.offerengine.admin.dto.RecentActivity;
import com.elcathon.offerengine.admin.dto.TimelineEntry;
import com.elcathon.offerengine.admin.service.DashboardService;
import com.elcathon.offerengine.integration.ActivityStreamService;
import com.elcathon.offerengine.integration.dto.ActivityEvent;
import com.elcathon.offerengine.websocket.WebSocketEventListener;

import lombok.extern.slf4j.Slf4j;

@RestController
@RequestMapping("/api/admin/dashboard")
@Slf4j
public class DashboardController {

    private final DashboardService dashboardService;
    private final WebSocketEventListener webSocketListener;
    private final ActivityStreamService activityStreamService;

    public DashboardController(DashboardService dashboardService,
                               WebSocketEventListener webSocketListener,
                               ActivityStreamService activityStreamService) {
        this.dashboardService = dashboardService;
        this.webSocketListener = webSocketListener;
        this.activityStreamService = activityStreamService;
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummary> getSummary() {
        log.info("Fetching dashboard summary");
        var summary = dashboardService.getSummary();
        return ResponseEntity.ok(summary);
    }

    @GetMapping("/timeline")
    public ResponseEntity<List<TimelineEntry>> getTimeline(@RequestParam(defaultValue = "30") int days) {
        var safeDays = Math.max(1, Math.min(365, days));
        log.info("Fetching timeline for {} days", safeDays);
        return ResponseEntity.ok(dashboardService.getTimeline(safeDays));
    }

    @GetMapping("/popular-streams")
    public ResponseEntity<List<PopularStream>> getPopularStreams() {
        log.info("Fetching popular streams");
        return ResponseEntity.ok(dashboardService.getPopularStreams());
    }

    @GetMapping("/recent-activity")
    public ResponseEntity<List<RecentActivity>> getRecentActivity(@RequestParam(defaultValue = "50") int limit) {
        var safeLimit = Math.max(1, Math.min(500, limit));
        log.info("Fetching recent activity (limit: {})", safeLimit);
        return ResponseEntity.ok(dashboardService.getRecentActivity(safeLimit));
    }

    @GetMapping("/activity-feed")
    public ResponseEntity<List<ActivityEvent>> getActivityFeed(@RequestParam(defaultValue = "50") int limit) {
        var safeLimit = Math.max(1, Math.min(500, limit));
        log.info("Fetching unified activity feed (limit: {})", safeLimit);
        return ResponseEntity.ok(activityStreamService.getRecentActivity(safeLimit));
    }

    @GetMapping("/feedback-trends")
    public ResponseEntity<List<FeedbackTrend>> getFeedbackTrends() {
        log.info("Fetching feedback trends");
        return ResponseEntity.ok(dashboardService.getFeedbackTrends());
    }

    @GetMapping("/ws-status")
    public ResponseEntity<Map<String, Object>> getWebSocketStatus() {
        var active = webSocketListener.getActiveSessionCount();
        log.info("WebSocket status: {} active sessions", active);
        return ResponseEntity.ok(Map.of(
            "activeSessions", active,
            "liveUsers", active
        ));
    }
}
