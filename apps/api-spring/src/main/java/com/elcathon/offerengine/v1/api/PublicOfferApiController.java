package com.elcathon.offerengine.v1.api;

import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.common.ApiProblemHandler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Offer API")
public class PublicOfferApiController {
    private final OfferWorkflowService workflow;

    public PublicOfferApiController(OfferWorkflowService workflow) {
        this.workflow = workflow;
    }

    @GetMapping("/session")
    @Operation(operationId = "getSession")
    public Map<String, Object> getSession() {
        return workflow.session();
    }

    @GetMapping("/streams")
    @Operation(operationId = "listStreams")
    public List<Map<String, Object>> listStreams() {
        return workflow.listStreams();
    }

    @GetMapping("/streams/{streamKey}/versions/{versionNumber}")
    @Operation(operationId = "getStreamVersion")
    public Map<String, Object> getStreamVersion(@PathVariable String streamKey, @PathVariable int versionNumber) {
        return workflow.getStreamVersion(streamKey, versionNumber);
    }

    @GetMapping("/admin/streams")
    @Operation(operationId = "listAdminStreamVersions")
    public List<Map<String, Object>> listAdminStreamVersions(
            @RequestParam(required = false) String status, HttpServletRequest request) {
        return workflow.listAdminStreams(status, correlation(request));
    }

    @PostMapping("/admin/streams")
    @Operation(operationId = "createStreamDraft")
    public ResponseEntity<Map<String, Object>> createStreamDraft(@RequestHeader("Idempotency-Key") String key,
            @RequestBody Map<String, Object> body, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(workflow.createStreamDraft(key, body, correlation(request)));
    }

