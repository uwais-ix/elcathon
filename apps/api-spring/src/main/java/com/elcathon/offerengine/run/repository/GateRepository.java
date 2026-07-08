package com.elcathon.offerengine.run.repository;

import com.elcathon.offerengine.run.model.Gate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GateRepository extends JpaRepository<Gate, UUID> {
    List<Gate> findByRunId(UUID runId);
}
