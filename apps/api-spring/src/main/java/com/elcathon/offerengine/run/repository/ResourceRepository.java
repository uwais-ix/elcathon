package com.elcathon.offerengine.run.repository;

import com.elcathon.offerengine.run.model.Resource;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceRepository extends JpaRepository<Resource, UUID> {
}
