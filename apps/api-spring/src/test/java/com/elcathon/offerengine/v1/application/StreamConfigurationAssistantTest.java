package com.elcathon.offerengine.v1.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StreamConfigurationAssistantTest {
    private static final String POLICY_ID = "50000000-0000-0000-0000-000000000001";
    private static final String REPLAY_ID = "50000000-0000-0000-0000-000000000002";
    private final StreamConfigurationAssistant assistant = new StreamConfigurationAssistant(new ObjectMapper());

    @Test
    void replayBuildsTypedLinksDeliverablesAndFormulaWarningsFromSelectedTemplates() {
        Map<String, Object> runtime = runtime();
        Map<String, Object> input = template("requirements_docx", "INPUT", "DOCX", "heading_scope", "TEXT", null);
        Map<String, Object> output = template("pricing_xlsx", "OUTPUT", "XLSX", "cell_pricing_b2", "NUMBER",
            "A1*2");

        Map<String, Object> generated = assistant.replayProposal(baseStream(), List.of(input, output), runtime);
        Map<String, Object> groups = mapValue(generated.get("groups"));

        assertThat(listValue(groups.get("canonicalFields"))).extracting(item -> item.get("sourcePolicy"))
            .contains("SOURCE_REQUIRED", "OPTIONAL");
        assertThat(listValue(groups.get("templateBindings"))).extracting(item -> item.get("direction"))
            .contains("EXTRACTS_TO", "BINDS_TO");
        assertThat(listValue(groups.get("deliverables"))).extracting(item -> item.get("kind"))
            .containsExactly("WEB_OFFER", "DOCX", "XLSX", "TRACEABILITY_MANIFEST");
        assertThat(listValue(generated.get("warnings"))).extracting(item -> item.get("code"))
            .containsExactly("FORMULA_REVIEW_REQUIRED");

        Map<String, Object> validated = assistant.validateProposalConfiguration(generated, baseStream(),
            List.of(input, output), runtime);
        Map<String, Object> validatedGroups = mapValue(validated.get("groups"));
        assertThat(validatedGroups.get("generationRuntime")).isEqualTo(runtime);
        assertThat(listValue(validatedGroups.get("templates"))).hasSize(2)
            .allSatisfy(template -> assertThat(template).doesNotContainKey("analysis"));
    }

    @Test
    void promptAndParserKeepOnlyStructuredSchemaTwoConfiguration() {
        Map<String, Object> proposal = map("brief", "Create a readable offer", "runtime", runtime());
        String prompt = assistant.liveProposalPrompt(baseStream(), List.of(), proposal);
        assertThat(prompt).startsWith("STREAM_CONFIGURATION_JSON\n").contains("Create a readable offer")
            .contains("Never return executable code");

        String content = """
            {"schemaVersion":2,"groups":{"canonicalFields":[{"key":"summary_text","label":"Summary",
            "description":"Readable summary","dataType":"TEXT","required":true,
            "sourcePolicy":"SOURCE_REQUIRED"}],"webView":{"key":"offer","name":"Offer","sections":[{
            "key":"summary","title":"Summary","componentType":"RICH_TEXT","fieldKeys":["summary_text"],
            "displayOrder":0}]},"generationRuntime":{"presetKey":"spring-profile-default"}},
            "warnings":["Review wording",{"code":"SOURCE_REVIEW","message":"Review source links"}]}
            """;
        Map<String, Object> parsed = assistant.parseLiveProposal(content);
        Map<String, Object> validated = assistant.validateProposalConfiguration(parsed, baseStream(), List.of(),
            runtime());

        assertThat(listValue(validated.get("warnings"))).extracting(item -> item.get("code"))
            .containsExactly("CONFIGURATION_WARNING", "SOURCE_REVIEW");
        Map<String, Object> groups = mapValue(validated.get("groups"));
        assertThat(groups).containsEntry("generationPolicyVersionId", POLICY_ID)
            .containsEntry("replayPackageVersionId", REPLAY_ID);
        assertThat(groups.get("generationRuntime")).isEqualTo(runtime());

        assertThatThrownBy(() -> assistant.parseLiveProposal("not-json"))
            .isInstanceOf(IllegalArgumentException.class).hasMessage("The live provider returned invalid configuration JSON.");
        assertThatThrownBy(() -> assistant.parseLiveProposal("{\"schemaVersion\":1,\"groups\":{}}"))
            .isInstanceOf(IllegalArgumentException.class).hasMessage("The live provider returned invalid configuration JSON.");
        assertThatThrownBy(() -> assistant.parseLiveProposal(
            "{\"schemaVersion\":2,\"groups\":{\"canonicalFields\":[],\"webView\":{},"
                + "\"generationRuntime\":{},\"script\":{}}}"))
            .isInstanceOf(IllegalArgumentException.class).hasMessage("The live provider returned invalid configuration JSON.");
    }

    @Test
    void validationAcceptsTypedDeclarativeCalculationsAndRejectsCycles() {
        Map<String, Object> valid = minimalGenerated();
        Map<String, Object> groups = mapValue(valid.get("groups"));
        groups.put("canonicalFields", List.of(
            field("source_amount", "NUMBER", "SOURCE_REQUIRED"),
            field("source_flag", "BOOLEAN", "SOURCE_REQUIRED"),
            field("difference", "NUMBER", "CALCULATED"),
            field("percentage", "PERCENT", "CALCULATED"),
            field("conditional", "NUMBER", "CALCULATED")));
        groups.put("webView", webView(List.of("difference", "percentage", "conditional")));
        groups.put("calculations", List.of(
            calculation("difference", expression("SUBTRACT", input("source_amount"), constant(1))),
            calculation("percentage", expression("PERCENT", input("source_amount"))),
            calculation("conditional", expression("IF", input("source_flag"), constant(1), constant(2)))));

        Map<String, Object> validated = assistant.validateProposalConfiguration(valid, baseStream(), List.of(),
            runtime());
        assertThat(listValue(mapValue(validated.get("groups")).get("calculations"))).hasSize(3);

        Map<String, Object> cyclic = minimalGenerated();
        Map<String, Object> cyclicGroups = mapValue(cyclic.get("groups"));
        cyclicGroups.put("canonicalFields", List.of(
            field("cycle_a", "NUMBER", "CALCULATED"), field("cycle_b", "NUMBER", "CALCULATED")));
        cyclicGroups.put("webView", webView(List.of("cycle_a", "cycle_b")));
        cyclicGroups.put("calculations", List.of(
            calculation("cycle_a", input("cycle_b")), calculation("cycle_b", input("cycle_a"))));
        assertThatThrownBy(() -> assistant.validateProposalConfiguration(cyclic, baseStream(), List.of(), runtime()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessage("Calculated fields must form an acyclic dependency graph.");
    }

    @Test
    void validationRejectsUntrustedGroupsRuntimePoliciesAndTemplateReferences() {
        Map<String, Object> unsupported = minimalGenerated();
        mapValue(unsupported.get("groups")).put("script", Map.of());
        assertInvalid(unsupported, List.of(), "unsupported configuration group");

        Map<String, Object> emptyFields = minimalGenerated();
        mapValue(emptyFields.get("groups")).put("canonicalFields", List.of());
        assertInvalid(emptyFields, List.of(), "At least one canonical field");

        Map<String, Object> runtimeChange = minimalGenerated();
        mapValue(runtimeChange.get("groups")).put("generationRuntime", Map.of("presetKey", "other"));
        assertInvalid(runtimeChange, List.of(), "changed the selected AI runtime");

        Map<String, Object> policyChange = minimalGenerated();
        mapValue(policyChange.get("groups")).put("generationPolicyVersionId", UUID.randomUUID().toString());
        assertInvalid(policyChange, List.of(), "server-owned policy reference");

        Map<String, Object> planChange = minimalGenerated();
        mapValue(planChange.get("groups")).put("executionPlan", Map.of("steps", List.of("GENERATE")));
        assertInvalid(planChange, List.of(), "execution plan is invalid");

        Map<String, Object> xlsx = template("pricing_xlsx", "OUTPUT", "XLSX", "cell_b2", "NUMBER", null);
        Map<String, Object> badDeliverable = minimalGenerated();
        mapValue(badDeliverable.get("groups")).put("deliverables", List.of(map("key", "document", "kind", "DOCX",
            "required", true, "templateVersionId", xlsx.get("id"))));
        assertInvalid(badDeliverable, List.of(xlsx), "unselected or incompatible template");

        Map<String, Object> badBinding = minimalGenerated();
        mapValue(badBinding.get("groups")).put("templateBindings", List.of(map("key", "unknown_template",
            "templateVersionId", UUID.randomUUID().toString(), "regionKey", "cell_b2",
            "canonicalFieldKey", "summary_text", "direction", "BINDS_TO")));
        assertInvalid(badBinding, List.of(xlsx), "unselected template");
    }

    private void assertInvalid(Map<String, Object> generated, List<Map<String, Object>> templates,
                               String message) {
        assertThatThrownBy(() -> assistant.validateProposalConfiguration(generated, baseStream(), templates,
            runtime())).isInstanceOf(IllegalArgumentException.class).hasMessageContaining(message);
    }

    private Map<String, Object> minimalGenerated() {
        return map("schemaVersion", 2, "groups", map(
            "canonicalFields", List.of(field("summary_text", "TEXT", "SOURCE_REQUIRED")),
            "webView", webView(List.of("summary_text")),
            "generationRuntime", Map.of("presetKey", "spring-profile-default")), "warnings", List.of());
    }

    private Map<String, Object> baseStream() {
        return map("generationPolicyVersionId", POLICY_ID, "replayPackageVersionId", REPLAY_ID);
    }

    private Map<String, Object> runtime() {
        return map("presetKey", "spring-profile-default", "provider", "test", "model", "test-model",
            "configurationHash", "a".repeat(64), "parameters", Map.of());
    }

    private Map<String, Object> template(String key, String purpose, String kind, String regionKey,
                                         String dataType, String formula) {
        String id = UUID.randomUUID().toString();
        Map<String, Object> region = map("regionKey", regionKey, "kind", formula == null ? "CELL" : "FORMULA",
            "label", regionKey, "dataType", dataType, "locator", Map.of("cellReference", "B2"),
            "sample", null, "formulaText", formula);
        return map("id", id, "streamVersionId", UUID.randomUUID().toString(), "templateKey", key,
            "name", key, "purpose", purpose, "kind", kind, "fileName", key + "." + kind.toLowerCase(),
            "mediaType", "application/test", "sizeBytes", 10, "sha256", "b".repeat(64),
            "analysisHash", "c".repeat(64), "analyzerVersion", "test", "status", "READY",
            "regions", List.of(region), "analysis", map("regions", List.of(region)), "warnings", List.of(),
            "failureCode", null, "failureMessage", null, "createdBy", UUID.randomUUID().toString(),
            "createdAt", Instant.parse("2026-07-11T10:00:00Z").toString());
    }

    private Map<String, Object> field(String key, String type, String sourcePolicy) {
        return map("key", key, "label", key, "description", key, "dataType", type, "required", true,
            "sourcePolicy", sourcePolicy);
    }

    private Map<String, Object> webView(List<String> fields) {
        return map("key", "offer", "name", "Offer", "sections", List.of(map("key", "summary",
            "title", "Summary", "componentType", "RICH_TEXT", "fieldKeys", fields, "displayOrder", 0)));
    }

    private Map<String, Object> calculation(String output, Map<String, Object> expression) {
        return map("key", output + "_calculation", "name", output, "outputFieldKey", output,
            "expression", expression, "missingInputBehavior", "FAIL", "roundingScale", 2);
    }

    private Map<String, Object> input(String field) {
        return map("operator", "INPUT", "fieldKey", field, "operands", List.of());
    }

    private Map<String, Object> constant(Number value) {
        return map("operator", "CONSTANT", "numberValue", value, "operands", List.of());
    }

    private Map<String, Object> expression(String operator, Map<String, Object>... operands) {
        return map("operator", operator, "operands", List.of(operands));
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> mapValue(Object value) {
        return (Map<String, Object>) value;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> listValue(Object value) {
        return (List<Map<String, Object>>) value;
    }

    private Map<String, Object> map(Object... values) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < values.length; index += 2) {
            result.put(String.valueOf(values[index]), values[index + 1]);
        }
        return result;
    }
}
