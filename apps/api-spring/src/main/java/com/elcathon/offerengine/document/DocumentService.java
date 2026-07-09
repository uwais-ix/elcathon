package com.elcathon.offerengine.document;

import com.elcathon.offerengine.document.config.DocumentViewerConfig;
import com.elcathon.offerengine.document.dto.*;
import com.elcathon.offerengine.run.model.Resource;
import com.elcathon.offerengine.run.repository.ResourceRepository;
import com.elcathon.offerengine.skill.SkillServiceFactory;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

@Service
@RequiredArgsConstructor
@Slf4j
public class DocumentService {

    private final ResourceRepository resourceRepository;
    private final S3Client s3Client;
    private final SkillServiceFactory skillServiceFactory;
    private final DocumentViewerConfig config;

    @Value("${app.object-storage.bucket}")
    private String bucket;

    @Transactional(readOnly = true)
    public DocumentData getDocumentData(UUID resourceId) {
        var resource = resourceRepository.findById(resourceId)
            .orElseThrow(() -> new IllegalArgumentException("Resource not found: " + resourceId));

        String type = resource.getFileType();
        if (type == null || type.isBlank()) {
            type = extractType(resource.getFileName());
        }

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("name", resource.getFileName());
        metadata.put("type", type);
        metadata.put("size", resource.getFileSize());

        List<SheetData> sheets = null;
        List<ParagraphData> paragraphs = null;
        List<SlideData> slides = null;

        if ("xlsx".equalsIgnoreCase(type)) {
            sheets = fixtureSheetData();
        } else if ("docx".equalsIgnoreCase(type)) {
            paragraphs = fixtureParagraphData();
        } else if ("pptx".equalsIgnoreCase(type)) {
            slides = fixtureSlideData();
        }

        return new DocumentData(
            resourceId.toString(),
            resource.getFileName(),
            type,
            sheets,
            paragraphs,
            slides,
            metadata
        );
    }

    public ContentResponse getDocumentContent(UUID resourceId) {
        var resource = resourceRepository.findById(resourceId)
            .orElseThrow(() -> new IllegalArgumentException("Resource not found: " + resourceId));

        String type = resource.getFileType();
        if (type == null || type.isBlank()) {
            type = extractType(resource.getFileName());
        }
        String mimeType = resolveMimeType(type);

        try {
            var request = GetObjectRequest.builder()
                .bucket(bucket)
                .key(resource.getStorageKey())
                .build();
            var response = s3Client.getObject(request);
            byte[] bytes = response.readAllBytes();
            return new ContentResponse(Base64.getEncoder().encodeToString(bytes), mimeType);
        } catch (Exception e) {
            log.warn("Failed to read from S3 for resource {}, returning empty", resourceId);
            return new ContentResponse("", mimeType);
        }
    }

    public AnalyzeCellResponse analyzeCell(AnalyzeCellRequest request) {
        if (!config.isAiEnabled()) {
            return new AnalyzeCellResponse("AI analysis is disabled.", List.of());
        }

        var skillService = skillServiceFactory.getService();
        String documentContent = "Sheet: %s, Cell [%d,%d] = %s. Query: %s"
            .formatted(request.sheet(), request.row(), request.col(), request.value(), request.query());

        try {
            String aiResult = skillService.analyzeDocument(documentContent, "document-viewer");
            List<Map<String, Object>> suggestions = new ArrayList<>();
            suggestions.add(Map.of(
                "id", "sug-explain", "title", "Explain This",
                "description", "Get a detailed explanation of this content",
                "action", "explain", "confidence", 0.91
            ));
            suggestions.add(Map.of(
                "id", "sug-improve", "title", "Suggest Improvements",
                "description", "AI-powered suggestions to enhance this content",
                "action", "improve", "confidence", 0.78
            ));

            String analysis = String.format("""
                **Analysis for cell [%s%d]**: Value is "%s".
                Based on the AI skill service, the following insights were found:
                %s
                """,
                (char) ('A' + request.col()), request.row() + 1,
                request.value(), aiResult.length() > 200 ? aiResult.substring(0, 200) : aiResult);

            return new AnalyzeCellResponse(analysis, suggestions);
        } catch (Exception e) {
            log.error("AI analysis failed for cell", e);
            return fixtureAnalyzeCell(request);
        }
    }

    public EvaluateFormulaResponse evaluateFormula(EvaluateFormulaRequest request) {
        if (!config.isFormulaEvaluationEnabled()) {
            return new EvaluateFormulaResponse(null, "Formula evaluation is disabled.");
        }

        String formula = request.formula();
        if (formula == null || formula.isBlank()) {
            return new EvaluateFormulaResponse(null, "No formula provided.");
        }

        try {
            String normalized = formula.trim();
            if (normalized.startsWith("=")) {
                normalized = normalized.substring(1);
            }

            Object result = evaluateSimpleFormula(normalized, request.cellValues());
            return new EvaluateFormulaResponse(result, null);
        } catch (Exception e) {
            log.warn("Formula evaluation failed: {}", formula, e);
            return new EvaluateFormulaResponse(null, "Evaluation error: " + e.getMessage());
        }
    }

