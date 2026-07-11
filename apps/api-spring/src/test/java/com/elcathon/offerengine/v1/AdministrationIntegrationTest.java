package com.elcathon.offerengine.v1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.integration.OfficeTemplateAnalyzer;
import com.elcathon.offerengine.v1.persistence.LedgerSeeder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class AdministrationIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired OfferWorkflowService workflow;

    @BeforeEach
    void reset() {
        workflow.resetForE2e(Instant.parse("2026-07-10T10:00:00Z"));
    }

    @Test
    void adminPublishesSuccessorRetiresAndMaintainsRoleHistory() throws Exception {
        JsonNode multiSession = json(get("/api/v1/session").header("X-Test-Actor", "multi.taylor"), 200);
        assertThat(multiSession.get("roles")).hasSize(4);
        assertThat(json(get("/api/v1/admin/users").header("X-Test-Actor", "admin.sam"), 200)).hasSize(5);
        JsonNode initialAssignments = json(get("/api/v1/admin/role-assignments")
            .header("X-Test-Actor", "admin.sam"), 200);
        assertThat(initialAssignments).hasSize(8);

        JsonNode draft = json(postJson("/api/v1/admin/streams", "stream-create-001",
            Map.of("streamKey", "custom_maintenance", "name", "Custom maintenance")), 201);
        String versionId = draft.get("id").asText();
        JsonNode hiddenDraft = json(get("/api/v1/streams/custom_maintenance/versions/1")
            .header("X-Test-Actor", "author.alex"), 404);
        assertThat(hiddenDraft.get("code").asText()).isEqualTo("STREAM_VERSION_NOT_FOUND");

        JsonNode incomplete = json(postJson("/api/v1/admin/streams", "stream-invalid-create-001",
            Map.of("streamKey", "invalid_maintenance", "name", "Invalid maintenance")), 201);
        json(put("/api/v1/admin/stream-versions/{id}", incomplete.get("id").asText())
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "stream-invalid-update-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(Map.of(
                "name", "Invalid maintenance", "generationPolicyVersionId",
                LedgerSeeder.POLICY_VERSION_ID.toString(), "replayPackageVersionId",
                LedgerSeeder.REPLAY_PACKAGE_ID.toString(), "inputs", List.of(), "deliverables", List.of(),
                "gates", List.of(), "expectedDraftRevision", 0))), 200);
        JsonNode invalidPublication = json(post("/api/v1/admin/stream-versions/{id}/publish",
                incomplete.get("id").asText()).header("X-Test-Actor", "admin.sam")
            .header("Idempotency-Key", "stream-invalid-publish-001"), 422);
        assertThat(invalidPublication.get("code").asText()).isEqualTo("STREAM_DEFINITION_INVALID");
        List<String> violationFields = new ArrayList<>();
        invalidPublication.get("violations").forEach(violation ->
            violationFields.add(violation.get("field").asText()));
        assertThat(violationFields).contains("inputs", "deliverables", "deliverables.WEB_OFFER",
            "deliverables.DOCX", "deliverables.XLSX",
            "deliverables.TRACEABILITY_MANIFEST", "gates");
        JsonNode invalidAudit = json(get("/api/v1/audit-events").param("entityType", "STREAM_VERSION")
            .param("entityId", incomplete.get("id").asText()).header("X-Test-Actor", "admin.sam"), 200);
        JsonNode rejectedPublication = find(invalidAudit, "outcome", "REJECTED");
        assertThat(rejectedPublication.get("correlationId").asText())
            .isEqualTo(invalidPublication.get("correlationId").asText());
        JsonNode draftStreams = json(get("/api/v1/admin/streams").param("status", "DRAFT")
            .header("X-Test-Actor", "admin.sam"), 200);
        assertThat(find(draftStreams, "id", incomplete.get("id").asText()).get("status").asText())
            .isEqualTo("DRAFT");

        UUID policy = UUID.fromString("30000000-0000-0000-0000-000000000001");
        UUID replay = UUID.fromString("30000000-0000-0000-0000-000000000002");
        JsonNode docxTemplate = uploadTemplate(versionId, "admin-docx-template-001", "admin_docx", 0,
            "admin.docx", OfficeTemplateAnalyzer.DOCX, docxTemplate());
        JsonNode xlsxTemplate = uploadTemplate(versionId, "admin-xlsx-template-001", "admin_xlsx", 1,
            "admin.xlsx", OfficeTemplateAnalyzer.XLSX, xlsxTemplate());
        Map<String, Object> definition = Map.of(
            "name", "Custom maintenance", "description", "Custom governed offer",
            "expectedDraftRevision", 2,
            "generationPolicyVersionId", policy.toString(), "replayPackageVersionId", replay.toString(),
            "inputs", List.of(Map.of("key", "requirements", "name", "Requirements", "required", true,
                "acceptedMediaTypes", List.of("text/plain"), "maxSizeBytes", 1_000_000)),
            "deliverables", List.of(
                Map.of("key", "web", "kind", "WEB_OFFER", "required", true),
                Map.of("key", "docx", "kind", "DOCX", "required", true,
                    "templateVersionId", docxTemplate.get("id").asText()),
                Map.of("key", "xlsx", "kind", "XLSX", "required", true,
                    "templateVersionId", xlsxTemplate.get("id").asText()),
                Map.of("key", "manifest", "kind", "TRACEABILITY_MANIFEST", "required", true)),
            "gates", List.of(Map.of("key", "grounding", "name", "Grounding", "severity", "BLOCKING",
                "ruleType", "NO_UNSUPPORTED_CONTENT", "ruleConfig", Map.of())));
        JsonNode updated = json(put("/api/v1/admin/stream-versions/{id}", versionId)
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "stream-update-001")
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(definition)), 200);
        assertThat(updated.get("inputs")).hasSize(1);
        JsonNode published = json(post("/api/v1/admin/stream-versions/{id}/publish", versionId)
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", "stream-publish-001"), 200);
        assertThat(published.get("definitionHash").asText()).hasSize(64);
        json(get("/api/v1/streams/custom_maintenance/versions/1").header("X-Test-Actor", "author.alex"), 200);

        JsonNode successor = json(postJson("/api/v1/admin/streams/custom_maintenance/versions",
            "stream-successor-001", Map.of("predecessorId", versionId)), 201);
        assertThat(successor.get("versionNumber").asInt()).isEqualTo(2);
        assertThat(successor.get("templates")).isEqualTo(published.get("templates"));
        JsonNode successorValidation = json(postJson("/api/v1/admin/stream-versions/"
            + successor.get("id").asText() + "/validations", "stream-successor-validation-001",
            Map.of("expectedDraftRevision", 0)), 201);
        assertThat(successorValidation.get("valid").asBoolean()).isTrue();
        JsonNode publishedSuccessor = json(post("/api/v1/admin/stream-versions/{id}/publish",
                successor.get("id").asText()).header("X-Test-Actor", "admin.sam")
            .header("Idempotency-Key", "stream-successor-publish-001"), 200);
        assertThat(publishedSuccessor.get("templates")).isEqualTo(published.get("templates"));
        JsonNode retired = json(postJson("/api/v1/admin/stream-versions/" + versionId + "/retire",
            "stream-retire-001", Map.of("reason", "Successor preparation.")), 200);
        assertThat(retired.get("status").asText()).isEqualTo("RETIRED");

        String authorId = "00000000-0000-0000-0000-000000000101";
        JsonNode assignment = json(postJson("/api/v1/admin/role-assignments", "role-create-001",
            Map.of("userId", authorId, "role", "REVIEWER", "scopeType", "GLOBAL")), 201);
        JsonNode revoked = json(postJson("/api/v1/admin/role-assignments/" + assignment.get("id").asText()
            + "/revoke", "role-revoke-001", Map.of("reason", "Temporary review ended.")), 200);
        assertThat(revoked.get("revokedAt").asText()).isEqualTo("2026-07-10T10:00:00Z");
        assertThat(json(get("/api/v1/admin/streams").header("X-Test-Actor", "admin.sam"), 200)).hasSize(4);
    }

    @Test
    void idempotencyReturnsOriginalResponseAndRejectsPayloadReuse() throws Exception {
        Map<String, Object> body = Map.of("streamVersionId", "10000000-0000-0000-0000-000000000001",
            "title", "Idempotent offer");
        JsonNode first = json(authorPost("/api/v1/offers", "same-offer-key", body), 201);
        JsonNode repeated = json(authorPost("/api/v1/offers", "same-offer-key", body), 201);
        assertThat(repeated.get("id").asText()).isEqualTo(first.get("id").asText());
        JsonNode conflict = json(authorPost("/api/v1/offers", "same-offer-key", Map.of(
            "streamVersionId", "10000000-0000-0000-0000-000000000001", "title", "Different")), 409);
        assertThat(conflict.get("code").asText()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
    }

    private MockHttpServletRequestBuilder postJson(String path, String key, Object body) throws Exception {
        return post(path).header("X-Test-Actor", "admin.sam").header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body));
    }

    private MockHttpServletRequestBuilder authorPost(String path, String key, Object body) throws Exception {
        return post(path).header("X-Test-Actor", "author.alex").header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsBytes(body));
    }

    private JsonNode uploadTemplate(String streamId, String key, String templateKey, long expectedRevision,
                                    String fileName, String mediaType, byte[] bytes) throws Exception {
        return json(multipart("/api/v1/admin/stream-versions/{id}/templates", streamId)
            .file(new MockMultipartFile("file", fileName, mediaType, bytes))
            .param("templateKey", templateKey).param("name", templateKey).param("purpose", "OUTPUT")
            .param("expectedDraftRevision", Long.toString(expectedRevision))
            .header("X-Test-Actor", "admin.sam").header("Idempotency-Key", key), 201);
    }

    private byte[] docxTemplate() throws Exception {
        try (var document = new XWPFDocument(); var output = new ByteArrayOutputStream()) {
            var heading = document.createParagraph();
            heading.setStyle("Heading1");
            heading.createRun().setText("Offer");
            document.write(output);
            return output.toByteArray();
        }
    }

    private byte[] xlsxTemplate() throws Exception {
        try (var workbook = new XSSFWorkbook(); var output = new ByteArrayOutputStream()) {
            workbook.createSheet("Pricing").createRow(0).createCell(0).setCellValue("Price");
            workbook.write(output);
            return output.toByteArray();
        }
    }

    private JsonNode json(MockHttpServletRequestBuilder request, int expectedStatus) throws Exception {
        String body = mvc.perform(request).andExpect(status().is(expectedStatus))
            .andReturn().getResponse().getContentAsString();
        return body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }

    private JsonNode find(JsonNode array, String field, String value) {
        for (JsonNode item : array) {
            if (value.equals(item.path(field).asText())) {
                return item;
            }
        }
        throw new AssertionError("No item with " + field + "=" + value + " in " + array);
    }
}
