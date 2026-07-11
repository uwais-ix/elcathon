package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.common.Hashes;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.identity.Actor;
import com.elcathon.offerengine.v1.identity.ActorService;
import com.elcathon.offerengine.v1.integration.LiveGenerationClient;
import com.elcathon.offerengine.v1.integration.LiveGenerationException;
import com.elcathon.offerengine.v1.integration.ObjectStore;
import com.elcathon.offerengine.v1.integration.RenderClient;
import com.elcathon.offerengine.v1.integration.SourceExtractor;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import com.elcathon.offerengine.v1.persistence.LedgerSeeder;
import com.elcathon.offerengine.v1.persistence.RetrievalLedger;
import com.elcathon.offerengine.v1.testsupport.ExecutionControl;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
public class OfferWorkflowService {
    private static final UUID SYSTEM_ACTOR = UUID.fromString("00000000-0000-0000-0000-000000000104");
    private static final UUID PROMPT_VERSION = UUID.fromString("10000000-0000-0000-0000-000000000021");
    private static final UUID SKILL_VERSION = UUID.fromString("10000000-0000-0000-0000-000000000022");

    private final LedgerRepository ledger;
    private final LedgerSeeder seeder;
    private final ActorService actors;
    private final ObjectStore objects;
    private final RenderClient renderer;
    private final LiveGenerationClient liveClient;
    private final TimeSource time;
    private final ExecutionControl executionControl;
    private final WorkflowWorker worker;
    private final SourceExtractor sourceExtractor;
    private final AuditService audits;
    private final RetrievalLedger retrieval;

    public OfferWorkflowService(LedgerRepository ledger, LedgerSeeder seeder, ActorService actors,
                                ObjectStore objects, RenderClient renderer, LiveGenerationClient liveClient,
                                TimeSource time, ExecutionControl executionControl, WorkflowWorker worker,
                                SourceExtractor sourceExtractor, AuditService audits, RetrievalLedger retrieval) {
        this.ledger = ledger;
        this.seeder = seeder;
        this.actors = actors;
        this.objects = objects;
        this.renderer = renderer;
        this.liveClient = liveClient;
        this.time = time;
        this.executionControl = executionControl;
        this.worker = worker;
        this.sourceExtractor = sourceExtractor;
        this.audits = audits;
        this.retrieval = retrieval;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> session() {
        Actor actor = actors.current();
        return Map.of("actor", Map.of("id", actor.id().toString(), "subject", actor.subject(),
            "displayName", actor.displayName()), "roles", actor.roles().stream().sorted().toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listStreams() {
        actors.current();
        return ledger.rows("SELECT * FROM og_stream_versions WHERE status='PUBLISHED' ORDER BY stream_key, version_number DESC",
                Map.of()).stream().map(ledger::payload).map(stream -> Map.<String, Object>of(
                    "streamKey", stream.get("streamKey"), "name", stream.get("name"),
                    "description", valueOrEmpty(stream.get("description")), "versionId", stream.get("id"),
                    "versionNumber", stream.get("versionNumber"), "definitionHash", stream.get("definitionHash")))
            .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getStreamVersion(String streamKey, int versionNumber) {
        actors.current();
        return ledger.payload(ledger.requiredRow(
            "SELECT * FROM og_stream_versions WHERE stream_key=:key AND version_number=:version AND status='PUBLISHED'",
            Map.of("key", streamKey, "version", versionNumber), "STREAM_VERSION_NOT_FOUND",
            "The requested stream version does not exist."));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAdminStreams(String status, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "LIST_ADMIN_STREAMS");
        String sql = status == null || status.isBlank()
            ? "SELECT * FROM og_stream_versions ORDER BY stream_key, version_number DESC"
            : "SELECT * FROM og_stream_versions WHERE status=:status ORDER BY stream_key, version_number DESC";
        Map<String, ?> params = status == null || status.isBlank() ? Map.of() : Map.of("status", status);
        return ledger.rows(sql, params).stream().map(ledger::payload).toList();
    }

    @Transactional
    public Map<String, Object> createStreamDraft(String key, Map<String, Object> request, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "CREATE_STREAM_DRAFT");
        return idempotent(actor, key, "createStreamDraft", request, correlationId, 201, () -> {
            String streamKey = requiredText(request, "streamKey");
            if (!streamKey.matches("^[a-z0-9][a-z0-9_-]{1,99}$")) {
                throw validation("INVALID_STREAM_KEY", "Stream key must be lowercase and URL-safe.");
            }
            if (ledger.row("SELECT id FROM og_stream_versions WHERE stream_key=:key", Map.of("key", streamKey)).isPresent()) {
                throw conflict("STREAM_ALREADY_EXISTS", "A stream with this key already exists.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = map(
                "id", id.toString(), "streamKey", streamKey, "name", requiredText(request, "name"),
                "description", request.get("description"), "versionNumber", 1, "predecessorId", null,
                "status", "DRAFT", "definitionHash", null, "generationPolicyVersionId", null,
                "replayPackageVersionId", null, "inputs", List.of(), "deliverables", List.of(), "gates", List.of(),
                "publishedAt", null, "retiredAt", null);
            ledger.insert("og_stream_versions", id, Map.of("stream_key", streamKey, "version_number", 1,
                "status", "DRAFT"), payload);
            audit(actor, null, "CREATE_STREAM_DRAFT", "STREAM_VERSION", id, "SUCCEEDED", null,
                Map.of("streamKey", streamKey), correlationId);
            return payload;
        });
    }

    @Transactional
    public Map<String, Object> createStreamVersionDraft(String streamKey, String key, Map<String, Object> request,
                                                         UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "CREATE_STREAM_VERSION_DRAFT");
        return idempotent(actor, key, "createStreamVersionDraft", request, correlationId, 201, () -> {
            UUID predecessorId = uuid(request.get("predecessorId"), "predecessorId");
            Map<String, Object> predecessorRow = streamRow(predecessorId);
            Map<String, Object> predecessor = ledger.payload(predecessorRow);
            if (!streamKey.equals(predecessor.get("streamKey"))) {
                throw conflict("PREDECESSOR_STREAM_MISMATCH", "The predecessor belongs to another stream.");
            }
            int next = ledger.rows("SELECT MAX(version_number) AS maximum FROM og_stream_versions WHERE stream_key=:key",
                Map.of("key", streamKey)).stream().findFirst().map(row -> ((Number) row.get("maximum")).intValue() + 1)
                .orElse(1);
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = new LinkedHashMap<>(predecessor);
            payload.put("id", id.toString());
            payload.put("versionNumber", next);
            payload.put("predecessorId", predecessorId.toString());
            payload.put("status", "DRAFT");
            payload.put("definitionHash", null);
            payload.put("publishedAt", null);
            payload.put("retiredAt", null);
            ledger.insert("og_stream_versions", id, map("stream_key", streamKey, "version_number", next,
                "predecessor_id", predecessorId, "status", "DRAFT"), payload);
            audit(actor, null, "CREATE_STREAM_VERSION_DRAFT", "STREAM_VERSION", id, "SUCCEEDED", null,
                Map.of("predecessorId", predecessorId.toString()), correlationId);
            return payload;
        });
    }

    @Transactional
    public Map<String, Object> updateStreamDraft(UUID streamVersionId, String key, Map<String, Object> request,
                                                 UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "UPDATE_STREAM_VERSION_DRAFT");
        return idempotent(actor, key, "updateStreamVersionDraft", request, correlationId, 200, () -> {
            Map<String, Object> row = streamRow(streamVersionId);
            requireState(String.valueOf(row.get("status")), Set.of("DRAFT"), "PUBLISHED_VERSION_IMMUTABLE",
                "Only draft stream versions can be changed.");
            Map<String, Object> payload = ledger.payload(row);
            payload.put("name", requiredText(request, "name"));
            payload.put("description", request.get("description"));
            payload.put("generationPolicyVersionId", uuid(request.get("generationPolicyVersionId"),
                "generationPolicyVersionId").toString());
            payload.put("replayPackageVersionId", nullableUuid(request.get("replayPackageVersionId")));
            payload.put("inputs", requiredList(request, "inputs"));
            payload.put("deliverables", requiredList(request, "deliverables"));
            payload.put("gates", requiredList(request, "gates"));
            ledger.update("og_stream_versions", streamVersionId, Map.of("status", "DRAFT"), payload);
            audit(actor, null, "UPDATE_STREAM_VERSION_DRAFT", "STREAM_VERSION", streamVersionId, "SUCCEEDED", null,
                Map.of(), correlationId);
            return payload;
        });
    }

    @Transactional
    public Map<String, Object> publishStreamVersion(UUID streamVersionId, String key, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "PUBLISH_STREAM_VERSION");
        return idempotent(actor, key, "publishStreamVersion", Map.of("streamVersionId", streamVersionId),
            correlationId, 200, () -> {
                Map<String, Object> row = streamRow(streamVersionId);
                requireState(String.valueOf(row.get("status")), Set.of("DRAFT"), "STREAM_NOT_DRAFT",
                    "Only a draft stream version can be published.");
                Map<String, Object> payload = ledger.payload(row);
                List<Map<String, String>> violations = validateStreamDefinition(payload);
                if (!violations.isEmpty()) {
                    audits.recordRejected(actor, null, "PUBLISH_STREAM_VERSION", "STREAM_VERSION",
                        streamVersionId, "STREAM_DEFINITION_INVALID",
                        Map.of("violationCount", violations.size()), correlationId);
                    throw new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "STREAM_DEFINITION_INVALID", "The stream definition is not publishable.",
                        "Correct every listed definition field and retry with a new idempotency key.", violations);
                }
                Map<String, Object> hashInput = new LinkedHashMap<>(payload);
                hashInput.remove("definitionHash");
                hashInput.remove("publishedAt");
                String hash = Hashes.canonicalHash(hashInput);
                payload.put("status", "PUBLISHED");
                payload.put("definitionHash", hash);
                payload.put("publishedAt", time.now().toString());
                ledger.update("og_stream_versions", streamVersionId, Map.of("status", "PUBLISHED",
                    "definition_hash", hash), payload);
                audit(actor, null, "PUBLISH_STREAM_VERSION", "STREAM_VERSION", streamVersionId, "SUCCEEDED", null,
                    Map.of("definitionHash", hash), correlationId);
                return payload;
            });
    }