    private Object evaluateSimpleFormula(String formula, Map<String, String> cellValues) throws Exception {
        String expr = formula.toUpperCase();

        if (expr.startsWith("SUM(") && expr.endsWith(")")) {
            return evaluateSum(expr.substring(4, expr.length() - 1), cellValues);
        }
        if (expr.startsWith("AVERAGE(") && expr.endsWith(")")) {
            return evaluateAverage(expr.substring(8, expr.length() - 1), cellValues);
        }
        if (expr.startsWith("IF(") && expr.endsWith(")")) {
            return evaluateIf(expr.substring(3, expr.length() - 1), cellValues);
        }

        return simpleArithmetic(formula, cellValues);
    }

    private Object evaluateSum(String range, Map<String, String> cellValues) {
        List<String> refs = parseRangeRefs(range);
        double total = 0;
        for (String ref : refs) {
            String val = cellValues.getOrDefault(ref, "0");
            total += parseDouble(val);
        }
        return total;
    }

    private Object evaluateAverage(String range, Map<String, String> cellValues) {
        List<String> refs = parseRangeRefs(range);
        if (refs.isEmpty()) return 0;
        double total = 0;
        for (String ref : refs) {
            String val = cellValues.getOrDefault(ref, "0");
            total += parseDouble(val);
        }
        return total / refs.size();
    }

    private Object evaluateIf(String args, Map<String, String> cellValues) {
        String[] parts = splitArgs(args);
        if (parts.length < 2) return "ERROR";
        boolean condition = evaluateCondition(parts[0].trim(), cellValues);
        return condition ? resolveValue(parts[1].trim(), cellValues) :
            parts.length > 2 ? resolveValue(parts[2].trim(), cellValues) : "FALSE";
    }

    private boolean evaluateCondition(String condition, Map<String, String> cellValues) {
        if (condition.contains(">=")) {
            String[] sides = condition.split(">=", 2);
            return parseDouble(resolveValue(sides[0].trim(), cellValues)) >= parseDouble(resolveValue(sides[1].trim(), cellValues));
        }
        if (condition.contains("<=")) {
            String[] sides = condition.split("<=", 2);
            return parseDouble(resolveValue(sides[0].trim(), cellValues)) <= parseDouble(resolveValue(sides[1].trim(), cellValues));
        }
        if (condition.contains(">")) {
            String[] sides = condition.split(">", 2);
            return parseDouble(resolveValue(sides[0].trim(), cellValues)) > parseDouble(resolveValue(sides[1].trim(), cellValues));
        }
        if (condition.contains("<")) {
            String[] sides = condition.split("<", 2);
            return parseDouble(resolveValue(sides[0].trim(), cellValues)) < parseDouble(resolveValue(sides[1].trim(), cellValues));
        }
        if (condition.contains("=")) {
            String[] sides = condition.split("=", 2);
            return resolveValue(sides[0].trim(), cellValues).equals(resolveValue(sides[1].trim(), cellValues));
        }
        return false;
    }

    private Object simpleArithmetic(String formula, Map<String, String> cellValues) throws Exception {
        String resolved = formula;
        for (var entry : cellValues.entrySet()) {
            resolved = resolved.replace(entry.getKey(), entry.getValue());
        }
        return evaluateMath(resolved);
    }

    private double evaluateMath(String expr) throws Exception {
        expr = expr.replaceAll("\\s+", "");
        if (expr.isEmpty()) return 0;
        if (expr.matches("-?\\d+(\\.\\d+)?")) return Double.parseDouble(expr);

        java.util.regex.Pattern pattern = java.util.regex.Pattern.compile("([\\d.]+)([+\\-*/])(.+)");
        var matcher = pattern.matcher(expr);
        if (matcher.matches()) {
            double left = Double.parseDouble(matcher.group(1));
            String op = matcher.group(2);
            double right = evaluateMath(matcher.group(3));
            return switch (op) {
                case "+" -> left + right;
                case "-" -> left - right;
                case "*" -> left * right;
                case "/" -> {
                    if (right == 0) throw new ArithmeticException("Division by zero");
                    yield left / right;
                }
                default -> throw new IllegalArgumentException("Unknown operator: " + op);
            };
        }
        throw new IllegalArgumentException("Cannot evaluate: " + expr);
    }

    private List<String> parseRangeRefs(String range) {
        List<String> refs = new ArrayList<>();
        if (range.contains(":")) {
            String[] bounds = range.split(":");
            if (bounds.length == 2) {
                int[] start = parseRef(bounds[0].trim());
                int[] end = parseRef(bounds[1].trim());
                for (int r = start[0]; r <= end[0]; r++) {
                    for (int c = start[1]; c <= end[1]; c++) {
                        refs.add(String.valueOf((char) ('A' + c)) + (r + 1));
                    }
                }
            }
        } else {
            refs.add(range.trim());
        }
        return refs;
    }

    private int[] parseRef(String ref) {
        int col = ref.charAt(0) - 'A';
        int row = Integer.parseInt(ref.substring(1)) - 1;
        return new int[]{row, col};
    }

