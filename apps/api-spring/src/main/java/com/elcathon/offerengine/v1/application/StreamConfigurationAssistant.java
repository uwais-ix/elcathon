package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.integration.OfficeTemplateAnalyzer;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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
public final class StreamConfigurationAssistant {
    private static final Set<String> NUMERIC_FIELD_TYPES = Set.of("NUMBER", "CURRENCY", "PERCENT");
    private static final Set<String> PROPOSAL_GROUPS = Set.of("inputs", "canonicalFields", "templates",
        "templateBindings", "calculations", "webView", "gates", "deliverables", "generationRuntime",
        "executionPlan", "generationPolicyVersionId", "replayPackageVersionId");

    private final ObjectMapper objectMapper;

    public StreamConfigurationAssistant(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    Map<String, Object> replayProposal(Map<String, Object> stream, List<Map<String, Object>> templates,
                                       Map<String, Object> runtime) {
        List<Map<String, Object>> fields = new ArrayList<>();
        List<Map<String, Object>> bindings = new ArrayList<>();
        List<Map<String, Object>> calculations = new ArrayList<>();
        Set<String> keys = new LinkedHashSet<>();
        for (Map<String, Object> template : templates) {
            Map<String, Object> analysis = castMap(template.get("analysis"));
            for (Map<String, Object> region : mapList(analysis.get("regions"))) {
                String regionKey = String.valueOf(region.get("regionKey"));
                String fieldKey = uniqueKey(keys, slug(template.get("templateKey") + "_" + regionKey));
                String type = canonicalType(region.get("dataType"));
                fields.add(map("key", fieldKey, "label", region.get("label"), "dataType", type,
                    "required", false, "description", "Proposed from " + template.get("name"),
                    "sourcePolicy", "INPUT".equals(template.get("purpose")) ? "SOURCE_REQUIRED" : "OPTIONAL"));
                bindings.add(map("key", slug(template.get("templateKey") + "_" + regionKey + "_binding"),
                    "templateVersionId", template.get("id"), "regionKey", regionKey,
                    "canonicalFieldKey", fieldKey, "direction", "INPUT".equals(template.get("purpose"))
                        ? "EXTRACTS_TO" : "BINDS_TO"));
            }
        }
        if (fields.isEmpty()) {
            fields.add(map("key", "executive_summary", "label", "Executive summary", "dataType", "TEXT",
                "required", true, "description", "Primary offer summary", "sourcePolicy", "SOURCE_REQUIRED"));
        }
        List<Map<String, Object>> templateSummaries = templates.stream().map(template -> map(
            "templateVersionId", template.get("id"), "templateKey", template.get("templateKey"),
            "name", template.get("name"), "purpose", template.get("purpose"), "kind", template.get("kind"),
            "sha256", template.get("sha256"), "analysisHash", template.get("analysisHash"))).toList();
        String docxTemplate = firstTemplate(templates, "DOCX");
        String xlsxTemplate = firstTemplate(templates, "XLSX");
        Map<String, Object> groups = new LinkedHashMap<>();
        groups.put("inputs", defaultInputs());
        groups.put("canonicalFields", fields);
        groups.put("templates", templateSummaries);
        groups.put("templateBindings", bindings);
        groups.put("calculations", calculations);
        groups.put("webView", map("key", "offer", "name", "Offer",
            "sections", fields.stream().map(field -> map("key", slug(field.get("key") + "_section"),
                "title", field.get("label"), "componentType",
                "TABLE".equals(field.get("dataType")) ? "TABLE" : "RICH_TEXT",
                "fieldKeys", List.of(field.get("key")), "displayOrder", fields.indexOf(field))).toList()));
        groups.put("gates", defaultGates());
        if (docxTemplate != null && xlsxTemplate != null) {
            groups.put("deliverables", defaultDeliverables(docxTemplate, xlsxTemplate));
        }
        groups.put("generationRuntime", runtime);
        groups.put("executionPlan", Map.of("steps", List.of("EXTRACT", "GENERATE", "CALCULATE", "REVIEW",
            "CHECK", "APPROVE", "EXPORT")));
        groups.put("generationPolicyVersionId", stream.get("generationPolicyVersionId"));
        groups.put("replayPackageVersionId", stream.get("replayPackageVersionId"));
        boolean hasFormulas = templates.stream().map(template -> castMap(template.get("analysis")))
            .flatMap(analysis -> mapList(analysis.get("regions")).stream())
            .anyMatch(region -> region.get("formulaText") != null);
        return map("schemaVersion", 2, "groups", groups,
            "warnings", hasFormulas
                ? List.of(map("code", "FORMULA_REVIEW_REQUIRED",
                    "message", "Extracted Office formulas require confirmation before execution."))
                : List.of());
    }

    Map<String, Object> parseLiveProposal(String content) {
        try {
            Map<String, Object> parsed = objectMapper.readValue(content,
                new TypeReference<LinkedHashMap<String, Object>>() { });
            if (((Number) parsed.getOrDefault("schemaVersion", 0)).intValue() != 2
                    || !(parsed.get("groups") instanceof Map<?, ?> rawGroups)) {
                throw new IllegalArgumentException("AI output does not match stream schema version 2");
            }
            Map<String, Object> groups = castMap(rawGroups);
            if (!groups.keySet().stream().allMatch(PROPOSAL_GROUPS::contains)
                    || !(groups.get("canonicalFields") instanceof Collection<?>)
                    || !(groups.get("webView") instanceof Map<?, ?>)
                    || !(groups.get("generationRuntime") instanceof Map<?, ?>)) {
                throw new IllegalArgumentException("AI output contains invalid configuration groups");
            }
            parsed.put("groups", groups);
            parsed.putIfAbsent("warnings", List.of());
            return parsed;
        } catch (Exception exception) {
            throw new IllegalArgumentException("The live provider returned invalid configuration JSON.", exception);
        }
    }

    Map<String, Object> validateProposalConfiguration(Map<String, Object> generated,
                                                               Map<String, Object> baseStream,
                                                               List<Map<String, Object>> templates,
                                                               Map<String, Object> runtime) {
        if (((Number) generated.getOrDefault("schemaVersion", 0)).intValue() != 2
                || !(generated.get("groups") instanceof Map<?, ?> rawGroups)) {
            throw new IllegalArgumentException("The proposal must use stream schema version 2.");
        }
        Map<String, Object> groups = castMap(rawGroups);
        if (!PROPOSAL_GROUPS.containsAll(groups.keySet())) {
            throw new IllegalArgumentException("The proposal contains an unsupported configuration group.");
        }
        List<Map<String, Object>> fields = requiredObjects(groups.get("canonicalFields"), "canonicalFields");
        if (fields.isEmpty()) {
            throw new IllegalArgumentException("At least one canonical field is required.");
        }
        Map<String, String> fieldTypes = new LinkedHashMap<>();
        Map<String, String> sourcePolicies = new LinkedHashMap<>();
        for (Map<String, Object> field : fields) {
            requireOnly(field, Set.of("key", "label", "description", "dataType", "required", "sourcePolicy"),
                "canonical field");
            String key = proposalKey(field.get("key"), "canonical field");
            String type = enumValue(field.get("dataType"),
                Set.of("TEXT", "NUMBER", "CURRENCY", "PERCENT", "DATE", "BOOLEAN", "LIST", "TABLE"),
                "dataType");
            String sourcePolicy = enumValue(field.get("sourcePolicy"),
                Set.of("SOURCE_REQUIRED", "CALCULATED", "OPTIONAL"), "sourcePolicy");
            requiredValue(field.get("label"), "label");
            if (!(field.get("required") instanceof Boolean) || fieldTypes.putIfAbsent(key, type) != null) {
                throw new IllegalArgumentException("Canonical fields require unique keys and typed values.");
            }
            sourcePolicies.put(key, sourcePolicy);
        }
        Map<String, Object> webView = requiredObject(groups.get("webView"), "webView");
        validateWebView(webView, fieldTypes.keySet());

        if (groups.containsKey("inputs")) {
            validateProposalInputs(requiredObjects(groups.get("inputs"), "inputs"));
        }
        if (groups.containsKey("gates")) {
            validateProposalGates(requiredObjects(groups.get("gates"), "gates"));
        }
        if (groups.containsKey("deliverables")) {
            validateProposalDeliverables(requiredObjects(groups.get("deliverables"), "deliverables"), templates);
        }
        if (groups.containsKey("templateBindings")) {
            validateProposalBindings(requiredObjects(groups.get("templateBindings"), "templateBindings"),
                fieldTypes, templates);
        }
        if (groups.containsKey("calculations")) {
            validateProposalCalculations(requiredObjects(groups.get("calculations"), "calculations"), fieldTypes,
                sourcePolicies);
        }
        if (groups.containsKey("generationRuntime")) {
            Map<String, Object> proposedRuntime = requiredObject(groups.get("generationRuntime"),
                "generationRuntime");
            if (!String.valueOf(runtime.get("presetKey")).equals(String.valueOf(proposedRuntime.get("presetKey")))) {
                throw new IllegalArgumentException("The proposal changed the selected AI runtime.");
            }
        }
        for (String idGroup : List.of("generationPolicyVersionId", "replayPackageVersionId")) {
            if (groups.containsKey(idGroup)) {
                UUID.fromString(String.valueOf(groups.get(idGroup)));
                if (!String.valueOf(baseStream.get(idGroup)).equals(String.valueOf(groups.get(idGroup)))) {
                    throw new IllegalArgumentException("The proposal changed a server-owned policy reference.");
                }
            }
            groups.put(idGroup, baseStream.get(idGroup));
        }
        if (groups.containsKey("executionPlan")) {
            Map<String, Object> plan = requiredObject(groups.get("executionPlan"), "executionPlan");
            List<String> steps = stringList(plan.get("steps"));
            if (!steps.equals(List.of("EXTRACT", "GENERATE", "CALCULATE", "REVIEW", "CHECK", "APPROVE",
                    "EXPORT"))) {
                throw new IllegalArgumentException("The proposal execution plan is invalid.");
            }
        }
        groups.put("templates", templates.stream().map(this::templateProjection).toList());
        groups.put("generationRuntime", runtime);
        Map<String, Object> validated = map("schemaVersion", 2, "groups", groups,
            "warnings", warningList(generated.getOrDefault("warnings", List.of())));
        return validated;
    }

    private void validateWebView(Map<String, Object> webView, Set<String> fieldKeys) {
        requireOnly(webView, Set.of("key", "name", "sections"), "web view");
        proposalKey(webView.get("key"), "web view");
        requiredValue(webView.get("name"), "name");
        List<Map<String, Object>> sections = requiredObjects(webView.get("sections"), "sections");
        if (sections.isEmpty()) {
            throw new IllegalArgumentException("At least one web section is required.");
        }
        Set<String> sectionKeys = new LinkedHashSet<>();
        for (Map<String, Object> section : sections) {
            requireOnly(section, Set.of("key", "title", "componentType", "fieldKeys", "displayOrder"),
                "web section");
            if (!sectionKeys.add(proposalKey(section.get("key"), "web section"))) {
                throw new IllegalArgumentException("Web section keys must be unique.");
            }
            requiredValue(section.get("title"), "title");
            enumValue(section.get("componentType"), Set.of("RICH_TEXT", "KEY_VALUE", "METRIC", "TABLE",
                "PRICING_TABLE", "TIMELINE", "SOURCE_REFERENCE"), "componentType");
            List<String> fields = stringList(section.get("fieldKeys"));
            if (fields.isEmpty() || !fieldKeys.containsAll(fields)
                    || !(section.get("displayOrder") instanceof Number order) || order.intValue() < 0) {
                throw new IllegalArgumentException("A web section references invalid fields or display order.");
            }
        }
    }

    private void validateProposalInputs(List<Map<String, Object>> inputs) {
        for (Map<String, Object> input : inputs) {
            proposalKey(input.get("key"), "input");
            requiredValue(input.get("name"), "name");
            if (!(input.get("required") instanceof Boolean)
                    || stringList(input.get("acceptedMediaTypes")).isEmpty()
                    || !(input.get("maxSizeBytes") instanceof Number maximum) || maximum.longValue() < 1) {
                throw new IllegalArgumentException("A proposed input is invalid.");
            }
        }
    }

    private void validateProposalGates(List<Map<String, Object>> gates) {
        for (Map<String, Object> gate : gates) {
            proposalKey(gate.get("key"), "gate");
            requiredValue(gate.get("name"), "name");
            enumValue(gate.get("severity"), Set.of("BLOCKING", "ADVISORY"), "severity");
            requiredValue(gate.get("ruleType"), "ruleType");
            requiredObject(gate.get("ruleConfig"), "ruleConfig");
        }
    }

    private void validateProposalDeliverables(List<Map<String, Object>> deliverables,
                                               List<Map<String, Object>> templates) {
        Map<String, Map<String, Object>> templatesById = templates.stream().collect(
            java.util.stream.Collectors.toMap(item -> String.valueOf(item.get("id")), item -> item));
        Set<String> kinds = new LinkedHashSet<>();
        for (Map<String, Object> deliverable : deliverables) {
            proposalKey(deliverable.get("key"), "deliverable");
            String kind = enumValue(deliverable.get("kind"),
                Set.of("WEB_OFFER", "DOCX", "XLSX", "TRACEABILITY_MANIFEST"), "kind");
            if (!kinds.add(kind) || !(deliverable.get("required") instanceof Boolean)) {
                throw new IllegalArgumentException("A proposed deliverable is invalid.");
            }
            if (Set.of("DOCX", "XLSX").contains(kind)) {
                String id = requiredValue(deliverable.get("templateVersionId"), "templateVersionId");
                UUID.fromString(id);
                Map<String, Object> template = templatesById.get(id);
                if (template == null || !kind.equals(template.get("kind"))) {
                    throw new IllegalArgumentException(
                        "A deliverable references an unselected or incompatible template.");
                }
            }
        }
    }

    private void validateProposalBindings(List<Map<String, Object>> bindings, Map<String, String> fieldTypes,
                                          List<Map<String, Object>> templates) {
        Map<String, Map<String, Object>> byId = templates.stream().collect(java.util.stream.Collectors.toMap(
            item -> String.valueOf(item.get("id")), item -> item));
        for (Map<String, Object> binding : bindings) {
            proposalKey(binding.get("key"), "binding");
            String templateId = requiredValue(binding.get("templateVersionId"), "templateVersionId");
            Map<String, Object> template = byId.get(templateId);
            if (template == null) {
                throw new IllegalArgumentException("A binding references an unselected template.");
            }
            String regionKey = requiredValue(binding.get("regionKey"), "regionKey");
            Map<String, Object> region = mapList(castMap(template.get("analysis")).get("regions")).stream()
                .filter(item -> regionKey.equals(item.get("regionKey"))).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("A binding references an unknown region."));
            String fieldKey = requiredValue(binding.get("canonicalFieldKey"), "canonicalFieldKey");
            String fieldType = fieldTypes.get(fieldKey);
            if (fieldType == null || !compatibleTypes(String.valueOf(region.get("dataType")), fieldType)) {
                throw new IllegalArgumentException("A binding contains a canonical field type conflict.");
            }
            enumValue(binding.get("direction"), Set.of("EXTRACTS_TO", "BINDS_TO"), "direction");
        }
    }

