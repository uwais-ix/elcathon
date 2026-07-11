package com.elcathon.offerengine.v1.identity;

import java.util.Set;
import java.util.UUID;

public record Actor(UUID id, String subject, String displayName, Set<String> roles) {
    public boolean hasRole(String role) {
        return roles.contains(role);
    }
}
