package com.elcathon.offerengine.admin.dto;

import java.util.Map;

public record FeedbackStats(
    Double avgRating,
    Long totalCount,
    Map<Integer, Long> distribution
) {}
