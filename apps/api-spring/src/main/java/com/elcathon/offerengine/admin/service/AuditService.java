package com.elcathon.offerengine.admin.service;

import com.elcathon.offerengine.admin.model.AuditLog;
import com.elcathon.offerengine.admin.repository.AuditLogRepository;
import java.time.Instant;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Async
    @Transactional
    public void record(String action, String entityType, String entityId, UUID userId, String details, String ipAddress) {
        var auditLog = new AuditLog(Instant.now(), action, entityType, entityId, userId, details, ipAddress);
        auditLogRepository.save(auditLog);
        log.info("Audit: {} {} {} by {}", action, entityType, entityId, userId);
    }
}
