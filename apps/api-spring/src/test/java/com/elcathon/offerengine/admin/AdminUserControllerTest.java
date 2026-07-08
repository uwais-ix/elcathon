package com.elcathon.offerengine.admin;

import com.elcathon.offerengine.admin.controller.AdminUserController;
import com.elcathon.offerengine.admin.dto.CreateUserRequest;
import com.elcathon.offerengine.admin.dto.UpdateUserRequest;
import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import com.elcathon.offerengine.admin.repository.UserRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminUserController.class)
class AdminUserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private UserRepository userRepository;

    @MockBean
    private AuditService auditService;

    @Test
    void listUsers_shouldReturnPage() throws Exception {
        var user = new User("admin", "admin@test.com", UserRole.ADMIN, UserStatus.ACTIVE);
        var page = new PageImpl<>(List.of(user));
        when(userRepository.findAll(any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/admin/users"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content.length()").value(1))
            .andExpect(jsonPath("$.content[0].username").value("admin"));
    }

    @Test
    void getUser_shouldReturnUserWhenFound() throws Exception {
        var id = UUID.randomUUID();
        var user = new User("admin", "admin@test.com", UserRole.ADMIN, UserStatus.ACTIVE);
        when(userRepository.findById(id)).thenReturn(Optional.of(user));

        mockMvc.perform(get("/api/admin/users/{id}", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value("admin"))
            .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void getUser_shouldReturn404WhenNotFound() throws Exception {
        var id = UUID.randomUUID();
        when(userRepository.findById(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/admin/users/{id}", id))
            .andExpect(status().isNotFound());
    }

    @Test
    void createUser_shouldCreateAndReturnUser() throws Exception {
        var request = new CreateUserRequest("newuser", "new@test.com", UserRole.VIEWER);
        var user = new User("newuser", "new@test.com", UserRole.VIEWER, UserStatus.ACTIVE);
        var field = User.class.getDeclaredField("id");
        field.setAccessible(true);
        field.set(user, UUID.randomUUID());
        when(userRepository.save(any(User.class))).thenReturn(user);

        mockMvc.perform(post("/api/admin/users")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value("newuser"))
            .andExpect(jsonPath("$.role").value("VIEWER"));
    }

    @Test
    void deleteUser_shouldSetInactive() throws Exception {
        var id = UUID.randomUUID();
        var user = new User("admin", "admin@test.com", UserRole.ADMIN, UserStatus.ACTIVE);
        when(userRepository.findById(id)).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenReturn(user);

        mockMvc.perform(delete("/api/admin/users/{id}", id))
            .andExpect(status().isNoContent());
    }

    @Test
    void searchUsers_shouldReturnMatching() throws Exception {
        var user = new User("admin", "admin@test.com", UserRole.ADMIN, UserStatus.ACTIVE);
        when(userRepository.findAll()).thenReturn(List.of(user));

        mockMvc.perform(get("/api/admin/users/search?q=admin"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].username").value("admin"));
    }

    @Test
    void updateUser_shouldUpdateFields() throws Exception {
        var id = UUID.randomUUID();
        var user = new User("admin", "admin@test.com", UserRole.ADMIN, UserStatus.ACTIVE);
        var request = new UpdateUserRequest("updated@test.com", UserRole.STREAM_ADMIN, UserStatus.ACTIVE);
        when(userRepository.findById(id)).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenReturn(user);

        mockMvc.perform(put("/api/admin/users/{id}", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value("admin"));
    }
}
