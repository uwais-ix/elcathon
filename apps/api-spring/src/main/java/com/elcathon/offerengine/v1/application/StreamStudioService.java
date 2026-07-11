package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.common.Hashes;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.identity.Actor;
import com.elcathon.offerengine.v1.identity.ActorService;
import com.elcathon.offerengine.v1.integration.LiveGenerationClient;
import com.elcathon.offerengine.v1.integration.LiveGenerationException;
import com.elcathon.offerengine.v1.integration.ObjectStore;
import com.elcathon.offerengine.v1.integration.OfficeTemplateAnalyzer;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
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
public class StreamStudioService {
    private static final long MAX_TEMPLATE_SIZE = 25L * 1024 * 1024;
    private final LedgerRepository ledger;
    private final ActorService actors;
    private final AuditService audits;
    private final ObjectStore objects;
    private final OfficeTemplateAnalyzer analyzer;
    private final AiRuntimeCatalog runtimes;
    private final LiveGenerationClient liveClient;
    private final StreamConfigurationAssistant assistant;
    private final TimeSource time;
    private final StreamStudioWorker worker;

    public StreamStudioService(LedgerRepository ledger, ActorService actors, AuditService audits,
                               ObjectStore objects, OfficeTemplateAnalyzer analyzer, AiRuntimeCatalog runtimes,
                               LiveGenerationClient liveClient, StreamConfigurationAssistant assistant,
                               TimeSource time, StreamStudioWorker worker) {
        this.ledger = ledger;
        this.actors = actors;
        this.audits = audits;
        this.objects = objects;
        this.analyzer = analyzer;
        this.runtimes = runtimes;
        this.liveClient = liveClient;
        this.assistant = assistant;
        this.time = time;
        this.worker = worker;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAiRuntimeOptions(UUID correlationId) {
        requireAdmin(actors.current(), correlationId, "LIST_AI_RUNTIME_OPTIONS");
        return runtimes.options();
    }

    @Transactional
    public Map<String, Object> duplicateStreamVersion(UUID sourceVersionId, String key,
                                                       Map<String, Object> request, UUID correlationId) {
        Actor actor = actors.current();
        requireAdmin(actor, correlationId, "DUPLICATE_STREAM_VERSION");
        Map<String, Object> fingerprint = map("sourceVersionId", sourceVersionId.toString(), "request", request);
        return idempotent(actor, key, "duplicateStreamVersion", fingerprint, correlationId, 201, () -> {
            Map<String, Object> sourceRow = streamRow(sourceVersionId, false);
            requireState(sourceRow, "PUBLISHED", "DUPLICATE_SOURCE_NOT_PUBLISHED",
                "Only a published stream version can be duplicated.");
            String streamKey = requiredText(request, "streamKey");
            if (!streamKey.matches("^[a-z0-9][a-z0-9_-]{1,99}$")) {
                throw invalid("INVALID_STREAM_KEY", "Stream key must be lowercase and URL-safe.");
            }
            if (ledger.row("SELECT id FROM og_stream_versions WHERE stream_key=:key",
                    Map.of("key", streamKey)).isPresent()) {
                throw conflict("STREAM_ALREADY_EXISTS", "A stream with this key already exists.");
            }
            UUID id = UUID.randomUUID();
            Map<String, Object> payload = new LinkedHashMap<>(ledger.payload(sourceRow));
            boolean sourceWasStudio = Integer.valueOf(2).equals(payload.get("schemaVersion"));
            payload.put("id", id.toString());
            payload.put("streamKey", streamKey);
            payload.put("name", requiredText(request, "name"));
            payload.put("description", request.get("description"));
            payload.put("versionNumber", 1);
            payload.put("predecessorId", null);
            payload.put("copiedFromVersionId", sourceVersionId.toString());
            payload.put("draftRevision", 0L);
            payload.put("schemaVersion", 2);
            payload.putIfAbsent("canonicalFields", List.of(map("key", "executive_summary",
                "label", "Executive summary", "dataType", "TEXT", "required", true,
                "sourcePolicy", "SOURCE_REQUIRED")));
            payload.putIfAbsent("templates", List.of());
            payload.putIfAbsent("templateBindings", List.of());
            payload.putIfAbsent("calculations", List.of());
            payload.putIfAbsent("webView", defaultWebView());
            payload.putIfAbsent("generationRuntime", runtimes.resolve(null));
            if (!sourceWasStudio) {
                payload.put("deliverables", defaultDeliverables(null, null));
            }
            payload.put("status", "DRAFT");
            payload.put("definitionHash", null);
            payload.put("publishedAt", null);
            payload.put("retiredAt", null);
            ledger.insert("og_stream_versions", id, columns("stream_key", streamKey, "version_number", 1,
                "status", "DRAFT", "draft_revision", 0L, "copied_from_version_id", sourceVersionId), payload);
            for (Map<String, Object> ref : ledger.rows(
                    "SELECT * FROM og_stream_version_template_refs WHERE stream_version_id=:id ORDER BY created_at,id",
                    Map.of("id", sourceVersionId))) {
                UUID templateId = ledger.uuid(ref, "template_version_id");
                ledger.insert("og_stream_version_template_refs", UUID.randomUUID(), Map.of(
                    "stream_version_id", id, "template_version_id", templateId, "purpose", ref.get("purpose")),
                    map("streamVersionId", id.toString(), "templateVersionId", templateId.toString(),
                        "purpose", ref.get("purpose"), "copiedFromVersionId", sourceVersionId.toString()));
            }
            audit(actor, "DUPLICATE_STREAM_VERSION", "STREAM_VERSION", id,
                Map.of("sourceVersionId", sourceVersionId.toString()), correlationId);
            return payload;
        });
    }

    @Transactional
    public Map<String, Object> uploadTemplate(UUID streamVersionId, String key, String templateKey, String name,
                                               String purpose, long expectedDraftRevision, MultipartFile file,
                                               UUID correlationId) {
        Actor actor = actors.current();
        requireAdmin(actor, correlationId, "UPLOAD_STREAM_TEMPLATE");
        if (file == null || file.isEmpty() || file.getSize() > MAX_TEMPLATE_SIZE) {
            throw invalid("TEMPLATE_FILE_INVALID", "Choose a non-empty DOCX or XLSX file up to 25 MB.");
        }
        String normalizedPurpose = enumValue(purpose, Set.of("INPUT", "OUTPUT", "REFERENCE"), "purpose");
        if (templateKey == null || !templateKey.matches("^[a-z0-9][a-z0-9_-]{1,99}$")) {
            throw invalid("INVALID_TEMPLATE_KEY", "Template key must be lowercase and URL-safe.");
        }
        String mediaType = file.getContentType() == null ? "" : file.getContentType();
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (Exception exception) {
            throw invalid("TEMPLATE_READ_FAILED", "The uploaded template could not be read.");
        }
        Map<String, Object> fingerprint = map("streamVersionId", streamVersionId.toString(),
            "templateKey", templateKey, "name", name, "purpose", normalizedPurpose,
            "expectedDraftRevision", expectedDraftRevision, "sha256", Hashes.sha256(bytes));
        return idempotent(actor, key, "uploadStreamTemplate", fingerprint, correlationId, 201, () -> {
            Map<String, Object> streamRow = streamRow(streamVersionId, true);
            requireDraftRevision(streamRow, expectedDraftRevision);
            String requiredName = requiredValue(name, "name");
            String checksum = Hashes.sha256(bytes);
            OfficeTemplateAnalyzer.Analysis analysis;
            try {
                analysis = analyzer.analyze(bytes, file.getOriginalFilename(), mediaType);
            } catch (OfficeTemplateAnalyzer.UnsafeTemplateException exception) {
                UUID failureId = UUID.randomUUID();
                audits.recordRejected(actor, null, "ANALYZE_STREAM_TEMPLATE", "TEMPLATE_VERSION", failureId,
                    "UNSAFE_TEMPLATE", map("streamVersionId", streamVersionId.toString(),
                        "sha256", checksum, "mediaType", mediaType,
                        "analyzerVersion", OfficeTemplateAnalyzer.VERSION,
                        "failureMessage", exception.getMessage()), correlationId);
                throw invalid("UNSAFE_TEMPLATE", exception.getMessage());
            }
            UUID templateId = UUID.randomUUID();
            String objectKey = "stream-studio/templates/" + templateId + "/" + safeFileName(file.getOriginalFilename(),
                analysis.kind().toLowerCase() + "." + analysis.kind().toLowerCase());
            Map<String, Object> analysisMap = analysis.asMap();
            String analysisHash = Hashes.canonicalHash(analysisMap);
            Map<String, Object> template = map("id", templateId.toString(), "streamVersionId",
                streamVersionId.toString(), "templateKey", templateKey, "name", requiredName,
                "purpose", normalizedPurpose, "kind", analysis.kind(),
                "status", analysis.warnings().isEmpty() ? "READY" : "NEEDS_ATTENTION",
                "fileName", file.getOriginalFilename(), "mediaType", mediaType, "sizeBytes", bytes.length,
                "sha256", checksum, "analysisHash", analysisHash, "analysis", analysisMap,
                "analyzerVersion", OfficeTemplateAnalyzer.VERSION, "regions", analysis.regions(),
                "warnings", analysis.warnings(), "failureCode", null, "failureMessage", null,
                "createdBy", actor.id().toString(), "createdAt", time.now().toString());
            objects.put(objectKey, bytes, mediaType);
            if (!checksum.equals(Hashes.sha256(objects.get(objectKey)))) {
                objects.deletePrefix("stream-studio/templates/" + templateId + "/");
                throw new IllegalStateException("Stored template checksum mismatch");
            }
            try {
                ledger.insert("og_template_versions", templateId, columns(
                    "stream_version_id", streamVersionId, "template_key", templateKey, "name", requiredName,
                    "purpose", normalizedPurpose, "kind", analysis.kind(), "status", template.get("status"),
                    "object_key", objectKey, "media_type", mediaType, "size_bytes", bytes.length,
                    "sha256", checksum, "analysis_hash", analysisHash,
                    "analyzer_version", OfficeTemplateAnalyzer.VERSION, "created_by", actor.id()), template);
                ledger.insert("og_stream_version_template_refs", UUID.randomUUID(), Map.of(
                    "stream_version_id", streamVersionId, "template_version_id", templateId,
                    "purpose", normalizedPurpose), map("streamVersionId", streamVersionId.toString(),
                        "templateVersionId", templateId.toString(), "purpose", normalizedPurpose));
                incrementDraftWithTemplate(streamRow, templateProjection(template));
            } catch (RuntimeException exception) {
                objects.deletePrefix("stream-studio/templates/" + templateId + "/");
                throw exception;
            }
            audit(actor, "UPLOAD_STREAM_TEMPLATE", "TEMPLATE_VERSION", templateId,
                Map.of("streamVersionId", streamVersionId.toString(), "sha256", checksum), correlationId);
            return templateProjection(template);
        });
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listProposals(UUID streamVersionId, UUID correlationId) {
        requireAdmin(actors.current(), correlationId, "LIST_STREAM_CONFIGURATION_PROPOSALS");
        streamRow(streamVersionId, false);
        return ledger.rows("SELECT * FROM og_stream_configuration_proposals "
                + "WHERE stream_version_id=:id ORDER BY created_at,id", Map.of("id", streamVersionId))
            .stream().map(this::proposalProjection).toList();
    }

    @Transactional
    public Map<String, Object> createProposal(UUID streamVersionId, String key, Map<String, Object> request,
                                               UUID correlationId) {
        Actor actor = actors.current();
        requireAdmin(actor, correlationId, "CREATE_STREAM_CONFIGURATION_PROPOSAL");
        Map<String, Object> fingerprint = map("streamVersionId", streamVersionId.toString(), "request", request);
        return idempotent(actor, key, "createStreamConfigurationProposal", fingerprint, correlationId, 202, () -> {
            Map<String, Object> streamRow = streamRow(streamVersionId, true);
            requireState(streamRow, "DRAFT", "STREAM_NOT_DRAFT", "Configuration proposals require a draft.");
            long expected = requiredLong(request, "expectedDraftRevision");
            requireDraftRevision(streamRow, expected);
            String mode = enumValue(request.get("mode"), Set.of("LIVE", "REPLAY"), "mode");
            String brief = requiredText(request, "brief");
            Map<String, Object> runtime = runtimes.resolve(request.get("runtime"));
            List<UUID> templateIds = uuidList(request.get("selectedTemplateVersionIds"));
            if (templateIds.isEmpty()) {
                templateIds = ledger.rows("SELECT template_version_id FROM og_stream_version_template_refs "
                        + "WHERE stream_version_id=:id ORDER BY created_at,id", Map.of("id", streamVersionId))
                    .stream().map(row -> ledger.uuid(row, "template_version_id")).toList();
            }
            List<Map<String, Object>> templates = new ArrayList<>();
            for (UUID templateId : templateIds) {
                templates.add(templateForStream(streamVersionId, templateId));
            }
            Map<String, Object> stream = streamProjection(streamRow);
            String baseStreamHash = Hashes.canonicalHash(stream);
            Map<String, Object> evidence = map("streamDefinitionHash", baseStreamHash,
                "baseDraftRevision", expected, "mode", mode, "brief", brief,
                "runtimeHash", runtime.get("configurationHash"), "templates", templates.stream().map(template ->
                    Map.of("id", template.get("id"), "sha256", template.get("sha256"),
                        "analysisHash", template.get("analysisHash"))).toList());
            String inputHash = Hashes.canonicalHash(evidence);
            UUID proposalId = UUID.randomUUID();
            Map<String, Object> proposal = map("id", proposalId.toString(), "streamVersionId",
                streamVersionId.toString(), "baseDraftRevision", expected, "mode", mode, "brief", brief,
                "status", "PENDING", "runtime", runtime, "runtimeHash", runtime.get("configurationHash"),
                "baseStreamSnapshot", stream, "baseStreamHash", baseStreamHash,
                "selectedTemplateVersionIds", templateIds.stream().map(UUID::toString).toList(),
                "inputHash", inputHash, "outputHash", null, "proposal", null, "warnings", List.of(),
                "promptVersion", "stream-configuration-prompt-v1",
                "generatorVersion", "stream-configuration-generator-v1",
                "provider", null, "model", null, "promptTokens", null, "completionTokens", null,
                "failureCode", null, "failureMessage", null, "initiatedBy", actor.id().toString(),
                "createdAt", time.now().toString(), "completedAt", null);
            ledger.insert("og_stream_configuration_proposals", proposalId, columns(
                "stream_version_id", streamVersionId, "base_draft_revision", expected, "mode", mode,
                "status", "PENDING", "runtime_hash", runtime.get("configurationHash"), "input_hash", inputHash,
                "created_by", actor.id()), proposal);
            for (int ordinal = 0; ordinal < templates.size(); ordinal++) {
                Map<String, Object> template = templates.get(ordinal);
                UUID templateId = UUID.fromString(String.valueOf(template.get("id")));
                ledger.insert("og_stream_configuration_proposal_inputs", UUID.randomUUID(), columns(
                    "proposal_id", proposalId, "template_version_id", templateId, "ordinal", ordinal,
                    "template_sha256", template.get("sha256")), map("proposalId", proposalId.toString(),
                        "templateVersionId", templateId.toString(), "ordinal", ordinal,
                        "templateSha256", template.get("sha256")));
            }
            audit(actor, "CREATE_STREAM_CONFIGURATION_PROPOSAL", "STREAM_CONFIGURATION_PROPOSAL", proposalId,
                Map.of("mode", mode, "inputHash", inputHash), correlationId);
            afterCommit(() -> worker.design(proposalId, actor, correlationId));
            return proposalProjection(proposalRow(proposalId, false));
        });
    }

    @Transactional
    public boolean markProposalRunning(UUID proposalId) {
        Map<String, Object> row = proposalRow(proposalId, true);
        if (!"PENDING".equals(row.get("status"))) {
            return false;
        }
        Map<String, Object> proposal = ledger.payload(row);
        proposal.put("status", "RUNNING");
        ledger.update("og_stream_configuration_proposals", proposalId, Map.of("status", "RUNNING"), proposal);
        return true;
    }

    @Transactional
    public void completeProposal(UUID proposalId, Actor actor, UUID correlationId) {
        Map<String, Object> row = proposalRow(proposalId, false);
        if (!"RUNNING".equals(row.get("status"))) {
            return;
        }
        Map<String, Object> proposal = ledger.payload(row);
        UUID streamVersionId = ledger.uuid(row, "stream_version_id");
        try {
            Map<String, Object> stream = castMap(proposal.get("baseStreamSnapshot"));
            if (stream.isEmpty() || !String.valueOf(proposal.get("baseStreamHash"))
                    .equals(Hashes.canonicalHash(stream))) {
                throw new IllegalArgumentException("The persisted proposal input snapshot failed verification.");
            }
            Map<String, Object> runtime = runtimes.pinned(proposal.get("runtime"));
            String runtimeHash = String.valueOf(runtime.get("configurationHash"));
            if (!runtimeHash.equals(String.valueOf(row.get("runtime_hash")))
                    || !runtimeHash.equals(String.valueOf(proposal.get("runtimeHash")))) {
                throw new IllegalArgumentException("The persisted proposal runtime failed verification.");
            }
            List<Map<String, Object>> templates = proposalTemplates(proposalId);
            Map<String, Object> inputEvidence = map("streamDefinitionHash", proposal.get("baseStreamHash"),
                "baseDraftRevision", ((Number) row.get("base_draft_revision")).longValue(),
                "mode", row.get("mode"), "brief", proposal.get("brief"), "runtimeHash", runtimeHash,
                "templates", templates.stream().map(template -> Map.of("id", template.get("id"),
                    "sha256", template.get("sha256"), "analysisHash", template.get("analysisHash"))).toList());
            String verifiedInputHash = Hashes.canonicalHash(inputEvidence);
            if (!verifiedInputHash.equals(String.valueOf(row.get("input_hash")))
                    || !verifiedInputHash.equals(String.valueOf(proposal.get("inputHash")))) {
                throw new IllegalArgumentException("The persisted proposal inputs failed verification.");
            }
            Map<String, Object> generated;
            if ("REPLAY".equals(row.get("mode"))) {
                generated = assistant.replayProposal(stream, templates, runtime);
                proposal.put("provider", "replay");
                proposal.put("model", "stream-studio-replay-v1");
                proposal.put("promptTokens", 0L);
                proposal.put("completionTokens", 0L);
            } else {
                LiveGenerationClient.LiveResult result = liveClient.generate(
                    assistant.liveProposalPrompt(stream, templates, proposal), runtime);
                generated = assistant.parseLiveProposal(result.content());
                if (!String.valueOf(runtime.get("provider")).equals(result.provider())
                        || !String.valueOf(runtime.get("model")).equals(result.model())) {
                    throw LiveGenerationException.invalidOutput();
                }
                proposal.put("provider", result.provider());
                proposal.put("model", result.model());
                proposal.put("promptTokens", result.promptTokens());
                proposal.put("completionTokens", result.completionTokens());
            }
            generated = assistant.validateProposalConfiguration(generated, stream, templates, runtime);
            String outputHash = Hashes.canonicalHash(generated);
            proposal.put("status", "READY_FOR_REVIEW");
            proposal.put("proposal", generated);
            proposal.put("warnings", generated.getOrDefault("warnings", List.of()));
            proposal.put("outputHash", outputHash);
            proposal.put("completedAt", time.now().toString());
            ledger.update("og_stream_configuration_proposals", proposalId,
                Map.of("status", "READY_FOR_REVIEW", "output_hash", outputHash), proposal);
            audits.recordSystem(actor, "stream-studio-worker", null, "COMPLETE_STREAM_CONFIGURATION_PROPOSAL",
                "STREAM_CONFIGURATION_PROPOSAL", proposalId, "SUCCEEDED", null,
                Map.of("outputHash", outputHash), correlationId);
        } catch (Exception exception) {
            if (exception instanceof DataAccessException persistenceFailure) {
                throw persistenceFailure;
            }
            proposal.put("status", "FAILED");
            proposal.put("failureCode", exception instanceof LiveGenerationException failure
                ? failure.code() : "CONFIGURATION_PROPOSAL_INVALID");
            proposal.put("failureMessage", safeMessage(exception));
            proposal.put("completedAt", time.now().toString());
            ledger.update("og_stream_configuration_proposals", proposalId, Map.of("status", "FAILED"), proposal);
            audits.recordSystem(actor, "stream-studio-worker", null, "COMPLETE_STREAM_CONFIGURATION_PROPOSAL",
                "STREAM_CONFIGURATION_PROPOSAL", proposalId, "FAILED",
                String.valueOf(proposal.get("failureCode")), Map.of(), correlationId);
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failProposalAfterPersistenceError(UUID proposalId, Actor actor, UUID correlationId) {
        Map<String, Object> row = proposalRow(proposalId, true);
        if (!Set.of("PENDING", "RUNNING").contains(String.valueOf(row.get("status")))) {
            return;
        }
        Map<String, Object> proposal = ledger.payload(row);
        proposal.put("status", "FAILED");
        proposal.put("failureCode", "CONFIGURATION_PROPOSAL_PERSISTENCE_FAILED");
        proposal.put("failureMessage", "The proposal could not be persisted.");
        proposal.put("completedAt", time.now().toString());
        ledger.update("og_stream_configuration_proposals", proposalId, Map.of("status", "FAILED"), proposal);
        audits.recordSystem(actor, "stream-studio-worker", null, "COMPLETE_STREAM_CONFIGURATION_PROPOSAL",
            "STREAM_CONFIGURATION_PROPOSAL", proposalId, "FAILED",
            "CONFIGURATION_PROPOSAL_PERSISTENCE_FAILED", Map.of(), correlationId);
    }

    @Transactional
    public Map<String, Object> decideProposal(UUID proposalId, String key, Map<String, Object> request,
                                              UUID correlationId) {
        Actor actor = actors.current();
        requireAdmin(actor, correlationId, "DECIDE_STREAM_CONFIGURATION_PROPOSAL");
        Map<String, Object> fingerprint = map("proposalId", proposalId.toString(), "request", request);
        return idempotent(actor, key, "decideStreamConfigurationProposal", fingerprint, correlationId, 200, () -> {
            Map<String, Object> proposalRow = proposalRow(proposalId, true);
            requireState(proposalRow, "READY_FOR_REVIEW", "PROPOSAL_NOT_READY",
                "Only a completed proposal can be decided.");
            if (ledger.row("SELECT id FROM og_stream_configuration_decisions WHERE proposal_id=:id",
                    Map.of("id", proposalId)).isPresent()) {
                throw conflict("PROPOSAL_ALREADY_DECIDED", "The proposal already has a decision.");
            }
            Map<String, Object> proposal = ledger.payload(proposalRow);
            UUID streamVersionId = ledger.uuid(proposalRow, "stream_version_id");
            Map<String, Object> streamRow = streamRow(streamVersionId, true);
            long expected = requiredLong(request, "expectedDraftRevision");
            long base = ((Number) proposalRow.get("base_draft_revision")).longValue();
            long current = ((Number) streamRow.get("draft_revision")).longValue();
            if (current != base) {
                audits.recordRejected(actor, null, "DECIDE_STREAM_CONFIGURATION_PROPOSAL",
                    "STREAM_CONFIGURATION_PROPOSAL", proposalId, "PROPOSAL_STALE",
                    map("proposalId", proposalId.toString(), "baseDraftRevision", base,
                        "currentDraftRevision", current, "expectedDraftRevision",
                        request.get("expectedDraftRevision")), correlationId);
                throw conflict("PROPOSAL_STALE", "The draft changed after this proposal was created.");
            }
            requireDraftRevision(streamRow, expected);
            String outcome = enumValue(request.get("outcome"), Set.of("APPLIED", "DISMISSED"), "outcome");
            String reason = request.get("reason") == null ? null : String.valueOf(request.get("reason")).strip();
            List<String> selectedGroups = stringList(request.get("selectedGroups"));
            Map<String, Object> stream = streamProjection(streamRow);
            String beforeHash = Hashes.canonicalHash(stream);
            Long resultingRevision = null;
            if ("APPLIED".equals(outcome)) {
                Map<String, Object> generated = castMap(proposal.get("proposal"));
                Map<String, Object> groups = castMap(generated.get("groups"));
                if (selectedGroups.isEmpty()) {
                    selectedGroups = List.of("FILES", "CONTENT", "CALCULATIONS", "LINKS", "CHECKS",
                        "DELIVERABLES", "RUNTIME");
                }
                for (String publicGroup : selectedGroups) {
                    List<String> internalGroups = internalGroups(publicGroup);
                    if (internalGroups.isEmpty()) {
                        throw invalid("PROPOSAL_GROUP_INVALID", "A selected proposal group is not available.");
                    }
                    for (String group : internalGroups) {
                        if (groups.containsKey(group)) {
                            stream.put(group, groups.get(group));
                        }
                    }
                }
                resultingRevision = expected + 1;
                stream.put("schemaVersion", 2);
                stream.put("draftRevision", resultingRevision);
                stream.put("provenance", map("proposalId", proposalId.toString(), "inputHash",
                    proposal.get("inputHash"), "outputHash", proposal.get("outputHash")));
                ledger.update("og_stream_versions", streamVersionId, Map.of("status", "DRAFT",
                    "draft_revision", resultingRevision), stream);
            }
            UUID decisionId = UUID.randomUUID();
            Map<String, Object> decision = map("id", decisionId.toString(), "proposalId", proposalId.toString(),
                "outcome", outcome, "selectedGroups", selectedGroups, "reason", reason,
                "baseDraftRevision", base, "resultingDraftRevision",
                resultingRevision == null ? expected : resultingRevision, "beforeHash", beforeHash,
                "afterHash", "APPLIED".equals(outcome) ? Hashes.canonicalHash(stream) : beforeHash,
                "decidedBy", actor.id().toString(), "decidedAt", time.now().toString());
            ledger.insert("og_stream_configuration_decisions", decisionId, columns(
                "proposal_id", proposalId, "stream_version_id", streamVersionId, "outcome", outcome,
                "expected_draft_revision", expected, "resulting_draft_revision", resultingRevision,
                "decided_by", actor.id()), decision);
            audit(actor, "DECIDE_STREAM_CONFIGURATION_PROPOSAL", "STREAM_CONFIGURATION_DECISION", decisionId,
                Map.of("proposalId", proposalId.toString(), "outcome", outcome), correlationId);
            return decision;
        });
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getOfferDashboard(UUID offerId) {
        Actor actor = actors.current();
        Map<String, Object> offerRow = ledger.requiredRow("SELECT * FROM og_offers WHERE id=:id",
            Map.of("id", offerId), "OFFER_NOT_FOUND", "The offer does not exist.");
        Map<String, Object> offer = ledger.payload(offerRow);
        String state = String.valueOf(offerRow.get("state"));
        String activeRevisionValue = nullableId(offerRow.get("active_revision_id"));
        UUID activeRevisionId = activeRevisionValue == null ? null : UUID.fromString(activeRevisionValue);
        offer.put("state", state);
        offer.put("activeRevisionId", activeRevisionValue);
        Map<String, Object> stream = streamProjection(streamRow(ledger.uuid(offerRow, "stream_version_id"), false));
        List<Map<String, Object>> sourceRows = ledger.rows("SELECT * FROM (SELECT source.*, ROW_NUMBER() OVER ("
                + "PARTITION BY source_resource_id ORDER BY version_number DESC, created_at DESC, id DESC) AS rank "
                + "FROM og_source_versions source WHERE offer_id=:id) current_source "
                + "WHERE rank=1 ORDER BY created_at,id", Map.of("id", offerId));
        Set<String> requiredKeys = mapList(stream.get("inputs")).stream()
            .filter(input -> Boolean.TRUE.equals(input.get("required")))
            .map(input -> String.valueOf(input.get("key"))).collect(java.util.stream.Collectors.toSet());
        long readySources = requiredKeys.stream().filter(input -> sourceState(sourceRows, input).equals("READY"))
            .count();
        long processingSources = requiredKeys.stream()
            .filter(input -> sourceState(sourceRows, input).equals("PROCESSING")).count();
        long failedSources = requiredKeys.stream().filter(input -> sourceState(sourceRows, input).equals("FAILED"))
            .count();
        Map<String, Object> sources = map("required", requiredKeys.size(), "ready", readySources,
            "processing", processingSources, "failed", failedSources);
        List<Map<String, Object>> revisionRows = ledger.rows(
            "SELECT * FROM og_revisions WHERE offer_id=:id ORDER BY revision_number,id", Map.of("id", offerId));
        Map<String, Object> active = revisionRows.stream()
            .filter(row -> row.get("id").toString().equals(activeRevisionValue))
            .findFirst().map(ledger::payload).orElse(Map.of());
        Map<String, Object> revisions = map("total", revisionRows.size(),
            "candidates", revisionRows.stream().filter(row -> "CANDIDATE".equals(row.get("status"))).count(),
            "activeRevisionId", offer.get("activeRevisionId"), "activeRevisionNumber",
            active.get("revisionNumber"), "unsupportedCount", active.get("unsupportedCount"));
        List<Map<String, Object>> feedbackRows = ledger.rows(
            "SELECT * FROM og_feedback WHERE offer_id=:id ORDER BY created_at,id", Map.of("id", offerId));
        Map<String, Object> feedback = map("total", feedbackRows.size(), "blocking", feedbackRows.stream()
            .map(ledger::payload).filter(item -> "BLOCKING".equals(item.get("severity"))).count());
        Map<String, Object> gates = dashboardGates(offerId, activeRevisionId);
        Map<String, Object> approval = dashboardApproval(offerId, activeRevisionId, state);
        Map<String, Object> exports = dashboardExports(offerId, stream);
        Map<String, Object> action = nextAction(actor, offerId, state);
        List<Map<String, Object>> recent = ledger.rows(
                "SELECT * FROM og_audit_events WHERE offer_id=:id ORDER BY sequence_number DESC LIMIT 5",
                Map.of("id", offerId)).stream().map(row -> {
                    Map<String, Object> event = ledger.payload(row);
                    return map("id", event.get("id"), "kind", "AUDIT", "label", event.get("action"),
                        "actorDisplayName", null, "occurredAt", event.get("occurredAt"));
                }).toList();
        return map("offer", offer, "progress", progress(state), "sources", sources, "revisions", revisions,
            "feedback", feedback, "gates", gates, "approval", approval, "exports", exports,
            "recentActivity", recent, "nextAction", action,
            "views", dashboardViews(actor, offerId, activeRevisionValue));
    }

    private List<Map<String, Object>> proposalTemplates(UUID proposalId) {
        return ledger.rows("SELECT template_version_id,template_sha256 FROM og_stream_configuration_proposal_inputs "
                + "WHERE proposal_id=:id ORDER BY ordinal", Map.of("id", proposalId)).stream().map(input -> {
                    Map<String, Object> template = ledger.payload(ledger.requiredRow(
                        "SELECT * FROM og_template_versions WHERE id=:id",
                        Map.of("id", ledger.uuid(input, "template_version_id")), "TEMPLATE_NOT_FOUND",
                        "A proposal template does not exist."));
                    if (!String.valueOf(input.get("template_sha256")).equals(String.valueOf(template.get("sha256")))) {
                        throw new IllegalArgumentException("A persisted proposal template failed verification.");
                    }
                    return template;
                }).toList();
    }

    private Map<String, Object> templateForStream(UUID streamVersionId, UUID templateId) {
        ledger.requiredRow("SELECT id FROM og_stream_version_template_refs "
                + "WHERE stream_version_id=:streamId AND template_version_id=:templateId",
            Map.of("streamId", streamVersionId, "templateId", templateId), "TEMPLATE_NOT_LINKED",
            "The selected template is not linked to this draft.");
        return ledger.payload(ledger.requiredRow("SELECT * FROM og_template_versions WHERE id=:id",
            Map.of("id", templateId), "TEMPLATE_NOT_FOUND", "The selected template does not exist."));
    }

    private void incrementDraftWithTemplate(Map<String, Object> row, Map<String, Object> template) {
        Map<String, Object> stream = streamProjection(row);
        long next = ((Number) row.get("draft_revision")).longValue() + 1;
        List<Map<String, Object>> templates = new ArrayList<>(mapList(stream.get("templates")));
        templates.add(template);
        stream.put("templates", templates);
        stream.put("draftRevision", next);
        ledger.update("og_stream_versions", ledger.uuid(row, "id"),
            Map.of("status", "DRAFT", "draft_revision", next), stream);
    }

    private Map<String, Object> streamProjection(Map<String, Object> row) {
        Map<String, Object> result = ledger.payload(row);
        result.put("draftRevision", ((Number) row.get("draft_revision")).longValue());
        result.put("copiedFromVersionId", nullableId(row.get("copied_from_version_id")));
        return result;
    }

    private Map<String, Object> proposalProjection(Map<String, Object> row) {
        Map<String, Object> stored = ledger.payload(row);
        String status = String.valueOf(row.get("status"));
        if ("READY_FOR_REVIEW".equals(status)) {
            Map<String, Object> stream = streamRow(ledger.uuid(row, "stream_version_id"), false);
            if (((Number) stream.get("draft_revision")).longValue()
                    != ((Number) row.get("base_draft_revision")).longValue()) {
                status = "STALE";
            }
        }
        Map<String, Object> generated = castMap(stored.get("proposal"));
        return map("id", stored.get("id"), "streamVersionId", stored.get("streamVersionId"),
            "baseDraftRevision", stored.get("baseDraftRevision"), "mode", stored.get("mode"),
            "status", status, "brief", stored.get("brief"),
            "selectedTemplateVersionIds", stored.getOrDefault("selectedTemplateVersionIds", List.of()),
            "runtime", stored.get("runtime"), "inputHash", stored.get("inputHash"),
            "promptVersion", stored.get("promptVersion"), "generatorVersion", stored.get("generatorVersion"),
            "groups", presentationGroups(castMap(stored.get("baseStreamSnapshot")),
                castMap(generated.get("groups"))),
            "decision", ledger.row("SELECT * FROM og_stream_configuration_decisions WHERE proposal_id=:id",
                Map.of("id", ledger.uuid(row, "id"))).map(ledger::payload).orElse(null),
            "warnings", warningList(stored.get("warnings")), "outputHash", stored.get("outputHash"),
            "promptTokens", stored.get("promptTokens"), "completionTokens", stored.get("completionTokens"),
            "failureCode", stored.get("failureCode"), "failureMessage", stored.get("failureMessage"),
            "initiatedBy", stored.get("initiatedBy"), "createdAt", stored.get("createdAt"),
            "completedAt", stored.get("completedAt"));
    }

    private List<Map<String, Object>> presentationGroups(Map<String, Object> before,
                                                          Map<String, Object> generated) {
        if (generated.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (String key : List.of("FILES", "CONTENT", "CALCULATIONS", "LINKS", "CHECKS", "DELIVERABLES",
                "RUNTIME")) {
            List<String> internal = internalGroups(key);
            long changes = internal.stream().filter(generated::containsKey).count();
            List<Map<String, Object>> items = changes == 0 ? List.of() : internal.stream()
                .filter(generated::containsKey).map(internalKey -> map(
                    "id", key.toLowerCase() + "-" + internalKey, "label", groupLabel(key) + " / " + internalKey,
                    "description", "Review the exact proposed " + internalKey + " value.",
                    "operation", before.containsKey(internalKey) ? "UPDATE" : "ADD",
                    "targetType", groupTarget(key), "targetKey", internalKey,
                    "beforeSummary", summary(before.get(internalKey)),
                    "afterSummary", generated.get(internalKey) == null ? "Not configured"
                        : summary(generated.get(internalKey)))).toList();
            result.add(map("key", key, "summary", changes == 0 ? "No changes proposed"
                : changes + " configuration section(s)", "changes", items));
        }
        return result;
    }

    private List<String> internalGroups(String publicGroup) {
        return switch (publicGroup) {
            case "FILES" -> List.of("inputs");
            case "CONTENT" -> List.of("canonicalFields", "webView");
            case "CALCULATIONS" -> List.of("calculations");
            case "LINKS" -> List.of("templateBindings");
            case "CHECKS" -> List.of("gates");
            case "DELIVERABLES" -> List.of("deliverables");
            case "RUNTIME" -> List.of("generationRuntime", "generationPolicyVersionId",
                "replayPackageVersionId", "executionPlan");
            default -> List.of();
        };
    }

    private String groupLabel(String key) {
        return switch (key) {
            case "FILES" -> "Files";
            case "CONTENT" -> "Web content";
            case "CALCULATIONS" -> "Calculations";
            case "LINKS" -> "Template links";
            case "CHECKS" -> "Checks";
            case "DELIVERABLES" -> "Deliverables";
            default -> "AI runtime";
        };
    }

    private String groupTarget(String key) {
        return switch (key) {
            case "FILES" -> "INPUT";
            case "CONTENT" -> "CANONICAL_FIELD";
            case "CALCULATIONS" -> "CALCULATION";
            case "LINKS" -> "TEMPLATE_BINDING";
            case "CHECKS" -> "GATE";
            case "DELIVERABLES" -> "DELIVERABLE";
            default -> "GENERATION_RUNTIME";
        };
    }

    private List<Map<String, Object>> warningList(Object value) {
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        return collection.stream().map(item -> {
            if (item instanceof Map<?, ?> warning) {
                Map<String, Object> mapped = castMap(warning);
                return map("code", mapped.getOrDefault("code", "CONFIGURATION_WARNING"),
                    "message", mapped.getOrDefault("message", "Review the generated configuration."),
                    "regionKey", mapped.get("regionKey"));
            }
            return map("code", "CONFIGURATION_WARNING", "message", String.valueOf(item), "regionKey", null);
        }).toList();
    }

    private Map<String, Object> templateProjection(Map<String, Object> stored) {
        return map("id", stored.get("id"), "streamVersionId", stored.get("streamVersionId"),
            "templateKey", stored.get("templateKey"), "name", stored.get("name"),
            "purpose", stored.get("purpose"), "fileName", stored.get("fileName"),
            "mediaType", stored.get("mediaType"), "sizeBytes", stored.get("sizeBytes"),
            "sha256", stored.get("sha256"), "analyzerVersion", stored.get("analyzerVersion"),
            "status", stored.get("status"), "regions", stored.get("regions"), "warnings", stored.get("warnings"),
            "failureCode", stored.get("failureCode"), "failureMessage", stored.get("failureMessage"),
            "createdBy", stored.get("createdBy"), "createdAt", stored.get("createdAt"));
    }

    private Map<String, Object> streamRow(UUID id, boolean lock) {
        return ledger.requiredRow("SELECT * FROM og_stream_versions WHERE id=:id" + (lock ? " FOR UPDATE" : ""),
            Map.of("id", id), "STREAM_VERSION_NOT_FOUND", "The stream version does not exist.");
    }

    private Map<String, Object> proposalRow(UUID id, boolean lock) {
        return ledger.requiredRow("SELECT * FROM og_stream_configuration_proposals WHERE id=:id"
                + (lock ? " FOR UPDATE" : ""), Map.of("id", id), "PROPOSAL_NOT_FOUND",
            "The configuration proposal does not exist.");
    }

    private void requireDraftRevision(Map<String, Object> row, long expected) {
        requireState(row, "DRAFT", "STREAM_NOT_DRAFT", "Only a draft stream version can be changed.");
        long actual = ((Number) row.get("draft_revision")).longValue();
        if (actual != expected) {
            throw conflict("DRAFT_REVISION_STALE",
                "The stream draft changed. Reload it before applying this action.");
        }
    }

    private void requireState(Map<String, Object> row, String expected, String code, String detail) {
        if (!expected.equals(String.valueOf(row.get("status")))) {
            throw conflict(code, detail);
        }
    }

    private void requireAdmin(Actor actor, UUID correlationId, String action) {
        if (!actor.hasRole("ADMIN")) {
            audits.recordRejected(actor, null, action, "ACTOR", actor.id(), "ROLE_REQUIRED",
                Map.of("requiredRole", "ADMIN"), correlationId);
            throw new ApiProblemException(HttpStatus.FORBIDDEN, "ROLE_REQUIRED",
                "The action requires the ADMIN role.");
        }
    }

    private Map<String, Object> idempotent(Actor actor, String key, String operation, Object request,
                                           UUID correlationId, int responseStatus,
                                           Supplier<Map<String, Object>> command) {
        if (key == null || key.isBlank()) {
            throw invalid("IDEMPOTENCY_KEY_REQUIRED", "An Idempotency-Key header is required.");
        }
        ledger.requiredRow("SELECT id FROM og_users WHERE id=:id FOR UPDATE", Map.of("id", actor.id()),
            "INVALID_ACTOR", "The actor no longer exists.");
        String requestHash = Hashes.canonicalHash(request);
        var existing = ledger.row("SELECT * FROM og_command_receipts WHERE actor_id=:actorId "
                + "AND idempotency_key=:key", Map.of("actorId", actor.id(), "key", key));
        if (existing.isPresent()) {
            Map<String, Object> receipt = existing.get();
            if (!operation.equals(receipt.get("operation")) || !requestHash.equals(receipt.get("request_hash"))) {
                throw conflict("IDEMPOTENCY_KEY_REUSED",
                    "The idempotency key was already used for another command or payload.");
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

    private void audit(Actor actor, String action, String type, UUID id, Map<String, Object> evidence,
                       UUID correlationId) {
        audits.recordUser(actor, null, action, type, id, "SUCCEEDED", null, evidence, correlationId);
    }

    private void afterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    private List<Map<String, Object>> progress(String state) {
        if ("FAILED".equals(state)) {
            return List.of(
                Map.of("key", "SOURCES", "label", "Sources", "status", "BLOCKED"),
                Map.of("key", "GENERATION", "label", "Generation", "status", "NOT_STARTED"),
                Map.of("key", "REVIEW", "label", "Review", "status", "NOT_STARTED"),
                Map.of("key", "GATES", "label", "Checks", "status", "NOT_STARTED"),
                Map.of("key", "APPROVAL", "label", "Approval", "status", "NOT_STARTED"),
                Map.of("key", "EXPORT", "label", "Export", "status", "NOT_STARTED"));
        }
        int current = switch (state) {
            case "DRAFT", "SOURCES_PROCESSING" -> 0;
            case "READY_TO_GENERATE", "GENERATING" -> 1;
            case "IN_REVIEW", "CHANGES_REQUESTED" -> 2;
            case "GATES_PENDING" -> 3;
            case "AWAITING_APPROVAL" -> 4;
            case "APPROVED", "EXPORTING" -> 5;
            case "COMPLETE" -> 6;
            default -> 0;
        };
        List<String> keys = List.of("SOURCES", "GENERATION", "REVIEW", "GATES", "APPROVAL", "EXPORT");
        List<String> labels = List.of("Sources", "Generation", "Review", "Checks", "Approval", "Export");
        List<Map<String, Object>> result = new ArrayList<>();
        for (int index = 0; index < keys.size(); index++) {
            String status = index < current || current == 6 ? "COMPLETE"
                : index == current ? ("CHANGES_REQUESTED".equals(state) ? "BLOCKED" : "IN_PROGRESS")
                : "NOT_STARTED";
            result.add(Map.of("key", keys.get(index), "label", labels.get(index), "status", status));
        }
        return result;
    }

    private Map<String, Object> nextAction(Actor actor, UUID offerId, String state) {
        if ("DRAFT".equals(state) && actor.hasRole("AUTHOR")) {
            return action("ADD_SOURCES", "Add source files", "/offers/" + offerId + "/sources", "AUTHOR");
        }
        if ("SOURCES_PROCESSING".equals(state) && actor.hasRole("AUTHOR")) {
            return action("WAIT_FOR_SOURCES", "Wait for source processing",
                "/offers/" + offerId + "/sources", "AUTHOR");
        }
        if ("READY_TO_GENERATE".equals(state) && actor.hasRole("AUTHOR")) {
            return action("GENERATE", "Generate offer", "/offers/" + offerId + "/workspace", "AUTHOR");
        }
        if ("IN_REVIEW".equals(state) && actor.hasRole("REVIEWER")) {
            return action("REVIEW", "Review offer", "/offers/" + offerId + "/workspace", "REVIEWER");
        }
        if ("CHANGES_REQUESTED".equals(state) && actor.hasRole("AUTHOR")) {
            return action("REVISE", "Revise offer", "/offers/" + offerId + "/workspace", "AUTHOR");
        }
        if ("GATES_PENDING".equals(state) && actor.hasRole("REVIEWER")) {
            return action("RUN_GATES", "Review checks", "/offers/" + offerId + "/governance", "REVIEWER");
        }
        if ("AWAITING_APPROVAL".equals(state) && actor.hasRole("APPROVER")) {
            return action("APPROVE", "Approve offer", "/offers/" + offerId + "/governance", "APPROVER");
        }
        if ("APPROVED".equals(state) && actor.hasRole("APPROVER")) {
            return action("EXPORT", "Create package", "/offers/" + offerId + "/exports", "APPROVER");
        }
        if ("COMPLETE".equals(state)) {
            return action("VIEW_COMPLETE", "Review completion trace", "/offers/" + offerId + "/trace",
                actor.roles().stream().sorted().findFirst().orElse("AUTHOR"));
        }
        return null;
    }

    private Map<String, Object> dashboardGates(UUID offerId, UUID activeRevisionId) {
        if (activeRevisionId == null) {
            return map("latestAttemptId", null, "blockingFailures", 0, "advisoryWarnings", 0,
                "eligibleForApproval", false);
        }
        var latest = ledger.row("SELECT * FROM og_gate_attempts WHERE offer_id=:offerId "
                + "AND revision_id=:revisionId ORDER BY created_at DESC,id DESC LIMIT 1",
            Map.of("offerId", offerId, "revisionId", activeRevisionId));
        if (latest.isEmpty()) {
            return map("latestAttemptId", null, "blockingFailures", 0, "advisoryWarnings", 0,
                "eligibleForApproval", false);
        }
        UUID attemptId = ledger.uuid(latest.get(), "id");
        List<Map<String, Object>> results = ledger.rows(
            "SELECT * FROM og_gate_results WHERE gate_attempt_id=:id ORDER BY created_at,id",
            Map.of("id", attemptId));
        long blocking = results.stream().filter(result -> "BLOCKING".equals(result.get("severity"))
            && Set.of("FAIL", "ERROR").contains(String.valueOf(result.get("outcome")))).count();
        long warnings = results.stream().filter(result -> "ADVISORY".equals(result.get("severity"))
            && !"PASS".equals(result.get("outcome"))).count();
        return map("latestAttemptId", attemptId.toString(), "blockingFailures", blocking,
            "advisoryWarnings", warnings, "eligibleForApproval", blocking == 0
                && "SUCCEEDED".equals(latest.get().get("status")));
    }

    private Map<String, Object> dashboardApproval(UUID offerId, UUID activeRevisionId, String offerState) {
        if (activeRevisionId == null) {
            return map("status", "NOT_READY", "decisionId", null, "decidedAt", null);
        }
        var latest = ledger.row("SELECT * FROM og_approval_decisions WHERE offer_id=:offerId "
                + "AND revision_id=:revisionId ORDER BY created_at DESC,id DESC LIMIT 1",
            Map.of("offerId", offerId, "revisionId", activeRevisionId));
        if (latest.isEmpty()) {
            return map("status", "AWAITING_APPROVAL".equals(offerState) ? "PENDING" : "NOT_READY",
                "decisionId", null, "decidedAt", null);
        }
        Map<String, Object> payload = ledger.payload(latest.get());
        return map("status", "APPROVED".equals(latest.get().get("outcome")) ? "APPROVED" : "REJECTED",
            "decisionId", ledger.uuid(latest.get(), "id").toString(),
            "decidedAt", payload.getOrDefault("decidedAt", ledger.instant(latest.get(), "created_at").toString()));
    }

    private Map<String, Object> dashboardExports(UUID offerId, Map<String, Object> stream) {
        long required = mapList(stream.get("deliverables")).stream()
            .filter(item -> Boolean.TRUE.equals(item.get("required")))
            .filter(item -> !"WEB_OFFER".equals(item.get("kind"))).count();
        var latest = ledger.row("SELECT * FROM og_export_attempts WHERE offer_id=:id "
            + "ORDER BY created_at DESC,id DESC LIMIT 1", Map.of("id", offerId));
        if (latest.isEmpty()) {
            return map("status", "NOT_READY", "latestAttemptId", null, "requiredAssets", required,
                "availableAssets", 0, "failedAssets", 0);
        }
        UUID attemptId = ledger.uuid(latest.get(), "id");
        List<Map<String, Object>> assets = ledger.rows(
            "SELECT status FROM og_export_assets WHERE export_attempt_id=:id", Map.of("id", attemptId));
        String storedStatus = String.valueOf(latest.get().get("status"));
        String status = Set.of("PENDING", "RUNNING", "SUCCEEDED", "FAILED").contains(storedStatus)
            ? storedStatus : "FAILED";
        return map("status", status, "latestAttemptId", attemptId.toString(), "requiredAssets", required,
            "availableAssets", assets.stream().filter(item -> "AVAILABLE".equals(item.get("status"))).count(),
            "failedAssets", assets.stream().filter(item -> "FAILED".equals(item.get("status"))).count());
    }

    private List<Map<String, Object>> dashboardViews(Actor actor, UUID offerId, String activeRevisionId) {
        return List.of(
            view("OVERVIEW", "Overview", "/offers/" + offerId + "/overview", true),
            view("OFFER", "Offer", "/offers/" + offerId + "/workspace",
                actor.hasRole("AUTHOR") || actor.hasRole("REVIEWER")),
            view("SOURCES", "Sources", "/offers/" + offerId + "/sources", actor.hasRole("AUTHOR")),
            view("REVIEW", "Review", activeRevisionId == null ? "/offers/" + offerId + "/overview"
                    : "/offers/" + offerId + "/revisions/" + activeRevisionId,
                activeRevisionId != null && (actor.hasRole("REVIEWER") || actor.hasRole("APPROVER"))),
            view("CHECKS", "Checks", "/offers/" + offerId + "/governance",
                actor.hasRole("REVIEWER") || actor.hasRole("APPROVER")),
            view("EXPORTS", "Exports", "/offers/" + offerId + "/exports", actor.hasRole("APPROVER")),
            view("TRACE", "Trace", "/offers/" + offerId + "/trace", true));
    }

    private Map<String, Object> view(String key, String label, String href, boolean visible) {
        return Map.of("key", key, "label", label, "href", href, "visible", visible);
    }

    private Map<String, Object> action(String key, String label, String href, String role) {
        return map("key", key, "label", label, "href", href, "allowedRoles", List.of(role));
    }

    private String sourceState(List<Map<String, Object>> rows, String inputKey) {
        Set<String> statuses = rows.stream()
            .filter(row -> inputKey.equals(String.valueOf(row.get("input_definition_key"))))
            .map(row -> String.valueOf(row.get("status"))).collect(java.util.stream.Collectors.toSet());
        if (statuses.stream().anyMatch(Set.of("PENDING", "PROCESSING")::contains)) {
            return "PROCESSING";
        }
        if (statuses.contains("SUCCEEDED")) {
            return "READY";
        }
        return statuses.contains("FAILED") ? "FAILED" : "NOT_READY";
    }

    private String summary(Object value) {
        if (value == null) {
            return null;
        }
        String serialized = ledger.json(value);
        return serialized.length() <= 500 ? serialized : serialized.substring(0, 497) + "...";
    }

    private List<Map<String, Object>> defaultDeliverables(String docx, String xlsx) {
        return List.of(
            Map.of("key", "web_offer", "kind", "WEB_OFFER", "required", true),
            map("key", "offer_docx", "kind", "DOCX", "required", true, "templateVersionId", docx),
            map("key", "pricing_xlsx", "kind", "XLSX", "required", true, "templateVersionId", xlsx),
            Map.of("key", "traceability_manifest", "kind", "TRACEABILITY_MANIFEST", "required", true));
    }

    private Map<String, Object> defaultWebView() {
        return map("key", "offer", "name", "Offer", "sections", List.of(map("key", "summary",
            "title", "Executive summary", "componentType", "RICH_TEXT",
            "fieldKeys", List.of("executive_summary"), "displayOrder", 0)));
    }

    private String safeFileName(String value, String fallback) {
        String candidate = value == null ? fallback : value.replace('\\', '/');
        candidate = candidate.substring(candidate.lastIndexOf('/') + 1).replaceAll("[^a-zA-Z0-9._-]", "_");
        return candidate.isBlank() ? fallback : candidate;
    }

    private String safeMessage(Exception exception) {
        return exception instanceof LiveGenerationException
            ? "The live AI provider could not produce a valid configuration."
            : "The configuration proposal failed validation.";
    }

    private String requiredText(Map<String, Object> request, String field) {
        return requiredValue(request.get(field), field);
    }

    private String requiredValue(Object value, String field) {
        if (value == null || String.valueOf(value).isBlank()) {
            throw invalid("FIELD_REQUIRED", field + " is required.");
        }
        return String.valueOf(value).strip();
    }

    private long requiredLong(Map<String, Object> request, String field) {
        Object value = request.get(field);
        if (value instanceof Number number) {
            try {
                long result = new BigDecimal(number.toString()).longValueExact();
                if (result >= 0) {
                    return result;
                }
            } catch (ArithmeticException | NumberFormatException ignored) {
                // Fall through to the stable validation response below.
            }
        }
        throw invalid("FIELD_REQUIRED", field + " must be a non-negative integer.");
    }

    private String enumValue(Object value, Set<String> values, String field) {
        String result = value == null ? "" : String.valueOf(value).toUpperCase();
        if (!values.contains(result)) {
            throw invalid("INVALID_" + field.toUpperCase(), field + " is invalid.");
        }
        return result;
    }

    private List<UUID> uuidList(Object value) {
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        try {
            return collection.stream().map(item -> UUID.fromString(String.valueOf(item))).toList();
        } catch (IllegalArgumentException exception) {
            throw invalid("INVALID_TEMPLATE_ID", "A selected template ID is invalid.");
        }
    }

    private List<String> stringList(Object value) {
        if (!(value instanceof Collection<?> collection)) {
            return new ArrayList<>();
        }
        return collection.stream().map(String::valueOf).toList();
    }

    private List<Map<String, Object>> mapList(Object value) {
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        return collection.stream().filter(Map.class::isInstance).map(item -> castMap(item)).toList();
    }

    private Map<String, Object> castMap(Object value) {
        if (!(value instanceof Map<?, ?> raw)) {
            return new LinkedHashMap<>();
        }
        Map<String, Object> result = new LinkedHashMap<>();
        raw.forEach((key, item) -> result.put(String.valueOf(key), item));
        return result;
    }

    private String nullableId(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private ApiProblemException invalid(String code, String detail) {
        return new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, detail);
    }

    private ApiProblemException conflict(String code, String detail) {
        return new ApiProblemException(HttpStatus.CONFLICT, code, detail);
    }

    private Map<String, Object> map(Object... values) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < values.length; index += 2) {
            result.put(String.valueOf(values[index]), values[index + 1]);
        }
        return result;
    }

    private Map<String, Object> columns(Object... values) {
        return map(values);
    }

}
