package com.elcathon.offerengine.common.dto;

public record StreamDto(
    String key,
    String name,
    Integer version,
    String status,
    String domainKey
) {}
