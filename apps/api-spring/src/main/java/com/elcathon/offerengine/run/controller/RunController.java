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
import com.elcathon.offerengine.skill.FixtureSkillService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/runs")
public class RunController {

    private final StreamRunRepository streamRunRepository;
    private final ResourceRepository resourceRepository;
    private final ArtifactRepository artifactRepository;
    private final GateRepository gateRepository;
    private final FixtureSkillService fixtureSkillService;

    public RunController(StreamRunRepository streamRunRepository,
                         ResourceRepository resourceRepository,
                         ArtifactRepository artifactRepository,
                         GateRepository gateRepository,
                         FixtureSkillService fixtureSkillService) {
        this.streamRunRepository = streamRunRepository;
        this.resourceRepository = resourceRepository;
        this.artifactRepository = artifactRepository;
        this.gateRepository = gateRepository;
        this.fixtureSkillService = fixtureSkillService;
    }

    @PostMapping
    public ResponseEntity<RunDto> createRun(@RequestBody CreateRunRequest request) {
        var run = new StreamRun(request.streamKey(), "created");
        run = streamRunRepository.save(run);

        fixtureSkillService.generateArtifacts(run);

        return ResponseEntity.ok(toDto(run));
    }

    @GetMapping("/{id}")
    public ResponseEntity<RunDto> getRun(@PathVariable UUID id) {
        return streamRunRepository.findById(id)
            .map(r -> ResponseEntity.ok(toDto(r)))
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/resources")
    public ResponseEntity<?> registerResource(@PathVariable UUID id,
                                              @RequestBody RegisterResourceRequest request) {
        return streamRunRepository.findById(id)
            .map(run -> {
                var resource = new Resource(request.fileName(), request.fileType(),
                    request.fileSize(), request.storageKey(), run);
                resourceRepository.save(resource);
                return ResponseEntity.ok().build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/artifacts")
    public ResponseEntity<List<ArtifactDto>> getArtifacts(@PathVariable UUID id) {
        if (!streamRunRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        var artifacts = artifactRepository.findByRunId(id).stream()
            .map(a -> new ArtifactDto(a.getId(), a.getType(), a.getContent(),
                a.getSourceTrace(), a.getConfidence()))
            .toList();
        return ResponseEntity.ok(artifacts);
    }

    @GetMapping("/{id}/gates")
    public ResponseEntity<List<GateDto>> getGates(@PathVariable UUID id) {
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
