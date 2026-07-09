package com.elcathon.offerengine.integration;

import com.elcathon.offerengine.admin.service.AuditService;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/blueprints")
@Slf4j
public class BlueprintIntegrationController {

    private final BlueprintExecutionBridge blueprintExecutionBridge;
    private final IntegrationOrchestrator integrationOrchestrator;
    private final AuditService auditService;

    public BlueprintIntegrationController(BlueprintExecutionBridge blueprintExecutionBridge,
                                          IntegrationOrchestrator integrationOrchestrator,
                                          AuditService auditService) {
        this.blueprintExecutionBridge = blueprintExecutionBridge;
        this.integrationOrchestrator = integrationOrchestrator;
        this.auditService = auditService;
    }

    @PostMapping("/{blueprintId}/register")
    public ResponseEntity<Map<String, String>> registerBlueprint(
            @PathVariable UUID blueprintId,
            @RequestBody Map<String, String> body) {
        var blueprintJson = body.get("blueprintJson");
        var streamKey = body.get("streamKey");

        if (blueprintJson == null || streamKey == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "blueprintJson and streamKey are required"));
        }

        log.info("Registering blueprint {} for stream {}", blueprintId, streamKey);
        blueprintExecutionBridge.registerBlueprint(blueprintId, blueprintJson, streamKey);
        integrationOrchestrator.onBlueprintSaved(blueprintId, blueprintJson, streamKey);

        auditService.record("REGISTER", "Blueprint", blueprintId.toString(), null,
            "Blueprint registered for stream " + streamKey, null);

        return ResponseEntity.ok(Map.of(
            "blueprintId", blueprintId.toString(),
            "streamKey", streamKey,
            "status", "registered"
        ));
    }
}
