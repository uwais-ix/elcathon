package com.elcathon.offerengine.admin.dto;

import com.elcathon.offerengine.admin.model.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
    @NotBlank @Size(min = 1, max = 100) String username,
    @Email String email,
    UserRole role
) {}
