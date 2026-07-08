package com.elcathon.offerengine.admin.repository;

import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByUsername(String username);
    List<User> findByRole(UserRole role);
    List<User> findByStatus(UserStatus status);
}
