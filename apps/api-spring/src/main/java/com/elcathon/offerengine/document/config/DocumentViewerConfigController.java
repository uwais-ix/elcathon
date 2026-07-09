package com.elcathon.offerengine.document.config;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/config/document-viewer")
@RequiredArgsConstructor
public class DocumentViewerConfigController {

    private final DocumentViewerConfig config;

    @GetMapping
    public ResponseEntity<DocumentViewerConfig> getConfig() {
        return ResponseEntity.ok(config);
    }

    @PutMapping
    public ResponseEntity<DocumentViewerConfig> updateConfig(@RequestBody DocumentViewerConfig updated) {
        if (updated.isEnabled() != config.isEnabled()) {
            config.setEnabled(updated.isEnabled());
        }
        config.setAiEnabled(updated.isAiEnabled());
        if (updated.getAiProvider() != null) {
            config.setAiProvider(updated.getAiProvider());
        }
        if (updated.getSupportedTypes() != null) {
            config.setSupportedTypes(updated.getSupportedTypes());
        }
        if (updated.getAnalysisModes() != null) {
            config.setAnalysisModes(updated.getAnalysisModes());
        }
        config.setFormulaEvaluationEnabled(updated.isFormulaEvaluationEnabled());
        if (updated.getMaxCellLength() > 0) {
            config.setMaxCellLength(updated.getMaxCellLength());
        }
        if (updated.getCacheTimeoutSeconds() > 0) {
            config.setCacheTimeoutSeconds(updated.getCacheTimeoutSeconds());
        }
        return ResponseEntity.ok(config);
    }
}
