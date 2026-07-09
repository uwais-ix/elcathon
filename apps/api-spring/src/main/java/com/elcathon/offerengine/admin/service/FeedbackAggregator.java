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

    private static final int MIN_RATING = 1;
    private static final int MAX_RATING = 5;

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
        for (int i = MIN_RATING; i <= MAX_RATING; i++) {
            distribution.put(i, 0L);
        }
        if (distributionRaw != null) {
            for (var row : distributionRaw) {
                if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                    var rating = ((Number) row[0]).intValue();
                    var cnt = ((Number) row[1]).longValue();
                    distribution.put(rating, cnt);
                }
            }
        }

        var safeAvg = avg != null ? avg : 0.0;
        var safeCount = count != null ? count : 0L;
        log.info("Feedback stats for {}: avg={}, total={}", artifactId, safeAvg, safeCount);
        return new FeedbackStats(safeAvg, safeCount, distribution);
    }
}
