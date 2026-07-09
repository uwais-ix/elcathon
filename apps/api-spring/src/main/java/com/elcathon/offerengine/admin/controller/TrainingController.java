package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.BatchTrainingRequest;
import com.elcathon.offerengine.admin.dto.SkillStats;
import com.elcathon.offerengine.admin.dto.StatusUpdateRequest;
import com.elcathon.offerengine.admin.dto.TrainingDataDto;
import com.elcathon.offerengine.admin.model.TrainingData;
import com.elcathon.offerengine.admin.repository.TrainingDataRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/training")
@Slf4j
public class TrainingController {

    private final TrainingDataRepository trainingDataRepository;
    private final AuditService auditService;

    public TrainingController(TrainingDataRepository trainingDataRepository, AuditService auditService) {
        this.trainingDataRepository = trainingDataRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public ResponseEntity<Page<TrainingDataDto>> listTrainingData(
            @RequestParam(required = false) String skillId,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        log.info("Listing training data - skillId: {}, status: {}", skillId, status);
        var safePage = Math.max(0, page);
        var safeSize = Math.min(100, Math.max(1, size));
        var pageable = PageRequest.of(safePage, safeSize);
        Page<TrainingData> result;
        if (skillId != null && !skillId.isBlank()) {
            result = trainingDataRepository.findBySkillId(skillId, pageable);
        } else if (status != null && !status.isBlank()) {
            result = trainingDataRepository.findByStatus(status, pageable);
        } else {
            result = trainingDataRepository.findAll(pageable);
        }
        return ResponseEntity.ok(result.map(this::toDto));
    }

    @PostMapping
    public ResponseEntity<List<TrainingDataDto>> uploadBatch(@Valid @RequestBody BatchTrainingRequest request) {
        log.info("Uploading {} training entries", request.entries().size());
        var saved = request.entries().stream()
            .map(entry -> {
                var td = new TrainingData(entry.skillId(), 1, entry.inputData(), entry.expectedOutput(), null, "PENDING");
                return trainingDataRepository.save(td);
            })
            .map(this::toDto)
            .toList();
        auditService.record("CREATE", "TrainingData", null, null,
            "Uploaded " + saved.size() + " training entries", null);
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/skills")
    public ResponseEntity<List<SkillStats>> listSkills() {
        log.info("Listing training skill stats");
        var stats = trainingDataRepository.skillStats().stream()
            .filter(row -> row != null && row.length >= 3)
            .map(row -> new SkillStats(
                row[0] != null ? (String) row[0] : "unknown",
                row[1] != null ? (Long) row[1] : 0L,
                row[2] != null ? ((Number) row[2]).doubleValue() : 0.0))
            .toList();
        return ResponseEntity.ok(stats);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<Void> updateStatus(@PathVariable UUID id, @Valid @RequestBody StatusUpdateRequest request) {
        log.info("Updating training data status: {} -> {}", id, request.status());
        return trainingDataRepository.findById(id)
            .map(td -> {
                td.setStatus(request.status());
                trainingDataRepository.save(td);
                auditService.record("UPDATE", "TrainingData", id.toString(), null,
                    "Status -> " + request.status(), null);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    private TrainingDataDto toDto(TrainingData td) {
        return new TrainingDataDto(td.getId(), td.getSkillId(), td.getVersion(), td.getStatus(), td.getCreatedAt());
    }
}
