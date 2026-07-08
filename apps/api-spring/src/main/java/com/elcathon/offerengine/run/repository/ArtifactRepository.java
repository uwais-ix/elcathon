package com.elcathon.offerengine.run.repository;

import com.elcathon.offerengine.run.model.Artifact;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArtifactRepository extends JpaRepository<Artifact, UUID> {
    List<Artifact> findByRunId(UUID runId);
}
