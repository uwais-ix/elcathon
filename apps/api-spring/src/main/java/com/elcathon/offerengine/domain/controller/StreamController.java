package com.elcathon.offerengine.domain.controller;

import com.elcathon.offerengine.common.dto.StreamDto;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/streams")
@Slf4j
@Transactional(readOnly = true)
public class StreamController {

    private final StreamRepository streamRepository;

    public StreamController(StreamRepository streamRepository) {
        this.streamRepository = streamRepository;
    }

    @GetMapping
    public ResponseEntity<List<StreamDto>> listStreams() {
        log.info("Listing all streams");
        var streams = streamRepository.findAll().stream()
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(streams);
    }

    @GetMapping("/{key}")
    public ResponseEntity<StreamDto> getStream(@PathVariable String key) {
        log.info("Fetching stream: {}", key);
        return streamRepository.findByKey(key)
            .map(s -> ResponseEntity.ok(toDto(s)))
            .orElse(ResponseEntity.notFound().build());
    }

    private StreamDto toDto(Stream s) {
        var domainKey = Optional.ofNullable(s.getDomain()).map(d -> d.getKey()).orElse("unknown");
        return new StreamDto(s.getKey(), s.getName(), s.getVersion(),
            s.getStatus(), domainKey);
    }
}
