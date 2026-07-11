package com.elcathon.offerengine.v1.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class StreamDefinitionValidatorTest {
    private LedgerRepository ledger;
    private AiRuntimeCatalog runtimes;
    private StreamDefinitionValidator validator;

    @BeforeEach
    void setUp() {
        ledger = mock(LedgerRepository.class);
        runtimes = mock(AiRuntimeCatalog.class);
        when(ledger.rows(anyString(), anyMap())).thenReturn(List.of());
        when(ledger.row(anyString(), anyMap())).thenReturn(Optional.empty());
        validator = new StreamDefinitionValidator(ledger, runtimes);
    }

    @Test
    void groupsMalformedDefinitionIssuesIntoTheUserFacingStudioSteps() {
        when(runtimes.pinned(any())).thenThrow(new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY,
            "AI_RUNTIME_SNAPSHOT_INVALID", "invalid"));
        Map<String, Object> stream = new LinkedHashMap<>();
        stream.put("id", UUID.randomUUID().toString());
        stream.put("name", "");
        stream.put("schemaVersion", 2);
        stream.put("generationPolicyVersionId", "not-a-uuid");
        stream.put("replayPackageVersionId", "also-not-a-uuid");
        stream.put("generationRuntime", Map.of());
        stream.put("inputs", List.of(map("key", "", "name", "", "required", false,
            "acceptedMediaTypes", List.of(), "maxSizeBytes", 1.5), "not-an-input"));
        stream.put("deliverables", List.of(
            map("key", "", "kind", "WEB_OFFER", "required", false),
            map("key", "second_web", "kind", "WEB_OFFER", "required", true)));
        stream.put("gates", List.of(map("key", "", "name", "", "severity", "UNKNOWN", "ruleType", "")));
        stream.put("canonicalFields", List.of(
            map("key", "Bad Key", "label", "", "dataType", "EXECUTABLE", "required", "yes",
                "sourcePolicy", "UNKNOWN"),
            map("key", "valid_field", "label", "Valid", "dataType", "TEXT", "required", true,
                "sourcePolicy", "OPTIONAL"),
            map("key", "valid_field", "label", "Duplicate", "dataType", "TEXT", "required", true,
                "sourcePolicy", "OPTIONAL")));
        stream.put("templates", List.of(Map.of("id", UUID.randomUUID().toString())));
        stream.put("webView", map("sections", List.of(
            map("key", "Bad Section", "title", "", "componentType", "HTML",
                "fieldKeys", List.of("missing"), "displayOrder", -0.5),
            map("key", "Bad Section", "title", "Still bad", "componentType", "RICH_TEXT",
                "fieldKeys", List.of(), "displayOrder", 0))));
        stream.put("templateBindings", List.of(
            map("canonicalFieldKey", "missing", "templateVersionId", "bad-id", "direction", "UNKNOWN"),
            map("canonicalFieldKey", "valid_field", "templateVersionId", UUID.randomUUID().toString(),
                "regionKey", "missing", "direction", "UNKNOWN")));
        stream.put("calculations", List.of(map("outputFieldKey", "missing", "missingInputBehavior", "UNKNOWN",
            "roundingScale", 2.5)));

        StreamDefinitionValidator.Validation result = validator.validate(stream);

        assertThat(result.valid()).isFalse();
        assertThat(result.issues()).extracting(StreamDefinitionValidator.Issue::code).contains(
            "REQUIRED", "INVALID_REFERENCE", "INVALID_VALUE", "DUPLICATE", "INVALID_KEY", "INVALID_TYPE",
            "INVALID_FIELD", "INVALID_RUNTIME", "INTEGRITY_MISMATCH", "INVALID_COMPONENT",
            "INVALID_SOURCE_POLICY", "INVALID_EXPRESSION");
        assertThat(result.groups()).extracting(group -> group.get("step")).contains(
            "overview", "files", "templates", "calculations", "checks", "ai");
    }

    @Test
    void rejectsUnsafeTypedCalculationShapesAndCyclesWithoutExecutingThem() {
        when(runtimes.pinned(any())).thenAnswer(invocation -> invocation.getArgument(0));
        Map<String, Object> stream = validBase();
        List<Map<String, Object>> fields = new ArrayList<>();
        fields.add(field("source_text", "TEXT", "SOURCE_REQUIRED"));
        fields.add(field("source_number", "NUMBER", "SOURCE_REQUIRED"));
        fields.add(field("source_flag", "BOOLEAN", "SOURCE_REQUIRED"));
        for (String key : List.of("bad_operator", "bad_operand", "bad_input", "bad_constant", "bad_if",
                "bad_numeric", "bad_type", "deep_value", "cycle_a", "cycle_b", "valid_if")) {
            fields.add(field(key, "bad_type".equals(key) ? "BOOLEAN" : "NUMBER", "CALCULATED"));
        }
        stream.put("canonicalFields", fields);
        stream.put("webView", map("sections", List.of(map("key", "summary", "title", "Summary",
            "componentType", "RICH_TEXT", "fieldKeys", List.of("source_text"), "displayOrder", 0))));

        Map<String, Object> deep = constant(1);
        for (int index = 0; index < 22; index++) {
            deep = expression("ROUND", deep);
        }
        stream.put("calculations", List.of(
            calculation("bad_operator", map("operator", "SCRIPT", "operands", List.of())),
            calculation("bad_operand", map("operator", "ADD", "operands", List.of("not-an-expression"))),
            calculation("bad_input", map("operator", "INPUT", "fieldKey", "missing", "operands", List.of())),
            calculation("bad_constant", map("operator", "CONSTANT", "numberValue", 1, "textValue", "x",
                "operands", List.of())),
            calculation("bad_if", map("operator", "IF", "operands", List.of(input("source_text"),
                constant(1), constant(2)))),
            calculation("bad_numeric", expression("ADD", input("source_text"), constant(1))),
            calculation("bad_type", constant(1)),
            calculation("deep_value", deep),
            calculation("cycle_a", input("cycle_b")),
            calculation("cycle_b", input("cycle_a")),
            calculation("valid_if", map("operator", "IF", "operands", List.of(input("source_flag"),
                constant(1), constant(2))))));

        StreamDefinitionValidator.Validation result = validator.validate(stream);

        assertThat(result.valid()).isFalse();
        assertThat(result.issues()).extracting(StreamDefinitionValidator.Issue::message).contains(
            "Use only supported operators and an operands array.",
            "Every calculation operand must be an expression.",
            "INPUT requires one existing field and no nested operands.",
            "CONSTANT requires exactly one typed value and no operands.",
            "IF requires a boolean condition and compatible result branches.",
            "ADD accepts only numeric field values.",
            "The calculation result type does not match its output field.",
            "Calculation expressions may not exceed 20 levels.",
            "Calculated fields must form an acyclic dependency graph.");
    }

    @Test
    void reportsMissingCollectionsAndWebViewShapesWithoutThrowing() {
        when(runtimes.pinned(any())).thenAnswer(invocation -> invocation.getArgument(0));
        Map<String, Object> missing = validBase();
        missing.put("inputs", "not-an-array");
        missing.put("canonicalFields", List.of());
        missing.put("webView", "not-an-object");
        missing.put("calculations", List.of());

        StreamDefinitionValidator.Validation missingResult = validator.validate(missing);
        assertThat(missingResult.issues()).extracting(StreamDefinitionValidator.Issue::field)
            .contains("inputs", "canonicalFields", "webView");

        Map<String, Object> emptySections = validBase();
        emptySections.put("canonicalFields", List.of(field("summary", "TEXT", "SOURCE_REQUIRED")));
        emptySections.put("webView", map("sections", List.of()));
        emptySections.put("calculations", List.of());
        assertThat(validator.validate(emptySections).issues()).extracting(StreamDefinitionValidator.Issue::field)
            .contains("webView.sections");
    }

    private Map<String, Object> validBase() {
        return map("id", UUID.randomUUID().toString(), "name", "Valid", "schemaVersion", 2,
            "generationPolicyVersionId", UUID.randomUUID().toString(),
            "replayPackageVersionId", UUID.randomUUID().toString(),
            "generationRuntime", Map.of("configurationHash", "verified"),
            "inputs", List.of(map("key", "requirements", "name", "Requirements", "required", true,
                "acceptedMediaTypes", List.of("text/plain"), "maxSizeBytes", 1000)),
            "deliverables", List.of(
                map("key", "web", "kind", "WEB_OFFER", "required", true),
                map("key", "docx", "kind", "DOCX", "required", true, "templateVersionId", null),
                map("key", "xlsx", "kind", "XLSX", "required", true, "templateVersionId", null),
                map("key", "trace", "kind", "TRACEABILITY_MANIFEST", "required", true)),
            "gates", List.of(map("key", "grounding", "name", "Grounding", "severity", "BLOCKING",
                "ruleType", "NO_UNSUPPORTED_CONTENT")), "templates", List.of(), "templateBindings", List.of());
    }

    private Map<String, Object> field(String key, String type, String policy) {
        return map("key", key, "label", key, "dataType", type, "required", true, "sourcePolicy", policy);
    }

    private Map<String, Object> calculation(String output, Map<String, Object> expression) {
        return map("outputFieldKey", output, "expression", expression, "missingInputBehavior", "FAIL",
            "roundingScale", 2);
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

    private Map<String, Object> map(Object... entries) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < entries.length; index += 2) {
            result.put(String.valueOf(entries[index]), entries[index + 1]);
        }
        return result;
    }
}
