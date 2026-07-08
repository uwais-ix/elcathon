package com.elcathon.offerengine.domain.controller;

import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(StreamController.class)
class StreamControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private StreamRepository streamRepository;

    @Test
    void listStreams_shouldReturnAllStreams() throws Exception {
        var domain = new Domain("light", "Light", "Light offer domain");
        var stream = new Stream("light_maintenance_response", "Light Maintenance Response", 1, "active", domain);
        when(streamRepository.findAll()).thenReturn(List.of(stream));

        mockMvc.perform(get("/api/streams"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].key").value("light_maintenance_response"))
            .andExpect(jsonPath("$[0].domainKey").value("light"));
    }

    @Test
    void getStream_shouldReturnStreamWhenFound() throws Exception {
        var domain = new Domain("light", "Light", "Light offer domain");
        var stream = new Stream("light_maintenance_response", "Light Maintenance Response", 1, "active", domain);
        when(streamRepository.findByKey("light_maintenance_response")).thenReturn(Optional.of(stream));

        mockMvc.perform(get("/api/streams/light_maintenance_response"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.key").value("light_maintenance_response"))
            .andExpect(jsonPath("$.name").value("Light Maintenance Response"))
            .andExpect(jsonPath("$.version").value(1))
            .andExpect(jsonPath("$.status").value("active"))
            .andExpect(jsonPath("$.domainKey").value("light"));
    }

    @Test
    void getStream_shouldReturn404WhenNotFound() throws Exception {
        when(streamRepository.findByKey("unknown")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/streams/unknown"))
            .andExpect(status().isNotFound());
    }
}
