package com.elcathon.offerengine.document;

import com.elcathon.offerengine.document.dto.*;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    @GetMapping("/{resourceId}")
    public ResponseEntity<DocumentData> getDocumentData(@PathVariable UUID resourceId) {
        return ResponseEntity.ok(documentService.getDocumentData(resourceId));
    }

    @GetMapping("/{resourceId}/content")
    public ResponseEntity<ContentResponse> getDocumentContent(@PathVariable UUID resourceId) {
        return ResponseEntity.ok(documentService.getDocumentContent(resourceId));
    }

    @PostMapping("/{resourceId}/analyze-cell")
    public ResponseEntity<AnalyzeCellResponse> analyzeCell(
            @PathVariable UUID resourceId,
            @RequestBody AnalyzeCellRequest request) {
        return ResponseEntity.ok(documentService.analyzeCell(request));
    }

    @PostMapping("/{resourceId}/evaluate-formula")
    public ResponseEntity<EvaluateFormulaResponse> evaluateFormula(
            @PathVariable UUID resourceId,
            @RequestBody EvaluateFormulaRequest request) {
        return ResponseEntity.ok(documentService.evaluateFormula(request));
    }
}
