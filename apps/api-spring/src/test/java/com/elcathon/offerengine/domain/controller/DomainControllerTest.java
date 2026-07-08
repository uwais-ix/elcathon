package com.elcathon.offerengine.domain.controller;

import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(DomainController.class)
class DomainControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private DomainRepository domainRepository;

    @Test
    void listDomains_shouldReturnAllDomains() throws Exception {
        var light = new Domain("light", "Light", "Light offer domain");
        var strategic = new Domain("strategic_normal", "Strategic Normal", "Strategic normal offer domain");
        when(domainRepository.findAll()).thenReturn(List.of(light, strategic));

        mockMvc.perform(get("/api/domains"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].key").value("light"))
            .andExpect(jsonPath("$[1].key").value("strategic_normal"));
    }

    @Test
    void getDomain_shouldReturnDomainWhenFound() throws Exception {
        var domain = new Domain("light", "Light", "Light offer domain");
        when(domainRepository.findByKey("light")).thenReturn(Optional.of(domain));

        mockMvc.perform(get("/api/domains/light"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.key").value("light"))
            .andExpect(jsonPath("$.name").value("Light"))
            .andExpect(jsonPath("$.description").value("Light offer domain"));
    }

    @Test
    void getDomain_shouldReturn404WhenNotFound() throws Exception {
        when(domainRepository.findByKey("unknown")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/domains/unknown"))
            .andExpect(status().isNotFound());
    }
}
