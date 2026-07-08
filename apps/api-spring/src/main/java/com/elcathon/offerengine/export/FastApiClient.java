package com.elcathon.offerengine.export;

import com.elcathon.offerengine.common.dto.ExportResponse;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
@Slf4j
public class FastApiClient {

    private final RestClient fastApiRestClient;

    public FastApiClient(RestClient fastApiRestClient) {
        this.fastApiRestClient = fastApiRestClient;
    }

    public ExportResponse produce(UUID runId) {
        log.info("Calling FastAPI /produce for run {}", runId);

        var request = Map.of("run_id", runId.toString());

        try {
            var response = fastApiRestClient.post()
                .uri("/produce")
                .body(request)
                .retrieve()
                .body(ExportResponse.class);

            if (response == null) {
                log.warn("FastAPI returned null response for run {}", runId);
                return fallbackExport(runId);
            }

            log.info("FastAPI produce succeeded for run {}", runId);
            return response;
        } catch (Exception e) {
            log.warn("FastAPI call failed for run {}: {}. Using fallback export.", runId, e.getMessage());
            return fallbackExport(runId);
        }
    }

    private ExportResponse fallbackExport(UUID runId) {
        log.info("Returning fallback export for run {}", runId);
        return new ExportResponse(
            "http://localhost:9000/elcathon-local/exports/fallback-%s.docx".formatted(runId),
            "sha256-fallback-" + runId.toString().replace("-", ""),
            Map.of("status", "fallback", "runId", runId.toString())
        );
    }
}
