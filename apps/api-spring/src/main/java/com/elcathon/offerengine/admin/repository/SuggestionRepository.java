package com.elcathon.offerengine.admin.repository;

import com.elcathon.offerengine.admin.model.Suggestion;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SuggestionRepository extends JpaRepository<Suggestion, UUID> {
    List<Suggestion> findByRunId(UUID runId);
    List<Suggestion> findByUserId(UUID userId);
    List<Suggestion> findByType(String type);
    List<Suggestion> findByAcceptedTrue();
}