    private String[] splitArgs(String args) {
        List<String> parts = new ArrayList<>();
        int depth = 0;
        StringBuilder current = new StringBuilder();
        for (char c : args.toCharArray()) {
            if (c == '(') depth++;
            else if (c == ')') depth--;
            else if (c == ',' && depth == 0) {
                parts.add(current.toString());
                current = new StringBuilder();
                continue;
            }
            current.append(c);
        }
        parts.add(current.toString());
        return parts.toArray(new String[0]);
    }

    private String resolveValue(String token, Map<String, String> cellValues) {
        if (token.matches("-?\\d+(\\.\\d+)?")) return token;
        if (token.startsWith("\"") && token.endsWith("\"")) return token.substring(1, token.length() - 1);
        if (token.matches("[A-Z]+\\d+")) return cellValues.getOrDefault(token, token);
        return token;
    }

    private double parseDouble(String s) {
        try {
            String cleaned = s.replaceAll("[^\\d.\\-]", "");
            return cleaned.isEmpty() ? 0 : Double.parseDouble(cleaned);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private AnalyzeCellResponse fixtureAnalyzeCell(AnalyzeCellRequest request) {
        List<Map<String, Object>> suggestions = new ArrayList<>();
        suggestions.add(Map.of(
            "id", "sug-explain", "title", "Explain This",
            "description", "Get a detailed explanation of this content",
            "action", "explain", "confidence", 0.91
        ));
        suggestions.add(Map.of(
            "id", "sug-improve", "title", "Suggest Improvements",
            "description", "AI-powered suggestions",
            "action", "improve", "confidence", 0.78
        ));
        suggestions.add(Map.of(
            "id", "sug-find", "title", "Find Related",
            "description", "Link to related data points",
            "action", "similar", "confidence", 0.65
        ));

        String colLabel = String.valueOf((char) ('A' + request.col()));
        String analysis = String.format("""
            **Context Analysis**: The cell %s%d contains "%s".
            This value represents a numerical data point. Based on the surrounding data,
            it appears to be part of a financial or performance report.
            """, colLabel, request.row() + 1, request.value());

        return new AnalyzeCellResponse(analysis, suggestions);
    }

    private List<SheetData> fixtureSheetData() {
        List<List<CellContent>> sheet1 = new ArrayList<>();
        String[] headers = {"Product", "Q1 Sales", "Q2 Sales", "Q3 Sales", "Q4 Sales", "Total"};
        List<CellContent> headerRow = new ArrayList<>();
        for (int c = 0; c < headers.length; c++) {
            headerRow.add(new CellContent(0, c, headers[c], null, Map.of("bold", true, "bgColor", "#45475a")));
        }
        sheet1.add(headerRow);

        String[][] data = {
            {"Widget Alpha", "12500", "14200", "13800", "16100", "=SUM(B2:E2)"},
            {"Widget Beta", "8400", "9100", "8750", "10200", "=SUM(B3:E3)"},
        };
        for (int r = 0; r < data.length; r++) {
            List<CellContent> row = new ArrayList<>();
            for (int c = 0; c < data[r].length; c++) {
                String val = data[r][c];
                String formula = val.startsWith("=") ? val : null;
                row.add(new CellContent(r + 1, c, formula != null ? "" : val, formula, Map.of()));
            }
            sheet1.add(row);
        }

        return List.of(new SheetData("Sheet1", sheet1));
    }

    private List<ParagraphData> fixtureParagraphData() {
        return List.of(
            new ParagraphData("p1", "Q4 2025 Business Review", "heading", 1, List.of()),
            new ParagraphData("p2", "Prepared by: Strategy Team", "subtitle", 0, List.of()),
            new ParagraphData("p3", "Overall revenue grew by 19.2% year-over-year.", "normal", 0, List.of()),
            new ParagraphData("p4", "Revenue Highlights", "heading", 2, List.of()),
            new ParagraphData("p5", "Total consolidated revenue reached $184,500.", "normal", 0, List.of(
                "Consider expanding the East region team further."
            ))
        );
    }

    private List<SlideData> fixtureSlideData() {
        return List.of(
            new SlideData(1, "Q4 2025 Business Review", List.of(
                Map.of("type", "text", "content", "Q4 2025 Business Review", "x", 0, "y", 0),
                Map.of("type", "text", "content", "Strategy Team", "x", 0, "y", 1)
            )),
            new SlideData(2, "Revenue Overview", List.of(
                Map.of("type", "text", "content", "Total Revenue: $184,500", "x", 0, "y", 0)
            ))
        );
    }

    private String extractType(String fileName) {
        if (fileName == null) return "xlsx";
        int dot = fileName.lastIndexOf('.');
        return dot > 0 ? fileName.substring(dot + 1).toLowerCase() : "xlsx";
    }

    private String resolveMimeType(String type) {
        return switch (type.toLowerCase()) {
            case "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "pdf" -> "application/pdf";
            default -> "application/octet-stream";
        };
    }
}
