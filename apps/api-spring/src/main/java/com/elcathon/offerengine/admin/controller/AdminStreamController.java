package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.StreamVersionDto;
import com.elcathon.offerengine.admin.model.StreamVersion;
import com.elcathon.offerengine.admin.repository.StreamVersionRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.common.dto.StreamDto;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/streams")
@Slf4j
public class AdminStreamController {

    private final StreamRepository streamRepository;
    private final DomainRepository domainRepository;
    private final StreamVersionRepository streamVersionRepository;
    private final AuditService auditService;

    public AdminStreamController(StreamRepository streamRepository,
                                 DomainRepository domainRepository,
                                 StreamVersionRepository streamVersionRepository,
                                 AuditService auditService) {
        this.streamRepository = streamRepository;
        this.domainRepository = domainRepository;
        this.streamVersionRepository = streamVersionRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public ResponseEntity<List<StreamDto>> listStreams() {
        log.info("Admin listing all streams");
        var streams = streamRepository.findAll().stream()
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(streams);
    }

    @PostMapping
    public ResponseEntity<StreamDto> createStream(@Valid @RequestBody StreamDto request) {
        log.info("Creating stream: {}", request.name());
        var domain = domainRepository.findByKey(request.domainKey())
            .orElseThrow(() -> new IllegalArgumentException("Domain not found: " + request.domainKey()));
        var stream = new Stream(request.key(), request.name(), 1, "active", domain);
        stream = streamRepository.save(stream);
        auditService.record("CREATE", "Stream", stream.getKey(), null, "Created stream " + request.name(), null);
        return ResponseEntity.ok(toDto(stream));
    }

    @PutMapping("/{key}")
    public ResponseEntity<StreamDto> updateStream(@PathVariable String key, @Valid @RequestBody StreamDto request) {
        log.info("Updating stream: {}", key);
        return streamRepository.findByKey(key)
            .map(stream -> {
                var oldVersion = stream.getVersion();
                if (request.name() != null) stream.setName(request.name());
                stream.setVersion(oldVersion + 1);
                if (request.status() != null) stream.setStatus(request.status());
                if (request.domainKey() != null) {
                    var domain = domainRepository.findByKey(request.domainKey())
                        .orElseThrow(() -> new IllegalArgumentException("Domain not found: " + request.domainKey()));
                    stream.setDomain(domain);
                }
                stream = streamRepository.save(stream);

                var version = new StreamVersion(stream.getId(), oldVersion + 1, null, "Updated via admin", null);
                streamVersionRepository.save(version);

                auditService.record("UPDATE", "Stream", key, null, "Updated stream to v" + (oldVersion + 1), null);
                return ResponseEntity.ok(toDto(stream));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{key}")
    public ResponseEntity<Void> archiveStream(@PathVariable String key) {
        log.info("Archiving stream: {}", key);
        return streamRepository.findByKey(key)
            .map(stream -> {
                stream.setStatus("archived");
                streamRepository.save(stream);
                auditService.record("DELETE", "Stream", key, null, "Archived stream", null);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{key}/versions")
    public ResponseEntity<List<StreamVersionDto>> listVersions(@PathVariable String key) {
        log.info("Listing versions for stream: {}", key);
        return streamRepository.findByKey(key)
            .map(stream -> {
                var versions = streamVersionRepository.findByStreamIdOrderByVersionDesc(stream.getId())
                    .stream()
                    .map(v -> new StreamVersionDto(v.getId(), v.getVersion(), v.getChangelog(), v.getCreatedAt()))
                    .toList();
                return ResponseEntity.ok(versions);
            })
            .orElse(ResponseEntity.notFound().build());
    }

    private StreamDto toDto(Stream s) {
        var domainKey = Optional.ofNullable(s.getDomain()).map(d -> d.getKey()).orElse("unknown");
        return new StreamDto(s.getKey(), s.getName(), s.getVersion(), s.getStatus(), domainKey);
    }
}
