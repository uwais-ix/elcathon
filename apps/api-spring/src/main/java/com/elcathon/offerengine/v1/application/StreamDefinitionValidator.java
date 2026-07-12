package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.common.Hashes;
import com.elcathon.offerengine.v1.persistence.LedgerRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public final class StreamDefinitionValidator {
    private static final Set<String> FIELD_TYPES = Set.of("TEXT", "NUMBER", "CURRENCY", "PERCENT", "DATE",
        "BOOLEAN", "LIST", "TABLE");
    private static final Set<String> NUMERIC_TYPES = Set.of("NUMBER", "CURRENCY", "PERCENT");
    private static final Set<String> COMPONENT_TYPES = Set.of("RICH_TEXT", "KEY_VALUE", "METRIC", "TABLE",
        "PRICING_TABLE", "TIMELINE", "SOURCE_REFERENCE");
    private static final List<String> STEPS = List.of("overview", "files", "templates", "calculations",
        "checks", "ai", "review");

    private final LedgerRepository ledger;
    private final AiRuntimeCatalog runtimes;

    public StreamDefinitionValidator(LedgerRepository ledger, AiRuntimeCatalog runtimes) {
        this.ledger = ledger;
        this.runtimes = runtimes;
    }

    public Validation validate(Map<String, Object> stream) {
        List<Issue> issues = new ArrayList<>();
        validateBase(stream, issues);
        if (Integer.valueOf(2).equals(stream.get("schemaVersion"))) {
            validateStudio(stream, issues);
        }
        return new Validation(List.copyOf(issues));
    }

    public List<Map<String, Object>> authoritativeTemplates(UUID streamVersionId) {
        return ledger.rows("SELECT t.* FROM og_template_versions t "
                + "JOIN og_stream_version_template_refs r ON r.template_version_id=t.id "
                + "WHERE r.stream_version_id=:id ORDER BY t.created_at,t.id", Map.of("id", streamVersionId))
            .stream().map(ledger::payload).map(this::templateProjection).toList();
    }

    private void validateBase(Map<String, Object> stream, List<Issue> issues) {
        if (blank(stream.get("name"))) {
            add(issues, "name", "REQUIRED", "A stream name is required.");
        }
        if (!uuid(stream.get("generationPolicyVersionId"))) {
            add(issues, "generationPolicyVersionId", "INVALID_REFERENCE",
                "A valid generation policy version is required.");
        }
        if (!uuid(stream.get("replayPackageVersionId"))) {
            add(issues, "replayPackageVersionId", "INVALID_REFERENCE",
                "A valid replay package version is required.");
        }
        List<Map<String, Object>> inputs = objects(stream.get("inputs"), "inputs", issues);
        if (inputs.isEmpty()) {
            add(issues, "inputs", "REQUIRED", "At least one source input is required.");
        }
        boolean requiredInput = false;
        for (int index = 0; index < inputs.size(); index++) {
            Map<String, Object> input = inputs.get(index);
            String path = "inputs[" + index + "]";
            if (blank(input.get("key"))) {
                add(issues, path + ".key", "REQUIRED", "An input key is required.");
            }
            if (blank(input.get("name"))) {
                add(issues, path + ".name", "REQUIRED", "An input name is required.");
            }
            if (!(input.get("acceptedMediaTypes") instanceof Collection<?> accepted) || accepted.isEmpty()) {
                add(issues, path + ".acceptedMediaTypes", "REQUIRED",
                    "At least one accepted media type is required.");
            }
            if (!(input.get("maxSizeBytes") instanceof Number maximum) || maximum.longValue() <= 0
                    || maximum.doubleValue() != maximum.longValue()) {
                add(issues, path + ".maxSizeBytes", "INVALID_VALUE",
                    "A positive source size limit is required.");
            }
            requiredInput |= Boolean.TRUE.equals(input.get("required"));
        }
        if (!inputs.isEmpty() && !requiredInput) {
            add(issues, "inputs", "REQUIRED", "At least one source input must be required.");
        }

        List<Map<String, Object>> deliverables = objects(stream.get("deliverables"), "deliverables", issues);
        if (deliverables.isEmpty()) {
            add(issues, "deliverables", "REQUIRED", "At least one deliverable is required.");
        }
        for (String kind : Set.of("WEB_OFFER", "DOCX", "XLSX", "TRACEABILITY_MANIFEST").stream().sorted()
                .toList()) {
            List<Map<String, Object>> matching = deliverables.stream()
                .filter(item -> kind.equals(String.valueOf(item.get("kind")))).toList();
            if (matching.isEmpty()) {
                add(issues, "deliverables." + kind, "REQUIRED", "The " + kind + " deliverable is required.");
                continue;
            }
            if (matching.size() > 1) {
                add(issues, "deliverables." + kind, "DUPLICATE", "A deliverable kind may only be defined once.");
            }
            Map<String, Object> deliverable = matching.getFirst();
            if (!Boolean.TRUE.equals(deliverable.get("required"))) {
                add(issues, "deliverables." + kind + ".required", "REQUIRED",
                    "This deliverable must be required.");
            }
            if (Set.of("DOCX", "XLSX").contains(kind) && !uuid(deliverable.get("templateVersionId"))) {
                String label = "DOCX".equals(kind) ? "Word document" : "pricing workbook";
                add(issues, "deliverables." + kind + ".templateVersionId", "REQUIRED",
                    "Select an output template for the " + label + ".");
            }
        }
        for (int index = 0; index < deliverables.size(); index++) {
            if (blank(deliverables.get(index).get("key"))) {
                add(issues, "deliverables[" + index + "].key", "REQUIRED", "A deliverable key is required.");
            }
        }

        List<Map<String, Object>> gates = objects(stream.get("gates"), "gates", issues);
        if (gates.isEmpty()) {
            add(issues, "gates", "REQUIRED", "At least one gate is required.");
        }
        boolean blocking = false;
        for (int index = 0; index < gates.size(); index++) {
            Map<String, Object> gate = gates.get(index);
            String path = "gates[" + index + "]";
            if (blank(gate.get("key")) || blank(gate.get("name")) || blank(gate.get("ruleType"))) {
                add(issues, path, "REQUIRED", "Each gate requires a key, name, and rule type.");
            }
            String severity = String.valueOf(gate.get("severity"));
            if (!Set.of("BLOCKING", "ADVISORY").contains(severity)) {
                add(issues, path + ".severity", "INVALID_VALUE", "Choose BLOCKING or ADVISORY severity.");
            }
            blocking |= "BLOCKING".equals(severity);
        }
        if (!gates.isEmpty() && !blocking) {
            add(issues, "gates", "REQUIRED", "At least one blocking gate is required.");
        }
    }

    private void validateStudio(Map<String, Object> stream, List<Issue> issues) {
        List<Map<String, Object>> fields = objects(stream.get("canonicalFields"), "canonicalFields", issues);
        if (fields.isEmpty()) {
            add(issues, "canonicalFields", "REQUIRED", "At least one web content field is required.");
        }
        Map<String, String> fieldTypes = new LinkedHashMap<>();
        Map<String, String> sourcePolicies = new LinkedHashMap<>();
        for (int index = 0; index < fields.size(); index++) {
            Map<String, Object> field = fields.get(index);
            String path = "canonicalFields[" + index + "]";
            String key = String.valueOf(field.getOrDefault("key", ""));
            String type = String.valueOf(field.get("dataType"));
            if (!key.matches("^[a-z][a-z0-9_]{1,99}$") || fieldTypes.putIfAbsent(key, type) != null) {
                add(issues, path + ".key", "INVALID_KEY", "Content field keys must be unique and URL-safe.");
            }
            if (!FIELD_TYPES.contains(type)) {
                add(issues, path + ".dataType", "INVALID_TYPE", "Choose a supported content field type.");
            }
            String policy = String.valueOf(field.get("sourcePolicy"));
            sourcePolicies.putIfAbsent(key, policy);
            if (blank(field.get("label")) || !(field.get("required") instanceof Boolean)
                    || !Set.of("SOURCE_REQUIRED", "CALCULATED", "OPTIONAL").contains(policy)) {
                add(issues, path, "INVALID_FIELD",
                    "Each content field requires a label, required state, and supported source policy.");
            }
        }
        validateWebView(stream.get("webView"), fieldTypes.keySet(), issues);
        try {
            runtimes.pinned(stream.get("generationRuntime"));
        } catch (ApiProblemException exception) {
            add(issues, "generationRuntime", "INVALID_RUNTIME",
                "A concrete, integrity-checked AI runtime is required.");
        }

        UUID streamId = uuidValue(stream.get("id"));
        List<Map<String, Object>> authoritative = streamId == null ? List.of() : authoritativeTemplates(streamId);
        if (!Hashes.canonicalHash(authoritative).equals(Hashes.canonicalHash(stream.get("templates")))) {
            add(issues, "templates", "INTEGRITY_MISMATCH",
                "Template metadata must match the immutable templates linked to this draft.");
        }
        validateBindings(streamId, stream.get("templateBindings"), fieldTypes, issues);
        validateCalculations(stream.get("calculations"), fieldTypes, sourcePolicies, issues);
        validateOutputTemplates(streamId, stream.get("deliverables"), issues);
    }

    private void validateWebView(Object value, Set<String> fieldKeys, List<Issue> issues) {
        if (!(value instanceof Map<?, ?> webView)) {
            add(issues, "webView", "REQUIRED", "A safe web offer definition is required.");
            return;
        }
        List<Map<String, Object>> sections = objects(webView.get("sections"), "webView.sections", issues);
        if (sections.isEmpty()) {
            add(issues, "webView.sections", "REQUIRED", "At least one web offer section is required.");
        }
        Set<String> keys = new LinkedHashSet<>();
        for (int index = 0; index < sections.size(); index++) {
            Map<String, Object> section = sections.get(index);
            String path = "webView.sections[" + index + "]";
            String key = String.valueOf(section.getOrDefault("key", ""));
            List<String> references = section.get("fieldKeys") instanceof Collection<?> collection
                ? collection.stream().map(String::valueOf).toList() : List.of();
            if (!key.matches("^[a-z][a-z0-9_]{1,99}$") || !keys.add(key)) {
                add(issues, path + ".key", "INVALID_KEY", "Web section keys must be unique and URL-safe.");
            }
            if (blank(section.get("title")) || !COMPONENT_TYPES.contains(String.valueOf(section.get("componentType")))) {
                add(issues, path, "INVALID_COMPONENT", "Choose a title and supported safe web component.");
            }
            if (references.isEmpty() || !fieldKeys.containsAll(references)) {
                add(issues, path + ".fieldKeys", "INVALID_REFERENCE",
                    "Every web section field must reference an existing canonical field.");
            }
            if (!(section.get("displayOrder") instanceof Number order) || order.intValue() < 0
                    || order.doubleValue() != order.intValue()) {
                add(issues, path + ".displayOrder", "INVALID_VALUE", "Web section order must be non-negative.");
            }
        }
    }

    private void validateBindings(UUID streamId, Object value, Map<String, String> fieldTypes,
                                  List<Issue> issues) {
        List<Map<String, Object>> bindings = objects(value, "templateBindings", issues);
        for (int index = 0; index < bindings.size(); index++) {
            Map<String, Object> binding = bindings.get(index);
            String path = "templateBindings[" + index + "]";
            String fieldKey = String.valueOf(binding.get("canonicalFieldKey"));
            if (!fieldTypes.containsKey(fieldKey)) {
                add(issues, path + ".canonicalFieldKey", "INVALID_REFERENCE",
                    "The linked content field does not exist.");
            }
            UUID templateId = uuidValue(binding.get("templateVersionId"));
            if (templateId == null || streamId == null) {
                add(issues, path + ".templateVersionId", "INVALID_REFERENCE",
                    "The linked template version is invalid.");
                continue;
            }
            if (!Set.of("EXTRACTS_TO", "BINDS_TO").contains(String.valueOf(binding.get("direction")))) {
                add(issues, path + ".direction", "INVALID_VALUE",
                    "Binding direction must be EXTRACTS_TO or BINDS_TO.");
            }
            var row = ledger.row("SELECT t.* FROM og_template_versions t "
                    + "JOIN og_stream_version_template_refs r ON r.template_version_id=t.id "
                    + "WHERE r.stream_version_id=:streamId AND t.id=:templateId",
                Map.of("streamId", streamId, "templateId", templateId));
            if (row.isEmpty()) {
                add(issues, path + ".templateVersionId", "INVALID_REFERENCE",
                    "Choose an analyzed template linked to this draft.");
                continue;
            }
            Map<String, Object> template = ledger.payload(row.get());
            String regionKey = String.valueOf(binding.getOrDefault("regionKey", ""));
            var region = objects(template.get("regions"), "template.regions", new ArrayList<>()).stream()
                .filter(item -> regionKey.equals(item.get("regionKey"))).findFirst();
            if (region.isEmpty()) {
                add(issues, path + ".regionKey", "INVALID_REFERENCE",
                    "Choose a region from the linked immutable template analysis.");
            } else if (fieldTypes.get(fieldKey) != null
                    && !compatible(String.valueOf(region.get().get("dataType")), fieldTypes.get(fieldKey))) {
                add(issues, path + ".canonicalFieldKey", "TYPE_CONFLICT",
                    region.get().get("dataType") + " template regions cannot bind to "
                        + fieldTypes.get(fieldKey) + " content fields.");
            }
        }
    }

    private void validateCalculations(Object value, Map<String, String> fieldTypes,
                                      Map<String, String> sourcePolicies, List<Issue> issues) {
        List<Map<String, Object>> calculations = objects(value, "calculations", issues);
        Map<String, Map<String, Object>> outputs = new LinkedHashMap<>();
        for (int index = 0; index < calculations.size(); index++) {
            Map<String, Object> calculation = calculations.get(index);
            String path = "calculations[" + index + "]";
            String output = String.valueOf(calculation.get("outputFieldKey"));
            if (!fieldTypes.containsKey(output) || outputs.putIfAbsent(output, calculation) != null) {
                add(issues, path + ".outputFieldKey", "INVALID_REFERENCE",
                    "The output field must exist and have one calculation producer.");
            }
            if (!"CALCULATED".equals(sourcePolicies.get(output))) {
                add(issues, path + ".outputFieldKey", "INVALID_SOURCE_POLICY",
                    "A calculation output field must use the CALCULATED source policy.");
            }
            if (!(calculation.get("expression") instanceof Map<?, ?> expression)) {
                add(issues, path + ".expression", "INVALID_EXPRESSION", "A calculation expression is required.");
            } else {
                Expression expressionResult = expression(expression, fieldTypes, 0);
                if (expressionResult.error() != null) {
                    add(issues, path + ".expression", "INVALID_EXPRESSION", expressionResult.error());
                } else if (fieldTypes.get(output) != null && !compatible(expressionResult.type(), fieldTypes.get(output))) {
                    add(issues, path + ".outputFieldKey", "TYPE_CONFLICT",
                        "The calculation result type does not match its output field.");
                }
            }
            if (!Set.of("FAIL", "ZERO", "OMIT").contains(String.valueOf(calculation.get("missingInputBehavior")))) {
                add(issues, path + ".missingInputBehavior", "INVALID_VALUE",
                    "Choose FAIL, ZERO, or OMIT for missing calculation inputs.");
            }
            if (calculation.get("roundingScale") instanceof Number scale
                    && (scale.doubleValue() != scale.intValue() || scale.intValue() < 0 || scale.intValue() > 12)) {
                add(issues, path + ".roundingScale", "INVALID_VALUE",
                    "Calculation rounding scale must be between 0 and 12.");
            }
        }
        for (String output : outputs.keySet()) {
            if (cyclic(output, outputs, new LinkedHashSet<>(), new LinkedHashSet<>())) {
                add(issues, "calculations", "CALCULATION_CYCLE",
                    "Calculated fields must form an acyclic dependency graph.");
                break;
            }
        }
    }

    private Expression expression(Map<?, ?> value, Map<String, String> fieldTypes, int depth) {
        if (depth > 20) {
            return Expression.error("Calculation expressions may not exceed 20 levels.");
        }
        String operator = String.valueOf(value.get("operator"));
        if (!(value.get("operands") instanceof Collection<?> rawOperands)
                || !Set.of("INPUT", "CONSTANT", "ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "SUM", "PERCENT",
                    "ROUND", "MIN", "MAX", "IF").contains(operator)) {
            return Expression.error("Use only supported operators and an operands array.");
        }
        List<Map<?, ?>> operands = new ArrayList<>();
        rawOperands.stream().filter(Map.class::isInstance).forEach(item -> operands.add((Map<?, ?>) item));
        if (operands.size() != rawOperands.size()) {
            return Expression.error("Every calculation operand must be an expression.");
        }
        if ("INPUT".equals(operator)) {
            String field = String.valueOf(value.get("fieldKey"));
            return operands.isEmpty() && fieldTypes.containsKey(field) ? Expression.type(fieldTypes.get(field))
                : Expression.error("INPUT requires one existing field and no nested operands.");
        }
        if ("CONSTANT".equals(operator)) {
            List<String> values = List.of("numberValue", "textValue", "booleanValue").stream()
                .filter(key -> value.get(key) != null).toList();
            if (!operands.isEmpty() || values.size() != 1) {
                return Expression.error("CONSTANT requires exactly one typed value and no operands.");
            }
            return Expression.type("numberValue".equals(values.getFirst()) ? "NUMBER"
                : "booleanValue".equals(values.getFirst()) ? "BOOLEAN" : "TEXT");
        }
        int count = operands.size();
        boolean arity = switch (operator) {
            case "SUBTRACT", "DIVIDE" -> count == 2;
            case "PERCENT" -> count == 1 || count == 2;
            case "ROUND" -> count == 1;
            case "IF" -> count == 3;
            default -> count >= 1;
        };
        if (!arity) {
            return Expression.error(operator + " has an invalid number of operands.");
        }
        List<Expression> nested = operands.stream().map(item -> expression(item, fieldTypes, depth + 1)).toList();
        var nestedError = nested.stream().filter(item -> item.error() != null).findFirst();
        if (nestedError.isPresent()) {
            return nestedError.get();
        }
        if ("IF".equals(operator)) {
            if (!"BOOLEAN".equals(nested.getFirst().type()) || !compatible(nested.get(1).type(), nested.get(2).type())) {
                return Expression.error("IF requires a boolean condition and compatible result branches.");
            }
            return Expression.type(nested.get(1).type());
        }
        if (nested.stream().anyMatch(item -> !NUMERIC_TYPES.contains(item.type()))) {
            return Expression.error(operator + " accepts only numeric field values.");
        }
        return Expression.type("NUMBER");
    }

    private boolean cyclic(String output, Map<String, Map<String, Object>> calculations,
                           Set<String> visiting, Set<String> visited) {
        if (visited.contains(output)) {
            return false;
        }
        if (!visiting.add(output)) {
            return true;
        }
        Map<String, Object> calculation = calculations.get(output);
        if (calculation != null && calculation.get("expression") instanceof Map<?, ?> expression) {
            for (String input : inputs(expression)) {
                if (calculations.containsKey(input) && cyclic(input, calculations, visiting, visited)) {
                    return true;
                }
            }
        }
        visiting.remove(output);
        visited.add(output);
        return false;
    }

    private Set<String> inputs(Map<?, ?> expression) {
        Set<String> result = new LinkedHashSet<>();
        if ("INPUT".equals(expression.get("operator")) && expression.get("fieldKey") != null) {
            result.add(String.valueOf(expression.get("fieldKey")));
        }
        if (expression.get("operands") instanceof Collection<?> operands) {
            operands.stream().filter(Map.class::isInstance)
                .forEach(item -> result.addAll(inputs((Map<?, ?>) item)));
        }
        return result;
    }

    private void validateOutputTemplates(UUID streamId, Object value, List<Issue> issues) {
        for (Map<String, Object> deliverable : objects(value, "deliverables", issues)) {
            String kind = String.valueOf(deliverable.get("kind"));
            if (!Set.of("DOCX", "XLSX").contains(kind) || !uuid(deliverable.get("templateVersionId"))) {
                continue;
            }
            UUID templateId = uuidValue(deliverable.get("templateVersionId"));
            var template = ledger.row("SELECT kind FROM og_template_versions WHERE id=:id", Map.of("id", templateId));
            boolean linked = streamId != null && ledger.row("SELECT id FROM og_stream_version_template_refs "
                    + "WHERE stream_version_id=:streamId AND template_version_id=:templateId",
                Map.of("streamId", streamId, "templateId", templateId)).isPresent();
            if (template.isEmpty() || !kind.equals(template.get().get("kind")) || !linked) {
                add(issues, "deliverables." + kind + ".templateVersionId", "INVALID_REFERENCE",
                    "Choose an analyzed " + kind + " output template linked to this draft.");
            }
        }
    }

    private List<Map<String, Object>> objects(Object value, String field, List<Issue> issues) {
        if (!(value instanceof Collection<?> collection)) {
            return List.of();
        }
        List<Map<String, Object>> result = new ArrayList<>();
        int index = 0;
        for (Object item : collection) {
            if (item instanceof Map<?, ?> map) {
                result.add(stringMap(map));
            } else {
                add(issues, field + "[" + index + "]", "INVALID_ITEM", "The entry must be an object.");
            }
            index++;
        }
        return result;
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

    private boolean compatible(String left, String right) {
        return left.equals(right) || NUMERIC_TYPES.contains(left) && NUMERIC_TYPES.contains(right);
    }

    private boolean uuid(Object value) {
        return uuidValue(value) != null;
    }

    private UUID uuidValue(Object value) {
        try {
            return value == null ? null : UUID.fromString(String.valueOf(value));
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private boolean blank(Object value) {
        return value == null || String.valueOf(value).isBlank() || "null".equals(String.valueOf(value));
    }

    private void add(List<Issue> issues, String field, String code, String message) {
        issues.add(new Issue(step(field), field, code, message));
    }

    private String step(String field) {
        if (field.startsWith("inputs")) return "files";
        if (field.startsWith("templates") || field.startsWith("canonicalFields") || field.startsWith("webView")) {
            return "templates";
        }
        if (field.startsWith("calculations") || field.startsWith("templateBindings")) return "calculations";
        if (field.startsWith("gates") || field.startsWith("deliverables")) return "checks";
        if (field.startsWith("generationRuntime") || field.startsWith("generationPolicyVersionId")
                || field.startsWith("replayPackageVersionId")) return "ai";
        if (field.equals("name") || field.equals("schemaVersion")) return "overview";
        return "review";
    }

    private Map<String, Object> stringMap(Map<?, ?> value) {
        Map<String, Object> result = new LinkedHashMap<>();
        value.forEach((key, item) -> result.put(String.valueOf(key), item));
        return result;
    }

    private Map<String, Object> map(Object... entries) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < entries.length; index += 2) {
            result.put(String.valueOf(entries[index]), entries[index + 1]);
        }
        return result;
    }

    public record Issue(String step, String field, String code, String message) {
    }

    public record Validation(List<Issue> issues) {
        public boolean valid() {
            return issues.isEmpty();
        }

        public List<Map<String, Object>> groups() {
            List<Map<String, Object>> groups = new ArrayList<>();
            for (String step : STEPS) {
                List<Map<String, Object>> stepIssues = issues.stream().filter(issue -> step.equals(issue.step()))
                    .sorted(java.util.Comparator.comparing(Issue::field))
                    .map(issue -> Map.<String, Object>of("field", issue.field(), "code", issue.code(),
                        "message", issue.message())).toList();
                if (!stepIssues.isEmpty()) {
                    groups.add(Map.of("step", step, "issues", stepIssues));
                }
            }
            return groups;
        }
    }

    private record Expression(String type, String error) {
        private static Expression type(String type) {
            return new Expression(type, null);
        }

        private static Expression error(String error) {
            return new Expression("UNKNOWN", error);
        }
    }
}
