package com.elcathon.offerengine.run.repository;

import com.elcathon.offerengine.run.model.StreamRun;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StreamRunRepository extends JpaRepository<StreamRun, UUID> {
    java.util.List<StreamRun> findByStreamKey(String streamKey);
}
