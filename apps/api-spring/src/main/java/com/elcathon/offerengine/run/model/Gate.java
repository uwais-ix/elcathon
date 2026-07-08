package com.elcathon.offerengine.run.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "gates")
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

    public Gate() {}

    public Gate(String type, String status, UUID runId) {
        this.type = type;
        this.status = status;
        this.runId = runId;
    }

    @jakarta.persistence.PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getType() { return type; }
    public String getStatus() { return status; }
    public UUID getRunId() { return runId; }
    public Instant getCreatedAt() { return createdAt; }

    public void setType(String type) { this.type = type; }
    public void setStatus(String status) { this.status = status; }
}
