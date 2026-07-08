package com.elcathon.offerengine.domain.repository;

import com.elcathon.offerengine.domain.model.Domain;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DomainRepository extends JpaRepository<Domain, UUID> {
    Optional<Domain> findByKey(String key);
}
