package com.elcathon.offerengine.v1;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class BackendContractIntegrationTest {
    private static final Set<String> OPERATIONS = Set.of(
        "getSession", "listStreams", "getStreamVersion", "listAdminStreamVersions", "createStreamDraft",
        "listGateEvaluations", "createGateEvaluation", "getGateEvaluationAttempt", "acknowledgeAdvisoryGate",
        "listApprovalDecisions", "createApprovalDecision", "listExportAttempts", "createExportAttempt",
        "getExportAttempt", "downloadExportAsset", "getOfferTrace", "listAuditEvents",
        "createStreamVersionDraft", "updateStreamVersionDraft", "publishStreamVersion", "retireStreamVersion",
        "listUsers", "listRoleAssignments", "createRoleAssignment", "revokeRoleAssignment", "listOffers",
        "createOffer", "getOffer", "listSourceVersions", "uploadSourceVersion", "getSourceVersion",
        "downloadSourceVersion", "listGenerationAttempts", "createGenerationAttempt", "getGenerationAttempt",
        "listRevisions", "getRevision", "createManualRevision", "listFeedback", "createFeedback",
        "getRevisionComparison", "decideRevision", "listAiRuntimeOptions", "duplicateStreamVersion",
        "uploadStreamTemplate", "listStreamConfigurationProposals", "createStreamConfigurationProposal",
        "decideStreamConfigurationProposal", "validateStreamVersionDraft", "getOfferDashboard");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;

    @Test
    void runtimeOpenApiContainsExactlyThe50PublicOperations() throws Exception {
        String json = mvc.perform(get("/v3/api-docs").header("X-Test-Actor", "admin.sam"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode root = objectMapper.readTree(json);
        Set<String> actual = new LinkedHashSet<>();
        root.path("paths").forEach(path -> path.forEach(operation -> {
            if (operation.has("operationId")) {
                actual.add(operation.get("operationId").asText());
            }
        }));
        assertThat(actual).containsExactlyInAnyOrderElementsOf(OPERATIONS);
        assertThat(actual).hasSize(50);
        List<String> paths = new ArrayList<>();
        root.path("paths").fieldNames().forEachRemaining(paths::add);
        assertThat(paths).allMatch(path -> path.startsWith("/api/v1/"));
    }

    @Test
    void missingAndUnknownActorsReturnCorrelatedProblems() throws Exception {
        mvc.perform(get("/api/v1/session"))
            .andExpect(status().isUnauthorized())
            .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(header().stringValues("X-Correlation-Id", org.hamcrest.Matchers.iterableWithSize(1)))
            .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));

        mvc.perform(get("/api/v1/session").header("X-Test-Actor", "unknown.actor"))
            .andExpect(status().isUnauthorized())
            .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("INVALID_ACTOR"))
            .andExpect(jsonPath("$.correlationId").isNotEmpty());
    }

    @Test
    void actuatorHealthIsAvailableWithoutAuthentication() throws Exception {
        mvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void authenticatedMethodAndPathMissesDoNotBecomeAuthenticationFailures() throws Exception {
        mvc.perform(delete("/api/v1/session").header("X-Test-Actor", "author.alex"))
            .andExpect(status().isMethodNotAllowed());

        mvc.perform(get("/api/v1/not-a-resource").header("X-Test-Actor", "author.alex"))
            .andExpect(status().isNotFound());
    }

    @Test
    void retiredPrototypeRoutesAreNotMapped() throws Exception {
        for (String path : List.of(
                "/api/runs",
                "/api/documents/00000000-0000-0000-0000-000000000000",
                "/api/calculations/graphs",
                "/api/admin/training",
                "/api/admin/blueprints/prototype/register",
                "/api/config/document-viewer")) {
            mvc.perform(get(path).header("X-Test-Actor", "admin.sam"))
                .andExpect(status().isNotFound());
        }
    }
}