    private void validateProposalCalculations(List<Map<String, Object>> calculations,
                                              Map<String, String> fieldTypes,
                                              Map<String, String> sourcePolicies) {
        Map<String, Map<String, Object>> outputs = new LinkedHashMap<>();
        for (Map<String, Object> calculation : calculations) {
            proposalKey(calculation.get("key"), "calculation");
            requiredValue(calculation.get("name"), "name");
            String output = requiredValue(calculation.get("outputFieldKey"), "outputFieldKey");
            if (!fieldTypes.containsKey(output) || outputs.putIfAbsent(output, calculation) != null
                    || !"CALCULATED".equals(sourcePolicies.get(output))
                    || !(calculation.get("expression") instanceof Map<?, ?> expression)) {
                throw new IllegalArgumentException("A proposed calculation is invalid.");
            }
            ProposalExpression result = proposalExpression(expression, fieldTypes, 0);
            if (result.error() != null || !compatibleTypes(result.type(), fieldTypes.get(output))) {
                throw new IllegalArgumentException(result.error() == null
                    ? "A calculation result does not match its output field type." : result.error());
            }
            enumValue(calculation.get("missingInputBehavior"), Set.of("FAIL", "ZERO", "OMIT"),
                "missingInputBehavior");
            if (calculation.get("roundingScale") instanceof Number scale
                    && (scale.doubleValue() != scale.intValue() || scale.intValue() < 0 || scale.intValue() > 12)) {
                throw new IllegalArgumentException("A calculation rounding scale must be an integer from 0 to 12.");
            }
        }
        for (String output : outputs.keySet()) {
            requireAcyclic(output, outputs, new LinkedHashSet<>(), new LinkedHashSet<>());
        }
    }

