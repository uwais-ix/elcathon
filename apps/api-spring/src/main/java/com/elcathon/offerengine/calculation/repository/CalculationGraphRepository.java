package com.elcathon.offerengine.calculation.repository;

import com.elcathon.offerengine.calculation.model.CalculationGraph;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CalculationGraphRepository extends JpaRepository<CalculationGraph, UUID> {
    List<CalculationGraph> findByStreamKeyAndStatus(String streamKey, String status);
    List<CalculationGraph> findByStreamKey(String streamKey);
}
