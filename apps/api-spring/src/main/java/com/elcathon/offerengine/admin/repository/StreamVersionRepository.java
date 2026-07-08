package com.elcathon.offerengine.admin.repository;

import com.elcathon.offerengine.admin.model.StreamVersion;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StreamVersionRepository extends JpaRepository<StreamVersion, UUID> {
    List<StreamVersion> findByStreamIdOrderByVersionDesc(UUID streamId);
}