    @Transactional
    public Map<String, Object> retireStreamVersion(UUID streamVersionId, String key, Map<String, Object> request,
                                                   UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "RETIRE_STREAM_VERSION");
        return idempotent(actor, key, "retireStreamVersion", request, correlationId, 200, () -> {
            requiredText(request, "reason");
            Map<String, Object> row = streamRow(streamVersionId);
            requireState(String.valueOf(row.get("status")), Set.of("PUBLISHED"), "STREAM_NOT_PUBLISHED",
                "Only a published stream version can be retired.");
            Map<String, Object> payload = ledger.payload(row);
            payload.put("status", "RETIRED");
            payload.put("retiredAt", time.now().toString());
            ledger.update("og_stream_versions", streamVersionId, Map.of("status", "RETIRED"), payload);
            audit(actor, null, "RETIRE_STREAM_VERSION", "STREAM_VERSION", streamVersionId, "SUCCEEDED", null,
                Map.of("reason", request.get("reason")), correlationId);
            return payload;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listUsers(UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "LIST_USERS");
        return ledger.rows("SELECT * FROM og_users ORDER BY subject", Map.of()).stream().map(row -> map(
            "id", id(row, "id"), "subject", row.get("subject"), "displayName", row.get("display_name"),
            "email", row.get("email"), "active", row.get("active"))).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listRoleAssignments(UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "LIST_ROLE_ASSIGNMENTS");
        return ledger.rows("SELECT * FROM og_role_assignments ORDER BY created_at, id", Map.of()).stream()
            .map(this::roleAssignment).toList();
    }

    @Transactional
    public Map<String, Object> createRoleAssignment(String key, Map<String, Object> request, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "CREATE_ROLE_ASSIGNMENT");
        return idempotent(actor, key, "createRoleAssignment", request, correlationId, 201, () -> {
            UUID userId = uuid(request.get("userId"), "userId");
            ledger.requiredRow("SELECT id FROM og_users WHERE id=:id AND active=TRUE", Map.of("id", userId),
                "USER_NOT_FOUND", "The target user does not exist or is inactive.");
            String role = requiredEnum(request, "role", Set.of("AUTHOR", "REVIEWER", "APPROVER", "ADMIN"));
            String scopeType = requiredEnum(request, "scopeType", Set.of("GLOBAL", "DOMAIN", "STREAM", "OFFER"));
            UUID scopeId = nullableUuidValue(request.get("scopeId"));
            if (!"GLOBAL".equals(scopeType) && scopeId == null) {
                throw validation("SCOPE_ID_REQUIRED", "A non-global role assignment requires scopeId.");
            }
            String scopePredicate = scopeId == null ? "scope_id IS NULL" : "scope_id=:scopeId";
            Map<String, Object> duplicateParameters = map("userId", userId, "role", role,
                "scopeType", scopeType);
            if (scopeId != null) {
                duplicateParameters.put("scopeId", scopeId);
            }
            boolean duplicate = ledger.rows("SELECT id FROM og_role_assignments WHERE user_id=:userId AND role=:role "
                + "AND scope_type=:scopeType AND " + scopePredicate + " AND revoked_at IS NULL",
                duplicateParameters).size() > 0;
            if (duplicate) {
                throw conflict("ROLE_ALREADY_ASSIGNED", "The active role assignment already exists.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = map("id", id.toString(), "userId", userId.toString(), "role", role,
                "scopeType", scopeType, "scopeId", scopeId == null ? null : scopeId.toString(),
                "grantedAt", time.now().toString(), "grantedBy", actor.id().toString(), "revokedAt", null,
                "revokeReason", null);
            ledger.insert("og_role_assignments", id, map("user_id", userId, "role", role,
                "scope_type", scopeType, "scope_id", scopeId), payload);
            audit(actor, null, "CREATE_ROLE_ASSIGNMENT", "ROLE_ASSIGNMENT", id, "SUCCEEDED", null,
                Map.of("userId", userId.toString(), "role", role), correlationId);
            return payload;
        });
    }

    @Transactional
    public Map<String, Object> revokeRoleAssignment(UUID assignmentId, String key, Map<String, Object> request,
                                                     UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "ADMIN", correlationId, "REVOKE_ROLE_ASSIGNMENT");
        return idempotent(actor, key, "revokeRoleAssignment", request, correlationId, 200, () -> {
            String reason = requiredText(request, "reason");
            Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_role_assignments WHERE id=:id",
                Map.of("id", assignmentId), "ROLE_ASSIGNMENT_NOT_FOUND", "The role assignment does not exist.");
            if (row.get("revoked_at") != null) {
                throw conflict("ROLE_ALREADY_REVOKED", "The role assignment is already revoked.");
            }
            Map<String, Object> payload = roleAssignment(row);
            Instant revokedAt = time.now();
            payload.put("revokedAt", revokedAt.toString());
            payload.put("revokeReason", reason);
            ledger.update("og_role_assignments", assignmentId, Map.of("revoked_at", revokedAt), payload);
            audit(actor, null, "REVOKE_ROLE_ASSIGNMENT", "ROLE_ASSIGNMENT", assignmentId, "SUCCEEDED", null,
                Map.of("reason", reason), correlationId);
            return payload;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listOffers(String state) {
        actors.current();
        String sql = state == null || state.isBlank()
            ? "SELECT * FROM og_offers ORDER BY created_at DESC"
            : "SELECT * FROM og_offers WHERE state=:state ORDER BY created_at DESC";
        Map<String, ?> parameters = state == null || state.isBlank() ? Map.of() : Map.of("state", state);
        return ledger.rows(sql, parameters).stream().map(this::offerProjection).toList();
    }

    @Transactional
    public Map<String, Object> createOffer(String key, Map<String, Object> request, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "AUTHOR", correlationId, "CREATE_OFFER");
        return idempotent(actor, key, "createOffer", request, correlationId, 201, () -> {
            UUID streamVersionId = uuid(request.get("streamVersionId"), "streamVersionId");
            Map<String, Object> streamRow = streamRow(streamVersionId);
            requireState(String.valueOf(streamRow.get("status")), Set.of("PUBLISHED"), "STREAM_NOT_PUBLISHED",
                "New offers can only use a published stream version.");
            Map<String, Object> stream = ledger.payload(streamRow);
            UUID offerId = UUID.randomUUID();
            String reference = "OFF-" + offerId.toString().substring(0, 8).toUpperCase();
            Map<String, Object> offer = map("id", offerId.toString(), "reference", reference,
                "title", requiredText(request, "title"), "streamVersionId", streamVersionId.toString(),
                "streamKey", stream.get("streamKey"), "streamVersionNumber", stream.get("versionNumber"),
                "state", "DRAFT", "activeRevisionId", null, "lockVersion", 0L,
                "createdAt", time.now().toString(), "createdBy", actor.id().toString());
            ledger.insert("og_offers", offerId, Map.of("stream_version_id", streamVersionId, "state", "DRAFT",
                "lock_version", 0L, "created_by", actor.id()), offer);
            audit(actor, offerId, "CREATE_OFFER", "OFFER", offerId, "SUCCEEDED", null,
                Map.of("streamVersionId", streamVersionId.toString()), correlationId);
            return offer;
        });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getOffer(UUID offerId) {
        actors.current();
        return offerProjection(offerRow(offerId));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listSourceVersions(UUID offerId) {
        actors.current();
        offerRow(offerId);
        return ledger.rows("SELECT * FROM og_source_versions WHERE offer_id=:offerId ORDER BY created_at, id",
            Map.of("offerId", offerId)).stream().map(ledger::payload).toList();
    }

    @Transactional
    public Map<String, Object> uploadSource(UUID offerId, String key, String inputDefinitionKey,
                                            UUID sourceResourceId, String logicalName, MultipartFile file,
                                            UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "AUTHOR", correlationId, "UPLOAD_SOURCE_VERSION");
        Map<String, Object> requestFingerprint = map("offerId", offerId.toString(),
            "inputDefinitionKey", inputDefinitionKey, "sourceResourceId", sourceResourceId,
            "logicalName", logicalName, "fileName", file.getOriginalFilename(), "size", file.getSize());
        return idempotent(actor, key, "uploadSourceVersion", requestFingerprint, correlationId, 202, () -> {
            Map<String, Object> offerRow = offerRowForUpdate(offerId);
            requireState(String.valueOf(offerRow.get("state")), Set.of("DRAFT", "SOURCES_PROCESSING",
                "READY_TO_GENERATE", "IN_REVIEW", "GATES_PENDING", "AWAITING_APPROVAL",
                "CHANGES_REQUESTED", "APPROVED", "COMPLETE"), "SOURCE_UPLOAD_NOT_ALLOWED",
                "Sources cannot be replaced in the current offer state.");
            Map<String, Object> stream = streamForOffer(offerRow);
            Map<String, Object> input = findDefinition(requiredList(stream, "inputs"), inputDefinitionKey,
                "INPUT_DEFINITION_NOT_FOUND", "The input definition does not exist in the pinned stream version.");
            validateSource(input, logicalName, file);
            UUID resourceId = sourceResourceId == null ? UUID.randomUUID() : sourceResourceId;
            UUID replaces = null;
            int version = 1;
            if (sourceResourceId != null) {
                List<Map<String, Object>> history = ledger.rows(
                    "SELECT * FROM og_source_versions WHERE source_resource_id=:resourceId ORDER BY version_number DESC",
                    Map.of("resourceId", sourceResourceId));
                if (history.isEmpty() || !offerId.equals(ledger.uuid(history.get(0), "offer_id"))) {
                    throw validation("SOURCE_RESOURCE_NOT_FOUND", "The source resource does not belong to this offer.");
                }
                replaces = ledger.uuid(history.get(0), "id");
                version = ((Number) history.get(0).get("version_number")).intValue() + 1;
            }
            UUID sourceId = UUID.randomUUID();
            byte[] bytes;
            try {
                bytes = file.getBytes();
            } catch (Exception exception) {
                throw validation("SOURCE_READ_FAILED", "The uploaded source could not be read.");
            }
            String checksum = Hashes.sha256(bytes);
            String fileName = Optional.ofNullable(file.getOriginalFilename()).filter(name -> !name.isBlank())
                .orElse("source.bin");
            String mediaType = Optional.ofNullable(file.getContentType()).orElse("application/octet-stream");
            String objectKey = "offers/" + offerId + "/sources/" + sourceId + "/" + sanitize(fileName);
            Instant created = time.now();
            Map<String, Object> source = map("id", sourceId.toString(), "sourceResourceId", resourceId.toString(),
                "replacesVersionId", replaces == null ? null : replaces.toString(), "versionNumber", version,
                "inputDefinitionKey", inputDefinitionKey, "logicalName", logicalName, "fileName", fileName,
                "mediaType", mediaType, "sizeBytes", bytes.length, "sha256", checksum, "status", "PENDING",
                "failureCode", null, "failureMessage", null, "createdAt", created.toString());
            ledger.insert("og_source_versions", sourceId, map("offer_id", offerId,
                "source_resource_id", resourceId, "replaces_version_id", replaces, "version_number", version,
                "input_definition_key", inputDefinitionKey, "status", "PENDING", "object_key", objectKey,
                "sha256", checksum), source);
            if (offerRow.get("active_revision_id") == null) {
                transitionOffer(offerRow, "SOURCES_PROCESSING", null);
            }
            audit(actor, offerId, "ACCEPT_SOURCE_VERSION", "SOURCE_VERSION", sourceId, "SUCCEEDED", null,
                Map.of("sha256", checksum, "objectKey", objectKey), correlationId);
            afterCommit(() -> worker.processSource(sourceId, bytes.clone(), mediaType, actor, correlationId));
            return source;
        });
    }

    @Transactional
    public boolean markSourceProcessing(UUID sourceId) {
        Map<String, Object> row = ledger.requiredRow(
            "SELECT * FROM og_source_versions WHERE id=:id FOR UPDATE", Map.of("id", sourceId),
            "SOURCE_VERSION_NOT_FOUND", "The source version does not exist.");
        if (!"PENDING".equals(row.get("status"))) {
            return false;
        }
        Map<String, Object> source = ledger.payload(row);
        source.put("status", "PROCESSING");
        ledger.update("og_source_versions", sourceId, Map.of("status", "PROCESSING"), source);
        return true;
    }

    @Transactional
    public void completeSourceProcessing(UUID sourceId, byte[] bytes, String mediaType, Actor actor,
                                         UUID correlationId) {
        Map<String, Object> row = sourceRow(sourceId);
        if (!"PROCESSING".equals(row.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> source = ledger.payload(row);
        try {
            executionControl.checkpoint("SOURCE_STORE");
            objects.put(String.valueOf(row.get("object_key")), bytes, mediaType);
            SourceExtractor.Extraction extraction = sourceExtractor.extract(bytes, mediaType);
            source.put("status", "SUCCEEDED");
            source.put("extractedText", extraction.text());
            List<Map<String, Object>> chunks = new ArrayList<>();
            List<RetrievalLedger.ChunkInput> indexedChunks = new ArrayList<>();
            for (int index = 0; index < extraction.chunks().size(); index++) {
                SourceExtractor.Chunk chunk = extraction.chunks().get(index);
                UUID chunkId = UUID.nameUUIDFromBytes((sourceId + ":" + index + ":" + RetrievalLedger.MODEL_KEY)
                    .getBytes(StandardCharsets.UTF_8));
                String chunkHash = Hashes.sha256(chunk.text());
                chunks.add(map("id", chunkId.toString(), "ordinal", index, "text", chunk.text(),
                    "locator", chunk.locator(), "chunkHash", chunkHash));
                indexedChunks.add(new RetrievalLedger.ChunkInput(chunkId, index, chunk.text(),
                    chunk.locator(), chunkHash));
            }
            retrieval.storeSourceChunks(offerId, sourceId, String.valueOf(source.get("sha256")), indexedChunks,
                time.now());
            source.put("chunks", chunks);
            ledger.update("og_source_versions", sourceId, Map.of("status", "SUCCEEDED"), source);
            Map<String, Object> offer = offerRowForUpdate(offerId);
            if (offer.get("active_revision_id") == null) {
                transitionOffer(offer, mandatorySourcesReady(offer) ? "READY_TO_GENERATE" : "SOURCES_PROCESSING",
                    null);
            }
            auditSystem(actor, "source-intake-worker", offerId, "COMPLETE_SOURCE_PROCESSING", "SOURCE_VERSION",
                sourceId, "SUCCEEDED", null, Map.of("sha256", source.get("sha256")), correlationId);
        } catch (Exception exception) {
            if (exception instanceof DataAccessException persistenceFailure) {
                throw persistenceFailure;
            }
            source.put("status", "FAILED");
            source.put("failureCode", faultCode(exception, "SOURCE_PROCESSING_FAILED"));
            source.put("failureMessage", safeMessage(exception));
            ledger.update("og_source_versions", sourceId, Map.of("status", "FAILED"), source);
            auditSystem(actor, "source-intake-worker", offerId, "COMPLETE_SOURCE_PROCESSING", "SOURCE_VERSION",
                sourceId, "FAILED", String.valueOf(source.get("failureCode")), Map.of(), correlationId);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSourceVersion(UUID sourceVersionId) {
        actors.current();
        return ledger.payload(sourceRow(sourceVersionId));
    }

    @Transactional(readOnly = true)
    public BinaryDownload downloadSource(UUID sourceVersionId) {
        actors.current();
        Map<String, Object> row = sourceRow(sourceVersionId);
        Map<String, Object> source = ledger.payload(row);
        requireState(String.valueOf(source.get("status")), Set.of("SUCCEEDED"), "SOURCE_NOT_AVAILABLE",
            "The source bytes are not available.");
        byte[] bytes = objects.get(String.valueOf(row.get("object_key")));
        verifyChecksum(bytes, String.valueOf(source.get("sha256")));
        return new BinaryDownload(bytes, String.valueOf(source.get("mediaType")),
            String.valueOf(source.get("fileName")), String.valueOf(source.get("sha256")));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listGenerationAttempts(UUID offerId) {
        actors.current();
        offerRow(offerId);
        return ledger.rows("SELECT * FROM og_generation_attempts WHERE offer_id=:offerId ORDER BY created_at, id",
            Map.of("offerId", offerId)).stream().map(this::generationAttemptProjection).toList();
    }

    @Transactional
    public Map<String, Object> createGenerationAttempt(UUID offerId, String key, Map<String, Object> request,
                                                        UUID correlationId) {
        Actor actor = actors.current();
        String mode = requiredEnum(request, "mode", Set.of("LIVE", "REPLAY"));
        UUID baseRevisionId = nullableUuidValue(request.get("baseRevisionId"));
        List<UUID> feedbackIds = uuidList(request.get("feedbackIds"));
        if (baseRevisionId == null) {
            requireRole(actor, "AUTHOR", correlationId, "CREATE_GENERATION_ATTEMPT");
        } else {
            requireRole(actor, "REVIEWER", correlationId, "CREATE_FEEDBACK_GENERATION_ATTEMPT");
        }
        return idempotent(actor, key, "createGenerationAttempt", request, correlationId, 202, () -> {
            Map<String, Object> offerRow = offerRowForUpdate(offerId);
            String previousState = String.valueOf(offerRow.get("state"));
            if (!mandatorySourcesReady(offerRow)) {
                throw validation("MANDATORY_SOURCES_NOT_READY", "All mandatory source inputs must succeed first.");
            }
            Set<String> allowedStates = baseRevisionId == null
                ? Set.of("READY_TO_GENERATE", "IN_REVIEW", "GATES_PENDING", "CHANGES_REQUESTED")
                : Set.of("IN_REVIEW", "GATES_PENDING", "CHANGES_REQUESTED", "APPROVED", "COMPLETE");
            requireState(previousState, allowedStates, "GENERATION_NOT_ALLOWED",
                "Generation is not allowed in the current state.");
            Map<String, Object> base = null;
            if (baseRevisionId != null) {
                Map<String, Object> baseRow = revisionRow(baseRevisionId);
                if (!offerId.equals(ledger.uuid(baseRow, "offer_id"))) {
                    throw validation("BASE_REVISION_MISMATCH", "The base revision belongs to another offer.");
                }
                base = revisionProjection(baseRow);
                validateFeedback(baseRevisionId, feedbackIds);
            } else if (!feedbackIds.isEmpty()) {
                throw validation("BASE_REVISION_REQUIRED", "Feedback regeneration requires a base revision.");
            }
            Map<String, Object> stream = streamForOffer(offerRow);
            List<Map<String, Object>> sources = currentSourceRows(offerId).stream()
                .filter(source -> "SUCCEEDED".equals(source.get("status"))).toList();
            List<UUID> sourceVersionIds = sources.stream().map(source -> ledger.uuid(source, "id")).toList();
            UUID policyVersionId = uuid(stream.get("generationPolicyVersionId"), "generationPolicyVersionId");
            RetrievalLedger.Snapshot retrievalSnapshot = retrieval.createSnapshot(offerId, policyVersionId,
                sourceVersionIds, retrievalQuery(offerRow, base, feedbackIds), time.now());
            UUID requestedReplayPackage = nullableUuidValue(request.get("replayPackageVersionId"));
            Map<String, Object> inputEvidence = map("offerId", offerId.toString(), "streamVersionId",
                stream.get("id"), "mode", mode, "baseRevisionId", baseRevisionId,
                "feedbackIds", feedbackIds.stream().map(UUID::toString).toList(), "sources",
                sources.stream().map(source -> Map.of("id", id(source, "id"), "sha256", source.get("sha256"))).toList(),
                "retrievalSnapshotHash", retrievalSnapshot.snapshotHash(),
                "embeddingModelKey", RetrievalLedger.MODEL_KEY);
            String inputHash = Hashes.canonicalHash(inputEvidence);
            UUID attemptId = UUID.randomUUID();
            Instant created = time.now();
            Map<String, Object> attempt = map("id", attemptId.toString(), "offerId", offerId.toString(),
                "baseRevisionId", baseRevisionId == null ? null : baseRevisionId.toString(), "mode", mode,
                "status", "PENDING", "generationPolicyVersionId", stream.get("generationPolicyVersionId"),
                "retrievalSnapshotId", retrievalSnapshot.id().toString(),
                "retrievalSnapshot", retrievalSnapshot.payload(),
                "promptVersionId", PROMPT_VERSION.toString(), "skillVersionId", SKILL_VERSION.toString(),
                "replayPackageVersionId", "REPLAY".equals(mode)
                    ? String.valueOf(stream.get("replayPackageVersionId")) : null,
                "provider", null, "model", null, "inputHash", inputHash, "outputHash", null,
                "promptTokens", null, "completionTokens", null, "failureCode", null, "failureMessage", null,
                "resultingRevisionId", null, "initiatedBy", actor.id().toString(),
                "createdAt", created.toString(), "completedAt", null);
            ledger.insert("og_generation_attempts", attemptId, map("offer_id", offerId,
                "base_revision_id", baseRevisionId, "mode", mode, "status", "PENDING",
                "retrieval_snapshot_id", retrievalSnapshot.id()), attempt);
            transitionOffer(offerRow, "GENERATING", null);
            audit(actor, offerId, "CREATE_GENERATION_ATTEMPT", "GENERATION_ATTEMPT", attemptId, "SUCCEEDED", null,
                Map.of("mode", mode, "inputHash", inputHash), correlationId);
            afterCommit(() -> worker.generate(attemptId, actor, correlationId, previousState,
                requestedReplayPackage, List.copyOf(feedbackIds)));
            return attempt;
        });
    }

    @Transactional
    public boolean markGenerationRunning(UUID attemptId) {
        Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_generation_attempts WHERE id=:id FOR UPDATE",
            Map.of("id", attemptId), "GENERATION_ATTEMPT_NOT_FOUND", "The generation attempt does not exist.");
        if (!"PENDING".equals(row.get("status"))) {
            return false;
        }
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("status", "RUNNING");
        ledger.update("og_generation_attempts", attemptId, Map.of("status", "RUNNING"), attempt);
        return true;
    }

    @Transactional
    public void completeGeneration(UUID attemptId, Actor actor, UUID correlationId, String previousState,
                                   UUID requestedReplayPackage, List<UUID> feedbackIds) {
        Map<String, Object> attemptRow = ledger.requiredRow("SELECT * FROM og_generation_attempts WHERE id=:id",
            Map.of("id", attemptId), "GENERATION_ATTEMPT_NOT_FOUND", "The generation attempt does not exist.");
        if (!"RUNNING".equals(attemptRow.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(attemptRow, "offer_id");
        UUID baseRevisionId = nullableUuidValue(attemptRow.get("base_revision_id"));
        String mode = String.valueOf(attemptRow.get("mode"));
        Map<String, Object> attempt = ledger.payload(attemptRow);
        Map<String, Object> offer = offerRow(offerId);
        Map<String, Object> stream = streamForOffer(offer);
        try {
            UUID retrievalSnapshotId = ledger.uuid(attemptRow, "retrieval_snapshot_id");
            UUID projectedSnapshotId = uuid(attempt.get("retrievalSnapshotId"), "retrievalSnapshotId");
            requireRetrievalIntegrity(retrievalSnapshotId.equals(projectedSnapshotId),
                "generation attempt snapshot identity");
            UUID generationPolicyVersionId = uuid(stream.get("generationPolicyVersionId"),
                "generationPolicyVersionId");
            requireRetrievalIntegrity(generationPolicyVersionId.equals(
                uuid(attempt.get("generationPolicyVersionId"), "generationPolicyVersionId")),
                "generation attempt policy identity");
            RetrievalLedger.Snapshot authoritativeSnapshot = retrieval.loadSnapshotEvidence(
                retrievalSnapshotId, offerId, generationPolicyVersionId);
            requireRetrievalIntegrity(Hashes.canonicalHash(authoritativeSnapshot.payload())
                .equals(Hashes.canonicalHash(attempt.get("retrievalSnapshot"))),
                "generation attempt snapshot projection");
            List<SourceChunk> chunks = authoritativeSnapshot.chunks().stream()
                .map(chunk -> new SourceChunk(chunk.id(), chunk.sourceVersionId(), chunk.sourceSha256(),
                    chunk.text(), chunk.locator())).toList();
            Map<String, Object> base = baseRevisionId == null ? null : revisionProjection(revisionRow(baseRevisionId));
            String generatedText;
            if ("REPLAY".equals(mode)) {
                executionControl.checkpoint("REPLAY_AI");
                String configured = String.valueOf(stream.get("replayPackageVersionId"));
                if (configured == null || "null".equals(configured)) {
                    throw new ExecutionFailure("REPLAY_PACKAGE_MISSING", "The pinned stream has no replay package.");
                }
                if (requestedReplayPackage != null && !configured.equals(requestedReplayPackage.toString())) {
                    throw new ExecutionFailure("REPLAY_INPUT_MISMATCH",
                        "The requested replay package is not pinned by this stream version.");
                }
                generatedText = replayText(offer, chunks, base, feedbackIds);
            } else {
                executionControl.checkpoint("LIVE_AI");
                LiveGenerationClient.LiveResult live = liveClient.generate(livePrompt(offer, chunks, base,
                    feedbackIds));
                generatedText = live.content();
                attempt.put("provider", live.provider());
                attempt.put("model", live.model());
                attempt.put("promptTokens", live.promptTokens());
                attempt.put("completionTokens", live.completionTokens());
            }
            Map<String, Object> currentOffer = offerRowForUpdate(offerId);
            RevisionBuild revision = buildRevision(currentOffer, actor, attemptId, baseRevisionId, feedbackIds,
                mode, String.valueOf(attempt.get("inputHash")), generatedText, chunks);
            UUID activeAtCompletion = nullableUuidValue(currentOffer.get("active_revision_id"));
            boolean stale = baseRevisionId != null && !Objects.equals(activeAtCompletion, baseRevisionId);
            if (stale) {
                revision.payload().put("status", "STALE");
            }
            ledger.insert("og_revisions", revision.id(), map("offer_id", offerId,
                "parent_revision_id", baseRevisionId, "generation_attempt_id", attemptId,
                "revision_number", revision.number(), "status", String.valueOf(revision.payload().get("status")),
                "created_by", actor.id(), "content_hash", revision.payload().get("contentHash")), revision.payload());
            attempt.put("status", "SUCCEEDED");
            attempt.put("outputHash", revision.payload().get("contentHash"));
            attempt.put("resultingRevisionId", revision.id().toString());
            attempt.put("completedAt", time.now().toString());
            ledger.update("og_generation_attempts", attemptId, map("status", "SUCCEEDED",
                "resulting_revision_id", revision.id()), attempt);
            transitionOffer(currentOffer, "IN_REVIEW", baseRevisionId == null ? revision.id() : null);
            auditSystem(actor, "generation-worker", offerId, "COMPLETE_GENERATION_ATTEMPT", "GENERATION_ATTEMPT",
                attemptId, "SUCCEEDED", null, Map.of("revisionId", revision.id().toString(), "stale", stale),
                correlationId);
        } catch (Exception exception) {
            if (exception instanceof DataAccessException persistenceFailure) {
                throw persistenceFailure;
            }
            if (exception instanceof RetrievalLedger.RetrievalIntegrityException) {
                restoreGenerationSnapshotProjection(attemptRow, attempt);
            }
            attempt.put("status", "FAILED");
            attempt.put("failureCode", faultCode(exception, "GENERATION_FAILED"));
            attempt.put("failureMessage", safeMessage(exception));
            attempt.put("completedAt", time.now().toString());
            ledger.update("og_generation_attempts", attemptId, Map.of("status", "FAILED"), attempt);
            transitionOffer(offerRow(offerId), previousState, null);
            auditSystem(actor, "generation-worker", offerId, "COMPLETE_GENERATION_ATTEMPT", "GENERATION_ATTEMPT",
                attemptId, "FAILED", String.valueOf(attempt.get("failureCode")), Map.of("mode", mode), correlationId);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getGenerationAttempt(UUID attemptId) {
        actors.current();
        return generationAttemptProjection(ledger.requiredRow("SELECT * FROM og_generation_attempts WHERE id=:id",
            Map.of("id", attemptId), "GENERATION_ATTEMPT_NOT_FOUND", "The generation attempt does not exist."));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listRevisions(UUID offerId) {
        actors.current();
        offerRow(offerId);
        return ledger.rows("SELECT * FROM og_revisions WHERE offer_id=:offerId ORDER BY revision_number, id",
            Map.of("offerId", offerId)).stream().map(this::revisionProjection).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getRevision(UUID revisionId) {
        actors.current();
        return revisionProjection(revisionRow(revisionId));
    }

    @Transactional
    public Map<String, Object> createManualRevision(UUID baseRevisionId, String key, Map<String, Object> request,
                                                    UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "AUTHOR", correlationId, "CREATE_MANUAL_REVISION");
        return idempotent(actor, key, "createManualRevision", request, correlationId, 201, () -> {
            Map<String, Object> baseRow = revisionRow(baseRevisionId);
            UUID offerId = ledger.uuid(baseRow, "offer_id");
            UUID expected = uuid(request.get("expectedActiveRevisionId"), "expectedActiveRevisionId");
            Map<String, Object> lockedOffer = offerRowForUpdate(offerId);
            assertActiveRevision(lockedOffer, expected);
            requiredText(request, "reason");
            Object normalized = request.get("normalizedContent");
            if (!(normalized instanceof Map<?, ?>)) {
                throw validation("NORMALIZED_CONTENT_REQUIRED", "normalizedContent must be an object.");
            }
            int number = nextRevisionNumber(offerId);
            UUID revisionId = UUID.randomUUID();
            String contentHash = Hashes.canonicalHash(normalized);
            Map<String, Object> payload = map("id", revisionId.toString(), "offerId", offerId.toString(),
                "parentRevisionId", baseRevisionId.toString(), "revisionNumber", number, "origin", "MANUAL",
                "status", "CANDIDATE", "contentHash", contentHash, "unsupportedCount", 0,
                "createdAt", time.now().toString(), "createdBy", actor.id().toString(), "schemaVersion", 1,
                "normalizedContent", normalized, "contentUnits", List.of());
            ledger.insert("og_revisions", revisionId, map("offer_id", offerId, "parent_revision_id", baseRevisionId,
                "revision_number", number, "status", "CANDIDATE", "created_by", actor.id(),
                "content_hash", contentHash), payload);
            audit(actor, offerId, "CREATE_MANUAL_REVISION", "REVISION", revisionId, "SUCCEEDED", null,
                Map.of("reason", request.get("reason"), "baseRevisionId", baseRevisionId.toString()), correlationId);
            return payload;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listFeedback(UUID revisionId) {
        actors.current();
        revisionRow(revisionId);
        return ledger.rows("SELECT * FROM og_feedback WHERE revision_id=:revisionId ORDER BY created_at, id",
            Map.of("revisionId", revisionId)).stream().map(ledger::payload).toList();
    }

    @Transactional
    public Map<String, Object> createFeedback(UUID revisionId, String key, Map<String, Object> request,
                                              UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "REVIEWER", correlationId, "CREATE_FEEDBACK");
        return idempotent(actor, key, "createFeedback", request, correlationId, 201, () -> {
            Map<String, Object> revision = revisionRow(revisionId);
            UUID offerId = ledger.uuid(revision, "offer_id");
            String category = requiredEnum(request, "category", Set.of("ACCURACY", "COMPLETENESS", "COMPLIANCE",
                "STYLE", "PRICING", "CITATION", "OTHER"));
            String severity = requiredEnum(request, "severity", Set.of("LOW", "MEDIUM", "HIGH", "BLOCKING"));
            UUID contentUnitId = nullableUuidValue(request.get("contentUnitId"));
            if (contentUnitId != null && !contentUnitExists(ledger.payload(revision), contentUnitId)) {
                throw validation("CONTENT_UNIT_NOT_FOUND", "The feedback content unit is not part of the revision.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = map("id", id.toString(), "revisionId", revisionId.toString(),
                "contentUnitId", contentUnitId == null ? null : contentUnitId.toString(), "category", category,
                "severity", severity, "requestedChange", requiredText(request, "requestedChange"),
                "expectedOutcome", requiredText(request, "expectedOutcome"), "createdAt", time.now().toString(),
                "createdBy", actor.id().toString());
            ledger.insert("og_feedback", id, Map.of("offer_id", offerId, "revision_id", revisionId,
                "created_by", actor.id()), payload);
            audit(actor, offerId, "CREATE_FEEDBACK", "FEEDBACK", id, "SUCCEEDED", null,
                Map.of("revisionId", revisionId.toString()), correlationId);
            return payload;
        });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> compareRevisions(UUID baseRevisionId, UUID candidateRevisionId) {
        actors.current();
        Map<String, Object> baseRow = revisionRow(baseRevisionId);
        Map<String, Object> candidateRow = revisionRow(candidateRevisionId);
        if (!ledger.uuid(baseRow, "offer_id").equals(ledger.uuid(candidateRow, "offer_id"))) {
            throw conflict("REVISION_OFFER_MISMATCH", "Revisions from different offers cannot be compared.");
        }
        Map<String, Object> base = revisionProjection(baseRow);
        Map<String, Object> candidate = revisionProjection(candidateRow);
        UUID candidateAttemptId = nullableUuidValue(candidateRow.get("generation_attempt_id"));
        String executionMode = candidateAttemptId == null ? null : String.valueOf(ledger.requiredRow(
            "SELECT mode FROM og_generation_attempts WHERE id=:id", Map.of("id", candidateAttemptId),
            "GENERATION_ATTEMPT_NOT_FOUND", "The candidate generation attempt does not exist.").get("mode"));
        boolean stale = "STALE".equals(candidate.get("status"));
        List<Map<String, Object>> changes = List.of(map("path", "/normalizedContent", "before",
            base.get("normalizedContent"), "after", candidate.get("normalizedContent")));
        int unsupportedDelta = number(candidate.get("unsupportedCount")) - number(base.get("unsupportedCount"));
        Map<String, Object> comparison = map("baseRevisionId", baseRevisionId.toString(),
            "candidateRevisionId", candidateRevisionId.toString(), "candidateGenerationAttemptId",
            candidateAttemptId == null ? null : candidateAttemptId.toString(), "executionMode", executionMode,
            "candidateStale", stale,
            "contentChanges", changes, "citationChanges", citationChanges(base, candidate),
            "unsupportedDelta", unsupportedDelta,
            "gateImpactChanges", gateImpactChanges(base, candidate, streamForOffer(offerRow(
                ledger.uuid(candidateRow, "offer_id")))));
        comparison.put("comparisonHash", Hashes.canonicalHash(comparison));
        return comparison;
    }

    @Transactional
    public Map<String, Object> decideRevision(UUID candidateRevisionId, String key, Map<String, Object> request,
                                              UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "REVIEWER", correlationId, "DECIDE_REVISION");
        return idempotent(actor, key, "decideRevision", request, correlationId, 201, () -> {
            Map<String, Object> candidateRow = revisionRow(candidateRevisionId);
            UUID offerId = ledger.uuid(candidateRow, "offer_id");
            Map<String, Object> offer = offerRowForUpdate(offerId);
            Map<String, Object> candidate = revisionProjection(candidateRow);
            if (ledger.row("SELECT id FROM og_revision_decisions WHERE candidate_revision_id=:revisionId",
                    Map.of("revisionId", candidateRevisionId)).isPresent()) {
                throw conflict("REVISION_ALREADY_DECIDED", "The candidate already has an immutable decision.");
            }
            if (!Set.of("CANDIDATE", "STALE").contains(String.valueOf(candidate.get("status")))) {
                throw conflict("REVISION_ALREADY_DECIDED", "Only an undecided candidate can be promoted or rejected.");
            }
            String outcome = requiredEnum(request, "outcome", Set.of("PROMOTED", "REJECTED"));
            String reason = requiredText(request, "reason");
            UUID expected = nullableUuidValue(request.get("expectedActiveRevisionId"));
            assertActiveRevision(offer, expected);
            UUID parent = nullableUuidValue(candidate.get("parentRevisionId"));
            if ("PROMOTED".equals(outcome) && !Objects.equals(parent, expected)) {
                throw conflict("STALE_CANDIDATE", "The candidate base is no longer the active revision.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> decision = map("id", id.toString(), "candidateRevisionId",
                candidateRevisionId.toString(), "outcome", outcome, "reason", reason,
                "decidedAt", time.now().toString(), "decidedBy", actor.id().toString());
            ledger.insert("og_revision_decisions", id, Map.of("offer_id", offerId,
                "candidate_revision_id", candidateRevisionId, "decided_by", actor.id(), "outcome", outcome), decision);
            if ("PROMOTED".equals(outcome)) {
                transitionOffer(offer, "GATES_PENDING", candidateRevisionId);
            }
            audit(actor, offerId, "DECIDE_REVISION", "REVISION_DECISION", id, "SUCCEEDED", null,
                Map.of("outcome", outcome, "candidateRevisionId", candidateRevisionId.toString()), correlationId);
            return decision;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listGateEvaluations(UUID revisionId) {
        actors.current();
        revisionRow(revisionId);
        return ledger.rows("SELECT * FROM og_gate_attempts WHERE revision_id=:revisionId ORDER BY created_at, id",
            Map.of("revisionId", revisionId)).stream().map(this::gateAttemptProjection).toList();
    }

    @Transactional
    public Map<String, Object> createGateEvaluation(UUID revisionId, String key, UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "REVIEWER", correlationId, "CREATE_GATE_EVALUATION");
        return idempotent(actor, key, "createGateEvaluation", Map.of("revisionId", revisionId), correlationId, 202,
            () -> {
                Map<String, Object> revisionRow = revisionRow(revisionId);
                UUID offerId = ledger.uuid(revisionRow, "offer_id");
                Map<String, Object> offer = offerRowForUpdate(offerId);
                assertActiveRevision(offer, revisionId);
                if (ledger.row("SELECT id FROM og_gate_attempts WHERE revision_id=:revisionId "
                        + "AND status IN ('PENDING','RUNNING')", Map.of("revisionId", revisionId)).isPresent()) {
                    throw conflict("GATE_EVALUATION_IN_PROGRESS",
                        "A gate evaluation is already in progress for this revision.");
                }
                Map<String, Object> revision = revisionProjection(revisionRow);
                Map<String, Object> stream = streamForOffer(offer);
                String inputHash = Hashes.canonicalHash(Map.of("revisionHash", revision.get("contentHash"),
                    "definitionHash", stream.get("definitionHash")));
                UUID attemptId = UUID.randomUUID();
                Instant created = time.now();
                Map<String, Object> attempt = map("id", attemptId.toString(), "revisionId", revisionId.toString(),
                    "status", "PENDING", "inputHash", inputHash, "resultHash", null, "results", List.of(),
                    "failureCode", null, "failureMessage", null, "initiatedBy", actor.id().toString(),
                    "createdAt", created.toString(), "completedAt", null);
                ledger.insert("og_gate_attempts", attemptId, Map.of("offer_id", offerId,
                    "revision_id", revisionId, "status", "PENDING"), attempt);
                audit(actor, offerId, "CREATE_GATE_EVALUATION", "GATE_EVALUATION", attemptId, "SUCCEEDED", null,
                    Map.of("inputHash", inputHash), correlationId);
                afterCommit(() -> worker.evaluateGates(attemptId, actor, correlationId));
                return attempt;
            });
    }

    @Transactional
    public boolean markGateEvaluationRunning(UUID attemptId) {
        Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_gate_attempts WHERE id=:id FOR UPDATE",
            Map.of("id", attemptId), "GATE_EVALUATION_NOT_FOUND", "The gate evaluation does not exist.");
        if (!"PENDING".equals(row.get("status"))) {
            return false;
        }
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("status", "RUNNING");
        ledger.update("og_gate_attempts", attemptId, Map.of("status", "RUNNING"), attempt);
        return true;
    }

    @Transactional
    public void completeGateEvaluation(UUID attemptId, Actor actor, UUID correlationId) {
        Map<String, Object> attemptRow = ledger.requiredRow("SELECT * FROM og_gate_attempts WHERE id=:id",
            Map.of("id", attemptId), "GATE_EVALUATION_NOT_FOUND", "The gate evaluation does not exist.");
        if (!"RUNNING".equals(attemptRow.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(attemptRow, "offer_id");
        Map<String, Object> offer = offerRow(offerId);
        Map<String, Object> revision = revisionProjection(revisionRow(ledger.uuid(attemptRow, "revision_id")));
        Map<String, Object> stream = streamForOffer(offer);
        Map<String, Object> attempt = ledger.payload(attemptRow);
        try {
            executionControl.checkpoint("GATE_EVALUATION");
            List<Map<String, Object>> results = new ArrayList<>();
            for (Map<String, Object> definition : requiredList(stream, "gates")) {
                UUID resultId = UUID.randomUUID();
                String severity = String.valueOf(definition.get("severity"));
                String outcome = "BLOCKING".equals(severity)
                    ? (number(revision.get("unsupportedCount")) == 0 ? "PASS" : "FAIL") : "WARNING";
                Map<String, Object> detail = "BLOCKING".equals(severity)
                    ? Map.of("unsupportedCount", number(revision.get("unsupportedCount")))
                    : Map.of("message", "Reviewer acknowledgement is required before approval.");
                Map<String, Object> result = map("id", resultId.toString(), "gateDefinitionKey",
                    definition.get("key"), "severity", severity, "outcome", outcome, "detail", detail,
                    "acknowledged", false);
                result.put("resultHash", Hashes.canonicalHash(result));
                ledger.insert("og_gate_results", resultId, Map.of("gate_attempt_id", attemptId,
                    "offer_id", offerId, "severity", severity, "outcome", outcome), result);
                results.add(result);
            }
            attempt.put("status", "SUCCEEDED");
            attempt.put("results", results);
            attempt.put("resultHash", Hashes.canonicalHash(results));
            attempt.put("completedAt", time.now().toString());
            ledger.update("og_gate_attempts", attemptId, Map.of("status", "SUCCEEDED"), attempt);
            boolean blockingFailure = results.stream().anyMatch(result -> "BLOCKING".equals(result.get("severity"))
                && !"PASS".equals(result.get("outcome")));
            transitionOffer(offer, blockingFailure ? "GATES_PENDING" : "AWAITING_APPROVAL", null);
            auditSystem(actor, "gate-worker", offerId, "COMPLETE_GATE_EVALUATION", "GATE_EVALUATION", attemptId,
                "SUCCEEDED", null, Map.of("resultHash", attempt.get("resultHash")), correlationId);
        } catch (Exception exception) {
            if (exception instanceof DataAccessException persistenceFailure) {
                throw persistenceFailure;
            }
            attempt.put("status", "FAILED");
            attempt.put("failureCode", faultCode(exception, "GATE_EVALUATION_FAILED"));
            attempt.put("failureMessage", safeMessage(exception));
            attempt.put("completedAt", time.now().toString());
            ledger.update("og_gate_attempts", attemptId, Map.of("status", "FAILED"), attempt);
            transitionOffer(offer, "GATES_PENDING", null);
            auditSystem(actor, "gate-worker", offerId, "COMPLETE_GATE_EVALUATION", "GATE_EVALUATION", attemptId,
                "FAILED", String.valueOf(attempt.get("failureCode")), Map.of(), correlationId);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getGateEvaluation(UUID attemptId) {
        actors.current();
        return gateAttemptProjection(ledger.requiredRow("SELECT * FROM og_gate_attempts WHERE id=:id",
            Map.of("id", attemptId), "GATE_EVALUATION_NOT_FOUND", "The gate evaluation does not exist."));
    }

    @Transactional
    public Map<String, Object> acknowledgeGate(UUID gateResultId, String key, Map<String, Object> request,
                                               UUID correlationId) {
        Actor actor = actors.current();
        requireAnyRole(actor, Set.of("REVIEWER", "APPROVER"), correlationId, "ACKNOWLEDGE_ADVISORY_GATE");
        return idempotent(actor, key, "acknowledgeAdvisoryGate", request, correlationId, 201, () -> {
            String reason = requiredText(request, "reason");
            Map<String, Object> resultRow = ledger.requiredRow("SELECT * FROM og_gate_results WHERE id=:id",
                Map.of("id", gateResultId), "GATE_RESULT_NOT_FOUND", "The gate result does not exist.");
            if (!"ADVISORY".equals(resultRow.get("severity")) || !"WARNING".equals(resultRow.get("outcome"))) {
                throw conflict("GATE_NOT_ACKNOWLEDGEABLE", "Only advisory warnings can be acknowledged.");
            }
            UUID offerId = ledger.uuid(resultRow, "offer_id");
            offerRowForUpdate(offerId);
            if (ledger.row("SELECT id FROM og_gate_acknowledgements WHERE gate_result_id=:id",
                Map.of("id", gateResultId)).isPresent()) {
                throw conflict("GATE_ALREADY_ACKNOWLEDGED", "This advisory result is already acknowledged.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = map("id", id.toString(), "gateResultId", gateResultId.toString(),
                "reason", reason, "acknowledgedAt", time.now().toString(),
                "acknowledgedBy", actor.id().toString());
            ledger.insert("og_gate_acknowledgements", id, Map.of("gate_result_id", gateResultId,
                "offer_id", offerId, "acknowledged_by", actor.id()), payload);
            audit(actor, offerId, "ACKNOWLEDGE_ADVISORY_GATE", "GATE_ACKNOWLEDGEMENT", id, "SUCCEEDED", null,
                Map.of("gateResultId", gateResultId.toString()), correlationId);
            return payload;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listApprovalDecisions(UUID revisionId) {
        actors.current();
        revisionRow(revisionId);
        return ledger.rows("SELECT * FROM og_approval_decisions WHERE revision_id=:revisionId ORDER BY created_at, id",
            Map.of("revisionId", revisionId)).stream().map(ledger::payload).toList();
    }

    @Transactional
    public Map<String, Object> createApprovalDecision(UUID revisionId, String key, Map<String, Object> request,
                                                       UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "APPROVER", correlationId, "CREATE_APPROVAL_DECISION");
        return idempotent(actor, key, "createApprovalDecision", request, correlationId, 201, () -> {
            Map<String, Object> revisionRow = revisionRow(revisionId);
            UUID offerId = ledger.uuid(revisionRow, "offer_id");
            Map<String, Object> offer = offerRowForUpdate(offerId);
            requireState(String.valueOf(offer.get("state")), Set.of("GATES_PENDING", "AWAITING_APPROVAL"),
                "APPROVAL_NOT_ALLOWED", "Approval is not allowed in the current offer state.");
            UUID expected = uuid(request.get("expectedActiveRevisionId"), "expectedActiveRevisionId");
            assertActiveRevision(offer, expected);
            if (!revisionId.equals(expected)) {
                throw conflict("REVISION_NOT_ACTIVE", "Approval must target the active revision.");
            }
            UUID gateAttemptId = uuid(request.get("gateEvaluationAttemptId"), "gateEvaluationAttemptId");
            Map<String, Object> gateRow = ledger.requiredRow("SELECT * FROM og_gate_attempts WHERE id=:id",
                Map.of("id", gateAttemptId), "GATE_EVALUATION_NOT_FOUND", "The gate evaluation does not exist.");
            if (!revisionId.equals(ledger.uuid(gateRow, "revision_id")) || !"SUCCEEDED".equals(gateRow.get("status"))) {
                throw conflict("GATE_EVALUATION_INVALID", "Approval requires a successful evaluation for this revision.");
            }
            String outcome = requiredEnum(request, "outcome", Set.of("APPROVED", "REJECTED"));
            if ("APPROVED".equals(outcome)) {
                assertGateEligibility(gateAttemptId);
                assertSeparation(actor, revisionRow, offerId, correlationId);
            }
            String reason = String.valueOf(request.getOrDefault("reason", ""));
            if ("REJECTED".equals(outcome) && reason.isBlank()) {
                throw validation("REJECTION_REASON_REQUIRED", "A rejection requires a reason.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> decision = map("id", id.toString(), "revisionId", revisionId.toString(),
                "gateEvaluationAttemptId", gateAttemptId.toString(), "outcome", outcome, "reason", reason,
                "decidedAt", time.now().toString(), "decidedBy", actor.id().toString());
            ledger.insert("og_approval_decisions", id, Map.of("offer_id", offerId, "revision_id", revisionId,
                "gate_attempt_id", gateAttemptId, "decided_by", actor.id(), "outcome", outcome), decision);
            transitionOffer(offer, "APPROVED".equals(outcome) ? "APPROVED" : "CHANGES_REQUESTED", null);
            audit(actor, offerId, "CREATE_APPROVAL_DECISION", "APPROVAL_DECISION", id, "SUCCEEDED", null,
                Map.of("outcome", outcome, "revisionId", revisionId.toString()), correlationId);
            return decision;
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listExportAttempts(UUID revisionId) {
        actors.current();
        revisionRow(revisionId);
        return ledger.rows("SELECT * FROM og_export_attempts WHERE revision_id=:revisionId ORDER BY created_at, id",
            Map.of("revisionId", revisionId)).stream().map(ledger::payload).toList();
    }

    @Transactional
    public Map<String, Object> createExportAttempt(UUID revisionId, String key, Map<String, Object> request,
                                                   UUID correlationId) {
        Actor actor = actors.current();
        requireRole(actor, "APPROVER", correlationId, "CREATE_EXPORT_ATTEMPT");
        return idempotent(actor, key, "createExportAttempt", request, correlationId, 202, () -> {
            Map<String, Object> revisionRow = revisionRow(revisionId);
            UUID offerId = ledger.uuid(revisionRow, "offer_id");
            Map<String, Object> offer = offerRowForUpdate(offerId);
            UUID expected = uuid(request.get("expectedActiveRevisionId"), "expectedActiveRevisionId");
            assertActiveRevision(offer, expected);
            if (!revisionId.equals(expected) || !"APPROVED".equals(offer.get("state"))) {
                throw conflict("EXPORT_NOT_ELIGIBLE", "Export requires the approved active revision.");
            }
            UUID approvalId = uuid(request.get("approvalDecisionId"), "approvalDecisionId");
            Map<String, Object> approvalRow = ledger.requiredRow(
                "SELECT * FROM og_approval_decisions WHERE id=:id", Map.of("id", approvalId),
                "APPROVAL_NOT_FOUND", "The approval decision does not exist.");
            if (!revisionId.equals(ledger.uuid(approvalRow, "revision_id"))
                    || !"APPROVED".equals(approvalRow.get("outcome"))) {
                throw conflict("APPROVAL_REVISION_MISMATCH", "The approval does not authorize this revision.");
            }
            Map<String, Object> revision = revisionProjection(revisionRow);
            Map<String, Object> stream = streamForOffer(offer);
            Map<String, Object> approval = ledger.payload(approvalRow);
            UUID attemptId = UUID.randomUUID();
            Map<String, Object> resolved = resolvedRenderBase(offer, stream, revision, approval);
            String renderPayloadHash = Hashes.canonicalHash(resolved);
            Map<String, Object> attempt = map("id", attemptId.toString(), "revisionId", revisionId.toString(),
                "approvalDecisionId", approvalId.toString(), "status", "PENDING",
                "renderPayloadHash", renderPayloadHash, "assets", List.of(), "failureCode", null,
                "failureMessage", null, "initiatedBy", actor.id().toString(),
                "createdAt", time.now().toString(), "completedAt", null);
            ledger.insert("og_export_attempts", attemptId, Map.of("offer_id", offerId,
                "revision_id", revisionId, "approval_decision_id", approvalId, "status", "PENDING"), attempt);
            transitionOffer(offer, "EXPORTING", null);
            audit(actor, offerId, "CREATE_EXPORT_ATTEMPT", "EXPORT_ATTEMPT", attemptId, "SUCCEEDED", null,
                Map.of("renderPayloadHash", renderPayloadHash), correlationId);
            afterCommit(() -> worker.export(attemptId, actor, correlationId));
            return attempt;
        });
    }

    @Transactional
    public boolean markExportRunning(UUID attemptId) {
        Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_export_attempts WHERE id=:id FOR UPDATE",
            Map.of("id", attemptId), "EXPORT_ATTEMPT_NOT_FOUND", "The export attempt does not exist.");
        if (!"PENDING".equals(row.get("status"))) {
            return false;
        }
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("status", "RUNNING");
        ledger.update("og_export_attempts", attemptId, Map.of("status", "RUNNING"), attempt);
        return true;
    }

    @Transactional
    public void completeExport(UUID attemptId, Actor actor, UUID correlationId) {
        Map<String, Object> attemptRow = ledger.requiredRow("SELECT * FROM og_export_attempts WHERE id=:id",
            Map.of("id", attemptId), "EXPORT_ATTEMPT_NOT_FOUND", "The export attempt does not exist.");
        if (!"RUNNING".equals(attemptRow.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(attemptRow, "offer_id");
        UUID revisionId = ledger.uuid(attemptRow, "revision_id");
        UUID approvalId = ledger.uuid(attemptRow, "approval_decision_id");
        Map<String, Object> offer = offerRow(offerId);
        Map<String, Object> revision = revisionProjection(revisionRow(revisionId));
        Map<String, Object> stream = streamForOffer(offer);
        Map<String, Object> approval = ledger.payload(ledger.requiredRow(
            "SELECT * FROM og_approval_decisions WHERE id=:id", Map.of("id", approvalId),
            "APPROVAL_NOT_FOUND", "The approval decision does not exist."));
        Map<String, Object> resolved = resolvedRenderBase(offer, stream, revision, approval);
        Map<String, Object> attempt = ledger.payload(attemptRow);
        List<Map<String, Object>> assets = new ArrayList<>();
        List<String> failures = new ArrayList<>();
        UUID completedManifestId = null;
        String completedManifestSha256 = null;
        String projectedCompletedAt = null;
        for (String kind : List.of("DOCX", "XLSX")) {
            UUID assetId = UUID.randomUUID();
            Map<String, Object> asset = map("id", assetId.toString(), "kind", kind, "status", "PENDING",
                "fileName", null, "mediaType", null, "sizeBytes", null, "sha256", null,
                "rendererVersion", null, "templateVersionId", "DOCX".equals(kind)
                    ? LedgerSeeder.DOCX_TEMPLATE_ID.toString() : LedgerSeeder.XLSX_TEMPLATE_ID.toString(),
                "failureCode", null, "failureMessage", null);
            ledger.insert("og_export_assets", assetId, Map.of("export_attempt_id", attemptId,
                "offer_id", offerId, "kind", kind, "status", "PENDING"), asset);
            try {
                executionControl.checkpoint("RENDER_" + kind);
                Map<String, Object> renderRequest = new LinkedHashMap<>(resolved);
                renderRequest.put("deliverableKind", kind);
                renderRequest.put("payloadSha256", Hashes.canonicalHash(renderRequest));
                RenderClient.RenderedAsset rendered = renderer.render(kind, renderRequest, correlationId);
                String objectKey = "offers/" + offerId + "/exports/" + attemptId + "/" + rendered.fileName();
                executionControl.checkpoint("EXPORT_STORE");
                objects.put(objectKey, rendered.bytes(), rendered.mediaType());
                verifyChecksum(objects.get(objectKey), rendered.assetSha256());
                asset.put("status", "AVAILABLE");
                asset.put("fileName", rendered.fileName());
                asset.put("mediaType", rendered.mediaType());
                asset.put("sizeBytes", rendered.bytes().length);
                asset.put("sha256", rendered.assetSha256());
                asset.put("rendererVersion", rendered.rendererVersion());
                ledger.update("og_export_assets", assetId, map("status", "AVAILABLE",
                    "object_key", objectKey, "sha256", rendered.assetSha256()), asset);
            } catch (Exception exception) {
                if (exception instanceof DataAccessException persistenceFailure) {
                    throw persistenceFailure;
                }
                String code = faultCode(exception, "RENDER_FAILED");
                asset.put("status", "FAILED");
                asset.put("failureCode", code);
                asset.put("failureMessage", safeMessage(exception));
                ledger.update("og_export_assets", assetId, Map.of("status", "FAILED"), asset);
                failures.add(kind + ":" + code);
            }
            assets.add(asset);
        }
        if (failures.isEmpty()) {
            UUID manifestId = UUID.randomUUID();
            projectedCompletedAt = time.now().toString();
            Map<String, Object> manifest = traceabilityManifest(offerId, revisionId, approvalId, attemptId,
                manifestId, assets, resolved, projectedCompletedAt);
            byte[] bytes = ledger.json(manifest).getBytes(StandardCharsets.UTF_8);
            String checksum = Hashes.sha256(bytes);
            completedManifestId = manifestId;
            completedManifestSha256 = checksum;
            String objectKey = "offers/" + offerId + "/exports/" + attemptId + "/traceability-manifest.json";
            Map<String, Object> asset = map("id", manifestId.toString(), "kind", "TRACEABILITY_MANIFEST",
                "status", "PENDING", "fileName", null, "mediaType", null, "sizeBytes", null,
                "sha256", null, "rendererVersion", "spring-manifest-2", "templateVersionId", null,
                "failureCode", null, "failureMessage", null);
            ledger.insert("og_export_assets", manifestId, Map.of("export_attempt_id", attemptId,
                "offer_id", offerId, "kind", "TRACEABILITY_MANIFEST", "status", "PENDING"), asset);
            try {
                executionControl.checkpoint("EXPORT_STORE");
                objects.put(objectKey, bytes, "application/json");
                verifyChecksum(objects.get(objectKey), checksum);
                asset.put("status", "AVAILABLE");
                asset.put("fileName", "traceability-manifest.json");
                asset.put("mediaType", "application/json");
                asset.put("sizeBytes", bytes.length);
                asset.put("sha256", checksum);
                ledger.update("og_export_assets", manifestId, map("status", "AVAILABLE",
                    "object_key", objectKey, "sha256", checksum), asset);
            } catch (Exception exception) {
                if (exception instanceof DataAccessException persistenceFailure) {
                    throw persistenceFailure;
                }
                String code = faultCode(exception, "MANIFEST_STORE_FAILED");
                asset.put("status", "FAILED");
                asset.put("failureCode", code);
                asset.put("failureMessage", safeMessage(exception));
                ledger.update("og_export_assets", manifestId, Map.of("status", "FAILED"), asset);
                failures.add("TRACEABILITY_MANIFEST:" + code);
            }
            assets.add(asset);
        }
        attempt.put("assets", assets);
        attempt.put("completedAt", failures.isEmpty() ? projectedCompletedAt : time.now().toString());
        if (failures.isEmpty()) {
            attempt.put("status", "SUCCEEDED");
            ledger.update("og_export_attempts", attemptId, Map.of("status", "SUCCEEDED"), attempt);
            transitionOffer(offerRow(offerId), "COMPLETE", null);
            auditSystem(actor, "export-worker", offerId, "COMPLETE_EXPORT_ATTEMPT", "EXPORT_ATTEMPT", attemptId,
                "SUCCEEDED", null, Map.of("assetCount", assets.size(),
                    "manifestAssetId", Objects.requireNonNull(completedManifestId).toString(),
                    "manifestSha256", Objects.requireNonNull(completedManifestSha256)), correlationId);
        } else {
            attempt.put("status", "FAILED");
            attempt.put("failureCode", "EXPORT_PARTIAL_FAILURE");
            attempt.put("failureMessage", String.join(", ", failures));
            ledger.update("og_export_attempts", attemptId, Map.of("status", "FAILED"), attempt);
            transitionOffer(offerRow(offerId), "APPROVED", null);
            auditSystem(actor, "export-worker", offerId, "COMPLETE_EXPORT_ATTEMPT", "EXPORT_ATTEMPT", attemptId,
                "FAILED", "EXPORT_PARTIAL_FAILURE", Map.of("failures", failures), correlationId);
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failSourceAfterPersistenceError(UUID sourceId, Actor actor, UUID correlationId) {
        Map<String, Object> row = ledger.requiredRow(
            "SELECT * FROM og_source_versions WHERE id=:id FOR UPDATE", Map.of("id", sourceId),
            "SOURCE_VERSION_NOT_FOUND", "The source version does not exist.");
        if (!"PROCESSING".equals(row.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> source = ledger.payload(row);
        source.put("status", "FAILED");
        source.put("failureCode", "SOURCE_PERSISTENCE_FAILED");
        source.put("failureMessage", "Source processing could not persist its result.");
        ledger.update("og_source_versions", sourceId, Map.of("status", "FAILED"), source);
        Map<String, Object> offer = offerRowForUpdate(offerId);
        if (offer.get("active_revision_id") == null) {
            transitionOffer(offer, mandatorySourcesReady(offer) ? "READY_TO_GENERATE" : "SOURCES_PROCESSING",
                null);
        }
        auditSystem(actor, "source-intake-worker", offerId, "COMPLETE_SOURCE_PROCESSING", "SOURCE_VERSION",
            sourceId, "FAILED", "SOURCE_PERSISTENCE_FAILED", Map.of(), correlationId);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failGenerationAfterPersistenceError(UUID attemptId, Actor actor, UUID correlationId,
                                                     String previousState) {
        Map<String, Object> row = ledger.requiredRow(
            "SELECT * FROM og_generation_attempts WHERE id=:id FOR UPDATE", Map.of("id", attemptId),
            "GENERATION_ATTEMPT_NOT_FOUND", "The generation attempt does not exist.");
        if (!"RUNNING".equals(row.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> attempt = ledger.payload(row);
        restoreGenerationSnapshotProjection(row, attempt);
        attempt.put("status", "FAILED");
        attempt.put("failureCode", "GENERATION_PERSISTENCE_FAILED");
        attempt.put("failureMessage", "Generation could not persist its result.");
        attempt.put("completedAt", time.now().toString());
        ledger.update("og_generation_attempts", attemptId, Map.of("status", "FAILED"), attempt);
        transitionOffer(offerRowForUpdate(offerId), previousState, null);
        auditSystem(actor, "generation-worker", offerId, "COMPLETE_GENERATION_ATTEMPT", "GENERATION_ATTEMPT",
            attemptId, "FAILED", "GENERATION_PERSISTENCE_FAILED", Map.of(), correlationId);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failGateAfterPersistenceError(UUID attemptId, Actor actor, UUID correlationId) {
        Map<String, Object> row = ledger.requiredRow(
            "SELECT * FROM og_gate_attempts WHERE id=:id FOR UPDATE", Map.of("id", attemptId),
            "GATE_EVALUATION_NOT_FOUND", "The gate evaluation does not exist.");
        if (!"RUNNING".equals(row.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("status", "FAILED");
        attempt.put("failureCode", "GATE_PERSISTENCE_FAILED");
        attempt.put("failureMessage", "Gate evaluation could not persist its result.");
        attempt.put("completedAt", time.now().toString());
        ledger.update("og_gate_attempts", attemptId, Map.of("status", "FAILED"), attempt);
        transitionOffer(offerRowForUpdate(offerId), "GATES_PENDING", null);
        auditSystem(actor, "gate-worker", offerId, "COMPLETE_GATE_EVALUATION", "GATE_EVALUATION", attemptId,
            "FAILED", "GATE_PERSISTENCE_FAILED", Map.of(), correlationId);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failExportAfterPersistenceError(UUID attemptId, Actor actor, UUID correlationId) {
        Map<String, Object> row = ledger.requiredRow(
            "SELECT * FROM og_export_attempts WHERE id=:id FOR UPDATE", Map.of("id", attemptId),
            "EXPORT_ATTEMPT_NOT_FOUND", "The export attempt does not exist.");
        if (!"RUNNING".equals(row.get("status"))) {
            return;
        }
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("status", "FAILED");
        attempt.put("failureCode", "EXPORT_PERSISTENCE_FAILED");
        attempt.put("failureMessage", "Export could not persist its result.");
        attempt.put("completedAt", time.now().toString());
        ledger.update("og_export_attempts", attemptId, Map.of("status", "FAILED"), attempt);
        transitionOffer(offerRowForUpdate(offerId), "APPROVED", null);
        auditSystem(actor, "export-worker", offerId, "COMPLETE_EXPORT_ATTEMPT", "EXPORT_ATTEMPT", attemptId,
            "FAILED", "EXPORT_PERSISTENCE_FAILED", Map.of(), correlationId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getExportAttempt(UUID attemptId) {
        actors.current();
        return ledger.payload(ledger.requiredRow("SELECT * FROM og_export_attempts WHERE id=:id",
            Map.of("id", attemptId), "EXPORT_ATTEMPT_NOT_FOUND", "The export attempt does not exist."));
    }

    @Transactional(readOnly = true)
    public BinaryDownload downloadExportAsset(UUID assetId) {
        actors.current();
        Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_export_assets WHERE id=:id",
            Map.of("id", assetId), "EXPORT_ASSET_NOT_FOUND", "The export asset does not exist.");
        Map<String, Object> asset = ledger.payload(row);
        requireState(String.valueOf(asset.get("status")), Set.of("AVAILABLE"), "EXPORT_ASSET_NOT_AVAILABLE",
            "The export asset is not available.");
        byte[] bytes = objects.get(String.valueOf(row.get("object_key")));
        verifyChecksum(bytes, String.valueOf(asset.get("sha256")));
        return new BinaryDownload(bytes, String.valueOf(asset.get("mediaType")),
            String.valueOf(asset.get("fileName")), String.valueOf(asset.get("sha256")));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getOfferTrace(UUID offerId) {
        actors.current();
        return offerTraceInternal(offerId);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAuditEvents(UUID offerId, String entityType, UUID entityId,
                                                     UUID correlationId) {
        Actor actor = actors.current();
        if (!actor.hasRole("ADMIN") && offerId == null) {
            throw forbidden("AUDIT_SCOPE_REQUIRED", "Non-admin users must filter audit events by offer.");
        }
        StringBuilder sql = new StringBuilder("SELECT * FROM og_audit_events WHERE 1=1");
        Map<String, Object> params = new LinkedHashMap<>();
        if (offerId != null) {
            sql.append(" AND offer_id=:offerId");
            params.put("offerId", offerId);
        }
        if (entityType != null && !entityType.isBlank()) {
            sql.append(" AND entity_type=:entityType");
            params.put("entityType", entityType);
        }
        if (entityId != null) {
            sql.append(" AND entity_id=:entityId");
            params.put("entityId", entityId);
        }
        sql.append(" ORDER BY sequence_number");
        return ledger.rows(sql.toString(), params).stream().map(ledger::payload).toList();
    }

    @Transactional
    public void resetForE2e(Instant fixedInstant) {
        executionControl.reset();
        ledger.reset();
        seeder.ensure();
        objects.deletePrefix("offers/");
        if (fixedInstant == null) {
            time.reset();
        } else {
            time.fix(fixedInstant);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> persistenceDiagnostics() {
        return retrieval.diagnostics();
    }

    private void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private Map<String, Object> idempotent(Actor actor, String key, String operation, Object request,
                                            UUID correlationId, int responseStatus,
                                            Supplier<Map<String, Object>> command) {
        if (key == null || key.length() < 8 || key.length() > 200) {
            throw validation("INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must contain 8 to 200 characters.");
        }
        String requestHash = Hashes.canonicalHash(request);
        ledger.requiredRow("SELECT id FROM og_users WHERE id=:id FOR UPDATE", Map.of("id", actor.id()),
            "ACTOR_NOT_FOUND", "The authenticated actor does not exist.");
        Optional<Map<String, Object>> existing = ledger.row(
            "SELECT * FROM og_command_receipts WHERE actor_id=:actorId AND idempotency_key=:key",
            Map.of("actorId", actor.id(), "key", key));
        if (existing.isPresent()) {
            Map<String, Object> receipt = existing.get();
            if (!operation.equals(receipt.get("operation")) || !requestHash.equals(receipt.get("request_hash"))) {
                throw conflict("IDEMPOTENCY_KEY_REUSED",
                    "The idempotency key was already used for a different command or payload.");
            }
            return ledger.parseJson(String.valueOf(receipt.get("response_payload")));
        }
        Map<String, Object> result = command.get();
        ledger.insert("og_command_receipts", UUID.randomUUID(), Map.of("actor_id", actor.id(),
            "idempotency_key", key, "operation", operation, "request_hash", requestHash,
            "response_status", responseStatus, "response_payload", ledger.json(result),
            "correlation_id", correlationId), Map.of());
        return result;
    }

    private void audit(Actor actor, UUID offerId, String action, String entityType, UUID entityId,
                       String outcome, String reasonCode, Map<String, Object> evidence, UUID correlationId) {
        audits.recordUser(actor, offerId, action, entityType, entityId, outcome, reasonCode, evidence,
            correlationId);
    }

    private void auditSystem(Actor initiatingActor, String processName, UUID offerId, String action,
                             String entityType, UUID entityId, String outcome, String reasonCode,
                             Map<String, Object> evidence, UUID correlationId) {
        audits.recordSystem(initiatingActor, processName, offerId, action, entityType, entityId, outcome,
            reasonCode, evidence, correlationId);
    }

    private void requireRole(Actor actor, String role, UUID correlationId, String action) {
        if (!actor.hasRole(role)) {
            audits.recordRejected(actor, null, action, "ACTOR", actor.id(), "ROLE_REQUIRED",
                Map.of("requiredRole", role), correlationId);
            throw forbidden("ROLE_REQUIRED", "The action requires the " + role + " role.");
        }
    }

    private void requireAnyRole(Actor actor, Set<String> roles, UUID correlationId, String action) {
        if (roles.stream().noneMatch(actor::hasRole)) {
            audits.recordRejected(actor, null, action, "ACTOR", actor.id(), "ROLE_REQUIRED",
                Map.of("requiredAnyRole", roles.stream().sorted().toList()), correlationId);
            throw forbidden("ROLE_REQUIRED", "The action requires one of these roles: " + roles + ".");
        }
    }

    private Map<String, Object> streamRow(UUID id) {
        return ledger.requiredRow("SELECT * FROM og_stream_versions WHERE id=:id", Map.of("id", id),
            "STREAM_VERSION_NOT_FOUND", "The stream version does not exist.");
    }

    private Map<String, Object> offerRow(UUID id) {
        return ledger.requiredRow("SELECT * FROM og_offers WHERE id=:id", Map.of("id", id),
            "OFFER_NOT_FOUND", "The offer does not exist.");
    }

    private Map<String, Object> offerRowForUpdate(UUID id) {
        return ledger.requiredRow("SELECT * FROM og_offers WHERE id=:id FOR UPDATE", Map.of("id", id),
            "OFFER_NOT_FOUND", "The offer does not exist.");
    }

    private Map<String, Object> sourceRow(UUID id) {
        return ledger.requiredRow("SELECT * FROM og_source_versions WHERE id=:id", Map.of("id", id),
            "SOURCE_VERSION_NOT_FOUND", "The source version does not exist.");
    }

    private Map<String, Object> revisionRow(UUID id) {
        return ledger.requiredRow("SELECT * FROM og_revisions WHERE id=:id", Map.of("id", id),
            "REVISION_NOT_FOUND", "The revision does not exist.");
    }

    private Map<String, Object> streamForOffer(Map<String, Object> offerRow) {
        return ledger.payload(streamRow(ledger.uuid(offerRow, "stream_version_id")));
    }

    private Map<String, Object> offerProjection(Map<String, Object> row) {
        Map<String, Object> offer = ledger.payload(row);
        offer.put("state", String.valueOf(row.get("state")));
        offer.put("activeRevisionId", row.get("active_revision_id") == null ? null : id(row, "active_revision_id"));
        offer.put("lockVersion", ((Number) row.get("lock_version")).longValue());
        return offer;
    }

    private Map<String, Object> generationAttemptProjection(Map<String, Object> row) {
        Map<String, Object> attempt = ledger.payload(row);
        attempt.put("id", id(row, "id"));
        attempt.put("offerId", id(row, "offer_id"));
        attempt.put("baseRevisionId", nullableUuid(row.get("base_revision_id")));
        attempt.put("mode", String.valueOf(row.get("mode")));
        attempt.put("status", String.valueOf(row.get("status")));
        attempt.put("resultingRevisionId", nullableUuid(row.get("resulting_revision_id")));
        restoreGenerationSnapshotProjection(row, attempt);
        return attempt;
    }

    private void restoreGenerationSnapshotProjection(Map<String, Object> row, Map<String, Object> attempt) {
        UUID snapshotId = nullableUuidValue(row.get("retrieval_snapshot_id"));
        if (snapshotId == null) {
            return;
        }
        RetrievalLedger.Snapshot snapshot = retrieval.loadSnapshotEvidence(snapshotId);
        attempt.put("retrievalSnapshotId", snapshotId.toString());
        attempt.put("retrievalSnapshot", snapshot.payload());
        attempt.put("generationPolicyVersionId", snapshot.payload().get("generationPolicyVersionId"));
    }

    private Map<String, Object> revisionProjection(Map<String, Object> row) {
        Map<String, Object> revision = ledger.payload(row);
        UUID revisionId = ledger.uuid(row, "id");
        UUID offerId = ledger.uuid(row, "offer_id");
        Map<String, Object> offer = offerRow(offerId);
        UUID active = nullableUuidValue(offer.get("active_revision_id"));
        if (revisionId.equals(active)) {
            revision.put("status", "ACTIVE");
            return revision;
        }
        Optional<Map<String, Object>> decision = ledger.row(
            "SELECT outcome FROM og_revision_decisions WHERE candidate_revision_id=:id ORDER BY created_at DESC, id DESC",
            Map.of("id", revisionId));
        if (decision.isPresent()) {
            revision.put("status", "REJECTED".equals(decision.get().get("outcome")) ? "REJECTED" : "SUPERSEDED");
            return revision;
        }
        UUID parent = nullableUuidValue(row.get("parent_revision_id"));
        if (parent != null && !Objects.equals(parent, active)) {
            revision.put("status", "STALE");
        } else if ("ACTIVE".equals(revision.get("status"))) {
            revision.put("status", "SUPERSEDED");
        }
        return revision;
    }

    private Map<String, Object> roleAssignment(Map<String, Object> row) {
        Map<String, Object> payload = ledger.payload(row);
        if (!payload.isEmpty()) {
            return payload;
        }
        return map("id", id(row, "id"), "userId", id(row, "user_id"), "role", row.get("role"),
            "scopeType", row.get("scope_type"), "scopeId", row.get("scope_id") == null ? null : id(row, "scope_id"),
            "grantedAt", ledger.instant(row, "created_at").toString(), "grantedBy", SYSTEM_ACTOR.toString(),
            "revokedAt", row.get("revoked_at") == null ? null : ledger.instant(row, "revoked_at").toString(),
            "revokeReason", null);
    }

    private void transitionOffer(Map<String, Object> row, String state, UUID activeRevisionId) {
        UUID offerId = ledger.uuid(row, "id");
        Map<String, Object> lockedRow = offerRowForUpdate(offerId);
        Map<String, Object> offer = offerProjection(lockedRow);
        long lock = ((Number) lockedRow.get("lock_version")).longValue() + 1;
        offer.put("state", state);
        offer.put("lockVersion", lock);
        Map<String, Object> columns = map("state", state, "lock_version", lock);
        if (activeRevisionId != null) {
            offer.put("activeRevisionId", activeRevisionId.toString());
            columns.put("active_revision_id", activeRevisionId);
        }
        ledger.update("og_offers", offerId, columns, offer);
    }

    private boolean mandatorySourcesReady(Map<String, Object> offerRow) {
        Map<String, Object> stream = streamForOffer(offerRow);
        Map<String, List<String>> latestStatuses = new LinkedHashMap<>();
        currentSourceRows(ledger.uuid(offerRow, "id")).forEach(row -> latestStatuses
            .computeIfAbsent(String.valueOf(row.get("input_definition_key")), ignored -> new ArrayList<>())
            .add(String.valueOf(row.get("status"))));
        return requiredList(stream, "inputs").stream()
            .filter(input -> Boolean.TRUE.equals(input.get("required")))
            .allMatch(input -> {
                List<String> statuses = latestStatuses.get(String.valueOf(input.get("key")));
                return statuses != null && statuses.stream().anyMatch("SUCCEEDED"::equals)
                    && statuses.stream().noneMatch(status -> Set.of("PENDING", "PROCESSING").contains(status));
            });
    }

    private List<Map<String, Object>> currentSourceRows(UUID offerId) {
        return ledger.rows("SELECT * FROM (SELECT source.*, ROW_NUMBER() OVER ("
                + "PARTITION BY source_resource_id ORDER BY version_number DESC, created_at DESC, id DESC) AS rank "
                + "FROM og_source_versions source WHERE offer_id=:offerId) current_source "
                + "WHERE rank=1 ORDER BY created_at, id", Map.of("offerId", offerId));
    }

    private List<Map<String, String>> validateStreamDefinition(Map<String, Object> stream) {
        List<Map<String, String>> violations = new ArrayList<>();
        if (blank(stream.get("name"))) {
            violation(violations, "name", "A stream name is required.");
        }
        if (!uuidReference(stream.get("generationPolicyVersionId"))) {
            violation(violations, "generationPolicyVersionId", "A valid generation policy version is required.");
        }
        if (!uuidReference(stream.get("replayPackageVersionId"))) {
            violation(violations, "replayPackageVersionId", "A valid replay package version is required.");
        }

        List<Map<String, Object>> inputs = definitionItems(stream.get("inputs"), "inputs", violations);
        if (inputs.isEmpty()) {
            violation(violations, "inputs", "At least one source input is required.");
        }
        boolean requiredInput = false;
        for (int index = 0; index < inputs.size(); index++) {
            Map<String, Object> input = inputs.get(index);
            String field = "inputs[" + index + "]";
            if (blank(input.get("key"))) {
                violation(violations, field + ".key", "An input key is required.");
            }
            if (blank(input.get("name"))) {
                violation(violations, field + ".name", "An input name is required.");
            }
            if (!(input.get("acceptedMediaTypes") instanceof Collection<?> accepted) || accepted.isEmpty()) {
                violation(violations, field + ".acceptedMediaTypes", "At least one accepted media type is required.");
            }
            if (!(input.get("maxSizeBytes") instanceof Number maximum) || maximum.longValue() <= 0) {
                violation(violations, field + ".maxSizeBytes", "A positive source size limit is required.");
            }
            requiredInput |= Boolean.TRUE.equals(input.get("required"));
        }
        if (!inputs.isEmpty() && !requiredInput) {
            violation(violations, "inputs", "At least one source input must be required.");
        }

        List<Map<String, Object>> deliverables = definitionItems(stream.get("deliverables"), "deliverables",
            violations);
        if (deliverables.isEmpty()) {
            violation(violations, "deliverables", "At least one deliverable is required.");
        }
        Set<String> requiredKinds = Set.of("WEB_OFFER", "DOCX", "XLSX", "TRACEABILITY_MANIFEST");
        for (String kind : requiredKinds.stream().sorted().toList()) {
            List<Map<String, Object>> matching = deliverables.stream()
                .filter(deliverable -> kind.equals(String.valueOf(deliverable.get("kind")))).toList();
            if (matching.isEmpty()) {
                violation(violations, "deliverables." + kind,
                    "The " + kind + " deliverable is required for the first stream.");
                continue;
            }
            if (matching.size() > 1) {
                violation(violations, "deliverables." + kind, "A deliverable kind may only be defined once.");
            }
            Map<String, Object> deliverable = matching.get(0);
            if (!Boolean.TRUE.equals(deliverable.get("required"))) {
                violation(violations, "deliverables." + kind + ".required",
                    "This deliverable must be required.");
            }
            if (("DOCX".equals(kind) || "XLSX".equals(kind))
                    && !uuidReference(deliverable.get("templateVersionId"))) {
                violation(violations, "deliverables." + kind + ".templateVersionId",
                    "A valid template version is required.");
            }
        }
        for (int index = 0; index < deliverables.size(); index++) {
            if (blank(deliverables.get(index).get("key"))) {
                violation(violations, "deliverables[" + index + "].key", "A deliverable key is required.");
            }
        }

        List<Map<String, Object>> gates = definitionItems(stream.get("gates"), "gates", violations);
        if (gates.isEmpty()) {
            violation(violations, "gates", "At least one gate is required.");
        }
        boolean blockingGate = false;
        for (int index = 0; index < gates.size(); index++) {
            Map<String, Object> gate = gates.get(index);
            String field = "gates[" + index + "]";
            if (blank(gate.get("key"))) {
                violation(violations, field + ".key", "A gate key is required.");
            }
            if (blank(gate.get("name"))) {
                violation(violations, field + ".name", "A gate name is required.");
            }
            String severity = String.valueOf(gate.get("severity"));
            if (!Set.of("BLOCKING", "ADVISORY").contains(severity)) {
                violation(violations, field + ".severity", "Gate severity must be BLOCKING or ADVISORY.");
            }
            blockingGate |= "BLOCKING".equals(severity);
            if (blank(gate.get("ruleType"))) {
                violation(violations, field + ".ruleType", "A gate rule type is required.");
            }
        }
        if (!gates.isEmpty() && !blockingGate) {
            violation(violations, "gates", "At least one blocking gate is required.");
        }
        return violations;
    }

    private List<Map<String, Object>> definitionItems(Object value, String field,
                                                       List<Map<String, String>> violations) {
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        List<Map<String, Object>> result = new ArrayList<>();
        int index = 0;
        for (Object item : collection) {
            if (item instanceof Map<?, ?> map) {
                result.add(stringMap(map));
            } else {
                violation(violations, field + "[" + index + "]", "The definition entry must be an object.");
            }
            index++;
        }
        return result;
    }

    private void violation(List<Map<String, String>> violations, String field, String message) {
        violations.add(Map.of("field", field, "message", message));
    }

    private boolean blank(Object value) {
        return value == null || String.valueOf(value).isBlank() || "null".equals(String.valueOf(value));
    }

    private boolean uuidReference(Object value) {
        if (blank(value)) {
            return false;
        }
        try {
            UUID.fromString(String.valueOf(value));
            return true;
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    private void validateSource(Map<String, Object> input, String logicalName, MultipartFile file) {
        if (logicalName == null || logicalName.isBlank()) {
            throw validation("LOGICAL_NAME_REQUIRED", "A logical source name is required.");
        }
        if (file == null || file.isEmpty()) {
            throw validation("SOURCE_FILE_REQUIRED", "A non-empty source file is required.");
        }
        long maximum = ((Number) input.get("maxSizeBytes")).longValue();
        if (file.getSize() > maximum) {
            throw validation("SOURCE_TOO_LARGE", "The source exceeds the stream input size limit.");
        }
        @SuppressWarnings("unchecked")
        List<String> accepted = (List<String>) input.get("acceptedMediaTypes");
        String mediaType = Optional.ofNullable(file.getContentType()).orElse("application/octet-stream");
        if (!accepted.contains(mediaType)) {
            throw validation("SOURCE_MEDIA_TYPE_NOT_ACCEPTED", "The source media type is not accepted by this input.");
        }
    }

    private void validateFeedback(UUID baseRevisionId, List<UUID> feedbackIds) {
        for (UUID feedbackId : feedbackIds) {
            Map<String, Object> row = ledger.requiredRow("SELECT * FROM og_feedback WHERE id=:id",
                Map.of("id", feedbackId), "FEEDBACK_NOT_FOUND", "A requested feedback item does not exist.");
            if (!baseRevisionId.equals(ledger.uuid(row, "revision_id"))) {
                throw validation("FEEDBACK_REVISION_MISMATCH", "Feedback must target the selected base revision.");
            }
        }
    }

    private String replayText(Map<String, Object> offerRow, List<SourceChunk> chunks,
                              Map<String, Object> base, List<UUID> feedbackIds) {
        String sourceText = chunks.stream().map(SourceChunk::text)
            .collect(java.util.stream.Collectors.joining("\n"));
        StringBuilder result = new StringBuilder("Maintenance offer for ")
            .append(ledger.payload(offerRow).get("title")).append(". ")
            .append(sourceText.length() > 1200 ? sourceText.substring(0, 1200) : sourceText);
        if (base != null) {
            result.append(" Reviewed against revision ").append(base.get("revisionNumber")).append('.');
        }
        for (UUID feedbackId : feedbackIds) {
            Map<String, Object> feedback = ledger.payload(ledger.requiredRow("SELECT * FROM og_feedback WHERE id=:id",
                Map.of("id", feedbackId), "FEEDBACK_NOT_FOUND", "Feedback does not exist."));
            result.append(" Applied feedback: ").append(feedback.get("requestedChange"))
                .append(" Expected: ").append(feedback.get("expectedOutcome")).append('.');
        }
        return result.toString();
    }

    private String livePrompt(Map<String, Object> offerRow, List<SourceChunk> chunks,
                              Map<String, Object> base, List<UUID> feedbackIds) {
        return "Create a structured, source-grounded maintenance offer. Offer=" + ledger.payload(offerRow).get("title")
            + "; sources=" + chunks.stream().map(SourceChunk::text).toList()
            + "; base=" + (base == null ? "none" : base.get("contentHash")) + "; feedback=" + feedbackIds;
    }

    private RevisionBuild buildRevision(Map<String, Object> offerRow, Actor actor, UUID attemptId,
                                        UUID baseRevisionId, List<UUID> feedbackIds, String mode,
                                        String inputHash, String text, List<SourceChunk> chunks) {
        UUID offerId = ledger.uuid(offerRow, "id");
        UUID revisionId = UUID.randomUUID();
        int number = nextRevisionNumber(offerId);
        boolean deterministicEvidence = "REPLAY".equals(mode);
        String evidenceSeed = Hashes.canonicalHash(map("mode", mode, "inputHash", inputHash, "output", text));
        List<String> unsupportedClaims = chunks.stream().map(SourceChunk::text)
            .filter(value -> value.startsWith("UNSUPPORTED_CLAIM:"))
            .map(value -> value.substring("UNSUPPORTED_CLAIM:".length()).strip())
            .filter(value -> !value.isBlank()).toList();
        Optional<SourceChunk> supportedChunk = chunks.stream()
            .filter(chunk -> !chunk.text().startsWith("UNSUPPORTED_CLAIM:")).findFirst();
        List<Map<String, Object>> summaryCitations = supportedChunk.map(chunk -> {
            String excerpt = chunk.text().length() > 500 ? chunk.text().substring(0, 500) : chunk.text();
            return List.of(map("id", evidenceId(deterministicEvidence, evidenceSeed, "citation",
                    "executive_summary:" + chunk.sourceVersionId() + ":" + chunk.id()),
                "sourceVersionId", chunk.sourceVersionId().toString(),
                "sourceChunkId", chunk.id().toString(), "locator", chunk.locator(), "excerpt", excerpt,
                "supportType", "DIRECT", "sourceSha256", chunk.sourceSha256()));
        }).orElseGet(List::of);
        List<Map<String, Object>> contentUnits = new ArrayList<>();
        contentUnits.add(map("id", evidenceId(deterministicEvidence, evidenceSeed, "content-unit",
                "executive_summary"), "stableKey", "executive_summary",
            "unitType", "SECTION", "content", Map.of("heading", "Executive summary", "text", text),
            "supportStatus", unsupportedClaims.isEmpty()
                ? (supportedChunk.isPresent() ? "SUPPORTED" : "UNSUPPORTED") : "PARTIAL",
            "citations", summaryCitations));
        for (int index = 0; index < unsupportedClaims.size(); index++) {
            String stableKey = "unsupported_claim_" + (index + 1);
            contentUnits.add(map("id", evidenceId(deterministicEvidence, evidenceSeed, "content-unit", stableKey),
                "stableKey", stableKey,
                "unitType", "CLAIM", "content", Map.of("text", unsupportedClaims.get(index)),
                "supportStatus", "UNSUPPORTED", "citations", List.of()));
        }
        int unsupportedCount = unsupportedClaims.size() + (supportedChunk.isEmpty() ? 1 : 0);
        Map<String, Object> normalized = map("title", ledger.payload(offerRow).get("title"),
            "executiveSummary", text, "scope", List.of("Preventive maintenance", "Corrective maintenance"),
            "pricing", List.of(Map.of("item", "Maintenance service", "quantity", 1, "unitPrice", 1000,
                "total", 1000)), "feedbackIds", feedbackIds.stream().map(UUID::toString).toList(),
            "unsupportedClaims", unsupportedClaims);
        String contentHash = Hashes.canonicalHash(normalized);
        Map<String, Object> payload = map("id", revisionId.toString(), "offerId", offerId.toString(),
            "parentRevisionId", baseRevisionId == null ? null : baseRevisionId.toString(),
            "revisionNumber", number, "origin", baseRevisionId == null ? "GENERATION" : "FEEDBACK",
            "status", baseRevisionId == null ? "ACTIVE" : "CANDIDATE", "contentHash", contentHash,
            "unsupportedCount", unsupportedCount, "createdAt", time.now().toString(),
            "createdBy", actor.id().toString(), "schemaVersion", 1, "normalizedContent", normalized,
            "contentUnits", contentUnits,
            "generationAttemptId", attemptId.toString());
        return new RevisionBuild(revisionId, number, payload);
    }

    private String evidenceId(boolean deterministic, String seed, String kind, String identity) {
        return deterministic
            ? UUID.nameUUIDFromBytes(("elcathon:" + seed + ":" + kind + ":" + identity)
                .getBytes(StandardCharsets.UTF_8)).toString()
            : UUID.randomUUID().toString();
    }

    private String retrievalQuery(Map<String, Object> offerRow, Map<String, Object> base,
                                  List<UUID> feedbackIds) {
        StringBuilder query = new StringBuilder(String.valueOf(ledger.payload(offerRow).get("title")));
        if (base != null) {
            query.append("\nBase revision: ").append(base.get("contentHash"));
        }
        for (UUID feedbackId : feedbackIds) {
            Map<String, Object> feedback = ledger.payload(ledger.requiredRow("SELECT * FROM og_feedback WHERE id=:id",
                Map.of("id", feedbackId), "FEEDBACK_NOT_FOUND", "Feedback does not exist."));
            query.append("\nRequested change: ").append(feedback.get("requestedChange"))
                .append("\nExpected outcome: ").append(feedback.get("expectedOutcome"));
        }
        return query.toString();
    }

    private int nextRevisionNumber(UUID offerId) {
        return (int) ledger.count("og_revisions", "offer_id", offerId) + 1;
    }

    private boolean contentUnitExists(Map<String, Object> revision, UUID contentUnitId) {
        return requiredList(revision, "contentUnits").stream()
            .anyMatch(unit -> contentUnitId.toString().equals(unit.get("id")));
    }

    private List<Map<String, Object>> citationChanges(Map<String, Object> base, Map<String, Object> candidate) {
        String baseHash = Hashes.canonicalHash(collectCitations(base));
        String candidateHash = Hashes.canonicalHash(collectCitations(candidate));
        return baseHash.equals(candidateHash) ? List.of() : List.of(Map.of("beforeHash", baseHash,
            "afterHash", candidateHash));
    }

    private List<Map<String, Object>> gateImpactChanges(Map<String, Object> base, Map<String, Object> candidate,
                                                        Map<String, Object> stream) {
        List<Map<String, Object>> changes = new ArrayList<>();
        for (Map<String, Object> definition : requiredList(stream, "gates")) {
            Map<String, Object> baseProjection = projectedGateResult(definition, base);
            Map<String, Object> candidateProjection = projectedGateResult(definition, candidate);
            if (!baseProjection.equals(candidateProjection)) {
                changes.add(map("gateDefinitionKey", definition.get("key"), "severity",
                    definition.get("severity"), "ruleType", definition.get("ruleType"),
                    "baseOutcome", baseProjection.get("outcome"), "candidateOutcome",
                    candidateProjection.get("outcome"), "baseDetail", baseProjection.get("detail"),
                    "candidateDetail", candidateProjection.get("detail")));
            }
        }
        return changes;
    }

    private Map<String, Object> projectedGateResult(Map<String, Object> definition,
                                                     Map<String, Object> revision) {
        String severity = String.valueOf(definition.get("severity"));
        if ("BLOCKING".equals(severity)) {
            int unsupportedCount = number(revision.get("unsupportedCount"));
            return Map.of("outcome", unsupportedCount == 0 ? "PASS" : "FAIL",
                "detail", Map.of("unsupportedCount", unsupportedCount));
        }
        return Map.of("outcome", "WARNING",
            "detail", Map.of("message", "Reviewer acknowledgement is required before approval."));
    }

    private List<Map<String, Object>> collectCitations(Map<String, Object> revision) {
        List<Map<String, Object>> citations = new ArrayList<>();
        for (Map<String, Object> unit : requiredList(revision, "contentUnits")) {
            Object value = unit.get("citations");
            if (value instanceof Collection<?> collection) {
                for (Object item : collection) {
                    if (item instanceof Map<?, ?> map) {
                        citations.add(stringMap(map));
                    }
                }
            }
        }
        return citations;
    }

    private void assertActiveRevision(Map<String, Object> offerRow, UUID expected) {
        UUID active = nullableUuidValue(offerRow.get("active_revision_id"));
        if (!Objects.equals(active, expected)) {
            throw conflict("ACTIVE_REVISION_CONFLICT",
                "The active revision changed. Refresh the offer before retrying this command.");
        }
    }

    private Map<String, Object> gateAttemptProjection(Map<String, Object> attemptRow) {
        UUID attemptId = ledger.uuid(attemptRow, "id");
        List<Map<String, Object>> results = ledger.rows(
            "SELECT * FROM og_gate_results WHERE gate_attempt_id=:id ORDER BY created_at, id",
            Map.of("id", attemptId)).stream().map(row -> {
                Map<String, Object> result = ledger.payload(row);
                result.put("acknowledged", ledger.row(
                    "SELECT id FROM og_gate_acknowledgements WHERE gate_result_id=:id",
                    Map.of("id", ledger.uuid(row, "id"))).isPresent());
                return result;
            }).toList();
        Map<String, Object> attempt = ledger.payload(attemptRow);
        attempt.put("results", results);
        return attempt;
    }

    private void assertGateEligibility(UUID attemptId) {
        List<Map<String, Object>> results = ledger.rows(
            "SELECT * FROM og_gate_results WHERE gate_attempt_id=:id ORDER BY created_at, id", Map.of("id", attemptId));
        if (results.isEmpty()) {
            throw conflict("GATE_RESULTS_MISSING", "The gate evaluation has no results.");
        }
        for (Map<String, Object> row : results) {
            if ("BLOCKING".equals(row.get("severity")) && !"PASS".equals(row.get("outcome"))) {
                throw conflict("BLOCKING_GATE_FAILED", "A blocking gate has not passed.");
            }
            if ("ADVISORY".equals(row.get("severity")) && "WARNING".equals(row.get("outcome"))
                    && ledger.row("SELECT id FROM og_gate_acknowledgements WHERE gate_result_id=:id",
                        Map.of("id", ledger.uuid(row, "id"))).isEmpty()) {
                throw conflict("ADVISORY_ACKNOWLEDGEMENT_REQUIRED",
                    "Every advisory warning must be acknowledged before approval.");
            }
        }
    }

    private void assertSeparation(Actor actor, Map<String, Object> revisionRow, UUID offerId, UUID correlationId) {
        UUID author = ledger.uuid(revisionRow, "created_by");
        boolean promoted = ledger.row("SELECT id FROM og_revision_decisions WHERE candidate_revision_id=:revisionId "
            + "AND outcome='PROMOTED' AND decided_by=:actorId", Map.of("revisionId", ledger.uuid(revisionRow, "id"),
                "actorId", actor.id())).isPresent();
        if (actor.id().equals(author) || promoted) {
            audits.recordRejected(actor, offerId, "CREATE_APPROVAL_DECISION", "REVISION",
                ledger.uuid(revisionRow, "id"), "SEPARATION_OF_DUTIES", Map.of(), correlationId);
            throw forbidden("SEPARATION_OF_DUTIES",
                "An actor cannot approve a revision they authored or promoted.");
        }
    }

    private Map<String, Object> traceabilityManifest(UUID offerId, UUID revisionId, UUID approvalId,
                                                      UUID attemptId, UUID manifestAssetId,
                                                      List<Map<String, Object>> assets,
                                                      Map<String, Object> renderContract,
                                                      String completedAt) {
        Map<String, Object> trace = offerTraceInternal(offerId);
        Map<String, Object> offer = offerProjection(offerRow(offerId));
        Map<String, Object> stream = streamForOffer(offerRow(offerId));
        Map<String, Object> revision = revisionProjection(revisionRow(revisionId));
        Map<String, Object> approval = ledger.payload(ledger.requiredRow(
            "SELECT * FROM og_approval_decisions WHERE id=:id", Map.of("id", approvalId),
            "APPROVAL_NOT_FOUND", "The approval decision does not exist."));
        Map<String, Object> persistedExportAttempt = ledger.payload(ledger.requiredRow(
            "SELECT * FROM og_export_attempts WHERE id=:id", Map.of("id", attemptId),
            "EXPORT_ATTEMPT_NOT_FOUND", "The export attempt does not exist."));
        List<Map<String, Object>> revisionHistory = requiredList(trace, "revisions");
        List<Map<String, Object>> citationHistory = revisionHistory.stream()
            .map(item -> map("revisionId", item.get("id"), "citations", collectCitations(item))).toList();
        List<Map<String, Object>> renderedAssets = new ArrayList<>();
        Map<String, Object> assetChecksums = new LinkedHashMap<>();
        for (Map<String, Object> asset : assets) {
            renderedAssets.add(new LinkedHashMap<>(asset));
            assetChecksums.put(String.valueOf(asset.get("kind")), asset.get("sha256"));
        }
        Map<String, Object> manifestAsset = map("id", manifestAssetId.toString(),
            "kind", "TRACEABILITY_MANIFEST", "status", "AVAILABLE",
            "fileName", "traceability-manifest.json", "mediaType", "application/json",
            "sizeBytes", null, "sha256", null, "rendererVersion", "spring-manifest-2",
            "templateVersionId", null, "failureCode", null, "failureMessage", null,
            "sha256Authority", "ExportAsset.sha256");
        Map<String, Object> projectedExportAttempt = new LinkedHashMap<>(persistedExportAttempt);
        List<Map<String, Object>> projectedAttemptAssets = new ArrayList<>(renderedAssets);
        projectedAttemptAssets.add(manifestAsset);
        projectedExportAttempt.put("status", "SUCCEEDED");
        projectedExportAttempt.put("completedAt", completedAt);
        projectedExportAttempt.put("assets", projectedAttemptAssets);
        List<Map<String, Object>> projectedExportHistory = requiredList(trace, "exportAttempts").stream()
            .map(item -> attemptId.toString().equals(item.get("id")) ? projectedExportAttempt : item).toList();
        List<Map<String, Object>> auditEvents = ledger.rows(
            "SELECT * FROM og_audit_events WHERE offer_id=:offerId ORDER BY sequence_number",
            Map.of("offerId", offerId)).stream().map(ledger::payload).toList();
        String includedThroughEventHash = auditEvents.isEmpty() ? null
            : String.valueOf(auditEvents.get(auditEvents.size() - 1).get("eventHash"));

        return map("schemaVersion", 2,
            "offerId", offerId.toString(), "streamVersionId", stream.get("id"),
            "revisionId", revisionId.toString(), "approvalDecisionId", approvalId.toString(),
            "exportAttemptId", attemptId.toString(),
            "offer", offer, "streamVersion", stream, "exportedRevision", revision,
            "revisionHistory", revisionHistory,
            "sources", trace.get("sourceVersions"),
            "generationAttempts", trace.get("generationAttempts"),
            "citations", collectCitations(revision), "citationHistory", citationHistory,
            "feedback", trace.get("feedback"), "revisionDecisions", trace.get("revisionDecisions"),
            "gateEvaluations", trace.get("gateEvaluations"),
            "approval", approval, "approvalDecisions", trace.get("approvalDecisions"),
            "exportAttempt", projectedExportAttempt, "exportAttempts", projectedExportHistory,
            "renderContract", renderContract, "assets", renderedAssets,
            "manifestAsset", manifestAsset,
            "auditEvents", auditEvents,
            "auditCoverage", map("includedThroughEventHash", includedThroughEventHash,
                "completionEvent", Map.of("action", "COMPLETE_EXPORT_ATTEMPT",
                    "recordedAfterManifest", true,
                    "reason", "The completion event records the externally stored manifest checksum.")),
            "integrity", map("streamDefinitionSha256", stream.get("definitionHash"),
                "revisionContentSha256", revision.get("contentHash"),
                "renderPayloadSha256", projectedExportAttempt.get("renderPayloadHash"),
                "assetSha256", assetChecksums));
    }

    private Map<String, Object> resolvedRenderBase(Map<String, Object> offerRow, Map<String, Object> stream,
                                                    Map<String, Object> revision, Map<String, Object> approval) {
        Map<String, Object> offer = offerProjection(offerRow);
        return map("contractVersion", "1.0", "offer", Map.of("id", offer.get("id"),
                "reference", offer.get("reference"), "title", offer.get("title")),
            "streamVersion", Map.of("id", stream.get("id"), "key", stream.get("streamKey"),
                "version", stream.get("versionNumber"), "definitionSha256", stream.get("definitionHash")),
            "revision", Map.of("id", revision.get("id"), "number", revision.get("revisionNumber"),
                "contentSha256", revision.get("contentHash")),
            "approval", Map.of("id", approval.get("id"), "decidedAt", approval.get("decidedAt"),
                "decidedBy", approval.get("decidedBy")),
            "template", Map.of("key", "light_maintenance_response", "version", 1,
                "contentSha256", LedgerSeeder.DEFINITION_HASH, "options", Map.of()),
            "contentUnits", renderContentUnits(revision), "gateSummary", latestGateSummary(ledger.uuid(offerRow, "id")),
            "traceSummary", Map.of("sourceVersionCount", ledger.count("og_source_versions", "offer_id",
                ledger.uuid(offerRow, "id"))));
    }

    private List<Map<String, Object>> renderContentUnits(Map<String, Object> revision) {
        List<Map<String, Object>> result = new ArrayList<>();
        int order = 0;
        for (Map<String, Object> unit : requiredList(revision, "contentUnits")) {
            List<Map<String, Object>> citations = collectUnitCitations(unit).stream().map(citation -> map(
                "sourceVersionId", citation.get("sourceVersionId"), "sourceSha256", citation.get("sourceSha256"),
                "locator", citation.get("locator"), "excerpt", citation.get("excerpt"))).toList();
            result.add(map("stableKey", unit.get("stableKey"), "type", unit.get("unitType"),
                "displayOrder", order++, "content", unit.get("content"), "supportStatus", unit.get("supportStatus"),
                "citations", citations));
        }
        return result;
    }

    private List<Map<String, Object>> collectUnitCitations(Map<String, Object> unit) {
        Object value = unit.get("citations");
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        return collection.stream().filter(Map.class::isInstance).map(Map.class::cast).map(this::stringMap).toList();
    }

    private List<Map<String, Object>> latestGateSummary(UUID offerId) {
        Optional<Map<String, Object>> attempt = ledger.row(
            "SELECT id FROM og_gate_attempts WHERE offer_id=:offerId AND status='SUCCEEDED' ORDER BY created_at DESC, id DESC",
            Map.of("offerId", offerId));
        if (attempt.isEmpty()) {
            return List.of();
        }
        UUID attemptId = ledger.uuid(attempt.get(), "id");
        return ledger.rows("SELECT * FROM og_gate_results WHERE gate_attempt_id=:id ORDER BY created_at, id",
            Map.of("id", attemptId)).stream().map(row -> {
                Map<String, Object> result = ledger.payload(row);
                return map("key", result.get("gateDefinitionKey"), "severity", result.get("severity"),
                    "outcome", result.get("outcome"), "resultSha256", result.get("resultHash"));
            }).toList();
    }

    private Map<String, Object> offerTraceInternal(UUID offerId) {
        Map<String, Object> offerRow = offerRow(offerId);
        UUID activeRevisionId = nullableUuidValue(offerRow.get("active_revision_id"));
        List<Map<String, Object>> exportAttempts = ledger.rows(
            "SELECT * FROM og_export_attempts WHERE offer_id=:id ORDER BY created_at, id",
            Map.of("id", offerId)).stream().map(ledger::payload).toList();
        return map("offerId", offerId.toString(), "activeRevisionId",
            activeRevisionId == null ? null : activeRevisionId.toString(),
            "currentExportAttempt", currentSuccessfulExport(activeRevisionId, exportAttempts),
            "streamVersion", streamForOffer(offerRow),
            "sourceVersions", ledger.rows("SELECT * FROM og_source_versions WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(ledger::payload).toList(),
            "generationAttempts", ledger.rows(
                "SELECT * FROM og_generation_attempts WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(this::generationAttemptProjection).toList(),
            "revisions", ledger.rows("SELECT * FROM og_revisions WHERE offer_id=:id ORDER BY revision_number, id",
                Map.of("id", offerId)).stream().map(this::revisionProjection).toList(),
            "feedback", ledger.rows("SELECT * FROM og_feedback WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(ledger::payload).toList(),
            "revisionDecisions", ledger.rows(
                "SELECT * FROM og_revision_decisions WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(ledger::payload).toList(),
            "gateEvaluations", ledger.rows("SELECT * FROM og_gate_attempts WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(this::gateAttemptProjection).toList(),
            "approvalDecisions", ledger.rows(
                "SELECT * FROM og_approval_decisions WHERE offer_id=:id ORDER BY created_at, id",
                Map.of("id", offerId)).stream().map(ledger::payload).toList(),
            "exportAttempts", exportAttempts);
    }

    private Map<String, Object> currentSuccessfulExport(UUID activeRevisionId,
                                                         List<Map<String, Object>> exportAttempts) {
        if (activeRevisionId == null) {
            return null;
        }
        Set<String> requiredKinds = Set.of("DOCX", "XLSX", "TRACEABILITY_MANIFEST");
        for (int index = exportAttempts.size() - 1; index >= 0; index--) {
            Map<String, Object> attempt = exportAttempts.get(index);
            if (!activeRevisionId.toString().equals(String.valueOf(attempt.get("revisionId")))
                    || !"SUCCEEDED".equals(attempt.get("status"))) {
                continue;
            }
            Set<String> availableKinds = new LinkedHashSet<>();
            for (Map<String, Object> asset : requiredList(attempt, "assets")) {
                if ("AVAILABLE".equals(asset.get("status")) && !blank(asset.get("sha256"))) {
                    availableKinds.add(String.valueOf(asset.get("kind")));
                }
            }
            if (availableKinds.containsAll(requiredKinds)) {
                return attempt;
            }
        }
        return null;
    }

    private Map<String, Object> findDefinition(List<Map<String, Object>> definitions, String key,
                                                String code, String detail) {
        return definitions.stream().filter(definition -> key.equals(definition.get("key"))).findFirst()
            .orElseThrow(() -> new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, detail));
    }

    private String requiredText(Map<String, Object> values, String field) {
        Object value = values.get(field);
        if (!(value instanceof String text) || text.isBlank()) {
            throw validation("FIELD_REQUIRED", field + " is required.");
        }
        return text;
    }

    private String requiredEnum(Map<String, Object> values, String field, Set<String> allowed) {
        String value = requiredText(values, field);
        if (!allowed.contains(value)) {
            throw validation("INVALID_ENUM_VALUE", field + " must be one of " + allowed + ".");
        }
        return value;
    }

    private List<Map<String, Object>> requiredList(Map<String, Object> values, String field) {
        Object value = values.get(field);
        if (!(value instanceof Collection<?> collection)) {
            throw validation("FIELD_REQUIRED", field + " must be an array.");
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (Object item : collection) {
            if (!(item instanceof Map<?, ?> map)) {
                throw validation("INVALID_ARRAY_ITEM", field + " must contain objects.");
            }
            result.add(stringMap(map));
        }
        return result;
    }

    private Map<String, Object> stringMap(Map<?, ?> value) {
        Map<String, Object> result = new LinkedHashMap<>();
        value.forEach((key, item) -> result.put(String.valueOf(key), item));
        return result;
    }

    private UUID uuid(Object value, String field) {
        UUID result = nullableUuidValue(value);
        if (result == null) {
            throw validation("INVALID_UUID", field + " must be a UUID.");
        }
        return result;
    }

    private String nullableUuid(Object value) {
        UUID id = nullableUuidValue(value);
        return id == null ? null : id.toString();
    }

    private UUID nullableUuidValue(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof UUID id) {
            return id;
        }
        String text = String.valueOf(value);
        if (text.isBlank() || "null".equals(text)) {
            return null;
        }
        try {
            return UUID.fromString(text);
        } catch (IllegalArgumentException exception) {
            throw validation("INVALID_UUID", "A supplied identifier is not a valid UUID.");
        }
    }

    private List<UUID> uuidList(Object value) {
        if (value == null) {
            return List.of();
        }
        if (!(value instanceof Collection<?> collection)) {
            throw validation("INVALID_UUID_LIST", "feedbackIds must be an array of UUIDs.");
        }
        return collection.stream().map(item -> uuid(item, "feedbackIds")).toList();
    }

    private String id(Map<String, Object> row, String column) {
        return ledger.uuid(row, column).toString();
    }

    private int number(Object value) {
        return value instanceof Number number ? number.intValue() : Integer.parseInt(String.valueOf(value));
    }

    private void requireState(String actual, Set<String> allowed, String code, String detail) {
        if (!allowed.contains(actual)) {
            throw conflict(code, detail);
        }
    }

    private void verifyChecksum(byte[] bytes, String expected) {
        if (!Hashes.sha256(bytes).equals(expected)) {
            throw conflict("CHECKSUM_MISMATCH", "Stored bytes no longer match their recorded integrity identifier.");
        }
    }

    private String sanitize(String fileName) {
        return fileName.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private String faultCode(Exception exception, String defaultCode) {
        if (exception instanceof ExecutionControl.ControlledFaultException controlled) {
            return controlled.code();
        }
        if (exception instanceof ExecutionFailure failure) {
            return failure.code();
        }
        if (exception instanceof LiveGenerationException failure) {
            return failure.code();
        }
        if (exception instanceof RetrievalLedger.RetrievalIntegrityException) {
            return "RETRIEVAL_INTEGRITY_FAILED";
        }
        return defaultCode;
    }

    private String safeMessage(Exception exception) {
        String message = exception.getMessage();
        return message == null || message.isBlank() ? exception.getClass().getSimpleName() : message;
    }

    private void requireRetrievalIntegrity(boolean valid, String field) {
        if (!valid) {
            throw new RetrievalLedger.RetrievalIntegrityException(
                "Retrieval snapshot integrity check failed: " + field);
        }
    }

    private ApiProblemException validation(String code, String detail) {
        return new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, detail);
    }

    private ApiProblemException conflict(String code, String detail) {
        return new ApiProblemException(HttpStatus.CONFLICT, code, detail);
    }

    private ApiProblemException forbidden(String code, String detail) {
        return new ApiProblemException(HttpStatus.FORBIDDEN, code, detail);
    }

    private Object valueOrEmpty(Object value) {
        return value == null ? "" : value;
    }

    private Map<String, Object> map(Object... entries) {
        if (entries.length % 2 != 0) {
            throw new IllegalArgumentException("Map entries must be key/value pairs");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < entries.length; index += 2) {
            result.put(String.valueOf(entries[index]), entries[index + 1]);
        }
        return result;
    }

    public record BinaryDownload(byte[] bytes, String mediaType, String fileName, String sha256) {
        public BinaryDownload {
            bytes = bytes.clone();
        }

        @Override
        public byte[] bytes() {
            return bytes.clone();
        }
    }

    private record RevisionBuild(UUID id, int number, Map<String, Object> payload) {
    }

    private record SourceChunk(UUID id, UUID sourceVersionId, String sourceSha256, String text,
                               Map<String, Object> locator) {
    }

    private static final class ExecutionFailure extends RuntimeException {
        private final String code;

        private ExecutionFailure(String code, String message) {
            super(message);
            this.code = code;
        }

        String code() {
            return code;
        }
    }
}
