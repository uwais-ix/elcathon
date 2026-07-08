package com.elcathon.offerengine.common.dto;

public record RegisterResourceRequest(
    String fileName,
    String fileType,
    Long fileSize,
    String storageKey
) {}
