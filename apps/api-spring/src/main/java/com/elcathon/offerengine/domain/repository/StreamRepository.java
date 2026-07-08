package com.elcathon.offerengine.domain.repository;

import com.elcathon.offerengine.domain.model.Stream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StreamRepository extends JpaRepository<Stream, UUID> {
    Optional<Stream> findByKey(String key);
    List<Stream> findByDomainKey(String domainKey);
}
