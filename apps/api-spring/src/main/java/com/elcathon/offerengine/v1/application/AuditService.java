package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.common.Hashes;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.identity.Actor;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {
    private final LedgerRepository ledger;
    private final TimeSource time;

    public AuditService(LedgerRepository ledger, TimeSource time) {
        this.ledger = ledger;
        this.time = time;
    }

    @Transactional
    public void recordUser(Actor actor, UUID offerId, String action, String entityType, UUID entityId,
                           String outcome, String reasonCode, Map<String, Object> evidence, UUID correlationId) {
        record("USER", actor.id(), actor.id(), offerId, action, entityType, entityId, outcome, reasonCode,
            evidence, correlationId);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordRejected(Actor actor, UUID offerId, String action, String entityType, UUID entityId,
                               String reasonCode, Map<String, Object> evidence, UUID correlationId) {
        record("USER", actor.id(), actor.id(), offerId, action, entityType, entityId, "REJECTED", reasonCode,
            evidence, correlationId);
    }

    @Transactional
    public void recordSystem(Actor initiatingActor, String processName, UUID offerId, String action,
                             String entityType, UUID entityId, String outcome, String reasonCode,
                             Map<String, Object> evidence, UUID correlationId) {
        UUID processId = UUID.nameUUIDFromBytes(("elcathon:" + processName).getBytes(StandardCharsets.UTF_8));
        Map<String, Object> systemEvidence = new LinkedHashMap<>(evidence);
        systemEvidence.put("process", processName);
        record("SYSTEM_PROCESS", processId, initiatingActor.id(), offerId, action, entityType, entityId,
            outcome, reasonCode, systemEvidence, correlationId);
    }

    private void record(String actorType, UUID accountableActorId, UUID initiatingActorId, UUID offerId,
                        String action, String entityType, UUID entityId, String outcome, String reasonCode,
                        Map<String, Object> evidence, UUID correlationId) {
        Map<String, Object> chain = ledger.row(
            "SELECT head_hash FROM og_audit_chain WHERE singleton_id=1 FOR UPDATE", Map.of())
            .orElseThrow(() -> new IllegalStateException("Audit chain head is missing"));
        Object storedHead = chain.get("head_hash");
        String previous = storedHead == null ? null : String.valueOf(storedHead);
        UUID id = UUID.randomUUID();
        Instant occurredAt = time.now();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", id.toString());
        payload.put("actorType", actorType);
        payload.put("actorId", accountableActorId.toString());
        payload.put("initiatingActorId", initiatingActorId.toString());
        payload.put("action", action);
        payload.put("entityType", entityType);
        payload.put("entityId", entityId.toString());
        payload.put("correlationId", correlationId.toString());
        payload.put("outcome", outcome);
        payload.put("reasonCode", reasonCode);
        payload.put("reason", reasonCode);
        payload.put("evidence", evidence);
        payload.put("occurredAt", occurredAt.toString());
        payload.put("previousEventHash", previous);
        String eventHash = Hashes.canonicalHash(Map.of("previous", previous == null ? "" : previous,
            "event", payload));
        payload.put("eventHash", eventHash);
        ledger.insert("og_audit_events", id, columns("offer_id", offerId, "actor_id", accountableActorId,
            "action", action, "entity_type", entityType, "entity_id", entityId,
            "correlation_id", correlationId, "outcome", outcome, "previous_event_hash", previous,
            "event_hash", eventHash, "occurred_at", occurredAt), payload);
        ledger.execute("UPDATE og_audit_chain SET head_hash=:head WHERE singleton_id=1",
            Map.of("head", eventHash));
    }

    private Map<String, Object> columns(Object... values) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < values.length; index += 2) {
            result.put(String.valueOf(values[index]), values[index + 1]);
        }
        return result;
    }
}
