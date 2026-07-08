package com.elcathon.offerengine.admin.dto;

public record SkillStats(
    String skillId,
    Long count,
    Double avgVersion
) {}
