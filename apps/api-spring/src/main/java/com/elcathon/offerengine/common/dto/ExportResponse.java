package com.elcathon.offerengine.common.dto;

import java.util.Map;

public record ExportResponse(
    String downloadUrl,
    String checksum,
    Map<String, String> manifest
) {}
