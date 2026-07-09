package com.elcathon.offerengine.calculation.service;

import com.elcathon.offerengine.calculation.model.CalculationGraph;
import com.elcathon.offerengine.calculation.model.CalculationNode;
import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationNodeRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class BlueprintToGraphConverter {

    private static final Map<String, String> BLUEPRINT_TO_CALCULATION_TYPE = Map.of(
        "input", "INPUT",
        "output", "OUTPUT",
        "calculate", "CALCULATION",
        "formula", "CALCULATION",
        "condition", "CONDITION",
        "decision", "CONDITION",
        "transform", "TRANSFORM",
        "aggregate", "AGGREGATE",
        "sum", "AGGREGATE",
        "average", "AGGREGATE"
    );

    private final CalculationGraphRepository graphRepository;
    private final CalculationNodeRepository nodeRepository;
    private final ObjectMapper objectMapper;

    public BlueprintToGraphConverter(CalculationGraphRepository graphRepository,
                                     CalculationNodeRepository nodeRepository,
                                     ObjectMapper objectMapper) {
        this.graphRepository = graphRepository;
        this.nodeRepository = nodeRepository;
        this.objectMapper = objectMapper;
    }

    public CalculationGraph fromBlueprintJson(String blueprintJson) {
        try {
            Map<String, Object> blueprint = objectMapper.readValue(blueprintJson,
                new TypeReference<Map<String, Object>>() {});

            String name = (String) blueprint.getOrDefault("name", "Imported Blueprint");
            String description = (String) blueprint.getOrDefault("description", "");
            String streamKey = (String) blueprint.get("streamKey");

            CalculationGraph graph = new CalculationGraph(name, description, streamKey, "DRAFT");

            String nodesJson = "[]";
            String connectionsJson = "[]";

            Object bpNodes = blueprint.get("nodes");
            Object bpConnections = blueprint.get("connections");

            if (bpNodes != null) {
                nodesJson = objectMapper.writeValueAsString(bpNodes);
            }
            if (bpConnections != null) {
                connectionsJson = objectMapper.writeValueAsString(bpConnections);
            }

            graph.setNodesJson(nodesJson);
            graph.setConnectionsJson(connectionsJson);
            graph = graphRepository.save(graph);

            if (bpNodes instanceof List<?> nodeList) {
                for (Object rawNode : nodeList) {
                    if (rawNode instanceof Map<?, ?> nodeDef) {
                        CalculationNode node = convertNode(graph.getId(), nodeDef);
                        nodeRepository.save(node);
                    }
                }
            }

            log.info("Converted blueprint '{}' to calculation graph {}", name, graph.getId());
            return graph;

        } catch (Exception e) {
            log.error("Failed to convert blueprint JSON to graph: {}", e.getMessage());
            throw new IllegalArgumentException("Failed to convert blueprint: " + e.getMessage(), e);
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private CalculationNode convertNode(UUID graphId, Map<?, ?> nodeDef) {
        Map<String, Object> def = (Map) nodeDef;
        String bpType = (String) def.getOrDefault("type", "input");
        String calcType = BLUEPRINT_TO_CALCULATION_TYPE.getOrDefault(bpType.toLowerCase(), "CALCULATION");
        String label = (String) def.getOrDefault("label", "");

        Number posXNum = (Number) def.get("x");
        Number posYNum = (Number) def.get("y");
        Double posX = posXNum != null ? posXNum.doubleValue() : 0;
        Double posY = posYNum != null ? posYNum.doubleValue() : 0;

        CalculationNode node = new CalculationNode(graphId, calcType, label);
        node.setPosX(posX);
        node.setPosY(posY);

        Object config = def.get("config");
        if (config != null) {
            try {
                node.setConfig(objectMapper.writeValueAsString(config));
            } catch (Exception e) {
                node.setConfig("{}");
            }
        } else {
            node.setConfig("{}");
        }

        Object inputs = def.get("inputs");
        if (inputs != null) {
            try {
                node.setInputMapping(objectMapper.writeValueAsString(inputs));
            } catch (Exception e) {
                node.setInputMapping("{}");
            }
        } else {
            node.setInputMapping("{}");
        }

        return node;
    }
}
