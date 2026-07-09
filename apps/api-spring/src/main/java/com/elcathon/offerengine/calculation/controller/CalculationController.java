package com.elcathon.offerengine.calculation.controller;

import com.elcathon.offerengine.calculation.dto.CalculationGraphDto;
import com.elcathon.offerengine.calculation.dto.CalculationNodeDto;
import com.elcathon.offerengine.calculation.dto.CalculationResultDto;
import com.elcathon.offerengine.calculation.dto.EvaluateRequest;
import com.elcathon.offerengine.calculation.dto.ValidateFormulaResponse;
import com.elcathon.offerengine.calculation.model.CalculationGraph;
import com.elcathon.offerengine.calculation.model.CalculationNode;
import com.elcathon.offerengine.calculation.model.CalculationResult;
import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationNodeRepository;
import com.elcathon.offerengine.calculation.repository.CalculationResultRepository;
import com.elcathon.offerengine.calculation.service.CalculationEngine;
import com.elcathon.offerengine.calculation.service.FormulaParser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/calculations")
@Slf4j
public class CalculationController {

    private final CalculationGraphRepository graphRepository;
    private final CalculationNodeRepository nodeRepository;
    private final CalculationResultRepository resultRepository;
    private final CalculationEngine calculationEngine;
    private final FormulaParser formulaParser;

    public CalculationController(CalculationGraphRepository graphRepository,
                                  CalculationNodeRepository nodeRepository,
                                  CalculationResultRepository resultRepository,
                                  CalculationEngine calculationEngine,
                                  FormulaParser formulaParser) {
        this.graphRepository = graphRepository;
        this.nodeRepository = nodeRepository;
        this.resultRepository = resultRepository;
        this.calculationEngine = calculationEngine;
        this.formulaParser = formulaParser;
    }

    @PostMapping("/graphs")
    public ResponseEntity<CalculationGraphDto> createGraph(@RequestBody CalculationGraphDto dto) {
        log.info("Creating calculation graph: {}", dto.name());
        var graph = new CalculationGraph(dto.name(), dto.description(), dto.streamKey(), "DRAFT");
        graph.setNodesJson(dto.nodesJson());
        graph.setConnectionsJson(dto.connectionsJson());
        graph = graphRepository.save(graph);
        log.info("Calculation graph created: {}", graph.getId());
        return ResponseEntity.status(201).body(toGraphDto(graph));
    }

    @GetMapping("/graphs")
    public ResponseEntity<List<CalculationGraphDto>> listGraphs() {
        log.info("Listing calculation graphs");
        var graphs = graphRepository.findAll().stream()
            .map(this::toGraphDto)
            .toList();
        return ResponseEntity.ok(graphs);
    }

