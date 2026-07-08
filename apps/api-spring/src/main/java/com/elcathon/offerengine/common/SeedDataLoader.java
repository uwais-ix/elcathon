package com.elcathon.offerengine.common;

import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class SeedDataLoader implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedDataLoader.class);

    private final DomainRepository domainRepository;
    private final StreamRepository streamRepository;

    public SeedDataLoader(DomainRepository domainRepository, StreamRepository streamRepository) {
        this.domainRepository = domainRepository;
        this.streamRepository = streamRepository;
    }

    @Override
    public void run(String... args) {
        if (domainRepository.count() > 0) {
            log.info("Seed data already present, skipping");
            return;
        }

        var light = domainRepository.save(new Domain("light", "Light", "Light offer domain"));
        domainRepository.save(new Domain("strategic_normal", "Strategic Normal", "Strategic normal offer domain"));

        streamRepository.save(new Stream("light_maintenance_response", "Light Maintenance Response", 1, "active", light));

        log.info("Seed data loaded: 2 domains, 1 stream");
    }
}
