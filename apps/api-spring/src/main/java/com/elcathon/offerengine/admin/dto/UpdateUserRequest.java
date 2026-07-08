package com.elcathon.offerengine.admin.dto;

import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;

public record UpdateUserRequest(
    String email,
    UserRole role,
    UserStatus status
) {}
