package com.elcathon.offerengine.admin.model;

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
@Table(name = "suggestions")
@Data
@NoArgsConstructor
public class Suggestion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "run_id")
    private UUID runId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 50)
    private String type;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "relevance_score")
    private Double relevanceScore;

    @Column(nullable = false)
    private Boolean accepted;

    @Column(nullable = false)
    private Boolean dismissed;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Suggestion(UUID runId, UUID userId, String type, String content, Double relevanceScore) {
        this.runId = runId;
        this.userId = userId;
        this.type = type;
        this.content = content;
        this.relevanceScore = relevanceScore;
        this.accepted = false;
        this.dismissed = false;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }
}
