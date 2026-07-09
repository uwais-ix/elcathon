package com.elcathon.offerengine.calculation.repository;

import com.elcathon.offerengine.calculation.model.CalculationNode;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CalculationNodeRepository extends JpaRepository<CalculationNode, UUID> {
    List<CalculationNode> findByGraphId(UUID graphId);
    void deleteByGraphId(UUID graphId);
}
