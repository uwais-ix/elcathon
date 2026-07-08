package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.common.dto.DomainDto;
import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import jakarta.validation.Valid;
import java.util.List;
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
@RequestMapping("/api/admin/domains")
@Slf4j
public class AdminDomainController {

    private final DomainRepository domainRepository;
    private final AuditService auditService;

    public AdminDomainController(DomainRepository domainRepository, AuditService auditService) {
        this.domainRepository = domainRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public ResponseEntity<List<DomainDto>> listDomains() {
        log.info("Admin listing all domains");
        var domains = domainRepository.findAll().stream()
            .map(d -> new DomainDto(d.getKey(), d.getName(), d.getDescription()))
            .toList();
        return ResponseEntity.ok(domains);
    }

    @PostMapping
    public ResponseEntity<DomainDto> createDomain(@Valid @RequestBody DomainDto request) {
        log.info("Creating domain: {}", request.name());
        var domain = new Domain(request.key(), request.name(), request.description());
        domain = domainRepository.save(domain);
        auditService.record("CREATE", "Domain", domain.getKey(), null, "Created domain " + request.name(), null);
        return ResponseEntity.ok(new DomainDto(domain.getKey(), domain.getName(), domain.getDescription()));
    }

    @PutMapping("/{key}")
    public ResponseEntity<DomainDto> updateDomain(@PathVariable String key, @Valid @RequestBody DomainDto request) {
        log.info("Updating domain: {}", key);
        return domainRepository.findByKey(key)
            .map(domain -> {
                if (request.name() != null) domain.setName(request.name());
                if (request.description() != null) domain.setDescription(request.description());
                domain = domainRepository.save(domain);
                auditService.record("UPDATE", "Domain", key, null, "Updated domain", null);
                return ResponseEntity.ok(new DomainDto(domain.getKey(), domain.getName(), domain.getDescription()));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{key}")
    public ResponseEntity<Void> archiveDomain(@PathVariable String key) {
        log.info("Archiving domain: {}", key);
        return domainRepository.findByKey(key)
            .map(domain -> {
                domainRepository.delete(domain);
                auditService.record("DELETE", "Domain", key, null, "Archived domain", null);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }
}
