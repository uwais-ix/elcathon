package com.elcathon.offerengine.domain.controller;

import com.elcathon.offerengine.common.dto.DomainDto;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/domains")
@Slf4j
public class DomainController {

    private final DomainRepository domainRepository;

    public DomainController(DomainRepository domainRepository) {
        this.domainRepository = domainRepository;
    }

    @GetMapping
    public ResponseEntity<List<DomainDto>> listDomains() {
        log.info("Listing all domains");
        var domains = domainRepository.findAll().stream()
            .map(d -> new DomainDto(d.getKey(), d.getName(), d.getDescription()))
            .toList();
        return ResponseEntity.ok(domains);
    }

    @GetMapping("/{key}")
    public ResponseEntity<DomainDto> getDomain(@PathVariable String key) {
        log.info("Fetching domain: {}", key);
        return domainRepository.findByKey(key)
            .map(d -> ResponseEntity.ok(new DomainDto(d.getKey(), d.getName(), d.getDescription())))
            .orElse(ResponseEntity.notFound().build());
    }
}
