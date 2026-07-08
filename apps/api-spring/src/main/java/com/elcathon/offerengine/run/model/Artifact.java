package com.elcathon.offerengine.run.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "artifacts")
public class Artifact {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String type;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(name = "source_trace", columnDefinition = "TEXT")
    private String sourceTrace;

    @Column(nullable = false)
    private Double confidence;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "run_id", nullable = false)
    private StreamRun run;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Artifact() {}

    public Artifact(String type, String content, String sourceTrace, Double confidence, StreamRun run) {
        this.type = type;
        this.content = content;
        this.sourceTrace = sourceTrace;
        this.confidence = confidence;
        this.run = run;
    }

    @jakarta.persistence.PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getType() { return type; }
    public String getContent() { return content; }
    public String getSourceTrace() { return sourceTrace; }
    public Double getConfidence() { return confidence; }
    public StreamRun getRun() { return run; }
    public Instant getCreatedAt() { return createdAt; }

    public void setType(String type) { this.type = type; }
    public void setContent(String content) { this.content = content; }
    public void setSourceTrace(String sourceTrace) { this.sourceTrace = sourceTrace; }
    public void setConfidence(Double confidence) { this.confidence = confidence; }
}
