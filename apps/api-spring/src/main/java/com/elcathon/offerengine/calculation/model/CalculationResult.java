package com.elcathon.offerengine.calculation.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "calculation_results")
@Data
@NoArgsConstructor
public class CalculationResult {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "run_id", nullable = false)
    private UUID runId;

    @Column(name = "graph_id", nullable = false)
    private UUID graphId;

    @Column(name = "node_id", nullable = false)
    private UUID nodeId;

    @Column(name = "result_value", columnDefinition = "TEXT")
    private String resultValue;

    @Column(nullable = false, length = 20)
    private String status;

    private Double duration;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public CalculationResult(UUID runId, UUID graphId, UUID nodeId, String status) {
        this.runId = runId;
        this.graphId = graphId;
        this.nodeId = nodeId;
        this.status = status;
    }

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = "PENDING";
    }
}
