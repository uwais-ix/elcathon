package com.elcathon.offerengine.v1.testsupport;

import com.elcathon.offerengine.v1.application.AiRuntimeCatalog;
import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.integration.TestLiveGenerationClient;
import io.swagger.v3.oas.annotations.Hidden;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Hidden
@RestController
@Profile("e2e")
@RequestMapping("/api/test-support")
public final class TestSupportController {
    private static final Set<String> OPERATIONS = Set.of("SOURCE_STORE", "REPLAY_AI", "LIVE_AI",
        "GATE_EVALUATION", "RENDER_DOCX", "RENDER_XLSX", "EXPORT_STORE");

    private final OfferWorkflowService workflow;
    private final ExecutionControl controls;
    private final TimeSource time;
    private final RetrievalInvariantProbe retrievalInvariants;
    private final TestLiveGenerationClient liveClient;
    private final AiRuntimeCatalog runtimes;

    public TestSupportController(OfferWorkflowService workflow, ExecutionControl controls, TimeSource time,
                                 RetrievalInvariantProbe retrievalInvariants, TestLiveGenerationClient liveClient,
                                 AiRuntimeCatalog runtimes) {
        this.workflow = workflow;
        this.controls = controls;
        this.time = time;
        this.retrievalInvariants = retrievalInvariants;
        this.liveClient = liveClient;
        this.runtimes = runtimes;
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@RequestBody(required = false) Map<String, Object> request) {
        Object value = request == null ? null : request.get("fixedInstant");
        liveClient.reset();
        runtimes.resetTestOverride();
        workflow.resetForE2e(value == null ? null : Instant.parse(String.valueOf(value)));
    }

    @PostMapping("/live-output-faults")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void invalidLiveOutput(@RequestBody Map<String, Object> request) {
        Object value = request.get("times");
        if (!(value instanceof Number number)) {
            throw new IllegalArgumentException("times must be numeric");
        }
        liveClient.invalidNext(number.intValue());
    }

    @PutMapping("/runtime-default")
    public Map<String, Object> overrideRuntimeDefault(@RequestBody Map<String, Object> request) {
        runtimes.overrideForTest(String.valueOf(request.get("provider")), String.valueOf(request.get("model")));
        return runtimes.options().getFirst();
    }

    @PutMapping("/clock")
    public Map<String, Object> setClock(@RequestBody Map<String, Object> request) {
        Instant instant = Instant.parse(String.valueOf(request.get("instant")));
        time.fix(instant);
        return Map.of("instant", instant.toString());
    }

    @PostMapping("/faults")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void fault(@RequestBody Map<String, Object> request) {
        String operation = operation(request.get("operation"));
        int times = request.get("times") instanceof Number number ? number.intValue() : 1;
        String code = String.valueOf(request.getOrDefault("code", "E2E_CONTROLLED_FAILURE"));
        controls.failNext(operation, times, code);
    }

    @PutMapping("/barriers/{operation}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(@PathVariable String operation) {
        controls.block(operation(operation));
    }

    @PostMapping("/barriers/{operation}/release")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void release(@PathVariable String operation) {
        controls.release(operation(operation));
    }

    @GetMapping("/counters")
    public Map<String, Integer> counters() {
        return controls.counters();
    }

    @GetMapping("/state")
    public Map<String, Object> state() {
        return Map.of("execution", controls.state(), "persistence", workflow.persistenceDiagnostics());
    }

    @PostMapping("/retrieval-invariants/{attemptId}")
    public Map<String, Boolean> retrievalInvariants(@PathVariable UUID attemptId) {
        return retrievalInvariants.verify(attemptId);
    }

    private String operation(Object value) {
        String operation = String.valueOf(value);
        if (!OPERATIONS.contains(operation)) {
            throw new IllegalArgumentException("Unsupported test operation: " + operation);
        }
        return operation;
    }
}
