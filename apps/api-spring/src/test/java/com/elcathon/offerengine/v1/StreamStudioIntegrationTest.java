package com.elcathon.offerengine.v1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.application.AiRuntimeCatalog;
import com.elcathon.offerengine.v1.integration.OfficeTemplateAnalyzer;
import com.elcathon.offerengine.v1.integration.TestLiveGenerationClient;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import com.elcathon.offerengine.v1.persistence.LedgerSeeder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class StreamStudioIntegrationTest {
    private static final Duration ASYNC_TIMEOUT = Duration.ofSeconds(15);

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired OfferWorkflowService workflow;
    @Autowired TestLiveGenerationClient liveClient;
    @Autowired LedgerRepository ledger;
    @Autowired AiRuntimeCatalog runtimes;

    @BeforeEach
    void reset() {
        workflow.resetForE2e(Instant.parse("2026-07-11T10:00:00Z"));
        liveClient.reset();
        runtimes.resetTestOverride();
    }

    @Test
    void runtimeCatalogAndDuplicationAreSafeTypedAndOptimisticallyLocked() throws Exception {
        JsonNode options = json(get("/api/v1/admin/ai-runtime-options")
            .header("X-Test-Actor", "admin.sam"), 200);
        assertThat(options).hasSize(1);
        JsonNode runtime = options.get(0);
        assertThat(runtime.get("presetKey").asText()).isEqualTo("spring-profile-default");
        assertThat(runtime.get("provider").asText()).isEqualTo("test");
        assertThat(runtime.get("model").asText()).isEqualTo("test-model");
        assertThat(runtime.get("default").asBoolean()).isTrue();
        assertThat(runtime.get("available").asBoolean()).isTrue();
        assertThat(runtime.toString()).doesNotContain("baseUrl", "secret", "credential", "token");
        json(get("/api/v1/admin/ai-runtime-options").header("X-Test-Actor", "author.alex"), 403);

        Map<String, Object> duplicateRequest = Map.of("streamKey", "copied_maintenance",
            "name", "Copied maintenance", "description", "Independent editable copy");
        JsonNode duplicate = json(adminPost(
            "/api/v1/admin/stream-versions/" + LedgerSeeder.STREAM_VERSION_ID + "/duplicates",
            "duplicate-stream-001", duplicateRequest), 201);
        assertThat(duplicate.get("copiedFromVersionId").asText())
            .isEqualTo(LedgerSeeder.STREAM_VERSION_ID.toString());
        assertThat(duplicate.get("schemaVersion").asInt()).isEqualTo(2);
        assertThat(duplicate.get("draftRevision").asLong()).isZero();
        assertThat(duplicate.get("generationRuntime").get("configurationHash").asText()).hasSize(64);
        assertThat(duplicate.get("generationPolicyVersionId").asText()).isNotBlank();
        assertThat(json(adminPost(
            "/api/v1/admin/stream-versions/" + LedgerSeeder.STREAM_VERSION_ID + "/duplicates",
            "duplicate-stream-001", duplicateRequest), 201).get("id").asText())
            .isEqualTo(duplicate.get("id").asText());

        Map<String, Object> missingRevision = objectMapper.convertValue(duplicate, Map.class);
        missingRevision.remove("expectedDraftRevision");
        JsonNode missing = json(put("/api/v1/admin/stream-versions/{id}", duplicate.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "missing-draft-revision-001")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsBytes(missingRevision)), 422);
        assertThat(missing.get("code").asText()).isEqualTo("EXPECTED_DRAFT_REVISION_REQUIRED");

        Map<String, Object> invalidRevision = objectMapper.convertValue(duplicate, Map.class);
        invalidRevision.put("expectedDraftRevision", "0");
        JsonNode invalid = json(put("/api/v1/admin/stream-versions/{id}", duplicate.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "invalid-draft-revision-001")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsBytes(invalidRevision)), 422);
        assertThat(invalid.get("code").asText()).isEqualTo("EXPECTED_DRAFT_REVISION_REQUIRED");

        Map<String, Object> staleSave = objectMapper.convertValue(duplicate, Map.class);
        staleSave.put("expectedDraftRevision", 99);
        JsonNode stale = json(put("/api/v1/admin/stream-versions/{id}", duplicate.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "stale-draft-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(staleSave)), 409);
        assertThat(stale.get("code").asText()).isEqualTo("DRAFT_REVISION_STALE");
    }

    @Test
    void templatesProduceWebRegionsAndReplayProposalRequiresExplicitDecision() throws Exception {
        JsonNode draft = createDraft("template_stream");
        byte[] docx = docxTemplate();
        JsonNode template = json(multipart(
                "/api/v1/admin/stream-versions/{id}/templates", draft.get("id").asText())
            .file(new MockMultipartFile("file", "maintenance-template.docx",
                OfficeTemplateAnalyzer.DOCX, docx))
            .param("templateKey", "maintenance_docx").param("name", "Maintenance document")
            .param("purpose", "OUTPUT").param("expectedDraftRevision", "0")
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "template-upload-001"), 201);
        assertThat(template.get("status").asText()).isEqualTo("READY");
        assertThat(template.get("regions").toString()).contains("HEADING", "TABLE", "PLACEHOLDER");
        assertThat(template.get("sha256").asText()).hasSize(64);
        assertThat(template.has("analysis")).isFalse();

        Map<String, Object> proposalRequest = Map.of(
            "mode", "REPLAY",
            "brief", "Create a maintenance response using the uploaded document.",
            "selectedTemplateVersionIds", List.of(template.get("id").asText()),
            "expectedDraftRevision", 1,
            "runtime", Map.of("presetKey", "spring-profile-default", "parameters",
                Map.of("temperature", 0.3, "maxTokens", 1024, "timeoutSeconds", 60)));
        JsonNode accepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals", "replay-proposal-001", proposalRequest), 202);
        JsonNode proposal = awaitProposal(draft.get("id").asText(), accepted.get("id").asText());
        assertThat(proposal.get("status").asText()).isEqualTo("READY_FOR_REVIEW");
        assertThat(proposal.get("groups")).hasSize(7);
        assertThat(proposal.get("selectedTemplateVersionIds").get(0).asText())
            .isEqualTo(template.get("id").asText());
        assertThat(proposal.get("outputHash").asText()).hasSize(64);

        JsonNode decision = json(adminPost("/api/v1/admin/stream-configuration-proposals/"
            + proposal.get("id").asText() + "/decisions", "proposal-apply-001", Map.of(
                "outcome", "APPLIED", "selectedGroups", List.of("FILES", "CONTENT", "LINKS", "RUNTIME"),
                "reason", "Reviewed template proposal", "expectedDraftRevision", 1)), 200);
        assertThat(decision.get("outcome").asText()).isEqualTo("APPLIED");
        assertThat(decision.get("resultingDraftRevision").asLong()).isEqualTo(2);
        assertThat(decision.get("beforeHash").asText()).hasSize(64);
        assertThat(decision.get("afterHash").asText()).hasSize(64);
        JsonNode decidedProposal = first(json(get("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals").header("X-Test-Actor", "admin.sam"), 200),
            "id", proposal.get("id").asText());
        assertThat(decidedProposal.at("/decision/outcome").asText()).isEqualTo("APPLIED");
        assertThat(decidedProposal.at("/decision/resultingDraftRevision").asLong()).isEqualTo(2);
    }

    @Test
    void unsafeTemplateCreatesAuditEvidenceWithoutAStoredTemplateOrDraftMutation() throws Exception {
        JsonNode draft = createDraft("unsafe_template_stream");
        JsonNode problem = json(multipart("/api/v1/admin/stream-versions/{id}/templates",
                draft.get("id").asText())
            .file(new MockMultipartFile("file", "unsafe.docm", OfficeTemplateAnalyzer.DOCX, new byte[] {1}))
            .param("templateKey", "unsafe_doc").param("name", "Unsafe document").param("purpose", "OUTPUT")
            .param("expectedDraftRevision", "0").header("X-Test-Actor", "admin.sam")
            .header("Idempotency-Key", "unsafe-template-upload-001"), 422);
        assertThat(problem.get("code").asText()).isEqualTo("UNSAFE_TEMPLATE");
        assertThat(ledger.rows("SELECT id FROM og_template_versions WHERE stream_version_id=:id",
            Map.of("id", UUID.fromString(draft.get("id").asText())))).isEmpty();
        assertThat(ledger.rows("SELECT id FROM og_stream_version_template_refs WHERE stream_version_id=:id",
            Map.of("id", UUID.fromString(draft.get("id").asText())))).isEmpty();
        JsonNode unchanged = latestDraft(draft.get("id").asText());
        assertThat(unchanged.get("draftRevision").asLong()).isZero();
        assertThat(unchanged.get("templates")).isEmpty();

        JsonNode audits = json(get("/api/v1/audit-events").param("entityType", "TEMPLATE_VERSION")
            .header("X-Test-Actor", "admin.sam"), 200);
        JsonNode rejected = first(audits, "outcome", "REJECTED");
        assertThat(rejected.get("reasonCode").asText()).isEqualTo("UNSAFE_TEMPLATE");
        assertThat(rejected.at("/evidence/streamVersionId").asText()).isEqualTo(draft.get("id").asText());
        assertThat(rejected.at("/evidence/sha256").asText()).hasSize(64);
        assertThat(rejected.at("/evidence/analyzerVersion").asText()).isEqualTo(OfficeTemplateAnalyzer.VERSION);
    }

    @Test
    void liveProposalIsStrictNeverFallsBackAndStaleProposalCannotMutateDraft() throws Exception {
        JsonNode draft = createDraft("live_studio_stream");
        Map<String, Object> request = Map.of("mode", "LIVE", "brief", "Create a simple web offer.",
            "selectedTemplateVersionIds", List.of(), "expectedDraftRevision", 0,
            "runtime", Map.of("presetKey", "spring-profile-default", "parameters", Map.of()));
        JsonNode accepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals", "live-proposal-001", request), 202);
        JsonNode proposal = awaitProposal(draft.get("id").asText(), accepted.get("id").asText());
        assertThat(proposal.get("status").asText()).isEqualTo("READY_FOR_REVIEW");
        assertThat(proposal.get("runtime").get("model").asText()).isEqualTo("test-model");

        JsonNode latest = first(json(get("/api/v1/admin/streams?status=DRAFT")
            .header("X-Test-Actor", "admin.sam"), 200), "id", draft.get("id").asText());
        Map<String, Object> update = objectMapper.convertValue(latest, Map.class);
        update.put("expectedDraftRevision", 0);
        json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "advance-live-draft-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);
        JsonNode stale = first(json(get("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals").header("X-Test-Actor", "admin.sam"), 200),
            "id", proposal.get("id").asText());
        assertThat(stale.get("status").asText()).isEqualTo("STALE");
        JsonNode problem = json(adminPost("/api/v1/admin/stream-configuration-proposals/"
            + proposal.get("id").asText() + "/decisions", "stale-proposal-001", Map.of(
                "outcome", "APPLIED", "selectedGroups", List.of("CONTENT"), "expectedDraftRevision", 0)), 409);
        assertThat(problem.get("code").asText()).isEqualTo("PROPOSAL_STALE");
        JsonNode staleAudits = json(get("/api/v1/audit-events")
            .param("entityType", "STREAM_CONFIGURATION_PROPOSAL")
            .param("entityId", proposal.get("id").asText()).header("X-Test-Actor", "admin.sam"), 200);
        JsonNode rejected = first(staleAudits, "outcome", "REJECTED");
        assertThat(rejected.get("reasonCode").asText()).isEqualTo("PROPOSAL_STALE");
        assertThat(rejected.at("/evidence/baseDraftRevision").asLong()).isZero();
        assertThat(rejected.at("/evidence/currentDraftRevision").asLong()).isEqualTo(1);

        liveClient.invalidNext(1);
        Map<String, Object> failing = Map.of("mode", "LIVE", "brief", "This provider output must fail.",
            "selectedTemplateVersionIds", List.of(), "expectedDraftRevision", 1,
            "runtime", Map.of("presetKey", "spring-profile-default", "parameters", Map.of()));
        JsonNode failedAccepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals", "live-proposal-invalid-001", failing), 202);
        JsonNode failed = awaitTerminalProposal(draft.get("id").asText(), failedAccepted.get("id").asText());
        assertThat(failed.get("status").asText()).isEqualTo("FAILED");
        assertThat(failed.get("failureCode").asText()).isEqualTo("LIVE_PROVIDER_INVALID_OUTPUT");
        assertThat(failed.get("groups")).isEmpty();

        liveClient.invalidConfigurationNext(1);
        JsonNode nestedAccepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/configuration-proposals", "live-proposal-invalid-nested-001", failing), 202);
        JsonNode nestedFailed = awaitTerminalProposal(draft.get("id").asText(), nestedAccepted.get("id").asText());
        assertThat(nestedFailed.get("status").asText()).isEqualTo("FAILED");
        assertThat(nestedFailed.get("failureCode").asText()).isEqualTo("CONFIGURATION_PROPOSAL_INVALID");
        assertThat(nestedFailed.get("failureMessage").asText())
            .isEqualTo("The configuration proposal failed validation.")
            .doesNotContain("http", "endpoint", "localhost");
        assertThat(latestDraft(draft.get("id").asText()).get("draftRevision").asLong()).isEqualTo(1);
    }

    @Test
    void proposalWorkerUsesThePersistedBaseSnapshotWhileTheDraftChanges() throws Exception {
        JsonNode draft = createDraft("snapshot_race_stream");
        liveClient.blockConfiguration();
        JsonNode accepted;
        try {
            accepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
                + "/configuration-proposals", "snapshot-race-proposal-001", Map.of(
                    "mode", "LIVE", "brief", "Use the accepted draft snapshot.",
                    "selectedTemplateVersionIds", List.of(), "expectedDraftRevision", 0,
                    "runtime", Map.of("presetKey", "spring-profile-default", "parameters", Map.of()))), 202);
            assertThat(liveClient.awaitConfiguration(5)).isTrue();

            Map<String, Object> update = objectMapper.convertValue(draft, Map.class);
            update.put("expectedDraftRevision", 0);
            update.put("canonicalFields", List.of(Map.of("key", "executive_summary",
                "label", "Changed after proposal acceptance", "dataType", "TEXT", "required", true,
                "sourcePolicy", "SOURCE_REQUIRED")));
            json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
                .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "snapshot-race-update-001")
                .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);
        } finally {
            liveClient.releaseConfiguration();
        }

        JsonNode stale = awaitTerminalProposal(draft.get("id").asText(), accepted.get("id").asText());
        assertThat(stale.get("status").asText()).isEqualTo("STALE");
        assertThat(liveClient.lastConfigurationPrompt()).contains("Executive summary")
            .doesNotContain("Changed after proposal acceptance");
        JsonNode current = latestDraft(draft.get("id").asText());
        assertThat(current.get("draftRevision").asLong()).isEqualTo(1);
        assertThat(current.at("/canonicalFields/0/label").asText()).isEqualTo("Changed after proposal acceptance");
    }

    @Test
    void oneHundredInvalidAiProposalsRemainFailedWithoutMutatingTheDraft() throws Exception {
        JsonNode draft = createDraft("proposal_failure_batch_stream");
        liveClient.invalidConfigurationNext(100);
        Map<String, Object> request = Map.of("mode", "LIVE", "brief", "Reject invalid nested output.",
            "selectedTemplateVersionIds", List.of(), "expectedDraftRevision", 0,
            "runtime", Map.of("presetKey", "spring-profile-default", "parameters", Map.of()));
        List<String> proposalIds = new ArrayList<>();
        for (int index = 0; index < 100; index++) {
            JsonNode accepted = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
                + "/configuration-proposals", "failed-proposal-batch-" + index, request), 202);
            proposalIds.add(accepted.get("id").asText());
        }
        for (String proposalId : proposalIds) {
            JsonNode failed = awaitTerminalProposal(draft.get("id").asText(), proposalId);
            assertThat(failed.get("status").asText()).isEqualTo("FAILED");
            assertThat(failed.get("failureCode").asText()).isEqualTo("CONFIGURATION_PROPOSAL_INVALID");
        }
        JsonNode unchanged = latestDraft(draft.get("id").asText());
        assertThat(unchanged.get("draftRevision").asLong()).isZero();
        assertThat(unchanged.get("canonicalFields")).isEqualTo(draft.get("canonicalFields"));
        assertThat(ledger.rows("SELECT id FROM og_stream_configuration_decisions", Map.of())).isEmpty();
        assertThat(ledger.rows("SELECT id FROM og_stream_configuration_proposals WHERE status='FAILED'",
            Map.of())).hasSize(100);
    }

    @Test
    void dashboardReturnsSixStagesTypedSummariesViewsAndRoleAction() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "dashboard-offer-001", "author.alex", Map.of(
            "streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Dashboard offer")), 201);
        JsonNode dashboard = json(get("/api/v1/offers/" + offer.get("id").asText() + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(dashboard.get("progress")).hasSize(6);
        assertThat(dashboard.get("progress").get(0).get("key").asText()).isEqualTo("SOURCES");
        assertThat(dashboard.get("sources").get("required").asInt()).isEqualTo(1);
        assertThat(dashboard.get("revisions").get("total").asInt()).isZero();
        assertThat(dashboard.get("nextAction").get("key").asText()).isEqualTo("ADD_SOURCES");
        assertThat(dashboard.get("views")).hasSize(7);
        assertThat(dashboard.get("views").toString()).contains("OVERVIEW", "OFFER", "TRACE");

        JsonNode reviewer = json(get("/api/v1/offers/" + offer.get("id").asText() + "/dashboard")
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(reviewer.get("nextAction").isNull()).isTrue();
        assertThat(first(reviewer.get("views"), "key", "SOURCES").get("visible").asBoolean()).isFalse();
        assertThat(first(reviewer.get("views"), "key", "REVIEW").get("visible").asBoolean()).isFalse();
        assertThat(first(reviewer.get("views"), "key", "CHECKS").get("visible").asBoolean()).isTrue();

        JsonNode approver = json(get("/api/v1/offers/" + offer.get("id").asText() + "/dashboard")
            .header("X-Test-Actor", "approver.morgan"), 200);
        assertThat(first(approver.get("views"), "key", "EXPORTS").get("visible").asBoolean()).isTrue();
        assertThat(first(approver.get("views"), "key", "OFFER").get("visible").asBoolean()).isFalse();
        assertThat(first(approver.get("views"), "key", "REVIEW").get("visible").asBoolean()).isFalse();

        UUID offerId = UUID.fromString(offer.get("id").asText());
        ledger.execute("UPDATE og_offers SET state='SOURCES_PROCESSING' WHERE id=:id", Map.of("id", offerId));
        JsonNode processing = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(processing.at("/nextAction/key").asText()).isEqualTo("WAIT_FOR_SOURCES");
        assertThat(processing.at("/nextAction/href").asText()).isEqualTo("/offers/" + offerId + "/sources");

        ledger.execute("UPDATE og_offers SET state='CHANGES_REQUESTED' WHERE id=:id", Map.of("id", offerId));
        JsonNode changes = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(changes.at("/nextAction/key").asText()).isEqualTo("REVISE");
        assertThat(changes.at("/nextAction/href").asText()).isEqualTo("/offers/" + offerId + "/workspace");

        ledger.execute("UPDATE og_offers SET state='COMPLETE' WHERE id=:id", Map.of("id", offerId));
        JsonNode complete = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "approver.morgan"), 200);
        assertThat(complete.at("/nextAction/key").asText()).isEqualTo("VIEW_COMPLETE");
        assertThat(complete.at("/nextAction/href").asText()).isEqualTo("/offers/" + offerId + "/trace");
        assertThat(complete.at("/nextAction/allowedRoles/0").asText()).isEqualTo("APPROVER");
    }

    @Test
    void dashboardScopesGateAndApprovalSummariesToTheActiveRevision() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "dashboard-revision-scope-001", "author.alex", Map.of(
            "streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(),
            "title", "Revision-scoped dashboard")), 201);
        UUID offerId = UUID.fromString(offer.get("id").asText());
        UUID authorId = UUID.fromString("00000000-0000-0000-0000-000000000101");
        UUID approverId = UUID.fromString("00000000-0000-0000-0000-000000000103");
        UUID oldRevisionId = UUID.randomUUID();
        UUID currentRevisionId = UUID.randomUUID();
        UUID oldGateAttemptId = UUID.randomUUID();
        UUID oldApprovalId = UUID.randomUUID();

        ledger.insert("og_revisions", oldRevisionId, Map.of("offer_id", offerId, "revision_number", 1,
            "status", "ACTIVE", "created_by", authorId, "content_hash", "a".repeat(64)), Map.of(
                "id", oldRevisionId.toString(), "revisionNumber", 1, "status", "ACTIVE",
                "unsupportedCount", 0));
        ledger.execute("UPDATE og_offers SET state='APPROVED',active_revision_id=:revisionId WHERE id=:id",
            Map.of("id", offerId, "revisionId", oldRevisionId));
        ledger.insert("og_gate_attempts", oldGateAttemptId, Map.of("offer_id", offerId,
            "revision_id", oldRevisionId, "status", "SUCCEEDED"), Map.of(
                "id", oldGateAttemptId.toString(), "revisionId", oldRevisionId.toString(),
                "status", "SUCCEEDED"));
        ledger.insert("og_gate_results", UUID.randomUUID(), Map.of("gate_attempt_id", oldGateAttemptId,
            "offer_id", offerId, "severity", "BLOCKING", "outcome", "PASS"), Map.of());
        ledger.insert("og_gate_results", UUID.randomUUID(), Map.of("gate_attempt_id", oldGateAttemptId,
            "offer_id", offerId, "severity", "ADVISORY", "outcome", "WARNING"), Map.of());
        ledger.insert("og_approval_decisions", oldApprovalId, Map.of("offer_id", offerId,
            "revision_id", oldRevisionId, "gate_attempt_id", oldGateAttemptId, "decided_by", approverId,
            "outcome", "APPROVED"), Map.of("id", oldApprovalId.toString(), "outcome", "APPROVED",
                "decidedAt", "2026-07-10T10:00:00Z"));

        JsonNode oldDashboard = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(oldDashboard.at("/gates/latestAttemptId").asText()).isEqualTo(oldGateAttemptId.toString());
        assertThat(oldDashboard.at("/gates/advisoryWarnings").asInt()).isEqualTo(1);
        assertThat(oldDashboard.at("/gates/eligibleForApproval").asBoolean()).isTrue();
        assertThat(oldDashboard.at("/approval/status").asText()).isEqualTo("APPROVED");
        assertThat(oldDashboard.at("/approval/decisionId").asText()).isEqualTo(oldApprovalId.toString());

        ledger.insert("og_revisions", currentRevisionId, Map.of("offer_id", offerId,
            "parent_revision_id", oldRevisionId, "revision_number", 2, "status", "ACTIVE",
            "created_by", authorId, "content_hash", "b".repeat(64)), Map.of(
                "id", currentRevisionId.toString(), "revisionNumber", 2, "status", "ACTIVE",
                "unsupportedCount", 0));
        ledger.execute("UPDATE og_offers SET state='GATES_PENDING',active_revision_id=:revisionId WHERE id=:id",
            Map.of("id", offerId, "revisionId", currentRevisionId));

        JsonNode resetDashboard = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(resetDashboard.at("/gates/latestAttemptId").isNull()).isTrue();
        assertThat(resetDashboard.at("/gates/blockingFailures").asInt()).isZero();
        assertThat(resetDashboard.at("/gates/advisoryWarnings").asInt()).isZero();
        assertThat(resetDashboard.at("/gates/eligibleForApproval").asBoolean()).isFalse();
        assertThat(resetDashboard.at("/approval/status").asText()).isEqualTo("NOT_READY");
        assertThat(resetDashboard.at("/approval/decisionId").isNull()).isTrue();

        UUID currentGateAttemptId = UUID.randomUUID();
        UUID currentApprovalId = UUID.randomUUID();
        ledger.insert("og_gate_attempts", currentGateAttemptId, Map.of("offer_id", offerId,
            "revision_id", currentRevisionId, "status", "SUCCEEDED"), Map.of(
                "id", currentGateAttemptId.toString(), "revisionId", currentRevisionId.toString(),
                "status", "SUCCEEDED"));
        ledger.insert("og_gate_results", UUID.randomUUID(), Map.of("gate_attempt_id", currentGateAttemptId,
            "offer_id", offerId, "severity", "BLOCKING", "outcome", "PASS"), Map.of());
        ledger.insert("og_approval_decisions", currentApprovalId, Map.of("offer_id", offerId,
            "revision_id", currentRevisionId, "gate_attempt_id", currentGateAttemptId, "decided_by", approverId,
            "outcome", "REJECTED"), Map.of("id", currentApprovalId.toString(), "outcome", "REJECTED",
                "decidedAt", "2026-07-10T10:05:00Z"));
        ledger.execute("UPDATE og_offers SET state='CHANGES_REQUESTED' WHERE id=:id", Map.of("id", offerId));

        JsonNode currentDashboard = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(currentDashboard.at("/gates/latestAttemptId").asText())
            .isEqualTo(currentGateAttemptId.toString());
        assertThat(currentDashboard.at("/gates/eligibleForApproval").asBoolean()).isTrue();
        assertThat(currentDashboard.at("/approval/status").asText()).isEqualTo("REJECTED");
        assertThat(currentDashboard.at("/approval/decisionId").asText()).isEqualTo(currentApprovalId.toString());

        ledger.execute("UPDATE og_offers SET state='DRAFT',active_revision_id=NULL WHERE id=:id",
            Map.of("id", offerId));
        JsonNode noActiveDashboard = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(noActiveDashboard.at("/gates/latestAttemptId").isNull()).isTrue();
        assertThat(noActiveDashboard.at("/gates/eligibleForApproval").asBoolean()).isFalse();
        assertThat(noActiveDashboard.at("/approval/status").asText()).isEqualTo("NOT_READY");
        assertThat(noActiveDashboard.at("/approval/decisionId").isNull()).isTrue();
    }

    @Test
    void publicationRejectsTemplateVersionsThatAreNotAnalyzedAndLinkedToTheDraft() throws Exception {
        JsonNode draft = createDraft("invalid_template_stream");
        Map<String, Object> update = objectMapper.convertValue(draft, Map.class);
        update.put("expectedDraftRevision", 0);
        update.put("deliverables", List.of(
            Map.of("key", "web_offer", "kind", "WEB_OFFER", "required", true),
            Map.of("key", "offer_docx", "kind", "DOCX", "required", true,
                "templateVersionId", UUID.randomUUID().toString()),
            Map.of("key", "pricing_xlsx", "kind", "XLSX", "required", true,
                "templateVersionId", LedgerSeeder.XLSX_TEMPLATE_ID.toString()),
            Map.of("key", "traceability_manifest", "kind", "TRACEABILITY_MANIFEST", "required", true)));
        json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "invalid-template-save-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);

        JsonNode problem = json(post("/api/v1/admin/stream-versions/{id}/publish", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "invalid-template-publish-001"),
            422);
        assertThat(problem.get("code").asText()).isEqualTo("STREAM_DEFINITION_INVALID");
        assertThat(problem.get("violations").toString())
            .contains("deliverables.DOCX.templateVersionId",
                "Choose an analyzed DOCX output template linked to this draft.");
    }

    @Test
    void publicationRejectsMissingUnlinkedAndTypeConflictingTemplateBindings() throws Exception {
        JsonNode draft = createDraft("invalid_binding_stream");
        JsonNode template = uploadTemplate(draft.get("id").asText(), "binding-docx-001", "binding_docx",
            "Binding document", 0, "binding.docx", OfficeTemplateAnalyzer.DOCX, docxTemplate());
        JsonNode latest = latestDraft(draft.get("id").asText());
        Map<String, Object> update = objectMapper.convertValue(latest, Map.class);
        update.put("expectedDraftRevision", 1);
        update.put("canonicalFields", List.of(
            Map.of("key", "summary_text", "label", "Summary", "dataType", "TEXT", "required", true,
                "sourcePolicy", "SOURCE_REQUIRED"),
            Map.of("key", "annual_price", "label", "Annual price", "dataType", "CURRENCY", "required", false,
                "sourcePolicy", "OPTIONAL")));
        update.put("webView", Map.of("key", "offer", "name", "Offer", "sections", List.of(Map.of(
            "key", "summary", "title", "Summary", "componentType", "RICH_TEXT",
            "fieldKeys", List.of("summary_text"), "displayOrder", 0))));
        update.put("templateBindings", List.of(
            Map.of("key", "type_conflict", "templateVersionId", template.get("id").asText(),
                "regionKey", "heading_1", "canonicalFieldKey", "annual_price", "direction", "BINDS_TO"),
            Map.of("key", "missing_region", "templateVersionId", template.get("id").asText(),
                "regionKey", "does_not_exist", "canonicalFieldKey", "summary_text", "direction", "BINDS_TO"),
            Map.of("key", "unlinked_template", "templateVersionId", UUID.randomUUID().toString(),
                "regionKey", "heading_1", "canonicalFieldKey", "summary_text", "direction", "BINDS_TO")));
        json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "invalid-binding-save-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);

        JsonNode problem = json(post("/api/v1/admin/stream-versions/{id}/publish", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "invalid-binding-publish-001"),
            422);
        assertThat(problem.get("code").asText()).isEqualTo("STREAM_DEFINITION_INVALID");
        String violations = problem.get("violations").toString();
        assertThat(violations).contains(
            "templateBindings[0].canonicalFieldKey", "TEXT template regions cannot bind to CURRENCY",
            "templateBindings[1].regionKey", "Choose a region from the linked immutable template analysis",
            "templateBindings[2].templateVersionId", "Choose an analyzed template linked to this draft");
    }

    @Test
    void configuredStreamDrivesWebRevisionPinnedRuntimeAndUploadedTemplateExports() throws Exception {
        JsonNode draft = createDraft("configured_offer_stream");
        JsonNode docx = uploadTemplate(draft.get("id").asText(), "configured-docx-001", "offer_docx",
            "Configured offer document", 0, "configured-offer.docx", OfficeTemplateAnalyzer.DOCX,
            docxTemplate());
        JsonNode xlsx = uploadTemplate(draft.get("id").asText(), "configured-xlsx-001", "pricing_xlsx",
            "Configured pricing workbook", 1, "configured-pricing.xlsx", OfficeTemplateAnalyzer.XLSX,
            xlsxTemplate());

        JsonNode latest = latestDraft(draft.get("id").asText());
        Map<String, Object> update = objectMapper.convertValue(latest, Map.class);
        update.put("expectedDraftRevision", 2);
        update.put("canonicalFields", List.of(
            Map.of("key", "solution_overview", "label", "Solution overview", "dataType", "TEXT",
                "required", true, "sourcePolicy", "SOURCE_REQUIRED"),
            Map.of("key", "base_price", "label", "Base price", "dataType", "CURRENCY",
                "required", true, "sourcePolicy", "SOURCE_REQUIRED"),
            Map.of("key", "annual_price", "label", "Annual price", "dataType", "CURRENCY",
                "required", true, "sourcePolicy", "CALCULATED")));
        update.put("webView", Map.of("key", "configured_offer", "name", "Configured offer",
            "sections", List.of(
                Map.of("key", "solution", "title", "Proposed solution", "componentType", "RICH_TEXT",
                    "fieldKeys", List.of("solution_overview"), "displayOrder", 0),
                Map.of("key", "commercial", "title", "Commercial summary", "componentType", "PRICING_TABLE",
                    "fieldKeys", List.of("annual_price"), "displayOrder", 1))));
        update.put("deliverables", List.of(
            Map.of("key", "web_offer", "kind", "WEB_OFFER", "required", true),
            Map.of("key", "offer_docx", "kind", "DOCX", "required", true,
                "templateVersionId", docx.get("id").asText()),
            Map.of("key", "pricing_xlsx", "kind", "XLSX", "required", true,
                "templateVersionId", xlsx.get("id").asText()),
            Map.of("key", "traceability_manifest", "kind", "TRACEABILITY_MANIFEST", "required", true)));
        update.put("templateBindings", List.of(
            Map.of("key", "solution_to_docx", "templateVersionId", docx.get("id").asText(),
                "regionKey", "heading_1", "canonicalFieldKey", "solution_overview", "direction", "BINDS_TO"),
            Map.of("key", "price_to_xlsx", "templateVersionId", xlsx.get("id").asText(),
                "regionKey", "cell_pricing_b2", "canonicalFieldKey", "annual_price", "direction", "BINDS_TO")));
        update.put("calculations", List.of(Map.of("key", "annual_price_calculation", "name", "Annual price",
            "outputFieldKey", "annual_price", "missingInputBehavior", "FAIL", "roundingScale", 2,
            "expression", Map.of("operator", "MULTIPLY", "operands", List.of(
                Map.of("operator", "INPUT", "fieldKey", "base_price", "operands", List.of()),
                Map.of("operator", "CONSTANT", "numberValue", 2, "operands", List.of()))))));
        update.put("generationRuntime", Map.of("presetKey", "spring-profile-default", "model", "test-model",
            "parameters", Map.of("temperature", 0.65, "maxTokens", 1337, "timeoutSeconds", 45)));
        JsonNode saved = json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "configured-stream-save-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);
        assertThat(saved.get("draftRevision").asLong()).isEqualTo(3);
        JsonNode validation = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/validations", "configured-stream-validation-001", Map.of("expectedDraftRevision", 3)), 201);
        assertThat(validation.get("valid").asBoolean()).isTrue();
        assertThat(validation.get("groups")).isEmpty();
        assertThat(validation.get("configurationHash").asText()).hasSize(64);
        runtimes.overrideForTest("published-provider", "published-model");
        JsonNode published = json(post("/api/v1/admin/stream-versions/{id}/publish", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "configured-stream-publish-001"),
            200);
        assertThat(published.get("definitionHash").asText()).hasSize(64);
        assertThat(published.at("/generationRuntime/parameters/temperature").asDouble()).isEqualTo(0.65);
        assertThat(published.at("/generationRuntime/configurationHash").asText()).hasSize(64);
        assertThat(published.at("/generationRuntime/provider").asText()).isEqualTo("published-provider");
        assertThat(published.at("/generationRuntime/model").asText()).isEqualTo("published-model");
        runtimes.overrideForTest("later-provider", "later-model");

        JsonNode offer = json(postJson("/api/v1/offers", "configured-offer-001", "author.alex", Map.of(
            "streamVersionId", draft.get("id").asText(), "title", "Configured transport support")), 201);
        String offerId = offer.get("id").asText();
        JsonNode acceptedSource = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(new MockMultipartFile("file", "requirements.txt", "text/plain",
                "1000 annual base price. The service must provide a four-hour response target.\n"
                    .getBytes(StandardCharsets.UTF_8)))
            .param("inputDefinitionKey", "requirements").param("logicalName", "Customer requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "configured-source-001"), 202);
        awaitStatus("/api/v1/source-versions/" + acceptedSource.get("id").asText(), "author.alex", "SUCCEEDED");

        JsonNode acceptedGeneration = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "configured-generation-001", "author.alex", Map.of("mode", "REPLAY")), 202);
        assertThat(acceptedGeneration.get("generationRuntime"))
            .isEqualTo(published.get("generationRuntime"));
        JsonNode completedGeneration = awaitStatus("/api/v1/generation-attempts/"
            + acceptedGeneration.get("id").asText(), "author.alex", "SUCCEEDED");
        String baseRevisionId = completedGeneration.get("resultingRevisionId").asText();
        JsonNode revision = json(get("/api/v1/revisions/{id}", baseRevisionId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(revision.get("schemaVersion").asInt()).isEqualTo(2);
        assertThat(revision.at("/normalizedContent/webViewKey").asText()).isEqualTo("configured_offer");
        assertThat(revision.at("/normalizedContent/fields/solution_overview").asText()).isNotBlank();
        assertThat(revision.at("/normalizedContent/fields/base_price").decimalValue())
            .isEqualByComparingTo("1000");
        assertThat(revision.at("/normalizedContent/fields/annual_price").decimalValue())
            .isEqualByComparingTo("2000");
        assertThat(revision.at("/normalizedContent/sections/1/citations")).isNotEmpty();
        assertThat(revision.at("/normalizedContent/executiveSummary").isMissingNode()).isTrue();
        assertThat(revision.get("contentUnits").findValuesAsText("stableKey"))
            .containsExactly("solution", "commercial");

        JsonNode baseSolution = first(revision.get("contentUnits"), "stableKey", "solution");
        JsonNode baseCommercial = first(revision.get("contentUnits"), "stableKey", "commercial");
        assertThat(baseSolution.get("citations")).isNotEmpty();
        assertThat(baseCommercial.get("citations")).isNotEmpty();
        String baseContentHash = revision.get("contentHash").asText();
        JsonNode baseContentUnits = revision.get("contentUnits").deepCopy();

        Map<String, Object> correctedContent = normalizedContent(revision);
        setManualField(correctedContent, "solution_overview", "Author-corrected four-hour support coverage.");
        JsonNode manual = json(postJson("/api/v1/revisions/" + baseRevisionId + "/manual-revisions",
            "configured-manual-001", "author.alex", Map.of(
                "reason", "Clarify the source-backed service scope.",
                "normalizedContent", correctedContent, "expectedActiveRevisionId", baseRevisionId)), 201);
        assertThat(manual.get("schemaVersion").asInt()).isEqualTo(2);
        assertThat(manual.get("parentRevisionId").asText()).isEqualTo(baseRevisionId);
        assertThat(manual.get("changeReason").asText()).isEqualTo("Clarify the source-backed service scope.");
        assertThat(manual.get("createdBy").asText()).isNotBlank();
        assertThat(textValues(manual.get("changedFieldKeys"))).contains("solution_overview");
        assertThat(textValues(manual.get("affectedSectionKeys"))).containsExactly("solution");
        assertThat(manual.at("/normalizedContent/fields/solution_overview").asText())
            .isEqualTo("Author-corrected four-hour support coverage.");
        assertThat(manual.at("/normalizedContent/sections/0/fields/solution_overview").asText())
            .isEqualTo("Author-corrected four-hour support coverage.");
        JsonNode manualSolution = first(manual.get("contentUnits"), "stableKey", "solution");
        JsonNode manualCommercial = first(manual.get("contentUnits"), "stableKey", "commercial");
        assertThat(manualSolution.at("/content/fields/solution_overview").asText())
            .isEqualTo("Author-corrected four-hour support coverage.");
        assertThat(manualSolution.get("supportStatus").asText()).isEqualTo("UNSUPPORTED");
        assertThat(manualSolution.get("citations")).isEmpty();
        assertThat(manual.get("unsupportedCount").asInt()).isEqualTo(1);
        assertThat(textValues(manual.get("removedCitationIds")))
            .containsExactlyElementsOf(baseSolution.get("citations").findValuesAsText("id"));
        assertThat(manualCommercial).isEqualTo(baseCommercial);

        Map<String, Object> priceCorrection = normalizedContent(revision);
        setManualField(priceCorrection, "base_price", 1200);
        JsonNode recalculated = json(postJson("/api/v1/revisions/" + baseRevisionId + "/manual-revisions",
            "configured-manual-calculation-001", "author.alex", Map.of(
                "reason", "Correct the source price and recalculate the annual amount.",
                "normalizedContent", priceCorrection, "expectedActiveRevisionId", baseRevisionId)), 201);
        assertThat(recalculated.at("/normalizedContent/fields/base_price").decimalValue())
            .isEqualByComparingTo("1200");
        assertThat(recalculated.at("/normalizedContent/fields/annual_price").decimalValue())
            .isEqualByComparingTo("2400");
        assertThat(recalculated.at("/normalizedContent/sections/1/fields/annual_price").decimalValue())
            .isEqualByComparingTo("2400");
        assertThat(first(recalculated.get("contentUnits"), "stableKey", "commercial")
            .get("supportStatus").asText()).isEqualTo("UNSUPPORTED");
        assertThat(first(recalculated.get("contentUnits"), "stableKey", "manual_field_base_price")
            .get("supportStatus").asText()).isEqualTo("UNSUPPORTED");
        assertThat(textValues(recalculated.get("changedFieldKeys")))
            .contains("base_price", "annual_price");
        assertThat(recalculated.get("unsupportedCount").asInt()).isEqualTo(2);

        int revisionsBeforeRejectedManual = json(get("/api/v1/offers/" + offerId + "/revisions")
            .header("X-Test-Actor", "author.alex"), 200).size();
        Map<String, Object> unknownField = normalizedContent(revision);
        fields(unknownField).put("unknown_field", "not configured");
        assertManualRejected(baseRevisionId, "configured-manual-unknown-001", unknownField,
            "MANUAL_FIELD_SET_INVALID");

        Map<String, Object> structuralChange = normalizedContent(revision);
        structuralChange.put("webViewKey", "forged_view");
        assertManualRejected(baseRevisionId, "configured-manual-structure-001", structuralChange,
            "MANUAL_STRUCTURE_IMMUTABLE");

        Map<String, Object> invalidType = normalizedContent(revision);
        setManualField(invalidType, "solution_overview", 42);
        assertManualRejected(baseRevisionId, "configured-manual-type-001", invalidType,
            "MANUAL_FIELD_TYPE_INVALID");

        Map<String, Object> complexEdit = normalizedContent(revision);
        setManualField(complexEdit, "solution_overview", List.of("unsupported", "complex", "edit"));
        assertManualRejected(baseRevisionId, "configured-manual-complex-001", complexEdit,
            "MANUAL_COMPLEX_FIELD_NOT_EDITABLE");

        Map<String, Object> calculatedEdit = normalizedContent(revision);
        setManualField(calculatedEdit, "annual_price", 9999);
        assertManualRejected(baseRevisionId, "configured-manual-calculated-001", calculatedEdit,
            "MANUAL_CALCULATED_FIELD_NOT_EDITABLE");

        assertManualRejected(baseRevisionId, "configured-manual-noop-001", normalizedContent(revision),
            "MANUAL_REVISION_NO_CHANGES");
        assertThat(json(get("/api/v1/offers/" + offerId + "/revisions")
            .header("X-Test-Actor", "author.alex"), 200)).hasSize(revisionsBeforeRejectedManual);
        JsonNode retainedBase = json(get("/api/v1/revisions/{id}", baseRevisionId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(retainedBase.get("contentHash").asText()).isEqualTo(baseContentHash);
        assertThat(retainedBase.get("contentUnits")).isEqualTo(baseContentUnits);

        JsonNode feedback = json(postJson("/api/v1/revisions/" + baseRevisionId + "/feedback",
            "configured-feedback-001", "reviewer.riley", Map.of("category", "COMPLETENESS", "severity", "MEDIUM",
                "requestedChange", "Confirm the support coverage.",
                "expectedOutcome", "State the service response target.")), 201);
        JsonNode candidateAttempt = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "configured-candidate-001", "reviewer.riley", Map.of("mode", "REPLAY",
                "baseRevisionId", baseRevisionId, "feedbackIds", List.of(feedback.get("id").asText()))), 202);
        JsonNode completedCandidate = awaitStatus("/api/v1/generation-attempts/"
            + candidateAttempt.get("id").asText(), "reviewer.riley", "SUCCEEDED");
        String candidateRevisionId = completedCandidate.get("resultingRevisionId").asText();
        json(postJson("/api/v1/revisions/" + candidateRevisionId + "/decisions", "configured-promote-001",
            "multi.taylor", Map.of("outcome", "PROMOTED", "reason", "Configuration verified.",
                "expectedActiveRevisionId", baseRevisionId)), 201);
        JsonNode gateAttempt = json(post("/api/v1/revisions/{id}/gate-evaluations", candidateRevisionId)
            .header("X-Test-Actor", "reviewer.riley").header("Idempotency-Key", "configured-gates-001"), 202);
        JsonNode gates = awaitStatus("/api/v1/gate-evaluation-attempts/" + gateAttempt.get("id").asText(),
            "reviewer.riley", "SUCCEEDED");
        assertThat(gates.get("results").findValuesAsText("outcome")).containsOnly("PASS");
        JsonNode approval = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/approval-decisions",
            "configured-approval-001", "approver.morgan", Map.of("outcome", "APPROVED",
                "reason", "Independent review complete.", "gateEvaluationAttemptId", gates.get("id").asText(),
                "expectedActiveRevisionId", candidateRevisionId)), 201);
        JsonNode exportAttempt = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/export-attempts",
            "configured-export-001", "approver.morgan", Map.of("approvalDecisionId", approval.get("id").asText(),
                "expectedActiveRevisionId", candidateRevisionId)), 202);
        JsonNode completedExport = awaitStatus("/api/v1/export-attempts/" + exportAttempt.get("id").asText(),
            "approver.morgan", "SUCCEEDED");
        assertThat(first(completedExport.get("assets"), "kind", "DOCX").get("templateVersionId").asText())
            .isEqualTo(docx.get("id").asText());
        assertThat(first(completedExport.get("assets"), "kind", "XLSX").get("templateVersionId").asText())
            .isEqualTo(xlsx.get("id").asText());

        JsonNode replacement = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(new MockMultipartFile("file", "requirements-v2.txt", "text/plain",
                "1200 replacement annual base price.".getBytes(StandardCharsets.UTF_8)))
            .param("inputDefinitionKey", "requirements").param("logicalName", "Customer requirements v2")
            .param("sourceResourceId", acceptedSource.get("sourceResourceId").asText())
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "configured-source-v2-001"), 202);
        awaitStatus("/api/v1/source-versions/" + replacement.get("id").asText(), "author.alex", "SUCCEEDED");
        JsonNode dashboard = json(get("/api/v1/offers/" + offerId + "/dashboard")
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(dashboard.at("/sources/required").asInt()).isEqualTo(1);
        assertThat(dashboard.at("/sources/ready").asInt()).isEqualTo(1);
        assertThat(dashboard.at("/sources/processing").asInt()).isZero();
        assertThat(dashboard.at("/sources/failed").asInt()).isZero();
    }

    @Test
    void validationSnapshotGroupsAuthoritativeIssuesAndIsIdempotentWithoutDraftMutation() throws Exception {
        JsonNode draft = createDraft("validation_snapshot_stream");
        String beforeHash = objectMapper.writeValueAsString(draft);
        JsonNode first = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/validations", "validation-snapshot-001", Map.of("expectedDraftRevision", 0)), 201);
        assertThat(first.get("valid").asBoolean()).isFalse();
        assertThat(first.get("groups").findValuesAsText("step")).contains("checks");
        assertThat(first.get("groups").toString())
            .contains("Select an output template for the Word document.")
            .contains("Select an output template for the pricing workbook.");
        JsonNode repeated = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/validations", "validation-snapshot-001", Map.of("expectedDraftRevision", 0)), 201);
        assertThat(repeated).isEqualTo(first);
        JsonNode unchanged = latestDraft(draft.get("id").asText());
        assertThat(unchanged.get("draftRevision").asLong()).isZero();
        assertThat(objectMapper.writeValueAsString(unchanged)).isEqualTo(beforeHash);

        JsonNode audit = json(get("/api/v1/audit-events").param("entityType", "STREAM_VERSION_VALIDATION")
            .param("entityId", first.get("id").asText()).header("X-Test-Actor", "admin.sam"), 200);
        assertThat(audit).hasSize(1);
        assertThat(audit.get(0).at("/evidence/validationSnapshot/id").asText())
            .isEqualTo(first.get("id").asText());

        JsonNode otherDraft = createDraft("validation_scope_stream");
        JsonNode reuse = json(adminPost("/api/v1/admin/stream-versions/" + otherDraft.get("id").asText()
            + "/validations", "validation-snapshot-001", Map.of("expectedDraftRevision", 0)), 409);
        assertThat(reuse.get("code").asText()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
    }

    @Test
    void validationRejectsCalculationCyclesInvalidArityAndSchemaDowngrades() throws Exception {
        JsonNode draft = createDraft("calculation_validation_stream");
        Map<String, Object> update = objectMapper.convertValue(draft, Map.class);
        update.put("expectedDraftRevision", 0);
        update.put("schemaVersion", 2);
        update.put("canonicalFields", List.of(
            Map.of("key", "source_amount", "label", "Source amount", "dataType", "CURRENCY",
                "required", true, "sourcePolicy", "SOURCE_REQUIRED"),
            Map.of("key", "calculated_a", "label", "Calculated A", "dataType", "CURRENCY",
                "required", true, "sourcePolicy", "CALCULATED"),
            Map.of("key", "calculated_b", "label", "Calculated B", "dataType", "CURRENCY",
                "required", true, "sourcePolicy", "CALCULATED"),
            Map.of("key", "bad_arity", "label", "Bad arity", "dataType", "CURRENCY",
                "required", false, "sourcePolicy", "CALCULATED")));
        update.put("webView", Map.of("key", "offer", "name", "Offer", "sections", List.of(Map.of(
            "key", "pricing", "title", "Pricing", "componentType", "METRIC",
            "fieldKeys", List.of("calculated_a", "calculated_b", "bad_arity"), "displayOrder", 0))));
        update.put("calculations", List.of(
            calculation("calculate_a", "calculated_a", input("calculated_b")),
            calculation("calculate_b", "calculated_b", input("calculated_a")),
            calculation("bad_subtract", "bad_arity", Map.of("operator", "SUBTRACT",
                "operands", List.of(input("source_amount"))))));
        JsonNode saved = json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "calculation-save-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(update)), 200);

        JsonNode validation = json(adminPost("/api/v1/admin/stream-versions/" + draft.get("id").asText()
            + "/validations", "calculation-validation-001",
            Map.of("expectedDraftRevision", saved.get("draftRevision").asLong())), 201);
        assertThat(validation.get("valid").asBoolean()).isFalse();
        assertThat(validation.get("groups").findValuesAsText("step")).contains("calculations");
        assertThat(validation.get("groups").toString())
            .contains("Calculated fields must form an acyclic dependency graph.",
                "SUBTRACT has an invalid number of operands.");

        Map<String, Object> downgrade = objectMapper.convertValue(saved, Map.class);
        downgrade.put("expectedDraftRevision", 1);
        downgrade.put("schemaVersion", 1);
        JsonNode problem = json(put("/api/v1/admin/stream-versions/{id}", draft.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "schema-downgrade-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(downgrade)), 422);
        assertThat(problem.get("code").asText()).isEqualTo("STREAM_SCHEMA_DOWNGRADE_NOT_ALLOWED");
    }

    private Map<String, Object> calculation(String key, String output, Map<String, Object> expression) {
        return Map.of("key", key, "name", key, "outputFieldKey", output, "expression", expression,
            "missingInputBehavior", "FAIL", "roundingScale", 2);
    }

    private Map<String, Object> input(String fieldKey) {
        return Map.of("operator", "INPUT", "fieldKey", fieldKey, "operands", List.of());
    }

    private JsonNode createDraft(String streamKey) throws Exception {
        return json(adminPost("/api/v1/admin/streams", "create-" + streamKey,
            Map.of("streamKey", streamKey, "name", "Studio " + streamKey)), 201);
    }

    private JsonNode latestDraft(String streamId) throws Exception {
        return first(json(get("/api/v1/admin/streams?status=DRAFT")
            .header("X-Test-Actor", "admin.sam"), 200), "id", streamId);
    }

    private JsonNode uploadTemplate(String streamId, String idempotencyKey, String templateKey, String name,
                                    long expectedDraftRevision, String fileName, String mediaType, byte[] bytes)
            throws Exception {
        return json(multipart("/api/v1/admin/stream-versions/{id}/templates", streamId)
            .file(new MockMultipartFile("file", fileName, mediaType, bytes))
            .param("templateKey", templateKey).param("name", name).param("purpose", "OUTPUT")
            .param("expectedDraftRevision", Long.toString(expectedDraftRevision))
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", idempotencyKey), 201);
    }

    private JsonNode awaitProposal(String streamId, String proposalId) throws Exception {
        JsonNode proposal = awaitTerminalProposal(streamId, proposalId);
        assertThat(proposal.get("status").asText()).isNotEqualTo("FAILED");
        return proposal;
    }

    private JsonNode awaitTerminalProposal(String streamId, String proposalId) throws Exception {
        long deadline = System.nanoTime() + ASYNC_TIMEOUT.toNanos();
        JsonNode proposal = null;
        do {
            JsonNode proposals = json(get("/api/v1/admin/stream-versions/" + streamId
                + "/configuration-proposals").header("X-Test-Actor", "admin.sam"), 200);
            proposal = first(proposals, "id", proposalId);
            if (List.of("READY_FOR_REVIEW", "FAILED", "STALE").contains(proposal.get("status").asText())) {
                return proposal;
            }
            Thread.sleep(20);
        } while (System.nanoTime() < deadline);
        throw new AssertionError("Proposal did not complete; last state was " + proposal);
    }

    private JsonNode awaitStatus(String path, String actor, String expectedStatus) throws Exception {
        long deadline = System.nanoTime() + ASYNC_TIMEOUT.toNanos();
        JsonNode current = null;
        do {
            current = json(get(path).header("X-Test-Actor", actor), 200);
            if (expectedStatus.equals(current.path("status").asText())) {
                return current;
            }
            if (List.of("FAILED", "CANCELLED").contains(current.path("status").asText())) {
                break;
            }
            Thread.sleep(20);
        } while (System.nanoTime() < deadline);
        throw new AssertionError("Expected " + expectedStatus + " but got " + current);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> normalizedContent(JsonNode revision) {
        return objectMapper.convertValue(revision.get("normalizedContent"), Map.class);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fields(Map<String, Object> content) {
        return (Map<String, Object>) content.get("fields");
    }

    @SuppressWarnings("unchecked")
    private void setManualField(Map<String, Object> content, String fieldKey, Object value) {
        fields(content).put(fieldKey, value);
        for (Map<String, Object> section : (List<Map<String, Object>>) content.get("sections")) {
            Map<String, Object> sectionFields = (Map<String, Object>) section.get("fields");
            if (sectionFields.containsKey(fieldKey)) {
                sectionFields.put(fieldKey, value);
            }
        }
    }

    private void assertManualRejected(String revisionId, String idempotencyKey,
                                      Map<String, Object> normalizedContent, String code) throws Exception {
        JsonNode problem = json(postJson("/api/v1/revisions/" + revisionId + "/manual-revisions",
            idempotencyKey, "author.alex", Map.of("reason", "Rejected manual correction.",
                "normalizedContent", normalizedContent, "expectedActiveRevisionId", revisionId)), 422);
        assertThat(problem.get("code").asText()).isEqualTo(code);
    }

    private List<String> textValues(JsonNode array) {
        List<String> result = new ArrayList<>();
        array.forEach(item -> result.add(item.asText()));
        return result;
    }

    private JsonNode first(JsonNode array, String field, String value) {
        for (JsonNode item : array) {
            if (value.equals(item.path(field).asText())) {
                return item;
            }
        }
        throw new AssertionError("Missing " + field + "=" + value + " in " + array);
    }

    private byte[] docxTemplate() throws Exception {
        try (var document = new XWPFDocument(); var output = new ByteArrayOutputStream()) {
            var heading = document.createParagraph();
            heading.setStyle("Heading1");
            heading.createRun().setText("Maintenance scope");
            document.createParagraph().createRun().setText("Customer {{customer_name}}");
            var table = document.createTable(2, 2);
            table.getRow(0).getCell(0).setText("Service");
            table.getRow(0).getCell(1).setText("Price");
            document.write(output);
            return output.toByteArray();
        }
    }

    private byte[] xlsxTemplate() throws Exception {
        try (var workbook = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Pricing");
            sheet.createRow(0).createCell(0).setCellValue("Annual price");
            sheet.createRow(1).createCell(0).setCellValue(1000);
            sheet.getRow(1).createCell(1).setCellFormula("A2*1.15");
            workbook.write(output);
            return output.toByteArray();
        }
    }

    private MockHttpServletRequestBuilder adminPost(String path, String key, Object body) throws Exception {
        return postJson(path, key, "admin.sam", body);
    }

    private MockHttpServletRequestBuilder postJson(String path, String key, String actor, Object body)
            throws Exception {
        return post(path).header("X-Test-Actor", actor).header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body));
    }

    private JsonNode json(MockHttpServletRequestBuilder request, int expectedStatus) throws Exception {
        String body = mvc.perform(request).andExpect(status().is(expectedStatus))
            .andReturn().getResponse().getContentAsString();
        return body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }
}
