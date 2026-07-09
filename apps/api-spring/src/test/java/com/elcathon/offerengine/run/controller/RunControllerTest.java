package com.elcathon.offerengine.run.controller;

import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationResultRepository;
import com.elcathon.offerengine.calculation.service.CalculationEngine;
import com.elcathon.offerengine.common.dto.CreateRunRequest;
import com.elcathon.offerengine.common.dto.RegisterResourceRequest;
import com.elcathon.offerengine.integration.IntegrationOrchestrator;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.Gate;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.GateRepository;
import com.elcathon.offerengine.run.repository.ResourceRepository;
import com.elcathon.offerengine.run.repository.StreamRunRepository;
import com.elcathon.offerengine.skill.SkillService;
import com.elcathon.offerengine.skill.SkillServiceFactory;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(RunController.class)
class RunControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private StreamRunRepository streamRunRepository;

    @MockBean
    private ResourceRepository resourceRepository;

    @MockBean
    private ArtifactRepository artifactRepository;

    @MockBean
    private GateRepository gateRepository;

    @MockBean
    private SkillServiceFactory skillServiceFactory;

    @MockBean
    private CalculationEngine calculationEngine;

    @MockBean
    private CalculationGraphRepository calculationGraphRepository;

    @MockBean
    private CalculationResultRepository calculationResultRepository;

    @MockBean
    private IntegrationOrchestrator integrationOrchestrator;

    private final SkillService skillService = mock(SkillService.class);

    @Test
    void createRun_shouldCreateAndReturnRun() throws Exception {
        var run = new StreamRun("light_maintenance_response", "created");
        var request = new CreateRunRequest("light_maintenance_response");

        when(skillServiceFactory.getService()).thenReturn(skillService);
        when(streamRunRepository.save(any(StreamRun.class))).thenReturn(run);
        doNothing().when(skillService).generateArtifacts(any(StreamRun.class));

        mockMvc.perform(post("/api/runs")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.streamKey").value("light_maintenance_response"))
            .andExpect(jsonPath("$.status").value("created"));
    }

    @Test
    void getRun_shouldReturnRunWhenFound() throws Exception {
        var run = new StreamRun("light_maintenance_response", "created");
        var id = UUID.randomUUID();
        when(streamRunRepository.findById(id)).thenReturn(Optional.of(run));

        mockMvc.perform(get("/api/runs/{id}", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.streamKey").value("light_maintenance_response"))
            .andExpect(jsonPath("$.status").value("created"));
    }

    @Test
    void getRun_shouldReturn404WhenNotFound() throws Exception {
        var id = UUID.randomUUID();
        when(streamRunRepository.findById(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/runs/{id}", id))
            .andExpect(status().isNotFound());
    }

    @Test
    void registerResource_shouldReturnOkWhenRunExists() throws Exception {
        var run = new StreamRun("light_maintenance_response", "created");
        var id = UUID.randomUUID();
        var request = new RegisterResourceRequest("file.pdf", "application/pdf", 1024L, "storage-key-123");

        when(streamRunRepository.findById(id)).thenReturn(Optional.of(run));

        mockMvc.perform(post("/api/runs/{id}/resources", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk());
    }

    @Test
    void registerResource_shouldReturn404WhenRunNotFound() throws Exception {
        var id = UUID.randomUUID();
        var request = new RegisterResourceRequest("file.pdf", "application/pdf", 1024L, "storage-key-123");

        when(streamRunRepository.findById(id)).thenReturn(Optional.empty());

        mockMvc.perform(post("/api/runs/{id}/resources", id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isNotFound());
    }

    @Test
    void getArtifacts_shouldReturnArtifactsForRun() throws Exception {
        var id = UUID.randomUUID();
        var run = new StreamRun("light_maintenance_response", "created");
        var artifact = new Artifact("requirement", "{}", "trace", 0.95, run);

        when(streamRunRepository.existsById(id)).thenReturn(true);
        when(artifactRepository.findByRunId(id)).thenReturn(List.of(artifact));

        mockMvc.perform(get("/api/runs/{id}/artifacts", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].type").value("requirement"))
            .andExpect(jsonPath("$[0].confidence").value(0.95));
    }

    @Test
    void getArtifacts_shouldReturn404WhenRunNotFound() throws Exception {
        var id = UUID.randomUUID();
        when(streamRunRepository.existsById(id)).thenReturn(false);

        mockMvc.perform(get("/api/runs/{id}/artifacts", id))
            .andExpect(status().isNotFound());
    }

    @Test
    void getGates_shouldReturnGatesForRun() throws Exception {
        var id = UUID.randomUUID();
        var gate = new Gate("quality", "pending", id);

        when(streamRunRepository.existsById(id)).thenReturn(true);
        when(gateRepository.findByRunId(id)).thenReturn(List.of(gate));

        mockMvc.perform(get("/api/runs/{id}/gates", id))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].type").value("quality"))
            .andExpect(jsonPath("$[0].status").value("pending"));
    }

    @Test
    void getGates_shouldReturn404WhenRunNotFound() throws Exception {
        var id = UUID.randomUUID();
        when(streamRunRepository.existsById(id)).thenReturn(false);

        mockMvc.perform(get("/api/runs/{id}/gates", id))
            .andExpect(status().isNotFound());
    }
}
