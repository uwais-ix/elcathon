package com.elcathon.offerengine.admin.dto;

import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import java.time.Instant;
import java.util.UUID;

public record UserDto(
    UUID id,
    String username,
    String email,
    UserRole role,
    UserStatus status,
    Instant createdAt
) {}