    private ProposalExpression proposalExpression(Map<?, ?> expression, Map<String, String> fieldTypes, int depth) {
        if (depth > 20 || !(expression.get("operands") instanceof Collection<?> rawOperands)) {
            return ProposalExpression.error("Calculation expressions must use operands arrays and at most 20 levels.");
        }
        String operator = String.valueOf(expression.get("operator"));
        if (!Set.of("INPUT", "CONSTANT", "ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "SUM", "PERCENT",
                "ROUND", "MIN", "MAX", "IF").contains(operator)) {
            return ProposalExpression.error("A calculation uses an unsupported operator.");
        }
        List<Map<?, ?>> operands = new ArrayList<>();
        for (Object operand : rawOperands) {
            if (!(operand instanceof Map<?, ?> map)) {
                return ProposalExpression.error("Every calculation operand must be an expression.");
            }
            operands.add(map);
        }
        if ("INPUT".equals(operator)) {
            String field = String.valueOf(expression.get("fieldKey"));
            return operands.isEmpty() && fieldTypes.containsKey(field)
                ? ProposalExpression.type(fieldTypes.get(field))
                : ProposalExpression.error("INPUT requires one existing field and no nested operands.");
        }
        if ("CONSTANT".equals(operator)) {
            List<String> values = List.of("numberValue", "textValue", "booleanValue").stream()
                .filter(key -> expression.get(key) != null).toList();
            if (!operands.isEmpty() || values.size() != 1) {
                return ProposalExpression.error("CONSTANT requires exactly one typed value and no operands.");
            }
            return ProposalExpression.type("numberValue".equals(values.getFirst()) ? "NUMBER"
                : "booleanValue".equals(values.getFirst()) ? "BOOLEAN" : "TEXT");
        }
        int count = operands.size();
        boolean validArity = switch (operator) {
            case "SUBTRACT", "DIVIDE" -> count == 2;
            case "PERCENT" -> count == 1 || count == 2;
            case "ROUND" -> count == 1;
            case "IF" -> count == 3;
            default -> count >= 1;
        };
        if (!validArity) {
            return ProposalExpression.error(operator + " has an invalid number of operands.");
        }
        List<ProposalExpression> nested = operands.stream()
            .map(operand -> proposalExpression(operand, fieldTypes, depth + 1)).toList();
        var nestedError = nested.stream().filter(item -> item.error() != null).findFirst();
        if (nestedError.isPresent()) {
            return nestedError.get();
        }
        if ("IF".equals(operator)) {
            return "BOOLEAN".equals(nested.getFirst().type())
                    && compatibleTypes(nested.get(1).type(), nested.get(2).type())
                ? ProposalExpression.type(nested.get(1).type())
                : ProposalExpression.error("IF requires a boolean condition and compatible result branches.");
        }
        if (nested.stream().anyMatch(item -> !NUMERIC_FIELD_TYPES.contains(item.type()))) {
            return ProposalExpression.error(operator + " accepts only numeric fields and constants.");
        }
        String resultType = nested.stream().map(ProposalExpression::type)
            .filter(type -> !"NUMBER".equals(type)).findFirst().orElse("NUMBER");
        return ProposalExpression.type("PERCENT".equals(operator) ? "PERCENT" : resultType);
    }

