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
                throw new IllegalStateException("FastAPI returned no export response for run " + runId);
            }

            log.info("FastAPI produce succeeded for run {}", runId);
            return response;
        } catch (Exception e) {
            throw new IllegalStateException("FastAPI export failed for run " + runId, e);
        }
    }
}
