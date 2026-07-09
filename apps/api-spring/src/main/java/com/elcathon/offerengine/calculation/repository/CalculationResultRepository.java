package com.elcathon.offerengine.calculation.repository;

import com.elcathon.offerengine.calculation.model.CalculationResult;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CalculationResultRepository extends JpaRepository<CalculationResult, UUID> {
    List<CalculationResult> findByRunId(UUID runId);
    List<CalculationResult> findByRunIdAndGraphId(UUID runId, UUID graphId);
    void deleteByRunId(UUID runId);
}
