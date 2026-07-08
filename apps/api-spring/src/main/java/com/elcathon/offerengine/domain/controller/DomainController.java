package com.elcathon.offerengine.domain.controller;

import com.elcathon.offerengine.common.dto.DomainDto;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/domains")
public class DomainController {

    private final DomainRepository domainRepository;

    public DomainController(DomainRepository domainRepository) {
        this.domainRepository = domainRepository;
    }

    @GetMapping
    public ResponseEntity<List<DomainDto>> listDomains() {
        var domains = domainRepository.findAll().stream()
            .map(d -> new DomainDto(d.getKey(), d.getName(), d.getDescription()))
            .toList();
        return ResponseEntity.ok(domains);
    }

    @GetMapping("/{key}")
    public ResponseEntity<DomainDto> getDomain(@PathVariable String key) {
        return domainRepository.findByKey(key)
            .map(d -> ResponseEntity.ok(new DomainDto(d.getKey(), d.getName(), d.getDescription())))
            .orElse(ResponseEntity.notFound().build());
    }
}
