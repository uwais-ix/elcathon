package com.elcathon.offerengine.run.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "gates")
@Data
@NoArgsConstructor
public class Gate {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String type;

    @Column(nullable = false)
    private String status;

    @Column(name = "run_id", nullable = false)
    private UUID runId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Gate(String type, String status, UUID runId) {
        this.type = type;
        this.status = status;
        this.runId = runId;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }
}
