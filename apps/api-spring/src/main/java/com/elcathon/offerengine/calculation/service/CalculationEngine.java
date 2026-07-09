package com.elcathon.offerengine.calculation.service;

import com.elcathon.offerengine.calculation.model.CalculationGraph;
import com.elcathon.offerengine.calculation.model.CalculationNode;
import com.elcathon.offerengine.calculation.model.CalculationResult;
import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationNodeRepository;
import com.elcathon.offerengine.calculation.repository.CalculationResultRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class CalculationEngine {

    private final CalculationGraphRepository graphRepository;
    private final CalculationNodeRepository nodeRepository;
    private final CalculationResultRepository resultRepository;
    private final FormulaParser formulaParser;
    private final ObjectMapper objectMapper;

    public CalculationEngine(CalculationGraphRepository graphRepository,
                             CalculationNodeRepository nodeRepository,
                             CalculationResultRepository resultRepository,
                             FormulaParser formulaParser,
                             ObjectMapper objectMapper) {
        this.graphRepository = graphRepository;
        this.nodeRepository = nodeRepository;
        this.resultRepository = resultRepository;
        this.formulaParser = formulaParser;
        this.objectMapper = objectMapper;
    }

    public List<CalculationResult> evaluateGraph(UUID runId, UUID graphId) {
        CalculationGraph graph = graphRepository.findById(graphId)
            .orElseThrow(() -> new IllegalArgumentException("Graph not found: " + graphId));

        List<CalculationNode> nodes = nodeRepository.findByGraphId(graphId);
        if (nodes.isEmpty()) {
            log.warn("Graph {} has no nodes, skipping evaluation", graphId);
            return List.of();
        }

        List<Connection> connections = parseConnections(graph.getConnectionsJson());
        List<CalculationNode> sorted = topologicalSort(nodes, connections);

        Map<UUID, Object> nodeOutputs = new HashMap<>();
        Map<UUID, CalculationResult> results = new LinkedHashMap<>();
        LocalDateTime now = LocalDateTime.now();

        for (CalculationNode node : sorted) {
            LocalDateTime start = LocalDateTime.now();
            CalculationResult result = new CalculationResult(runId, graphId, node.getId(), "RUNNING");
            result = resultRepository.save(result);

            try {
                Map<String, Object> inputs = resolveInputs(node, connections, nodeOutputs, nodes);
                Object output = evaluateNode(node, inputs);

                String jsonValue = objectMapper.writeValueAsString(output);

                result.setResultValue(jsonValue);
                result.setStatus("COMPLETED");
                result.setDuration((double) Duration.between(start, LocalDateTime.now()).toMillis());
                result.setCreatedAt(now);
                resultRepository.save(result);

                nodeOutputs.put(node.getId(), output);
                results.put(node.getId(), result);
            } catch (Exception e) {
                log.error("Failed to evaluate node {} in graph {}: {}", node.getId(), graphId, e.getMessage());
                result.setStatus("FAILED");
                result.setResultValue("{\"error\":\"" + e.getMessage() + "\"}");
                result.setDuration((double) Duration.between(start, LocalDateTime.now()).toMillis());
                result.setCreatedAt(now);
                resultRepository.save(result);
                results.put(node.getId(), result);
            }
        }

        return new ArrayList<>(results.values());
    }

    public Object evaluateNode(CalculationNode node, Map<String, Object> inputs) {
        return switch (node.getNodeType().toUpperCase()) {
            case "INPUT" -> evaluateInput(node, inputs);
            case "CALCULATION" -> evaluateCalculation(node, inputs);
            case "CONDITION" -> evaluateCondition(node, inputs);
            case "TRANSFORM" -> evaluateTransform(node, inputs);
            case "AGGREGATE" -> evaluateAggregate(node, inputs);
            case "OUTPUT" -> evaluateOutput(node, inputs);
            default -> throw new IllegalArgumentException("Unknown node type: " + node.getNodeType());
        };
    }

    public Object calculate(String formula, Map<String, Object> values) {
        return formulaParser.evaluate(formula, values);
    }

    private Object evaluateInput(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        Object defaultValue = config.getOrDefault("defaultValue", 0);
        String field = (String) config.get("field");
        if (field != null && inputs.containsKey(field)) {
            return inputs.get(field);
        }
        return defaultValue;
    }

    private Object evaluateCalculation(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String formula = (String) config.get("formula");
        if (formula == null || formula.isBlank()) {
            throw new IllegalArgumentException("CALCULATION node has no formula");
        }
        return formulaParser.evaluate(formula, mergeInputs(inputs, config));
    }

    private Object evaluateCondition(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String expression = (String) config.get("expression");
        if (expression == null || expression.isBlank()) {
            throw new IllegalArgumentException("CONDITION node has no expression");
        }
        Object evalResult = formulaParser.evaluate(expression, mergeInputs(inputs, config));
        if (evalResult instanceof Boolean b) {
            return b;
        }
        if (evalResult instanceof Number n) {
            return n.doubleValue() != 0;
        }
        String s = String.valueOf(evalResult);
        boolean truthy = !s.isEmpty() && !"false".equalsIgnoreCase(s) && !"0".equals(s);
        return truthy;
    }

    private Object evaluateTransform(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String operation = (String) config.getOrDefault("operation", "passthrough");
        String field = (String) config.get("field");
        Object value = field != null ? inputs.get(field) : inputs;
        return switch (operation.toLowerCase()) {
            case "passthrough" -> value;
            case "uppercase" -> value != null ? String.valueOf(value).toUpperCase() : "";
            case "lowercase" -> value != null ? String.valueOf(value).toLowerCase() : "";
            case "trim" -> value != null ? String.valueOf(value).trim() : "";
            case "round" -> {
                if (value instanceof Number n) {
                    Integer decimals = (Integer) config.get("decimals");
                    if (decimals != null) {
                        double scale = Math.pow(10, decimals);
                        yield Math.round(n.doubleValue() * scale) / scale;
                    }
                    yield Math.round(n.doubleValue());
                }
                yield value;
            }
            default -> value;
        };
    }

    private Object evaluateAggregate(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String function = (String) config.getOrDefault("function", "SUM");
        String field = (String) config.get("field");
        List<?> items = (List<?>) (field != null ? inputs.get(field) : null);
        if (items == null) {
            items = new ArrayList<>();
        }
        List<Double> values = items.stream()
            .map(v -> {
                if (v instanceof Number n) return n.doubleValue();
                return 0.0;
            })
            .toList();
        return switch (function.toUpperCase()) {
            case "SUM" -> values.stream().mapToDouble(d -> d).sum();
            case "AVG" -> values.stream().mapToDouble(d -> d).average().orElse(0);
            case "MIN" -> values.stream().mapToDouble(d -> d).min().orElse(0);
            case "MAX" -> values.stream().mapToDouble(d -> d).max().orElse(0);
            case "COUNT" -> (long) values.size();
            default -> throw new IllegalArgumentException("Unknown aggregate function: " + function);
        };
    }

    private Object evaluateOutput(CalculationNode node, Map<String, Object> inputs) {
        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String field = (String) config.get("field");
        if (field != null && inputs.containsKey(field)) {
            return inputs.get(field);
        }
        if (!inputs.isEmpty()) {
            return inputs.values().iterator().next();
        }
        return null;
    }

    private Map<String, Object> resolveInputs(CalculationNode node, List<Connection> connections,
                                              Map<UUID, Object> nodeOutputs, List<CalculationNode> allNodes) {
        Map<String, Object> inputs = new HashMap<>();
        Map<UUID, CalculationNode> nodeMap = new HashMap<>();
        for (CalculationNode n : allNodes) {
            nodeMap.put(n.getId(), n);
        }

        for (Connection conn : connections) {
            if (conn.to().equals(node.getId())) {
                Object output = nodeOutputs.get(conn.from());
                if (output != null) {
                    CalculationNode fromNode = nodeMap.get(conn.from());
                    String key = fromNode != null ? fromNode.getLabel() : conn.from().toString();
                    inputs.put(key, output);
                }
            }
        }

        Map<String, Object> config = parseJsonToMap(node.getConfig());
        String fieldMapping = (String) config.get("fieldMapping");
        if (fieldMapping != null) {
            try {
                Map<String, Object> mapping = objectMapper.readValue(fieldMapping,
                    new TypeReference<Map<String, Object>>() {});
                for (Map.Entry<String, Object> entry : mapping.entrySet()) {
                    String sourceKey = String.valueOf(entry.getValue());
                    if (inputs.containsKey(sourceKey)) {
                        inputs.put(entry.getKey(), inputs.get(sourceKey));
                    }
                }
            } catch (Exception e) {
                log.warn("Failed to parse fieldMapping for node {}: {}", node.getId(), e.getMessage());
            }
        }

        return inputs;
    }

    private Map<String, Object> mergeInputs(Map<String, Object> inputs, Map<String, Object> config) {
        Map<String, Object> merged = new HashMap<>(inputs);
        Object providedValues = config.get("values");
        if (providedValues instanceof Map<?, ?> vm) {
            for (Map.Entry<?, ?> entry : vm.entrySet()) {
                merged.put(String.valueOf(entry.getKey()), entry.getValue());
            }
        }
        return merged;
    }

    private List<Connection> parseConnections(String connectionsJson) {
        List<Connection> connections = new ArrayList<>();
        if (connectionsJson == null || connectionsJson.isBlank()) {
            return connections;
        }
        try {
            List<Map<String, Object>> raw = objectMapper.readValue(connectionsJson,
                new TypeReference<List<Map<String, Object>>>() {});
            for (Map<String, Object> item : raw) {
                String from = String.valueOf(item.get("from"));
                String to = String.valueOf(item.get("to"));
                connections.add(new Connection(UUID.fromString(from), UUID.fromString(to)));
            }
        } catch (Exception e) {
            log.warn("Failed to parse connections JSON: {}", e.getMessage());
        }
        return connections;
    }

    private Map<String, Object> parseJsonToMap(String json) {
        if (json == null || json.isBlank()) {
            return new HashMap<>();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return new HashMap<>();
        }
    }

    public List<CalculationNode> topologicalSort(List<CalculationNode> nodes, List<Connection> connections) {
        Map<UUID, List<UUID>> adjacency = new HashMap<>();
        Map<UUID, Integer> inDegree = new HashMap<>();
        Map<UUID, CalculationNode> nodeMap = new HashMap<>();

        for (CalculationNode node : nodes) {
            UUID id = node.getId();
            adjacency.putIfAbsent(id, new ArrayList<>());
            inDegree.putIfAbsent(id, 0);
            nodeMap.put(id, node);
        }

        for (Connection conn : connections) {
            UUID from = conn.from();
            UUID to = conn.to();
            if (inDegree.containsKey(to)) {
                adjacency.get(from).add(to);
                inDegree.merge(to, 1, Integer::sum);
            }
        }

        Deque<UUID> queue = new ArrayDeque<>();
        for (Map.Entry<UUID, Integer> entry : inDegree.entrySet()) {
            if (entry.getValue() == 0) {
                queue.add(entry.getKey());
            }
        }

        List<CalculationNode> sorted = new ArrayList<>();
        while (!queue.isEmpty()) {
            UUID current = queue.poll();
            CalculationNode node = nodeMap.get(current);
            if (node != null) {
                sorted.add(node);
            }
            for (UUID neighbor : adjacency.getOrDefault(current, List.of())) {
                inDegree.merge(neighbor, -1, Integer::sum);
                if (inDegree.get(neighbor) == 0) {
                    queue.add(neighbor);
                }
            }
        }

        if (sorted.size() != nodes.size()) {
            log.warn("Cycle detected in graph - sorted {} of {} nodes", sorted.size(), nodes.size());
        }

        return sorted;
    }

    public record Connection(UUID from, UUID to) {}
}
