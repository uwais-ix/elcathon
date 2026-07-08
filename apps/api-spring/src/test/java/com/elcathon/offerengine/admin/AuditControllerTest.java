package com.elcathon.offerengine.admin;

import com.elcathon.offerengine.admin.controller.AuditController;
import com.elcathon.offerengine.admin.model.AuditLog;
import com.elcathon.offerengine.admin.repository.AuditLogRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuditController.class)
class AuditControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AuditLogRepository auditLogRepository;

    @Test
    void listAuditLogs_shouldReturnPage() throws Exception {
        var log = new AuditLog(Instant.now(), "CREATE", "User", "1", UUID.randomUUID(), "Created user", "127.0.0.1");
        var page = new PageImpl<>(List.of(log));
        when(auditLogRepository.findAll(any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/admin/audit"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content.length()").value(1))
            .andExpect(jsonPath("$.content[0].action").value("CREATE"));
    }

    @Test
    void getAuditLog_shouldReturnWhenFound() throws Exception {
        var id = UUID.randomUUID();
        var log = new AuditLog(Instant.now(), "UPDATE", "Stream", "s1", null, "Updated", "10.0.0.1");
        when(auditLogRepository.findById(id)).thenReturn(Optional.of(log));

        mockMvc.perform(get("/api/admin/audit/{id}", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.action").value("UPDATE"))
            .andExpect(jsonPath("$.entityType").value("Stream"));
    }

    @Test
    void getAuditLog_shouldReturn404WhenNotFound() throws Exception {
        var id = UUID.randomUUID();
        when(auditLogRepository.findById(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/admin/audit/{id}", id))
            .andExpect(status().isNotFound());
    }

    @Test
    void getEntityAuditTrail_shouldReturnPage() throws Exception {
        var log = new AuditLog(Instant.now(), "DELETE", "Domain", "light", null, "Deleted", null);
        var page = new PageImpl<>(List.of(log));
        when(auditLogRepository.findByEntityTypeAndEntityId(any(), any(), any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/admin/audit/entity/Domain/light"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content.length()").value(1))
            .andExpect(jsonPath("$.content[0].entityType").value("Domain"));
    }

    @Test
    void listAuditLogs_shouldFilterByAction() throws Exception {
        var log = new AuditLog(Instant.now(), "CREATE", "User", "1", null, "Created", null);
        var page = new PageImpl<>(List.of(log));
        when(auditLogRepository.findByAction(any(), any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/admin/audit?action=CREATE"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].action").value("CREATE"));
    }
}
