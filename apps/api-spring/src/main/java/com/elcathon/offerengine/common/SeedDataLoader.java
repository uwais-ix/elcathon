package com.elcathon.offerengine.common;

import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import com.elcathon.offerengine.admin.repository.UserRepository;
import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class SeedDataLoader implements CommandLineRunner {

    private final DomainRepository domainRepository;
    private final StreamRepository streamRepository;
    private final UserRepository userRepository;

    public SeedDataLoader(DomainRepository domainRepository, StreamRepository streamRepository, UserRepository userRepository) {
        this.domainRepository = domainRepository;
        this.streamRepository = streamRepository;
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        if (domainRepository.count() > 0 && userRepository.count() > 0) {
            log.info("Seed data already present, skipping");
            return;
        }

        if (domainRepository.count() == 0) {
            var light = domainRepository.save(new Domain("light", "Light", "Light offer domain"));
            domainRepository.save(new Domain("strategic_normal", "Strategic Normal", "Strategic normal offer domain"));
            streamRepository.save(new Stream("light_maintenance_response", "Light Maintenance Response", 1, "active", light));
            log.info("Seed data loaded: 2 domains, 1 stream");
        }

        if (userRepository.count() == 0) {
            userRepository.save(new User("admin", "admin@elcathon.local", UserRole.ADMIN, UserStatus.ACTIVE));
            userRepository.save(new User("streamadmin", "streamadmin@elcathon.local", UserRole.STREAM_ADMIN, UserStatus.ACTIVE));
            userRepository.save(new User("viewer", "viewer@elcathon.local", UserRole.VIEWER, UserStatus.ACTIVE));
            log.info("Seed data loaded: 3 users");
        }
    }
}
