package com.elcathon.offerengine.admin.dto;

import java.time.Instant;

public record DashboardSummary(
    long totalUsers,
    long activeUsers,
    long totalStreams,
    long totalRuns,
    long activeRuns,
    long completedRuns,
    long failedRuns,
    double avgFeedback,
    long totalFeedback,
    long totalSuggestions,
    double acceptanceRate,
    Instant lastRunDate,
    String systemUptime
) {}
