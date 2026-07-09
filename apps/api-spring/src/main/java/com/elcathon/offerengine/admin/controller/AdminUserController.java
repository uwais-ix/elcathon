package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.CreateUserRequest;
import com.elcathon.offerengine.admin.dto.UpdateUserRequest;
import com.elcathon.offerengine.admin.dto.UserDto;
import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import com.elcathon.offerengine.admin.repository.UserRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
@Slf4j
public class AdminUserController {

    private final UserRepository userRepository;
    private final AuditService auditService;

    public AdminUserController(UserRepository userRepository, AuditService auditService) {
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public ResponseEntity<Page<UserDto>> listUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var safePage = Math.max(0, page);
        var safeSize = Math.min(100, Math.max(1, size));
        log.info("Listing users - page: {}, size: {} (original: {}/{})", safePage, safeSize, page, size);
        var result = userRepository.findAll(PageRequest.of(safePage, safeSize))
            .map(this::toDto);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserDto> getUser(@PathVariable UUID id) {
        log.info("Fetching user: {}", id);
        return userRepository.findById(id)
            .map(u -> ResponseEntity.ok(toDto(u)))
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<UserDto> createUser(@Valid @RequestBody CreateUserRequest request) {
        log.info("Creating user: {}", request.username());
        var user = new User(
            request.username(),
            request.email(),
            request.role() != null ? request.role() : UserRole.VIEWER,
            UserStatus.ACTIVE
        );
        user = userRepository.save(user);
        auditService.record("CREATE", "User", user.getId().toString(), null, "Created user " + request.username(), null);
        log.info("User created: {}", user.getId());
        return ResponseEntity.ok(toDto(user));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserDto> updateUser(@PathVariable UUID id, @Valid @RequestBody UpdateUserRequest request) {
        log.info("Updating user: {}", id);
        return userRepository.findById(id)
            .map(user -> {
                if (request.email() != null) user.setEmail(request.email());
                if (request.role() != null) user.setRole(request.role());
                if (request.status() != null) user.setStatus(request.status());
                user = userRepository.save(user);
                auditService.record("UPDATE", "User", id.toString(), null, "Updated user", null);
                return ResponseEntity.ok(toDto(user));
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable UUID id) {
        log.info("Soft-deleting user: {}", id);
        return userRepository.findById(id)
            .map(user -> {
                user.setStatus(UserStatus.INACTIVE);
                userRepository.save(user);
                auditService.record("DELETE", "User", id.toString(), null, "Soft-deleted user", null);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/search")
    public ResponseEntity<List<UserDto>> searchUsers(@RequestParam(required = false) String q) {
        log.info("Searching users: {}", q);
        if (q == null || q.isBlank()) {
            return ResponseEntity.ok(List.of());
        }
        var query = q.toLowerCase();
        var results = userRepository.findAll().stream()
            .filter(u -> u.getUsername().toLowerCase().contains(query)
                       || (u.getEmail() != null && u.getEmail().toLowerCase().contains(query)))
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(results);
    }

    private UserDto toDto(User u) {
        return new UserDto(u.getId(), u.getUsername(), u.getEmail(), u.getRole(), u.getStatus(), u.getCreatedAt());
    }
}
