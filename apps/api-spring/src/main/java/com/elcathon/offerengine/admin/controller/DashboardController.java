package com.elcathon.offerengine.admin.controller;

import java.util.List;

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
import com.elcathon.offerengine.websocket.WebSocketEventListener;

@RestController
@RequestMapping("/api/admin/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;
    private final WebSocketEventListener webSocketListener;

    public DashboardController(DashboardService dashboardService, WebSocketEventListener webSocketListener) {
        this.dashboardService = dashboardService;
        this.webSocketListener = webSocketListener;
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummary> getSummary() {
        return ResponseEntity.ok(dashboardService.getSummary());
    }

    @GetMapping("/timeline")
    public ResponseEntity<List<TimelineEntry>> getTimeline(@RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(dashboardService.getTimeline(days));
    }

    @GetMapping("/popular-streams")
    public ResponseEntity<List<PopularStream>> getPopularStreams() {
        return ResponseEntity.ok(dashboardService.getPopularStreams());
    }

    @GetMapping("/recent-activity")
    public ResponseEntity<List<RecentActivity>> getRecentActivity(@RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(dashboardService.getRecentActivity(limit));
    }

    @GetMapping("/feedback-trends")
    public ResponseEntity<List<FeedbackTrend>> getFeedbackTrends() {
        return ResponseEntity.ok(dashboardService.getFeedbackTrends());
    }

    @GetMapping("/ws-status")
    public ResponseEntity<?> getWebSocketStatus() {
        return ResponseEntity.ok(java.util.Map.of(
            "activeSessions", webSocketListener.getActiveSessionCount(),
            "liveUsers", webSocketListener.getActiveSessionCount()
        ));
    }
}
