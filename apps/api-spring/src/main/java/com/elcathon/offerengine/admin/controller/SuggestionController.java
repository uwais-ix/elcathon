package com.elcathon.offerengine.admin.controller;

import com.elcathon.offerengine.admin.dto.SuggestionDto;
import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.admin.service.AuditService;
import com.elcathon.offerengine.admin.service.SuggestionEngine;
import com.elcathon.offerengine.integration.IntegrationOrchestrator;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/suggestions")
@Slf4j
public class SuggestionController {

    private final SuggestionRepository suggestionRepository;
    private final SuggestionEngine suggestionEngine;
    private final AuditService auditService;
    private final IntegrationOrchestrator integrationOrchestrator;

    public SuggestionController(SuggestionRepository suggestionRepository,
                                SuggestionEngine suggestionEngine,
                                AuditService auditService,
                                IntegrationOrchestrator integrationOrchestrator) {
        this.suggestionRepository = suggestionRepository;
        this.suggestionEngine = suggestionEngine;
        this.auditService = auditService;
        this.integrationOrchestrator = integrationOrchestrator;
    }

    @GetMapping("/runs/{runId}")
    public ResponseEntity<List<SuggestionDto>> getSuggestionsForRun(@PathVariable UUID runId) {
        log.info("Fetching suggestions for run: {}", runId);
        var suggestions = suggestionRepository.findByRunId(runId).stream()
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(suggestions);
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<Void> acceptSuggestion(@PathVariable UUID id) {
        log.info("Accepting suggestion: {}", id);
        return suggestionRepository.findById(id)
            .map(s -> {
                s.setAccepted(true);
                suggestionRepository.save(s);
                auditService.record("UPDATE", "Suggestion", id.toString(), null, "Accepted suggestion", null);
                integrationOrchestrator.onSuggestionFeedback(id, true);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/dismiss")
    public ResponseEntity<Void> dismissSuggestion(@PathVariable UUID id) {
        log.info("Dismissing suggestion: {}", id);
        return suggestionRepository.findById(id)
            .map(s -> {
                s.setDismissed(true);
                suggestionRepository.save(s);
                auditService.record("UPDATE", "Suggestion", id.toString(), null, "Dismissed suggestion", null);
                integrationOrchestrator.onSuggestionFeedback(id, false);
                return ResponseEntity.noContent().<Void>build();
            })
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/generate/{runId}")
    public ResponseEntity<List<SuggestionDto>> generateSuggestions(@PathVariable UUID runId) {
        log.info("Generating suggestions for run: {}", runId);
        var suggestions = suggestionEngine.generateForRun(runId);
        auditService.record("CREATE", "Suggestion", runId.toString(), null,
            "Generated " + suggestions.size() + " suggestions", null);
        return ResponseEntity.ok(suggestions.stream().map(this::toDto).toList());
    }

    private SuggestionDto toDto(Suggestion s) {
        return new SuggestionDto(s.getId(), s.getType(), s.getContent(), s.getRelevanceScore(), s.getAccepted(), s.getCreatedAt());
    }
}
