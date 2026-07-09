package com.elcathon.offerengine.admin.service;

import java.lang.management.ManagementFactory;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.elcathon.offerengine.admin.dto.DashboardSummary;
import com.elcathon.offerengine.admin.dto.FeedbackTrend;
import com.elcathon.offerengine.admin.dto.PopularStream;
import com.elcathon.offerengine.admin.dto.RecentActivity;
import com.elcathon.offerengine.admin.dto.TimelineEntry;
import com.elcathon.offerengine.admin.model.AuditLog;
import com.elcathon.offerengine.admin.model.Feedback;
import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserStatus;
import com.elcathon.offerengine.admin.repository.AuditLogRepository;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.admin.repository.UserRepository;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.StreamRunRepository;

@Service
public class DashboardService {

    private static final long MILLIS_PER_DAY = 86400000L;
    private static final long MILLIS_PER_HOUR = 3600000L;
    private static final int POPULAR_STREAMS_LIMIT = 10;

    private final UserRepository userRepository;
    private final StreamRepository streamRepository;
    private final StreamRunRepository runRepository;
    private final FeedbackRepository feedbackRepository;
    private final SuggestionRepository suggestionRepository;
    private final AuditLogRepository auditLogRepository;
    private final ArtifactRepository artifactRepository;

    public DashboardService(UserRepository userRepository,
                            StreamRepository streamRepository,
                            StreamRunRepository runRepository,
                            FeedbackRepository feedbackRepository,
                            SuggestionRepository suggestionRepository,
                            AuditLogRepository auditLogRepository,
                            ArtifactRepository artifactRepository) {
        this.userRepository = userRepository;
        this.streamRepository = streamRepository;
        this.runRepository = runRepository;
        this.feedbackRepository = feedbackRepository;
        this.suggestionRepository = suggestionRepository;
        this.auditLogRepository = auditLogRepository;
        this.artifactRepository = artifactRepository;
    }

    public DashboardSummary getSummary() {
        var allUsers = userRepository.findAll();
        var activeUsers = allUsers.stream().filter(u -> u.getStatus() == UserStatus.ACTIVE).count();
        var allStreams = streamRepository.findAll();
        var allRuns = runRepository.findAll();
        var allFeedback = feedbackRepository.findAll();
        var allSuggestions = suggestionRepository.findAll();

        long activeRuns = allRuns.stream().filter(r -> "ANALYZING".equals(r.getStatus()) || "GATES".equals(r.getStatus()) || "EXPORTING".equals(r.getStatus())).count();
        long completedRuns = allRuns.stream().filter(r -> "COMPLETED".equals(r.getStatus())).count();
        long failedRuns = allRuns.stream().filter(r -> "FAILED".equals(r.getStatus())).count();

        double avgRating = allFeedback.stream().mapToInt(Feedback::getRating).average().orElse(0.0);

        long acceptedSuggestions = allSuggestions.stream().filter(Suggestion::getAccepted).count();
        double acceptanceRate = allSuggestions.isEmpty() ? 0.0 : (double) acceptedSuggestions / allSuggestions.size() * 100;

        Instant lastRunDate = allRuns.stream().map(StreamRun::getCreatedAt).max(Comparator.naturalOrder()).orElse(null);

        long uptimeMillis = ManagementFactory.getRuntimeMXBean().getUptime();
        long days = uptimeMillis / MILLIS_PER_DAY;
        long hours = (uptimeMillis % MILLIS_PER_DAY) / MILLIS_PER_HOUR;
        String systemUptime = days + "d " + hours + "h";

        return new DashboardSummary(
            allUsers.size(), activeUsers,
            allStreams.size(), allRuns.size(),
            activeRuns, completedRuns, failedRuns,
            Math.round(avgRating * 100.0) / 100.0,
            allFeedback.size(), allSuggestions.size(),
            Math.round(acceptanceRate * 100.0) / 100.0,
            lastRunDate, systemUptime
        );
    }

