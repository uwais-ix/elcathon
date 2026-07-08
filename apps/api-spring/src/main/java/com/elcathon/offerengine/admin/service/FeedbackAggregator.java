package com.elcathon.offerengine.admin.service;

import com.elcathon.offerengine.admin.dto.FeedbackStats;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import java.util.LinkedHashMap;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class FeedbackAggregator {

    private final FeedbackRepository feedbackRepository;

    public FeedbackAggregator(FeedbackRepository feedbackRepository) {
        this.feedbackRepository = feedbackRepository;
    }

    public FeedbackStats getStats(UUID artifactId) {
        log.info("Aggregating feedback stats for artifact: {}", artifactId);
        var avg = feedbackRepository.avgRatingByArtifactId(artifactId);
        var count = feedbackRepository.countByArtifactId(artifactId);
        var distributionRaw = feedbackRepository.ratingDistributionByArtifactId(artifactId);

        var distribution = new LinkedHashMap<Integer, Long>();
        for (int i = 1; i <= 5; i++) {
            distribution.put(i, 0L);
        }
        for (var row : distributionRaw) {
            var rating = ((Number) row[0]).intValue();
            var cnt = ((Number) row[1]).longValue();
            distribution.put(rating, cnt);
        }

        log.info("Feedback stats for {}: avg={}, total={}", artifactId, avg, count);
        return new FeedbackStats(avg, count, distribution);
    }
}
