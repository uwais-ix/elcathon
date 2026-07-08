package com.elcathon.offerengine.admin.repository;

import com.elcathon.offerengine.admin.model.Feedback;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FeedbackRepository extends JpaRepository<Feedback, UUID> {
    List<Feedback> findByRunId(UUID runId);
    List<Feedback> findByArtifactId(UUID artifactId);
    List<Feedback> findByUserId(UUID userId);

    @Query("SELECT AVG(f.rating) FROM Feedback f WHERE f.artifactId = :artifactId")
    Double avgRatingByArtifactId(@Param("artifactId") UUID artifactId);

    @Query("SELECT COUNT(f) FROM Feedback f WHERE f.artifactId = :artifactId")
    Long countByArtifactId(@Param("artifactId") UUID artifactId);

    @Query("SELECT f.rating, COUNT(f) FROM Feedback f WHERE f.artifactId = :artifactId GROUP BY f.rating ORDER BY f.rating")
    List<Object[]> ratingDistributionByArtifactId(@Param("artifactId") UUID artifactId);
}
