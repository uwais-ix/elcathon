package com.elcathon.offerengine.admin.repository;

import com.elcathon.offerengine.admin.model.TrainingData;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TrainingDataRepository extends JpaRepository<TrainingData, UUID> {
    Page<TrainingData> findBySkillId(String skillId, Pageable pageable);
    Page<TrainingData> findByStatus(String status, Pageable pageable);
    List<TrainingData> findBySubmittedBy(UUID submittedBy);

    @Query("SELECT DISTINCT t.skillId FROM TrainingData t")
    List<String> findDistinctSkillIds();

    @Query("SELECT t.skillId, COUNT(t), AVG(t.version) FROM TrainingData t GROUP BY t.skillId")
    List<Object[]> skillStats();
}
