package com.elcathon.offerengine.v1.identity;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public final class ActorService {
    private final LedgerRepository ledger;

    public ActorService(LedgerRepository ledger) {
        this.ledger = ledger;
    }

    public Actor current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getName())) {
            throw new ApiProblemException(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED",
                "Authentication is required.");
        }
        String subject = authentication.getName();
        Map<String, Object> user = ledger.row(
            "SELECT * FROM og_users WHERE subject=:subject AND active=TRUE",
            Map.of("subject", subject)).orElseThrow(() -> new ApiProblemException(HttpStatus.UNAUTHORIZED,
                "INVALID_ACTOR", "The authenticated identity is not an active platform actor."));
        UUID id = ledger.uuid(user, "id");
        Set<String> roles = new LinkedHashSet<>();
        ledger.rows("SELECT role FROM og_role_assignments WHERE user_id=:userId AND scope_type='GLOBAL' "
                + "AND revoked_at IS NULL ORDER BY role",
            Map.of("userId", id)).forEach(row -> roles.add(String.valueOf(row.get("role"))));
        return new Actor(id, subject, String.valueOf(user.get("display_name")), Set.copyOf(roles));
    }
}
