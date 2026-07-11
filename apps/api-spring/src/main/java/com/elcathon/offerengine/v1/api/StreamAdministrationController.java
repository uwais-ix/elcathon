package com.elcathon.offerengine.v1.api;

import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.application.StreamStudioService;
import com.elcathon.offerengine.v1.common.ApiProblemHandler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Stream Studio")
public final class StreamAdministrationController {
    private final StreamStudioService studio;
    private final OfferWorkflowService workflow;

    public StreamAdministrationController(StreamStudioService studio, OfferWorkflowService workflow) {
        this.studio = studio;
        this.workflow = workflow;
    }

    @GetMapping("/admin/ai-runtime-options")
    @Operation(operationId = "listAiRuntimeOptions")
    public List<Map<String, Object>> listAiRuntimeOptions(HttpServletRequest request) {
        return studio.listAiRuntimeOptions(correlation(request));
    }

    @PostMapping("/admin/stream-versions/{sourceVersionId}/duplicates")
    @Operation(operationId = "duplicateStreamVersion")
    public ResponseEntity<Map<String, Object>> duplicateStreamVersion(@PathVariable UUID sourceVersionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(studio.duplicateStreamVersion(sourceVersionId, key, body, correlation(request)));
    }

    @PostMapping(value = "/admin/stream-versions/{streamVersionId}/templates",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(operationId = "uploadStreamTemplate")
    public ResponseEntity<Map<String, Object>> uploadStreamTemplate(@PathVariable UUID streamVersionId,
            @RequestHeader("Idempotency-Key") String key, @RequestParam String templateKey,
            @RequestParam String name, @RequestParam String purpose, @RequestParam long expectedDraftRevision,
            @RequestPart MultipartFile file, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(studio.uploadTemplate(streamVersionId, key,
            templateKey, name, purpose, expectedDraftRevision, file, correlation(request)));
    }

    @GetMapping("/admin/stream-versions/{streamVersionId}/configuration-proposals")
    @Operation(operationId = "listStreamConfigurationProposals")
    public List<Map<String, Object>> listStreamConfigurationProposals(@PathVariable UUID streamVersionId,
            HttpServletRequest request) {
        return studio.listProposals(streamVersionId, correlation(request));
    }

    @PostMapping("/admin/stream-versions/{streamVersionId}/configuration-proposals")
    @Operation(operationId = "createStreamConfigurationProposal")
    public ResponseEntity<Map<String, Object>> createStreamConfigurationProposal(
            @PathVariable UUID streamVersionId, @RequestHeader("Idempotency-Key") String key,
            @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> proposal = studio.createProposal(streamVersionId, key, body, correlation(request));
        return ResponseEntity.accepted()
            .header(HttpHeaders.LOCATION,
                "/api/v1/admin/stream-versions/" + streamVersionId + "/configuration-proposals")
            .body(proposal);
    }

    @PostMapping("/admin/stream-configuration-proposals/{proposalId}/decisions")
    @Operation(operationId = "decideStreamConfigurationProposal")
    public Map<String, Object> decideStreamConfigurationProposal(@PathVariable UUID proposalId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return studio.decideProposal(proposalId, key, body, correlation(request));
    }

    @PostMapping("/admin/stream-versions/{streamVersionId}/validations")
    @Operation(operationId = "validateStreamVersionDraft")
    public ResponseEntity<Map<String, Object>> validateStreamVersionDraft(@PathVariable UUID streamVersionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.validateStreamVersion(streamVersionId, key, body, correlation(request)));
    }

    @GetMapping("/offers/{offerId}/dashboard")
    @Operation(operationId = "getOfferDashboard")
    public Map<String, Object> getOfferDashboard(@PathVariable UUID offerId) {
        return studio.getOfferDashboard(offerId);
    }

    private UUID correlation(HttpServletRequest request) {
        return ApiProblemHandler.correlationId(request);
    }
}