    public List<TimelineEntry> getTimeline(int days) {
        var endDate = LocalDate.now(ZoneId.of("UTC"));
        var startDate = endDate.minusDays(days);
        var dateMap = new java.util.TreeMap<LocalDate, TimelineEntry>();

        for (int i = 0; i < days; i++) {
            var d = startDate.plusDays(i);
            dateMap.put(d, new TimelineEntry(d.toString(), 0, 0, 0));
        }

        runRepository.findAll().stream()
            .filter(r -> !r.getCreatedAt().isBefore(startDate.atStartOfDay(ZoneId.of("UTC")).toInstant()))
            .forEach(r -> {
                var d = LocalDate.ofInstant(r.getCreatedAt(), ZoneId.of("UTC"));
                dateMap.computeIfPresent(d, (k, v) -> new TimelineEntry(k.toString(), v.runsCreated() + 1, v.artifactsGenerated(), v.feedbackSubmitted()));
            });

        artifactRepository.findAll().stream()
            .filter(a -> a.getCreatedAt() != null && !a.getCreatedAt().isBefore(startDate.atStartOfDay(ZoneId.of("UTC")).toInstant()))
            .forEach(a -> {
                var d = LocalDate.ofInstant(a.getCreatedAt(), ZoneId.of("UTC"));
                dateMap.computeIfPresent(d, (k, v) -> new TimelineEntry(k.toString(), v.runsCreated(), v.artifactsGenerated() + 1, v.feedbackSubmitted()));
            });

        feedbackRepository.findAll().stream()
            .filter(f -> !f.getCreatedAt().isBefore(startDate.atStartOfDay(ZoneId.of("UTC")).toInstant()))
            .forEach(f -> {
                var d = LocalDate.ofInstant(f.getCreatedAt(), ZoneId.of("UTC"));
                dateMap.computeIfPresent(d, (k, v) -> new TimelineEntry(k.toString(), v.runsCreated(), v.artifactsGenerated(), v.feedbackSubmitted() + 1));
            });

        return new ArrayList<>(dateMap.values());
    }

    public List<PopularStream> getPopularStreams() {
        var streamRunCounts = new java.util.HashMap<String, Long>();
        var streamNames = new java.util.HashMap<String, String>();

        streamRepository.findAll().forEach(s -> {
            streamRunCounts.put(s.getKey(), 0L);
            streamNames.put(s.getKey(), s.getName());
        });

        runRepository.findAll().forEach(r -> {
            streamRunCounts.merge(r.getStreamKey(), 1L, Long::sum);
        });

        return streamRunCounts.entrySet().stream()
            .map(e -> new PopularStream(e.getKey(), streamNames.getOrDefault(e.getKey(), e.getKey()), e.getValue()))
            .sorted(Comparator.<PopularStream, Long>comparing(PopularStream::runCount).reversed())
            .limit(POPULAR_STREAMS_LIMIT)
            .collect(Collectors.toList());
    }

    public List<RecentActivity> getRecentActivity(int limit) {
        var auditLogs = auditLogRepository.findAll().stream()
            .sorted(Comparator.<AuditLog, Instant>comparing(AuditLog::getTimestamp).reversed())
            .limit(limit)
            .map(a -> new RecentActivity(
                a.getId().toString(),
                "audit",
                a.getAction(),
                a.getEntityType(),
                a.getEntityType() + " " + a.getAction() + " — " + (a.getEntityId() != null ? a.getEntityId() : ""),
                a.getTimestamp().toString()
            ))
            .collect(Collectors.toList());
        return auditLogs;
    }

    public List<FeedbackTrend> getFeedbackTrends() {
        var grouped = feedbackRepository.findAll().stream()
            .collect(Collectors.groupingBy(f -> LocalDate.ofInstant(f.getCreatedAt(), ZoneId.of("UTC"))));

        return grouped.entrySet().stream()
            .map(e -> {
                var entries = e.getValue();
                double avg = entries.stream().mapToInt(Feedback::getRating).average().orElse(0.0);
                return new FeedbackTrend(e.getKey().toString(), entries.size(), Math.round(avg * 100.0) / 100.0);
            })
            .sorted(Comparator.comparing(FeedbackTrend::date))
            .collect(Collectors.toList());
    }
}
