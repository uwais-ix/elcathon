package com.elcathon.offerengine.admin;

import com.elcathon.offerengine.admin.controller.FeedbackController;
import com.elcathon.offerengine.admin.dto.CreateFeedbackRequest;
import com.elcathon.offerengine.admin.dto.FeedbackStats;
import com.elcathon.offerengine.admin.model.Feedback;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.admin.service.FeedbackAggregator;
import com.elcathon.offerengine.integration.IntegrationOrchestrator;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(FeedbackController.class)
class FeedbackControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private FeedbackRepository feedbackRepository;

    @MockBean
    private FeedbackAggregator feedbackAggregator;

    @MockBean
    private AuditService auditService;

    @MockBean
    private IntegrationOrchestrator integrationOrchestrator;

    @Test
    void listFeedback_shouldReturnAll() throws Exception {
        var runId = UUID.randomUUID();
        var feedback = new Feedback(runId, null, null, 4, "Great");
        when(feedbackRepository.findAll()).thenReturn(List.of(feedback));

        mockMvc.perform(get("/api/admin/feedback"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].rating").value(4));
    }

    @Test
    void listFeedback_shouldFilterByRunId() throws Exception {
        var runId = UUID.randomUUID();
        var feedback = new Feedback(runId, null, null, 5, "Excellent");
        when(feedbackRepository.findByRunId(runId)).thenReturn(List.of(feedback));

        mockMvc.perform(get("/api/admin/feedback?runId=" + runId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].rating").value(5));
    }

    @Test
    void createFeedback_shouldReturnCreated() throws Exception {
        var runId = UUID.randomUUID();
        var artId = UUID.randomUUID();
        var request = new CreateFeedbackRequest(runId, artId, 4, "Good work");
        var feedback = new Feedback(runId, artId, null, 4, "Good work");
        var field = Feedback.class.getDeclaredField("id");
        field.setAccessible(true);
        field.set(feedback, UUID.randomUUID());
        when(feedbackRepository.save(any(Feedback.class))).thenReturn(feedback);

        mockMvc.perform(post("/api/admin/feedback")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.rating").value(4))
            .andExpect(jsonPath("$.comment").value("Good work"));
    }

    @Test
    void getStats_shouldReturnAggregated() throws Exception {
        var artId = UUID.randomUUID();
        var stats = new FeedbackStats(4.2, 10L, Map.of(1, 1L, 2, 0L, 3, 2L, 4, 4L, 5, 3L));
        when(feedbackAggregator.getStats(artId)).thenReturn(stats);

        mockMvc.perform(get("/api/admin/feedback/stats/{id}", artId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.avgRating").value(4.2))
            .andExpect(jsonPath("$.totalCount").value(10));
    }

    @Test
    void getFeedbackForRun_shouldReturnList() throws Exception {
        var runId = UUID.randomUUID();
        var feedback = new Feedback(runId, null, null, 3, "Okay");
        when(feedbackRepository.findByRunId(runId)).thenReturn(List.of(feedback));

        mockMvc.perform(get("/api/admin/feedback/runs/{runId}", runId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].rating").value(3));
    }
}
