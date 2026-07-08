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
@Table(name = "training_data")
@Data
@NoArgsConstructor
public class TrainingData {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "skill_id", nullable = false, length = 100)
    private String skillId;

    @Column(nullable = false)
    private Integer version;

    @Column(name = "input_data", nullable = false, columnDefinition = "TEXT")
    private String inputData;

    @Column(name = "expected_output", nullable = false, columnDefinition = "TEXT")
    private String expectedOutput;

    @Column(name = "submitted_by")
    private UUID submittedBy;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public TrainingData(String skillId, Integer version, String inputData, String expectedOutput, UUID submittedBy, String status) {
        this.skillId = skillId;
        this.version = version;
        this.inputData = inputData;
        this.expectedOutput = expectedOutput;
        this.submittedBy = submittedBy;
        this.status = status;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }
}
