package com.elcathon.offerengine.common.dto;

import java.util.UUID;

public record GateDto(
    UUID id,
    String type,
    String status
) {}