    private void requireAcyclic(String output, Map<String, Map<String, Object>> calculations,
                                Set<String> visiting, Set<String> visited) {
        if (visited.contains(output)) {
            return;
        }
        if (!visiting.add(output)) {
            throw new IllegalArgumentException("Calculated fields must form an acyclic dependency graph.");
        }
        collectInputFields(castMap(calculations.get(output).get("expression"))).stream()
            .filter(calculations::containsKey)
            .forEach(input -> requireAcyclic(input, calculations, visiting, visited));
        visiting.remove(output);
        visited.add(output);
    }

    private Set<String> collectInputFields(Map<String, Object> expression) {
        Set<String> result = new LinkedHashSet<>();
        if ("INPUT".equals(expression.get("operator")) && expression.get("fieldKey") != null) {
            result.add(String.valueOf(expression.get("fieldKey")));
        }
        mapList(expression.get("operands")).forEach(child -> result.addAll(collectInputFields(child)));
        return result;
    }

    private List<Map<String, Object>> requiredObjects(Object value, String field) {
        if (!(value instanceof Collection<?> collection)) {
            throw new IllegalArgumentException(field + " must be an array.");
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (Object item : collection) {
            if (!(item instanceof Map<?, ?> map)) {
                throw new IllegalArgumentException(field + " must contain objects.");
            }
            result.add(castMap(map));
        }
        return result;
    }

    private Map<String, Object> requiredObject(Object value, String field) {
        if (!(value instanceof Map<?, ?> map)) {
            throw new IllegalArgumentException(field + " must be an object.");
        }
        return castMap(map);
    }

    private void requireOnly(Map<String, Object> value, Set<String> allowed, String type) {
        if (!allowed.containsAll(value.keySet())) {
            throw new IllegalArgumentException("A proposed " + type + " contains unsupported properties.");
        }
    }

    private String proposalKey(Object value, String type) {
        String key = requiredValue(value, "key");
        if (!key.matches("^[a-z][a-z0-9_]{1,99}$")) {
            throw new IllegalArgumentException("The proposed " + type + " key is invalid.");
        }
        return key;
    }

    private boolean compatibleTypes(String regionType, String fieldType) {
        Set<String> numeric = Set.of("NUMBER", "CURRENCY", "PERCENT");
        return regionType.equals(fieldType) || numeric.contains(regionType) && numeric.contains(fieldType);
    }

    String liveProposalPrompt(Map<String, Object> stream, List<Map<String, Object>> templates,
                              Map<String, Object> proposal) {
        Map<String, Object> input = map("brief", proposal.get("brief"), "stream", stream,
            "templates", templates, "runtime", proposal.get("runtime"));
        return "STREAM_CONFIGURATION_JSON\nReturn only a JSON object with schemaVersion=2, a groups object "
            + "containing canonicalFields, webView, generationRuntime and only supported stream groups, "
            + "and a warnings array. Never return executable code. Input=" + json(input);
    }

    private List<Map<String, Object>> defaultInputs() {
        return List.of(Map.of("key", "requirements", "name", "Customer requirements", "required", true,
            "acceptedMediaTypes", List.of("text/plain", "text/markdown", "application/pdf",
                OfficeTemplateAnalyzer.DOCX, OfficeTemplateAnalyzer.XLSX), "maxSizeBytes", 26_214_400));
    }

    private List<Map<String, Object>> defaultDeliverables(String docx, String xlsx) {
        return List.of(
            Map.of("key", "web_offer", "kind", "WEB_OFFER", "required", true),
            map("key", "offer_docx", "kind", "DOCX", "required", true, "templateVersionId", docx),
            map("key", "pricing_xlsx", "kind", "XLSX", "required", true, "templateVersionId", xlsx),
            Map.of("key", "traceability_manifest", "kind", "TRACEABILITY_MANIFEST", "required", true));
    }

    private List<Map<String, Object>> defaultGates() {
        return List.of(Map.of("key", "source_grounding", "name", "Source grounding", "severity", "BLOCKING",
            "ruleType", "NO_UNSUPPORTED_CONTENT", "ruleConfig", Map.of()));
    }

    private String firstTemplate(List<Map<String, Object>> templates, String kind) {
        return templates.stream().filter(item -> kind.equals(item.get("kind")))
            .map(item -> String.valueOf(item.get("id"))).findFirst().orElse(null);
    }

    private String canonicalType(Object value) {
        String type = String.valueOf(value);
        return Set.of("TEXT", "NUMBER", "CURRENCY", "PERCENT", "DATE", "BOOLEAN", "LIST", "TABLE")
            .contains(type) ? type : "TEXT";
    }

    private String uniqueKey(Set<String> keys, String proposed) {
        String candidate = proposed;
        int suffix = 2;
        while (!keys.add(candidate)) {
            candidate = proposed + "_" + suffix++;
        }
        return candidate;
    }

    private String slug(Object value) {
        String result = String.valueOf(value).toLowerCase().replaceAll("[^a-z0-9]+", "_")
            .replaceAll("^_+|_+$", "");
        return result.isBlank() ? "field" : result;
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


    private String requiredValue(Object value, String field) {
        if (value == null || String.valueOf(value).isBlank()) {
            throw new IllegalArgumentException(field + " is required.");
        }
        return String.valueOf(value).strip();
    }

    private String enumValue(Object value, Set<String> values, String field) {
        String result = value == null ? "" : String.valueOf(value).toUpperCase();
        if (!values.contains(result)) {
            throw new IllegalArgumentException(field + " is invalid.");
        }
        return result;
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Proposal prompt input cannot be serialized.", exception);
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

    private Map<String, Object> map(Object... values) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < values.length; index += 2) {
            result.put(String.valueOf(values[index]), values[index + 1]);
        }
        return result;
    }

    private record ProposalExpression(String type, String error) {
        private static ProposalExpression type(String type) {
            return new ProposalExpression(type, null);
        }

        private static ProposalExpression error(String error) {
            return new ProposalExpression(null, error);
        }
    }
}
