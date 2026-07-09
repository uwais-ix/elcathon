package com.elcathon.offerengine.calculation.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "calculation_nodes")
@Data
@NoArgsConstructor
public class CalculationNode {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "graph_id", nullable = false)
    private UUID graphId;

    @Column(name = "node_type", nullable = false, length = 50)
    private String nodeType;

    @Column(length = 255)
    private String label;

    @Column(name = "pos_x")
    private Double posX;

    @Column(name = "pos_y")
    private Double posY;

    @Column(columnDefinition = "TEXT")
    private String config;

    @Column(name = "input_mapping", columnDefinition = "TEXT")
    private String inputMapping;

    public CalculationNode(UUID graphId, String nodeType, String label) {
        this.graphId = graphId;
        this.nodeType = nodeType;
        this.label = label;
    }
}
