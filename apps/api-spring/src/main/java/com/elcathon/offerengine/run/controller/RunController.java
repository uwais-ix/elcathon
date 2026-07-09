package com.elcathon.offerengine.run.controller;

import com.elcathon.offerengine.common.dto.ArtifactDto;
import com.elcathon.offerengine.common.dto.CreateRunRequest;
import com.elcathon.offerengine.common.dto.GateDto;
import com.elcathon.offerengine.common.dto.RegisterResourceRequest;
import com.elcathon.offerengine.common.dto.RunDto;
import com.elcathon.offerengine.run.model.Resource;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.GateRepository;
import com.elcathon.offerengine.run.repository.ResourceRepository;
import com.elcathon.offerengine.run.repository.StreamRunRepository;
import com.elcathon.offerengine.calculation.dto.CalculationResultDto;
import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationResultRepository;
import com.elcathon.offerengine.calculation.service.CalculationEngine;
import com.elcathon.offerengine.common.dto.AnalyzeRequest;
import com.elcathon.offerengine.integration.IntegrationOrchestrator;
import com.elcathon.offerengine.skill.SkillServiceFactory;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/runs")
@Slf4j
public class RunController {

    private final StreamRunRepository streamRunRepository;
    private final ResourceRepository resourceRepository;
    private final ArtifactRepository artifactRepository;
    private final GateRepository gateRepository;
    private final SkillServiceFactory skillServiceFactory;
    private final CalculationEngine calculationEngine;
    private final CalculationGraphRepository calculationGraphRepository;
    private final CalculationResultRepository calculationResultRepository;
    private final IntegrationOrchestrator integrationOrchestrator;

    public RunController(StreamRunRepository streamRunRepository,
                         ResourceRepository resourceRepository,
                         ArtifactRepository artifactRepository,
                         GateRepository gateRepository,
                         SkillServiceFactory skillServiceFactory,
                         CalculationEngine calculationEngine,
                         CalculationGraphRepository calculationGraphRepository,
                         CalculationResultRepository calculationResultRepository,
                         IntegrationOrchestrator integrationOrchestrator) {
        this.streamRunRepository = streamRunRepository;
        this.resourceRepository = resourceRepository;
        this.artifactRepository = artifactRepository;
        this.gateRepository = gateRepository;
        this.skillServiceFactory = skillServiceFactory;
        this.calculationEngine = calculationEngine;
        this.calculationGraphRepository = calculationGraphRepository;
        this.calculationResultRepository = calculationResultRepository;
        this.integrationOrchestrator = integrationOrchestrator;
    }

    @PostMapping
    public ResponseEntity<RunDto> createRun(@Valid @RequestBody CreateRunRequest request) {
        if (request.streamKey() == null || request.streamKey().isBlank()) {
            log.warn("Create run failed: streamKey is null or blank");
            return ResponseEntity.badRequest().build();
        }
        log.info("Creating run for stream: {}", request.streamKey());
        var run = new StreamRun(request.streamKey(), "created");
        run = streamRunRepository.save(run);

        skillServiceFactory.getService().generateArtifacts(run);

        log.info("Run created: {}", run.getId());
        return ResponseEntity.status(201).body(toDto(run));
    }

    @GetMapping("/{id}")
    public ResponseEntity<RunDto> getRun(@PathVariable UUID id) {
        log.info("Fetching run: {}", id);
        return streamRunRepository.findById(id)
            .map(r -> ResponseEntity.ok(toDto(r)))
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/resources")
    public ResponseEntity<?> registerResource(@PathVariable UUID id,
                                              @Valid @RequestBody RegisterResourceRequest request) {
        log.info("Registering resource for run {}: {}", id, request.fileName());
        return streamRunRepository.findById(id)
            .map(run -> {
                var resource = new Resource(request.fileName(), request.fileType(),
                    request.fileSize(), request.storageKey(), run);
                resourceRepository.save(resource);
                log.info("Resource registered for run {}", id);
                return ResponseEntity.ok().build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/artifacts")
    public ResponseEntity<List<ArtifactDto>> getArtifacts(@PathVariable UUID id) {
        log.info("Fetching artifacts for run: {}", id);
        if (!streamRunRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        var artifacts = artifactRepository.findByRunId(id).stream()
            .map(a -> new ArtifactDto(a.getId(), a.getType(), a.getContent(),
                a.getSourceTrace(), a.getConfidence()))
            .toList();
        return ResponseEntity.ok(artifacts);
    }

    @PostMapping("/{id}/analyze")
    public ResponseEntity<List<ArtifactDto>> analyzeRun(@PathVariable UUID id,
                                                        @Valid @RequestBody AnalyzeRequest request) {
        log.info("Analyzing run: {} with content length: {}", id, request.content() != null ? request.content().length() : 0);
        return streamRunRepository.findById(id)
            .map(run -> {
                if (request.content() != null && !request.content().isBlank()) {
                    skillServiceFactory.getService().analyzeDocument(request.content(), run.getStreamKey());
                }
                skillServiceFactory.getService().generateArtifacts(run);

                // Auto-evaluate any active calculation graphs for this stream
                var activeGraphs = calculationGraphRepository.findByStreamKeyAndStatus(run.getStreamKey(), "ACTIVE");
                for (var graph : activeGraphs) {
                    try {
                        calculationEngine.evaluateGraph(run.getId(), graph.getId());
                        log.info("Auto-evaluated calculation graph {} for run {}", graph.getId(), run.getId());
                    } catch (Exception e) {
                        log.warn("Auto-evaluation of graph {} failed: {}", graph.getId(), e.getMessage());
                    }
                }

                integrationOrchestrator.onRunAnalyzed(run.getId());

                var artifacts = artifactRepository.findByRunId(run.getId()).stream()
                    .map(a -> new ArtifactDto(a.getId(), a.getType(), a.getContent(),
                        a.getSourceTrace(), a.getConfidence()))
                    .toList();
                return ResponseEntity.ok(artifacts);
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/calculations")
    public ResponseEntity<List<CalculationResultDto>> getRunCalculations(@PathVariable UUID id) {
        log.info("Fetching calculation results for run: {}", id);
        if (!streamRunRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        var results = calculationResultRepository.findByRunId(id).stream()
            .map(r -> new CalculationResultDto(r.getId(), r.getRunId(), r.getGraphId(), r.getNodeId(),
                r.getResultValue(), r.getStatus(), r.getDuration(), r.getCreatedAt()))
            .toList();
        return ResponseEntity.ok(results);
    }

    @GetMapping("/{id}/gates")
    public ResponseEntity<List<GateDto>> getGates(@PathVariable UUID id) {
        log.info("Fetching gates for run: {}", id);
        if (!streamRunRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        var gates = gateRepository.findByRunId(id).stream()
            .map(g -> new GateDto(g.getId(), g.getType(), g.getStatus()))
            .toList();
        return ResponseEntity.ok(gates);
    }

    private RunDto toDto(StreamRun r) {
        return new RunDto(r.getId(), r.getStreamKey(), r.getStatus(), r.getCreatedAt());
    }
}
