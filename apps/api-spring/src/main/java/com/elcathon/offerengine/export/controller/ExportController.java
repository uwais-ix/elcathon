package com.elcathon.offerengine.export.controller;

import com.elcathon.offerengine.common.dto.ExportResponse;
import com.elcathon.offerengine.export.FastApiClient;
import com.elcathon.offerengine.run.repository.StreamRunRepository;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/runs")
public class ExportController {

    private final StreamRunRepository streamRunRepository;
    private final FastApiClient fastApiClient;

    public ExportController(StreamRunRepository streamRunRepository, FastApiClient fastApiClient) {
        this.streamRunRepository = streamRunRepository;
        this.fastApiClient = fastApiClient;
    }

    @PostMapping("/{id}/export")
    public ResponseEntity<ExportResponse> triggerExport(@PathVariable UUID id) {
        return streamRunRepository.findById(id)
            .map(run -> {
                var result = fastApiClient.produce(run.getId());
                return ResponseEntity.ok(new ExportResponse(
                    result.downloadUrl(),
                    result.checksum(),
                    result.manifest()
                ));
            })
            .orElse(ResponseEntity.notFound().build());
    }
}