    @GetMapping("/graphs/{id}")
    public ResponseEntity<CalculationGraphDto> getGraph(@PathVariable UUID id) {
        log.info("Fetching calculation graph: {}", id);
        return graphRepository.findById(id)
            .map(graph -> {
                var nodes = nodeRepository.findByGraphId(id).stream()
                    .map(this::toNodeDto)
                    .toList();
                var dto = new CalculationGraphDto(
                    graph.getId(), graph.getName(), graph.getDescription(),
                    graph.getStreamKey(), graph.getNodesJson(), graph.getConnectionsJson(),
                    graph.getVersion(), graph.getStatus(),
                    graph.getCreatedAt(), graph.getUpdatedAt(), nodes);
                return ResponseEntity.ok(dto);
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/graphs/{id}")
    public ResponseEntity<CalculationGraphDto> updateGraph(@PathVariable UUID id,
                                                            @RequestBody CalculationGraphDto dto) {
        log.info("Updating calculation graph: {}", id);
        return graphRepository.findById(id)
            .map(graph -> {
                if (dto.name() != null) graph.setName(dto.name());
                if (dto.description() != null) graph.setDescription(dto.description());
                if (dto.streamKey() != null) graph.setStreamKey(dto.streamKey());
                if (dto.nodesJson() != null) graph.setNodesJson(dto.nodesJson());
                if (dto.connectionsJson() != null) graph.setConnectionsJson(dto.connectionsJson());
                if (dto.status() != null) graph.setStatus(dto.status());
                graph = graphRepository.save(graph);
                return ResponseEntity.ok(toGraphDto(graph));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/graphs/{id}")
    public ResponseEntity<Void> deleteGraph(@PathVariable UUID id) {
        log.info("Deleting calculation graph: {}", id);
        return graphRepository.findById(id)
            .map(graph -> {
                nodeRepository.deleteByGraphId(id);
                graphRepository.deleteById(id);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/graphs/{id}/nodes")
    public ResponseEntity<CalculationNodeDto> addNode(@PathVariable UUID id,
                                                       @RequestBody CalculationNodeDto dto) {
        log.info("Adding node to graph {}: {}", id, dto.label());
        return graphRepository.findById(id)
            .map(graph -> {
                var node = new CalculationNode(id, dto.nodeType(), dto.label());
                node.setPosX(dto.posX());
                node.setPosY(dto.posY());
                node.setConfig(dto.config());
                node.setInputMapping(dto.inputMapping());
                node = nodeRepository.save(node);
                log.info("Node added: {}", node.getId());
                return ResponseEntity.status(201).body(toNodeDto(node));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/nodes/{id}")
    public ResponseEntity<CalculationNodeDto> updateNode(@PathVariable UUID id,
                                                          @RequestBody CalculationNodeDto dto) {
        log.info("Updating node: {}", id);
        return nodeRepository.findById(id)
            .map(node -> {
                if (dto.nodeType() != null) node.setNodeType(dto.nodeType());
                if (dto.label() != null) node.setLabel(dto.label());
                if (dto.posX() != null) node.setPosX(dto.posX());
                if (dto.posY() != null) node.setPosY(dto.posY());
                if (dto.config() != null) node.setConfig(dto.config());
                if (dto.inputMapping() != null) node.setInputMapping(dto.inputMapping());
                node = nodeRepository.save(node);
                return ResponseEntity.ok(toNodeDto(node));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/nodes/{id}")
    public ResponseEntity<Void> deleteNode(@PathVariable UUID id) {
        log.info("Deleting node: {}", id);
        return nodeRepository.findById(id)
            .map(node -> {
                nodeRepository.deleteById(id);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/evaluate/{graphId}")
    public ResponseEntity<List<CalculationResultDto>> evaluateGraph(@PathVariable UUID graphId,
                                                                     @RequestParam(defaultValue = "#{T(java.util.UUID).randomUUID().toString()}") String runId) {
        UUID runUuid = UUID.fromString(runId.replaceAll("[^0-9a-fA-F-]", ""));
        log.info("Evaluating graph {} for run {}", graphId, runUuid);
        var results = calculationEngine.evaluateGraph(runUuid, graphId);
        return ResponseEntity.ok(results.stream().map(this::toResultDto).toList());
    }

    @GetMapping("/results/{runId}")
    public ResponseEntity<List<CalculationResultDto>> getRunResults(@PathVariable UUID runId) {
        log.info("Fetching calculation results for run: {}", runId);
        var results = resultRepository.findByRunId(runId).stream()
            .map(this::toResultDto)
            .toList();
        return ResponseEntity.ok(results);
    }

    @PostMapping("/formula/validate")
    public ResponseEntity<ValidateFormulaResponse> validateFormula(@RequestBody EvaluateRequest request) {
        log.info("Validating formula: {}", request.formula());
        boolean valid = formulaParser.isValidFormula(request.formula());
        List<String> refs = formulaParser.extractCellReferences(request.formula());
        if (valid) {
            return ResponseEntity.ok(new ValidateFormulaResponse(true, null, refs));
        }
        String error;
        try {
            formulaParser.evaluate(request.formula(), request.values());
            error = null;
        } catch (Exception e) {
            error = e.getMessage();
        }
        return ResponseEntity.ok(new ValidateFormulaResponse(valid, error, refs));
    }

    @PostMapping("/formula/evaluate")
    public ResponseEntity<Map<String, Object>> evaluateFormula(@Valid @RequestBody EvaluateRequest request) {
        log.info("Evaluating single formula: {}", request.formula());
        try {
            Object result = calculationEngine.calculate(request.formula(), request.values());
            return ResponseEntity.ok(Map.of("result", result != null ? result : "null"));
        } catch (Exception e) {
            log.warn("Formula evaluation failed: {}", e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    private CalculationGraphDto toGraphDto(CalculationGraph g) {
        return new CalculationGraphDto(
            g.getId(), g.getName(), g.getDescription(), g.getStreamKey(),
            g.getNodesJson(), g.getConnectionsJson(), g.getVersion(), g.getStatus(),
            g.getCreatedAt(), g.getUpdatedAt(), null);
    }

    private CalculationNodeDto toNodeDto(CalculationNode n) {
        return new CalculationNodeDto(
            n.getId(), n.getGraphId(), n.getNodeType(), n.getLabel(),
            n.getPosX(), n.getPosY(), n.getConfig(), n.getInputMapping());
    }

    private CalculationResultDto toResultDto(CalculationResult r) {
        return new CalculationResultDto(
            r.getId(), r.getRunId(), r.getGraphId(), r.getNodeId(),
            r.getResultValue(), r.getStatus(), r.getDuration(), r.getCreatedAt());
    }
}
