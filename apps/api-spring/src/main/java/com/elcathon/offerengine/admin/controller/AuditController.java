package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.AuditLogDto;
import com.elcathon.offerengine.admin.model.AuditLog;
import com.elcathon.offerengine.admin.repository.AuditLogRepository;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/audit")
@Slf4j
public class AuditController {

    private final AuditLogRepository auditLogRepository;

    public AuditController(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping
    public ResponseEntity<Page<AuditLogDto>> listAuditLogs(
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        log.info("Listing audit logs - action: {}, entityType: {}, userId: {}", action, entityType, userId);
        var safePage = Math.max(0, page);
        var safeSize = Math.min(100, Math.max(1, size));
        var pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "timestamp"));

        if (action != null && !action.isBlank()) {
            return ResponseEntity.ok(auditLogRepository.findByAction(action, pageable).map(this::toDto));
        }
        if (entityType != null && !entityType.isBlank()) {
            return ResponseEntity.ok(auditLogRepository.findByEntityType(entityType, pageable).map(this::toDto));
        }
        if (userId != null && !userId.isBlank()) {
            try {
                var uid = UUID.fromString(userId);
                return ResponseEntity.ok(auditLogRepository.findByUserId(uid, pageable).map(this::toDto));
            } catch (IllegalArgumentException e) {
                log.warn("Invalid UUID format for userId: {}", userId);
                return ResponseEntity.badRequest().build();
            }
        }

        return ResponseEntity.ok(auditLogRepository.findAll(pageable).map(this::toDto));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AuditLogDto> getAuditLog(@PathVariable UUID id) {
        log.info("Fetching audit log: {}", id);
        return auditLogRepository.findById(id)
            .map(a -> ResponseEntity.ok(toDto(a)))
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/entity/{entityType}/{entityId}")
    public ResponseEntity<Page<AuditLogDto>> getEntityAuditTrail(
            @PathVariable String entityType,
            @PathVariable String entityId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        log.info("Fetching audit trail for {}: {}", entityType, entityId);
        var safePage = Math.max(0, page);
        var safeSize = Math.min(100, Math.max(1, size));
        var pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "timestamp"));
        return ResponseEntity.ok(
            auditLogRepository.findByEntityTypeAndEntityId(entityType, entityId, pageable).map(this::toDto)
        );
    }

    private AuditLogDto toDto(AuditLog a) {
        return new AuditLogDto(a.getId(), a.getTimestamp(), a.getAction(), a.getEntityType(),
            a.getEntityId(), a.getUserId(), a.getDetails(), a.getIpAddress());
    }
}