    @PostMapping("/admin/streams/{streamKey}/versions")
    @Operation(operationId = "createStreamVersionDraft")
    public ResponseEntity<Map<String, Object>> createStreamVersionDraft(@PathVariable String streamKey,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.createStreamVersionDraft(streamKey, key, body, correlation(request)));
    }

    @PutMapping("/admin/stream-versions/{streamVersionId}")
    @Operation(operationId = "updateStreamVersionDraft")
    public Map<String, Object> updateStreamVersionDraft(@PathVariable UUID streamVersionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return workflow.updateStreamDraft(streamVersionId, key, body, correlation(request));
    }

    @PostMapping("/admin/stream-versions/{streamVersionId}/publish")
    @Operation(operationId = "publishStreamVersion")
    public Map<String, Object> publishStreamVersion(@PathVariable UUID streamVersionId,
            @RequestHeader("Idempotency-Key") String key, HttpServletRequest request) {
        return workflow.publishStreamVersion(streamVersionId, key, correlation(request));
    }

    @PostMapping("/admin/stream-versions/{streamVersionId}/retire")
    @Operation(operationId = "retireStreamVersion")
    public Map<String, Object> retireStreamVersion(@PathVariable UUID streamVersionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return workflow.retireStreamVersion(streamVersionId, key, body, correlation(request));
    }

    @GetMapping("/admin/users")
    @Operation(operationId = "listUsers")
    public List<Map<String, Object>> listUsers(HttpServletRequest request) {
        return workflow.listUsers(correlation(request));
    }

    @GetMapping("/admin/role-assignments")
    @Operation(operationId = "listRoleAssignments")
    public List<Map<String, Object>> listRoleAssignments(HttpServletRequest request) {
        return workflow.listRoleAssignments(correlation(request));
    }

    @PostMapping("/admin/role-assignments")
    @Operation(operationId = "createRoleAssignment")
    public ResponseEntity<Map<String, Object>> createRoleAssignment(@RequestHeader("Idempotency-Key") String key,
            @RequestBody Map<String, Object> body, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.createRoleAssignment(key, body, correlation(request)));
    }

    @PostMapping("/admin/role-assignments/{roleAssignmentId}/revoke")
    @Operation(operationId = "revokeRoleAssignment")
    public Map<String, Object> revokeRoleAssignment(@PathVariable UUID roleAssignmentId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return workflow.revokeRoleAssignment(roleAssignmentId, key, body, correlation(request));
    }

    @GetMapping("/offers")
    @Operation(operationId = "listOffers")
    public List<Map<String, Object>> listOffers(@RequestParam(required = false) String state) {
        return workflow.listOffers(state);
    }

    @PostMapping("/offers")
    @Operation(operationId = "createOffer")
    public ResponseEntity<Map<String, Object>> createOffer(@RequestHeader("Idempotency-Key") String key,
            @RequestBody Map<String, Object> body, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(workflow.createOffer(key, body, correlation(request)));
    }

    @GetMapping("/offers/{offerId}")
    @Operation(operationId = "getOffer")
    public Map<String, Object> getOffer(@PathVariable UUID offerId) {
        return workflow.getOffer(offerId);
    }

    @GetMapping("/offers/{offerId}/source-versions")
    @Operation(operationId = "listSourceVersions")
    public List<Map<String, Object>> listSourceVersions(@PathVariable UUID offerId) {
        return workflow.listSourceVersions(offerId);
    }

    @PostMapping(value = "/offers/{offerId}/source-versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(operationId = "uploadSourceVersion")
    public ResponseEntity<Map<String, Object>> uploadSourceVersion(@PathVariable UUID offerId,
            @RequestHeader("Idempotency-Key") String key,
            @RequestParam String inputDefinitionKey,
            @RequestParam(required = false) UUID sourceResourceId,
            @RequestParam String logicalName,
            @RequestPart MultipartFile file,
            HttpServletRequest request) {
        Map<String, Object> source = workflow.uploadSource(offerId, key, inputDefinitionKey, sourceResourceId,
            logicalName, file, correlation(request));
        return ResponseEntity.accepted()
            .header(HttpHeaders.LOCATION, "/api/v1/source-versions/" + source.get("id"))
            .body(source);
    }

    @GetMapping("/source-versions/{sourceVersionId}")
    @Operation(operationId = "getSourceVersion")
    public Map<String, Object> getSourceVersion(@PathVariable UUID sourceVersionId) {
        return workflow.getSourceVersion(sourceVersionId);
    }

    @GetMapping("/source-versions/{sourceVersionId}/content")
    @Operation(operationId = "downloadSourceVersion")
    public ResponseEntity<byte[]> downloadSourceVersion(@PathVariable UUID sourceVersionId) {
        return download(workflow.downloadSource(sourceVersionId));
    }

    @GetMapping("/offers/{offerId}/generation-attempts")
    @Operation(operationId = "listGenerationAttempts")
    public List<Map<String, Object>> listGenerationAttempts(@PathVariable UUID offerId) {
        return workflow.listGenerationAttempts(offerId);
    }

    @PostMapping("/offers/{offerId}/generation-attempts")
    @Operation(operationId = "createGenerationAttempt")
    public ResponseEntity<Map<String, Object>> createGenerationAttempt(@PathVariable UUID offerId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        Map<String, Object> attempt = workflow.createGenerationAttempt(offerId, key, body, correlation(request));
        return ResponseEntity.accepted()
            .header(HttpHeaders.LOCATION, "/api/v1/generation-attempts/" + attempt.get("id"))
            .body(attempt);
    }

    @GetMapping("/generation-attempts/{attemptId}")
    @Operation(operationId = "getGenerationAttempt")
    public Map<String, Object> getGenerationAttempt(@PathVariable UUID attemptId) {
        return workflow.getGenerationAttempt(attemptId);
    }

    @GetMapping("/offers/{offerId}/revisions")
    @Operation(operationId = "listRevisions")
    public List<Map<String, Object>> listRevisions(@PathVariable UUID offerId) {
        return workflow.listRevisions(offerId);
    }

    @GetMapping("/revisions/{revisionId}")
    @Operation(operationId = "getRevision")
    public Map<String, Object> getRevision(@PathVariable UUID revisionId) {
        return workflow.getRevision(revisionId);
    }

    @PostMapping("/revisions/{revisionId}/manual-revisions")
    @Operation(operationId = "createManualRevision")
    public ResponseEntity<Map<String, Object>> createManualRevision(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.createManualRevision(revisionId, key, body, correlation(request)));
    }

    @GetMapping("/revisions/{revisionId}/feedback")
    @Operation(operationId = "listFeedback")
    public List<Map<String, Object>> listFeedback(@PathVariable UUID revisionId) {
        return workflow.listFeedback(revisionId);
    }

    @PostMapping("/revisions/{revisionId}/feedback")
    @Operation(operationId = "createFeedback")
    public ResponseEntity<Map<String, Object>> createFeedback(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.createFeedback(revisionId, key, body, correlation(request)));
    }

    @GetMapping("/revision-comparisons")
    @Operation(operationId = "getRevisionComparison")
    public Map<String, Object> getRevisionComparison(@RequestParam UUID baseRevisionId,
                                                      @RequestParam UUID candidateRevisionId) {
        return workflow.compareRevisions(baseRevisionId, candidateRevisionId);
    }

    @PostMapping("/revisions/{revisionId}/decisions")
    @Operation(operationId = "decideRevision")
    public ResponseEntity<Map<String, Object>> decideRevision(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.decideRevision(revisionId, key, body, correlation(request)));
    }

    @GetMapping("/revisions/{revisionId}/gate-evaluations")
    @Operation(operationId = "listGateEvaluations")
    public List<Map<String, Object>> listGateEvaluations(@PathVariable UUID revisionId) {
        return workflow.listGateEvaluations(revisionId);
    }

    @PostMapping("/revisions/{revisionId}/gate-evaluations")
    @Operation(operationId = "createGateEvaluation")
    public ResponseEntity<Map<String, Object>> createGateEvaluation(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, HttpServletRequest request) {
        Map<String, Object> attempt = workflow.createGateEvaluation(revisionId, key, correlation(request));
        return ResponseEntity.accepted()
            .header(HttpHeaders.LOCATION, "/api/v1/gate-evaluation-attempts/" + attempt.get("id"))
            .body(attempt);
    }

    @GetMapping("/gate-evaluation-attempts/{gateEvaluationAttemptId}")
    @Operation(operationId = "getGateEvaluationAttempt")
    public Map<String, Object> getGateEvaluationAttempt(@PathVariable UUID gateEvaluationAttemptId) {
        return workflow.getGateEvaluation(gateEvaluationAttemptId);
    }

    @PostMapping("/gate-results/{gateResultId}/acknowledgements")
    @Operation(operationId = "acknowledgeAdvisoryGate")
    public ResponseEntity<Map<String, Object>> acknowledgeAdvisoryGate(@PathVariable UUID gateResultId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.acknowledgeGate(gateResultId, key, body, correlation(request)));
    }

    @GetMapping("/revisions/{revisionId}/approval-decisions")
    @Operation(operationId = "listApprovalDecisions")
    public List<Map<String, Object>> listApprovalDecisions(@PathVariable UUID revisionId) {
        return workflow.listApprovalDecisions(revisionId);
    }

    @PostMapping("/revisions/{revisionId}/approval-decisions")
    @Operation(operationId = "createApprovalDecision")
    public ResponseEntity<Map<String, Object>> createApprovalDecision(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(workflow.createApprovalDecision(revisionId, key, body, correlation(request)));
    }

    @GetMapping("/revisions/{revisionId}/export-attempts")
    @Operation(operationId = "listExportAttempts")
    public List<Map<String, Object>> listExportAttempts(@PathVariable UUID revisionId) {
        return workflow.listExportAttempts(revisionId);
    }

    @PostMapping("/revisions/{revisionId}/export-attempts")
    @Operation(operationId = "createExportAttempt")
    public ResponseEntity<Map<String, Object>> createExportAttempt(@PathVariable UUID revisionId,
            @RequestHeader("Idempotency-Key") String key, @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        Map<String, Object> attempt = workflow.createExportAttempt(revisionId, key, body, correlation(request));
        return ResponseEntity.accepted()
            .header(HttpHeaders.LOCATION, "/api/v1/export-attempts/" + attempt.get("id"))
            .body(attempt);
    }

    @GetMapping("/export-attempts/{exportAttemptId}")
    @Operation(operationId = "getExportAttempt")
    public Map<String, Object> getExportAttempt(@PathVariable UUID exportAttemptId) {
        return workflow.getExportAttempt(exportAttemptId);
    }

    @GetMapping("/export-assets/{exportAssetId}/content")
    @Operation(operationId = "downloadExportAsset")
    public ResponseEntity<byte[]> downloadExportAsset(@PathVariable UUID exportAssetId) {
        return download(workflow.downloadExportAsset(exportAssetId));
    }

    @GetMapping("/offers/{offerId}/trace")
    @Operation(operationId = "getOfferTrace")
    public Map<String, Object> getOfferTrace(@PathVariable UUID offerId) {
        return workflow.getOfferTrace(offerId);
    }

    @GetMapping("/audit-events")
    @Operation(operationId = "listAuditEvents")
    public List<Map<String, Object>> listAuditEvents(@RequestParam(required = false) UUID offerId,
            @RequestParam(required = false) String entityType, @RequestParam(required = false) UUID entityId,
            @RequestParam(required = false) String cursor, HttpServletRequest request) {
        return workflow.listAuditEvents(offerId, entityType, entityId, correlation(request));
    }

    private ResponseEntity<byte[]> download(OfferWorkflowService.BinaryDownload download) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(download.mediaType()));
        headers.setContentLength(download.bytes().length);
        headers.set("X-Content-SHA256", download.sha256());
        headers.setContentDisposition(ContentDisposition.attachment()
            .filename(download.fileName(), StandardCharsets.UTF_8).build());
        return new ResponseEntity<>(download.bytes(), headers, HttpStatus.OK);
    }

    private UUID correlation(HttpServletRequest request) {
        return ApiProblemHandler.correlationId(request);
    }
}
