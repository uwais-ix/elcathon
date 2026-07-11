package com.elcathon.offerengine.v1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.elcathon.offerengine.v1.application.AiRuntimeCatalog;
import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.integration.TestLiveGenerationClient;
import com.elcathon.offerengine.v1.persistence.LedgerSeeder;
import com.elcathon.offerengine.v1.persistence.RetrievalLedger;
import com.elcathon.offerengine.v1.testsupport.ExecutionControl;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class OfferLifecycleIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired OfferWorkflowService workflow;
    @Autowired ExecutionControl controls;
    @Autowired RetrievalLedger retrieval;
    @Autowired NamedParameterJdbcTemplate jdbc;
    @Autowired AiRuntimeCatalog runtimes;
    @Autowired TestLiveGenerationClient liveClient;

    @BeforeEach
    void reset() {
        workflow.resetForE2e(Instant.parse("2026-07-10T10:00:00Z"));
        runtimes.resetTestOverride();
        liveClient.reset();
    }

    @Test
    void completeOfferPathRetainsImmutableFeedbackTraceAndCheckedExports() throws Exception {
        JsonNode createdOffer = json(postJson("/api/v1/offers", "author.alex", "offer-create-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Metro fleet care")), 201);
        String offerId = createdOffer.get("id").asText();

        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Availability must reach 99.5%.\nPreventive service is monthly.\n".getBytes(StandardCharsets.UTF_8));
        JsonNode acceptedSource = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(sourceFile).param("inputDefinitionKey", "requirements")
            .param("logicalName", "Customer requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "source-upload-001"), 202);
        assertThat(acceptedSource.get("status").asText()).isEqualTo("PENDING");
        JsonNode source = await("/api/v1/source-versions/" + acceptedSource.get("id").asText(),
            "author.alex", "SUCCEEDED");
        assertThat(source.at("/chunks/0/locator/kind").asText()).isEqualTo("line");
        assertThat(retrieval.diagnostics()).containsEntry("database", "H2")
            .containsEntry("pgvectorEnabled", false).containsEntry("sourceChunks", 2L);
        Map<String, Object> activeChunk = jdbc.queryForMap(
            "SELECT * FROM og_source_chunks WHERE source_version_id=:sourceVersionId ORDER BY ordinal LIMIT 1",
            Map.of("sourceVersionId", UUID.fromString(source.get("id").asText())));
        UUID foreignModelChunkId = UUID.randomUUID();
        ObjectNode foreignModelPayload = (ObjectNode) objectMapper.readTree(String.valueOf(activeChunk.get("payload")));
        foreignModelPayload.put("id", foreignModelChunkId.toString());
        foreignModelPayload.put("embeddingModelKey", "foreign-model-v2");
        jdbc.update("INSERT INTO og_source_chunks (id, offer_id, source_version_id, ordinal, chunk_hash, "
                + "embedding_model_key, embedding, payload) VALUES (:id, :offerId, :sourceVersionId, :ordinal, "
                + ":chunkHash, :modelKey, :embedding, :payload)", Map.of("id", foreignModelChunkId,
                    "offerId", UUID.fromString(offerId),
                    "sourceVersionId", UUID.fromString(source.get("id").asText()),
                    "ordinal", activeChunk.get("ordinal"), "chunkHash", activeChunk.get("chunk_hash"),
                    "modelKey", "foreign-model-v2", "embedding", activeChunk.get("embedding"),
                    "payload", objectMapper.writeValueAsString(foreignModelPayload)));
        mvc.perform(get("/api/v1/source-versions/{id}/content", source.get("id").asText())
                .header("X-Test-Actor", "author.alex"))
            .andExpect(status().isOk());

        controls.block("REPLAY_AI");
        JsonNode acceptedGeneration = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "generation-replay-001", Map.of("mode", "REPLAY")), 202);
        assertThat(acceptedGeneration.get("status").asText()).isEqualTo("PENDING");
        assertThat(acceptedGeneration.get("retrievalSnapshotId").asText()).isNotBlank();
        assertThat(acceptedGeneration.at("/retrievalSnapshot/embeddingModelKey").asText())
            .isEqualTo(RetrievalLedger.MODEL_KEY);
        assertThat(acceptedGeneration.at("/retrievalSnapshot/snapshotHash").asText()).hasSize(64);
        assertThat(acceptedGeneration.at("/retrievalSnapshot/items")).hasSize(2);
        assertThat(acceptedGeneration.at("/retrievalSnapshot/items").findValuesAsText("sourceChunkId"))
            .doesNotContain(foreignModelChunkId.toString());
        assertThat(acceptedGeneration.at("/retrievalSnapshot/configuration/algorithmKey").asText())
            .isEqualTo("HASHED_TOKEN_COSINE_V1");
        assertThat(acceptedGeneration.at("/retrievalSnapshot/configuration/searchMode").asText())
            .isEqualTo("EXACT_SOURCE_SCOPE");
        assertThat(acceptedGeneration.at("/retrievalSnapshot/configuration/maxResults").asInt()).isEqualTo(12);
        assertThat(acceptedGeneration.at("/retrievalSnapshot/sourceVersionIds")).hasSize(1);
        assertThat(acceptedGeneration.at("/retrievalSnapshot/sourceVersionIds/0").asText())
            .isEqualTo(source.get("id").asText());
        JsonNode firstRetrievalItem = acceptedGeneration.at("/retrievalSnapshot/items/0");
        assertThat(firstRetrievalItem.get("id").asText())
            .isNotEqualTo(firstRetrievalItem.get("sourceChunkId").asText());
        UUID snapshotId = UUID.fromString(acceptedGeneration.get("retrievalSnapshotId").asText());
        assertThat(jdbc.queryForObject(
            "SELECT id FROM og_retrieval_snapshot_items WHERE retrieval_snapshot_id=:snapshotId AND rank=1",
            Map.of("snapshotId", snapshotId), UUID.class)).hasToString(firstRetrievalItem.get("id").asText());
        assertThat(jdbc.queryForObject(
            "SELECT offer_id FROM og_retrieval_snapshot_items WHERE retrieval_snapshot_id=:snapshotId AND rank=1",
            Map.of("snapshotId", snapshotId), UUID.class)).hasToString(offerId);
        assertThat(jdbc.queryForObject("SELECT created_at FROM og_retrieval_snapshots WHERE id=:id",
            Map.of("id", snapshotId), OffsetDateTime.class).toInstant())
            .isEqualTo(Instant.parse(acceptedGeneration.at("/retrievalSnapshot/createdAt").asText()));
        UUID generationPolicyVersionId = UUID.fromString(
            acceptedGeneration.get("generationPolicyVersionId").asText());
        RetrievalLedger.Snapshot authoritativeSnapshot = retrieval.loadSnapshotEvidence(snapshotId,
            UUID.fromString(offerId), generationPolicyVersionId);
        assertThat(authoritativeSnapshot.payload().get("snapshotHash"))
            .isEqualTo(acceptedGeneration.at("/retrievalSnapshot/snapshotHash").asText());
        assertThatThrownBy(() -> retrieval.loadSnapshotEvidence(snapshotId, UUID.randomUUID(),
            generationPolicyVersionId)).isInstanceOf(RetrievalLedger.RetrievalIntegrityException.class)
            .hasMessageContaining("offer identity");
        assertThatThrownBy(() -> retrieval.loadSnapshotEvidence(snapshotId, UUID.fromString(offerId),
            UUID.randomUUID())).isInstanceOf(RetrievalLedger.RetrievalIntegrityException.class)
            .hasMessageContaining("generation policy identity");
        JsonNode running = await("/api/v1/generation-attempts/" + acceptedGeneration.get("id").asText(),
            "author.alex", "RUNNING");
        assertThat(running.get("resultingRevisionId").isNull()).isTrue();
        JsonNode noRevisionYet = json(get("/api/v1/offers/{id}/revisions", offerId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(noRevisionYet).isEmpty();
        controls.release("REPLAY_AI");
        JsonNode completedGeneration = await("/api/v1/generation-attempts/"
            + acceptedGeneration.get("id").asText(), "author.alex", "SUCCEEDED");
        String baseRevisionId = completedGeneration.get("resultingRevisionId").asText();

        JsonNode revision = json(get("/api/v1/revisions/{id}", baseRevisionId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(revision.at("/contentUnits/0/citations/0/locator/kind").asText()).isEqualTo("line");
        assertThat(revision.at("/contentUnits/0/citations/0/sourceSha256").asText())
            .isEqualTo(source.get("sha256").asText());
        assertThat(acceptedGeneration.at("/retrievalSnapshot/items").findValuesAsText("sourceChunkId"))
            .contains(revision.at("/contentUnits/0/citations/0/sourceChunkId").asText());

        JsonNode feedback = json(postJson("/api/v1/revisions/" + baseRevisionId + "/feedback",
            "reviewer.riley", "feedback-create-001", Map.of("category", "COMPLETENESS", "severity", "HIGH",
                "requestedChange", "Add the service response target.",
                "expectedOutcome", "State a four-hour response target.")), 201);
        JsonNode acceptedCandidate = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "reviewer.riley", "generation-feedback-001", Map.of("mode", "REPLAY",
                "baseRevisionId", baseRevisionId, "feedbackIds", List.of(feedback.get("id").asText()))), 202);
        JsonNode completedCandidate = await("/api/v1/generation-attempts/"
            + acceptedCandidate.get("id").asText(), "reviewer.riley", "SUCCEEDED");
        assertThat(completedCandidate.at("/retrievalSnapshot/queryHash").asText())
            .isNotEqualTo(completedGeneration.at("/retrievalSnapshot/queryHash").asText());
        String candidateRevisionId = completedCandidate.get("resultingRevisionId").asText();
        JsonNode comparison = json(get("/api/v1/revision-comparisons")
            .param("baseRevisionId", baseRevisionId).param("candidateRevisionId", candidateRevisionId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(comparison.get("candidateStale").asBoolean()).isFalse();
        assertThat(comparison.get("contentChanges")).isNotEmpty();
        assertThat(comparison.get("candidateGenerationAttemptId").asText())
            .isEqualTo(acceptedCandidate.get("id").asText());
        assertThat(comparison.get("executionMode").asText()).isEqualTo("REPLAY");

        JsonNode promotion = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/decisions",
            "multi.taylor", "revision-promote-001", Map.of("outcome", "PROMOTED",
                "reason", "Feedback is correctly incorporated.", "expectedActiveRevisionId", baseRevisionId)), 201);
        assertThat(promotion.get("outcome").asText()).isEqualTo("PROMOTED");
        JsonNode duplicateDecision = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/decisions",
            "reviewer.riley", "revision-promote-duplicate-001", Map.of("outcome", "REJECTED",
                "reason", "Conflicting second decision.", "expectedActiveRevisionId", candidateRevisionId)), 409);
        assertThat(duplicateDecision.get("code").asText()).isEqualTo("REVISION_ALREADY_DECIDED");

        JsonNode acceptedGates = json(post("/api/v1/revisions/{id}/gate-evaluations", candidateRevisionId)
            .header("X-Test-Actor", "reviewer.riley").header("Idempotency-Key", "gates-evaluate-001"), 202);
        JsonNode gates = await("/api/v1/gate-evaluation-attempts/" + acceptedGates.get("id").asText(),
            "reviewer.riley", "SUCCEEDED");
        JsonNode advisory = find(gates.get("results"), "severity", "ADVISORY");
        json(postJson("/api/v1/gate-results/" + advisory.get("id").asText() + "/acknowledgements",
            "approver.morgan", "gate-ack-001", Map.of("reason", "Reviewed with the customer requirements.")), 201);

        JsonNode separationDenied = json(postJson(
            "/api/v1/revisions/" + candidateRevisionId + "/approval-decisions", "multi.taylor",
            "approval-separated-001", Map.of("outcome", "APPROVED", "reason", "Self approval attempt.",
                "gateEvaluationAttemptId", gates.get("id").asText(),
                "expectedActiveRevisionId", candidateRevisionId)), 403);
        assertThat(separationDenied.get("code").asText()).isEqualTo("SEPARATION_OF_DUTIES");

        JsonNode approval = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/approval-decisions",
            "approver.morgan", "approval-create-001", Map.of("outcome", "APPROVED",
                "reason", "Independent review complete.", "gateEvaluationAttemptId", gates.get("id").asText(),
                "expectedActiveRevisionId", candidateRevisionId)), 201);

        JsonNode acceptedExport = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/export-attempts",
            "approver.morgan", "export-create-001", Map.of("approvalDecisionId", approval.get("id").asText(),
                "expectedActiveRevisionId", candidateRevisionId)), 202);
        assertThat(acceptedExport.get("status").asText()).isEqualTo("PENDING");
        JsonNode completedExport = await("/api/v1/export-attempts/" + acceptedExport.get("id").asText(),
            "approver.morgan", "SUCCEEDED");
        assertThat(completedExport.get("assets")).hasSize(3);
        for (JsonNode asset : completedExport.get("assets")) {
            assertThat(asset.get("status").asText()).isEqualTo("AVAILABLE");
            mvc.perform(get("/api/v1/export-assets/{id}/content", asset.get("id").asText())
                    .header("X-Test-Actor", "approver.morgan"))
                .andExpect(status().isOk());
        }
        JsonNode manifestAsset = find(completedExport.get("assets"), "kind", "TRACEABILITY_MANIFEST");
        byte[] manifestBytes = mvc.perform(get("/api/v1/export-assets/{id}/content", manifestAsset.get("id").asText())
                .header("X-Test-Actor", "approver.morgan"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        JsonNode manifest = objectMapper.readTree(manifestBytes);
        assertThat(manifest.get("schemaVersion").asInt()).isEqualTo(2);
        assertThat(manifest.at("/offer/id").asText()).isEqualTo(offerId);
        assertThat(manifest.at("/streamVersion/definitionHash").asText()).hasSize(64);
        assertThat(manifest.at("/exportedRevision/id").asText()).isEqualTo(candidateRevisionId);
        assertThat(manifest.at("/approval/id").asText()).isEqualTo(approval.get("id").asText());
        assertThat(manifest.get("revisionHistory")).hasSize(2);
        assertThat(manifest.get("feedback")).hasSize(1);
        assertThat(manifest.get("revisionDecisions")).hasSize(1);
        assertThat(manifest.get("generationAttempts")).hasSize(2);
        assertThat(manifest.get("citationHistory")).hasSize(2);
        assertThat(manifest.get("gateEvaluations")).hasSize(1);
        assertThat(manifest.get("approvalDecisions")).hasSize(1);
        assertThat(manifest.get("assets")).hasSize(2);
        for (JsonNode asset : manifest.get("assets")) {
            assertThat(asset.get("sha256").asText()).hasSize(64);
        }
        assertThat(manifest.at("/integrity/assetSha256/DOCX").asText()).hasSize(64);
        assertThat(manifest.at("/integrity/assetSha256/XLSX").asText()).hasSize(64);
        assertThat(manifest.at("/exportAttempt/status").asText()).isEqualTo("SUCCEEDED");
        assertThat(manifest.at("/exportAttempt/completedAt").asText()).isEqualTo("2026-07-10T10:00:00Z");
        assertThat(manifest.at("/exportAttempt/assets")).hasSize(3);
        assertThat(manifest.at("/manifestAsset/id").asText()).isEqualTo(manifestAsset.get("id").asText());
        assertThat(manifest.at("/manifestAsset/sha256").isNull()).isTrue();
        assertThat(manifest.at("/manifestAsset/sha256Authority").asText()).isEqualTo("ExportAsset.sha256");
        assertThat(manifest.at("/auditCoverage/completionEvent/action").asText())
            .isEqualTo("COMPLETE_EXPORT_ATTEMPT");
        assertThat(manifest.at("/auditCoverage/completionEvent/recordedAfterManifest").asBoolean()).isTrue();
        JsonNode finalOffer = json(get("/api/v1/offers/{id}", offerId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(finalOffer.get("state").asText()).isEqualTo("COMPLETE");

        JsonNode trace = json(get("/api/v1/offers/{id}/trace", offerId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(trace.get("sourceVersions")).hasSize(1);
        assertThat(trace.get("generationAttempts")).hasSize(2);
        assertThat(trace.get("revisions")).hasSize(2);
        assertThat(trace.get("feedback")).hasSize(1);
        assertThat(trace.get("revisionDecisions")).hasSize(1);
        assertThat(trace.get("gateEvaluations")).hasSize(1);
        assertThat(trace.get("approvalDecisions")).hasSize(1);
        assertThat(trace.get("exportAttempts")).hasSize(1);
        assertThat(trace.get("activeRevisionId").asText()).isEqualTo(candidateRevisionId);
        assertThat(trace.at("/currentExportAttempt/id").asText()).isEqualTo(completedExport.get("id").asText());

        JsonNode audit = json(get("/api/v1/audit-events").param("offerId", offerId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        JsonNode generationCompletion = find(audit, "action", "COMPLETE_GENERATION_ATTEMPT");
        assertThat(generationCompletion.get("actorType").asText()).isEqualTo("SYSTEM_PROCESS");
        assertThat(generationCompletion.get("initiatingActorId").asText())
            .isEqualTo("00000000-0000-0000-0000-000000000101");
        JsonNode separationAudit = find(audit, "reasonCode", "SEPARATION_OF_DUTIES");
        assertThat(separationAudit.get("correlationId").asText())
            .isEqualTo(separationDenied.get("correlationId").asText());
        JsonNode exportCompletionAudit = find(audit, "action", "COMPLETE_EXPORT_ATTEMPT");
        assertThat(exportCompletionAudit.at("/evidence/manifestAssetId").asText())
            .isEqualTo(manifestAsset.get("id").asText());
        assertThat(exportCompletionAudit.at("/evidence/manifestSha256").asText())
            .isEqualTo(manifestAsset.get("sha256").asText());
        String previousHash = null;
        for (JsonNode event : audit) {
            if (previousHash == null) {
                assertThat(event.get("previousEventHash").isNull()).isTrue();
            } else {
                assertThat(event.get("previousEventHash").asText()).isEqualTo(previousHash);
            }
            previousHash = event.get("eventHash").asText();
        }

        JsonNode postApprovalFeedback = json(postJson("/api/v1/revisions/" + candidateRevisionId + "/feedback",
            "reviewer.riley", "feedback-after-complete-001", Map.of("category", "ACCURACY", "severity", "MEDIUM",
                "requestedChange", "Clarify escalation ownership.",
                "expectedOutcome", "Name the accountable escalation owner.")), 201);
        int sourceStoreCount = controls.counters().getOrDefault("SOURCE_STORE", 0);
        controls.block("SOURCE_STORE");
        controls.failNext("SOURCE_STORE", 1, "REPLACEMENT_STORE_FAILED");
        MockMultipartFile failedReplacementFile = new MockMultipartFile("file", "requirements-v2.txt", "text/plain",
            "Escalation ownership is pending validation.".getBytes(StandardCharsets.UTF_8));
        JsonNode failedReplacement = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(failedReplacementFile).param("inputDefinitionKey", "requirements")
            .param("sourceResourceId", source.get("sourceResourceId").asText())
            .param("logicalName", "Customer requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "source-replacement-failed-001"), 202);
        await("/api/v1/source-versions/" + failedReplacement.get("id").asText(), "author.alex", "PROCESSING");
        awaitOperationCount("SOURCE_STORE", sourceStoreCount + 1);
        JsonNode offerDuringReplacement = json(get("/api/v1/offers/{id}", offerId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(offerDuringReplacement.get("state").asText()).isEqualTo("COMPLETE");
        JsonNode pendingReplacementGeneration = json(postJson(
            "/api/v1/offers/" + offerId + "/generation-attempts", "reviewer.riley",
            "generation-pending-replacement-001", Map.of("mode", "REPLAY", "baseRevisionId", candidateRevisionId,
                "feedbackIds", List.of(postApprovalFeedback.get("id").asText()))), 422);
        assertThat(pendingReplacementGeneration.get("code").asText()).isEqualTo("MANDATORY_SOURCES_NOT_READY");
        controls.release("SOURCE_STORE");
        await("/api/v1/source-versions/" + failedReplacement.get("id").asText(), "author.alex", "FAILED");
        JsonNode failedReplacementGeneration = json(postJson(
            "/api/v1/offers/" + offerId + "/generation-attempts", "reviewer.riley",
            "generation-failed-replacement-001", Map.of("mode", "REPLAY", "baseRevisionId", candidateRevisionId,
                "feedbackIds", List.of(postApprovalFeedback.get("id").asText()))), 422);
        assertThat(failedReplacementGeneration.get("code").asText()).isEqualTo("MANDATORY_SOURCES_NOT_READY");

        MockMultipartFile replacementFile = new MockMultipartFile("file", "requirements-v3.txt", "text/plain",
            "The service manager owns escalation and must respond within four hours."
                .getBytes(StandardCharsets.UTF_8));
        JsonNode acceptedReplacement = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(replacementFile).param("inputDefinitionKey", "requirements")
            .param("sourceResourceId", source.get("sourceResourceId").asText())
            .param("logicalName", "Customer requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "source-replacement-success-001"), 202);
        JsonNode replacement = await("/api/v1/source-versions/" + acceptedReplacement.get("id").asText(),
            "author.alex", "SUCCEEDED");
        assertThat(json(get("/api/v1/offers/{id}", offerId).header("X-Test-Actor", "author.alex"), 200)
            .get("state").asText()).isEqualTo("COMPLETE");
        JsonNode postApprovalGeneration = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "reviewer.riley", "generation-after-complete-001", Map.of("mode", "REPLAY",
                "baseRevisionId", candidateRevisionId,
                "feedbackIds", List.of(postApprovalFeedback.get("id").asText()))), 202);
        JsonNode postApprovalCompleted = await("/api/v1/generation-attempts/"
            + postApprovalGeneration.get("id").asText(), "reviewer.riley", "SUCCEEDED");
        String successorRevisionId = postApprovalCompleted.get("resultingRevisionId").asText();
        JsonNode successorRevision = json(get("/api/v1/revisions/{id}", successorRevisionId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(successorRevision.at("/contentUnits/0/citations/0/sourceVersionId").asText())
            .isEqualTo(replacement.get("id").asText());
        JsonNode inReviewOffer = json(get("/api/v1/offers/{id}", offerId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(inReviewOffer.get("state").asText()).isEqualTo("IN_REVIEW");
        assertThat(inReviewOffer.get("activeRevisionId").asText()).isEqualTo(candidateRevisionId);
        mvc.perform(get("/api/v1/export-assets/{id}/content",
                completedExport.at("/assets/0/id").asText()).header("X-Test-Actor", "approver.morgan"))
            .andExpect(status().isOk());

        json(postJson("/api/v1/revisions/" + successorRevisionId + "/decisions", "reviewer.riley",
            "revision-promote-after-complete-001", Map.of("outcome", "PROMOTED",
                "reason", "Post-approval feedback is incorporated.",
                "expectedActiveRevisionId", candidateRevisionId)), 201);
        JsonNode resetOffer = json(get("/api/v1/offers/{id}", offerId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(resetOffer.get("state").asText()).isEqualTo("GATES_PENDING");
        assertThat(resetOffer.get("activeRevisionId").asText()).isEqualTo(successorRevisionId);
        assertThat(json(get("/api/v1/revisions/{id}/gate-evaluations", successorRevisionId)
            .header("X-Test-Actor", "reviewer.riley"), 200)).isEmpty();
        assertThat(json(get("/api/v1/revisions/{id}/approval-decisions", successorRevisionId)
            .header("X-Test-Actor", "reviewer.riley"), 200)).isEmpty();
        JsonNode retainedTrace = json(get("/api/v1/offers/{id}/trace", offerId)
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(retainedTrace.get("approvalDecisions")).hasSize(1);
        assertThat(retainedTrace.get("exportAttempts")).hasSize(1);
        assertThat(retainedTrace.get("currentExportAttempt").isNull()).isTrue();
        assertThat(retainedTrace.at("/exportAttempts/0/id").asText()).isEqualTo(completedExport.get("id").asText());
    }

    @Test
    void retrievalSnapshotRejectsCorruptedStoredEvidence() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "integrity-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(),
                "title", "Integrity protected retrieval")), 201);
        String offerId = offer.get("id").asText();
        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Integrity protected retrieval\nEvidence must remain immutable.\n".getBytes(StandardCharsets.UTF_8));
        JsonNode source = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(sourceFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "integrity-source-001"), 202);
        await("/api/v1/source-versions/" + source.get("id").asText(), "author.alex", "SUCCEEDED");
        JsonNode accepted = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "integrity-generation-001", Map.of("mode", "REPLAY")), 202);
        await("/api/v1/generation-attempts/" + accepted.get("id").asText(), "author.alex", "SUCCEEDED");

        UUID snapshotId = UUID.fromString(accepted.get("retrievalSnapshotId").asText());
        String originalSnapshotPayload = jdbc.queryForObject(
            "SELECT payload FROM og_retrieval_snapshots WHERE id=:snapshotId",
            Map.of("snapshotId", snapshotId), String.class);
        ObjectNode unsupportedConfiguration = (ObjectNode) objectMapper.readTree(originalSnapshotPayload);
        ((ObjectNode) unsupportedConfiguration.get("configuration"))
            .put("algorithmKey", "UNSUPPORTED_RETRIEVAL_V99");
        jdbc.update("UPDATE og_retrieval_snapshots SET payload=:payload WHERE id=:id", Map.of(
            "payload", objectMapper.writeValueAsString(unsupportedConfiguration), "id", snapshotId));
        assertThatThrownBy(() -> retrieval.loadSnapshot(snapshotId))
            .isInstanceOf(RetrievalLedger.RetrievalIntegrityException.class)
            .hasMessageContaining("retrieval configuration");
        jdbc.update("UPDATE og_retrieval_snapshots SET payload=:payload WHERE id=:id",
            Map.of("payload", originalSnapshotPayload, "id", snapshotId));

        Map<String, Object> itemRow = jdbc.queryForMap(
            "SELECT id, payload FROM og_retrieval_snapshot_items WHERE retrieval_snapshot_id=:snapshotId AND rank=1",
            Map.of("snapshotId", snapshotId));
        ObjectNode corrupted = (ObjectNode) objectMapper.readTree(String.valueOf(itemRow.get("payload")));
        corrupted.put("chunkHash", "0".repeat(64));
        jdbc.update("UPDATE og_retrieval_snapshot_items SET payload=:payload WHERE id=:id", Map.of(
            "payload", objectMapper.writeValueAsString(corrupted), "id", itemRow.get("id")));

        assertThatThrownBy(() -> retrieval.loadSnapshot(snapshotId))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("integrity");
    }

    @Test
    void replayUsesDeterministicContentUnitAndCitationIdsWithoutReusingRevisionIdentity() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "deterministic-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Stable evidence")), 201);
        String offerId = offer.get("id").asText();
        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Monthly maintenance is required.".getBytes(StandardCharsets.UTF_8));
        JsonNode source = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(sourceFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "deterministic-source-001"), 202);
        await("/api/v1/source-versions/" + source.get("id").asText(), "author.alex", "SUCCEEDED");

        JsonNode firstAttempt = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "deterministic-generation-001", Map.of("mode", "REPLAY")), 202);
        JsonNode firstCompleted = await("/api/v1/generation-attempts/" + firstAttempt.get("id").asText(),
            "author.alex", "SUCCEEDED");
        JsonNode secondAttempt = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "deterministic-generation-002", Map.of("mode", "REPLAY")), 202);
        JsonNode secondCompleted = await("/api/v1/generation-attempts/" + secondAttempt.get("id").asText(),
            "author.alex", "SUCCEEDED");
        assertThat(firstCompleted.get("inputHash").asText()).isEqualTo(secondCompleted.get("inputHash").asText());
        assertThat(firstCompleted.get("retrievalSnapshotId").asText())
            .isNotEqualTo(secondCompleted.get("retrievalSnapshotId").asText());
        assertThat(firstCompleted.at("/retrievalSnapshot/snapshotHash").asText())
            .isEqualTo(secondCompleted.at("/retrievalSnapshot/snapshotHash").asText());
        assertThat(retrievalEvidence(firstCompleted.at("/retrievalSnapshot/items")))
            .isEqualTo(retrievalEvidence(secondCompleted.at("/retrievalSnapshot/items")));
        assertThat(firstCompleted.get("resultingRevisionId").asText())
            .isNotEqualTo(secondCompleted.get("resultingRevisionId").asText());

        JsonNode firstRevision = json(get("/api/v1/revisions/{id}",
            firstCompleted.get("resultingRevisionId").asText()).header("X-Test-Actor", "author.alex"), 200);
        JsonNode secondRevision = json(get("/api/v1/revisions/{id}",
            secondCompleted.get("resultingRevisionId").asText()).header("X-Test-Actor", "author.alex"), 200);
        assertThat(firstRevision.at("/contentUnits/0/id").asText())
            .isEqualTo(secondRevision.at("/contentUnits/0/id").asText());
        assertThat(firstRevision.at("/contentUnits/0/citations/0/id").asText())
            .isEqualTo(secondRevision.at("/contentUnits/0/citations/0/id").asText());
    }

    @Test
    void wrongRoleMissingSourcesAndLiveFailureRemainTypedAndNeverFallBack() throws Exception {
        JsonNode roleDenied = json(postJson("/api/v1/offers", "reviewer.riley", "wrong-role-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Denied")), 403);
        JsonNode roleAudit = json(get("/api/v1/audit-events").param("entityType", "ACTOR")
            .param("entityId", "00000000-0000-0000-0000-000000000102")
            .header("X-Test-Actor", "admin.sam"), 200);
        JsonNode rejectedAction = find(roleAudit, "action", "CREATE_OFFER");
        assertThat(rejectedAction.get("outcome").asText()).isEqualTo("REJECTED");
        assertThat(rejectedAction.get("correlationId").asText()).isEqualTo(roleDenied.get("correlationId").asText());
        assertThat(json(get("/api/v1/offers").header("X-Test-Actor", "reviewer.riley"), 200)).isEmpty();

        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "negative-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Negative path")), 201);
        JsonNode blocked = json(postJson("/api/v1/offers/" + offer.get("id").asText() + "/generation-attempts",
            "author.alex", "missing-source-gen-001", Map.of("mode", "REPLAY")), 422);
        assertThat(blocked.get("code").asText()).isEqualTo("MANDATORY_SOURCES_NOT_READY");

        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Grounded requirement.".getBytes(StandardCharsets.UTF_8));
        JsonNode source = json(multipart("/api/v1/offers/{offerId}/source-versions", offer.get("id").asText())
            .file(sourceFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "negative-source-001"), 202);
        await("/api/v1/source-versions/" + source.get("id").asText(), "author.alex", "SUCCEEDED");

        controls.failNext("LIVE_AI", 1, "PROVIDER_UNAVAILABLE");
        JsonNode live = json(postJson("/api/v1/offers/" + offer.get("id").asText() + "/generation-attempts",
            "author.alex", "live-failure-001", Map.of("mode", "LIVE")), 202);
        JsonNode failed = await("/api/v1/generation-attempts/" + live.get("id").asText(),
            "author.alex", "FAILED");
        assertThat(failed.get("failureCode").asText()).isEqualTo("PROVIDER_UNAVAILABLE");
        assertThat(failed.get("resultingRevisionId").isNull()).isTrue();
        assertThat(controls.counters()).containsEntry("LIVE_AI", 1).doesNotContainKey("REPLAY_AI");
        JsonNode revisions = json(get("/api/v1/offers/{id}/revisions", offer.get("id").asText())
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(revisions).isEmpty();
    }

    @Test
    void liveTypedFieldsRequireExplicitOwnedRetrievedEvidence() throws Exception {
        configureSeededStreamForLiveGrounding();
        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "live-grounding-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(),
                "title", "Live grounding guard")), 201);
        String offerId = offer.get("id").asText();
        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "The verified response target is four hours.".getBytes(StandardCharsets.UTF_8));
        JsonNode source = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(sourceFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "live-grounding-source-001"), 202);
        await("/api/v1/source-versions/" + source.get("id").asText(), "author.alex", "SUCCEEDED");

        liveClient.unownedEvidenceNext();
        JsonNode accepted = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "live-grounding-generation-001", Map.of("mode", "LIVE")), 202);
        JsonNode completed = await("/api/v1/generation-attempts/" + accepted.get("id").asText(),
            "author.alex", "SUCCEEDED");
        JsonNode revision = json(get("/api/v1/revisions/{id}", completed.get("resultingRevisionId").asText())
            .header("X-Test-Actor", "author.alex"), 200);

        assertThat(revision.at("/normalizedContent/fields/executive_summary").asText())
            .isEqualTo("Live generated executive_summary");
        assertThat(revision.get("unsupportedCount").asInt()).isEqualTo(1);
        JsonNode summary = find(revision.get("contentUnits"), "stableKey", "summary");
        assertThat(summary.get("supportStatus").asText()).isEqualTo("UNSUPPORTED");
        assertThat(summary.get("citations")).isEmpty();

        liveClient.groundedEvidenceNext();
        JsonNode groundedAccepted = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "live-grounding-generation-002", Map.of("mode", "LIVE")), 202);
        String retrievedChunkId = groundedAccepted.at("/retrievalSnapshot/items/0/sourceChunkId").asText();
        JsonNode groundedCompleted = await("/api/v1/generation-attempts/"
            + groundedAccepted.get("id").asText(), "author.alex", "SUCCEEDED");
        JsonNode groundedRevision = json(get("/api/v1/revisions/{id}",
            groundedCompleted.get("resultingRevisionId").asText()).header("X-Test-Actor", "author.alex"), 200);

        assertThat(groundedRevision.get("unsupportedCount").asInt()).isZero();
        JsonNode groundedSummary = find(groundedRevision.get("contentUnits"), "stableKey", "summary");
        assertThat(groundedSummary.get("supportStatus").asText()).isEqualTo("SUPPORTED");
        assertThat(groundedSummary.get("citations")).hasSize(1);
        assertThat(groundedSummary.at("/citations/0/sourceChunkId").asText()).isEqualTo(retrievedChunkId);
        assertThat(groundedSummary.at("/citations/0/supportType").asText()).isEqualTo("DIRECT");
    }

    @Test
    void successfulRetrySatisfiesRequiredInputWithoutErasingFailedHistory() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "source-retry-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Source retry")), 201);
        String offerId = offer.get("id").asText();
        controls.failNext("SOURCE_STORE", 1, "SOURCE_STORE_UNAVAILABLE");
        MockMultipartFile failedFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Grounded retry requirement.".getBytes(StandardCharsets.UTF_8));
        JsonNode failedAccepted = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(failedFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "source-retry-failed-001"), 202);
        await("/api/v1/source-versions/" + failedAccepted.get("id").asText(), "author.alex", "FAILED");

        MockMultipartFile successfulFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            "Grounded retry requirement.".getBytes(StandardCharsets.UTF_8));
        JsonNode successfulAccepted = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(successfulFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "source-retry-success-001"), 202);
        await("/api/v1/source-versions/" + successfulAccepted.get("id").asText(), "author.alex", "SUCCEEDED");

        JsonNode generation = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "source-retry-generation-001", Map.of("mode", "REPLAY")), 202);
        await("/api/v1/generation-attempts/" + generation.get("id").asText(), "author.alex", "SUCCEEDED");
        assertThat(json(get("/api/v1/offers/{id}/source-versions", offerId)
            .header("X-Test-Actor", "author.alex"), 200)).hasSize(2);
    }

    @Test
    void sourceDirectedUnsupportedClaimIsExplicitAndBlocksApproval() throws Exception {
        JsonNode offer = json(postJson("/api/v1/offers", "author.alex", "unsupported-offer-001",
            Map.of("streamVersionId", LedgerSeeder.STREAM_VERSION_ID.toString(), "title", "Unsupported claim")), 201);
        String offerId = offer.get("id").asText();
        MockMultipartFile sourceFile = new MockMultipartFile("file", "requirements.txt", "text/plain",
            ("Verified maintenance scope.\n"
                + "UNSUPPORTED_CLAIM: Every failure will be repaired within five minutes.\n")
                .getBytes(StandardCharsets.UTF_8));
        JsonNode source = json(multipart("/api/v1/offers/{offerId}/source-versions", offerId)
            .file(sourceFile).param("inputDefinitionKey", "requirements").param("logicalName", "Requirements")
            .header("X-Test-Actor", "author.alex").header("Idempotency-Key", "unsupported-source-001"), 202);
        await("/api/v1/source-versions/" + source.get("id").asText(), "author.alex", "SUCCEEDED");
        JsonNode generation = json(postJson("/api/v1/offers/" + offerId + "/generation-attempts",
            "author.alex", "unsupported-generation-001", Map.of("mode", "REPLAY")), 202);
        JsonNode completed = await("/api/v1/generation-attempts/" + generation.get("id").asText(),
            "author.alex", "SUCCEEDED");
        String revisionId = completed.get("resultingRevisionId").asText();
        JsonNode revision = json(get("/api/v1/revisions/{id}", revisionId)
            .header("X-Test-Actor", "author.alex"), 200);
        assertThat(revision.get("unsupportedCount").asInt()).isPositive();
        JsonNode unsupported = find(revision.get("contentUnits"), "supportStatus", "UNSUPPORTED");
        assertThat(unsupported.get("citations")).isEmpty();
        assertThat(unsupported.at("/content/text").asText()).contains("five minutes");

        JsonNode manualCandidate = json(postJson("/api/v1/revisions/" + revisionId + "/manual-revisions",
            "author.alex", "unsupported-manual-001", Map.of("reason", "Remove unsupported claim.",
                "normalizedContent", Map.of("title", "Supported maintenance scope"),
                "expectedActiveRevisionId", revisionId)), 201);
        JsonNode gateComparison = json(get("/api/v1/revision-comparisons")
            .param("baseRevisionId", revisionId).param("candidateRevisionId", manualCandidate.get("id").asText())
            .header("X-Test-Actor", "reviewer.riley"), 200);
        assertThat(gateComparison.get("candidateGenerationAttemptId").isNull()).isTrue();
        assertThat(gateComparison.get("executionMode").isNull()).isTrue();
        JsonNode blockingImpact = find(gateComparison.get("gateImpactChanges"), "severity", "BLOCKING");
        assertThat(blockingImpact.get("baseOutcome").asText()).isEqualTo("FAIL");
        assertThat(blockingImpact.get("candidateOutcome").asText()).isEqualTo("PASS");

        JsonNode acceptedGates = json(post("/api/v1/revisions/{id}/gate-evaluations", revisionId)
            .header("X-Test-Actor", "reviewer.riley").header("Idempotency-Key", "unsupported-gates-001"), 202);
        JsonNode gates = await("/api/v1/gate-evaluation-attempts/" + acceptedGates.get("id").asText(),
            "reviewer.riley", "SUCCEEDED");
        JsonNode blocking = find(gates.get("results"), "severity", "BLOCKING");
        assertThat(blocking.get("outcome").asText()).isEqualTo("FAIL");
        JsonNode advisory = find(gates.get("results"), "severity", "ADVISORY");
        json(postJson("/api/v1/gate-results/" + advisory.get("id").asText() + "/acknowledgements",
            "reviewer.riley", "unsupported-ack-001", Map.of("reason", "Warning reviewed.")), 201);
        JsonNode denied = json(postJson("/api/v1/revisions/" + revisionId + "/approval-decisions",
            "approver.morgan", "unsupported-approval-001", Map.of("outcome", "APPROVED", "reason", "Attempt",
                "gateEvaluationAttemptId", gates.get("id").asText(), "expectedActiveRevisionId", revisionId)), 409);
        assertThat(denied.get("code").asText()).isEqualTo("BLOCKING_GATE_FAILED");
    }

    private MockHttpServletRequestBuilder postJson(String path, String actor, String idempotencyKey, Object body)
            throws Exception {
        return post(path).header("X-Test-Actor", actor).header("Idempotency-Key", idempotencyKey)
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body));
    }

    private JsonNode await(String path, String actor, String expectedStatus) throws Exception {
        JsonNode current = null;
        for (int attempt = 0; attempt < 500; attempt++) {
            current = json(get(path).header("X-Test-Actor", actor), 200);
            if (expectedStatus.equals(current.path("status").asText())) {
                return current;
            }
            if (List.of("FAILED", "CANCELLED").contains(current.path("status").asText())) {
                break;
            }
            Thread.sleep(10);
        }
        throw new AssertionError("Expected " + expectedStatus + " but got " + current);
    }

    private JsonNode json(MockHttpServletRequestBuilder request, int expectedStatus) throws Exception {
        String body = mvc.perform(request).andExpect(status().is(expectedStatus))
            .andReturn().getResponse().getContentAsString();
        return body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }

    private void awaitOperationCount(String operation, int expected) throws InterruptedException {
        for (int attempt = 0; attempt < 1_000; attempt++) {
            if (controls.counters().getOrDefault(operation, 0) >= expected) {
                return;
            }
            Thread.sleep(10);
        }
        throw new AssertionError("Expected " + operation + " count " + expected + " but got "
            + controls.counters().getOrDefault(operation, 0));
    }

    private JsonNode find(JsonNode array, String field, String value) {
        for (JsonNode item : array) {
            if (value.equals(item.path(field).asText())) {
                return item;
            }
        }
        throw new AssertionError("No item with " + field + "=" + value + " in " + array);
    }

    private JsonNode retrievalEvidence(JsonNode items) {
        ArrayNode evidence = objectMapper.createArrayNode();
        for (JsonNode item : items) {
            ObjectNode copy = item.deepCopy();
            copy.remove("id");
            evidence.add(copy);
        }
        return evidence;
    }

    @SuppressWarnings("unchecked")
    private void configureSeededStreamForLiveGrounding() throws Exception {
        String payload = jdbc.queryForObject("SELECT payload FROM og_stream_versions WHERE id=:id",
            Map.of("id", LedgerSeeder.STREAM_VERSION_ID), String.class);
        Map<String, Object> stream = objectMapper.readValue(payload, Map.class);
        stream.put("schemaVersion", 2);
        stream.put("canonicalFields", List.of(Map.of("key", "executive_summary", "label", "Executive summary",
            "dataType", "TEXT", "required", true, "sourcePolicy", "SOURCE_REQUIRED")));
        stream.put("webView", Map.of("key", "offer", "name", "Offer", "sections", List.of(Map.of(
            "key", "summary", "title", "Executive summary", "componentType", "RICH_TEXT",
            "fieldKeys", List.of("executive_summary"), "displayOrder", 0))));
        stream.put("templateBindings", List.of());
        stream.put("calculations", List.of());
        stream.put("generationRuntime", runtimes.resolve(null));
        jdbc.update("UPDATE og_stream_versions SET payload=:payload WHERE id=:id", Map.of(
            "payload", objectMapper.writeValueAsString(stream), "id", LedgerSeeder.STREAM_VERSION_ID));
    }
}
