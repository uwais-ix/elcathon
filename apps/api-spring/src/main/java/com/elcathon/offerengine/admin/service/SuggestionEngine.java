package com.elcathon.offerengine.admin.service;

import com.elcathon.offerengine.admin.model.Suggestion;
import com.elcathon.offerengine.admin.repository.FeedbackRepository;
import com.elcathon.offerengine.admin.repository.SuggestionRepository;
import com.elcathon.offerengine.admin.repository.TrainingDataRepository;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.skill.AiPromptTemplates;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class SuggestionEngine {

    private final SuggestionRepository suggestionRepository;
    private final FeedbackRepository feedbackRepository;
    private final ArtifactRepository artifactRepository;
    private final TrainingDataRepository trainingDataRepository;
    private final ObjectProvider<ChatModel> chatModelProvider;
    private final ObjectMapper objectMapper;
    private final String aiProvider;

    public SuggestionEngine(SuggestionRepository suggestionRepository,
                            FeedbackRepository feedbackRepository,
                            ArtifactRepository artifactRepository,
                            TrainingDataRepository trainingDataRepository,
                            ObjectProvider<ChatModel> chatModelProvider,
                            ObjectMapper objectMapper,
                            @Value("${spring.ai.provider:fixture}") String aiProvider) {
        this.suggestionRepository = suggestionRepository;
        this.feedbackRepository = feedbackRepository;
        this.artifactRepository = artifactRepository;
        this.trainingDataRepository = trainingDataRepository;
        this.chatModelProvider = chatModelProvider;
        this.objectMapper = objectMapper;
        this.aiProvider = aiProvider;
    }

    @Transactional
    public List<Suggestion> generateForRun(UUID runId) {
        var chatModel = chatModelProvider.getIfAvailable();
        if (chatModel != null && !"fixture".equals(aiProvider)) {
            try {
                return generateWithAi(runId, chatModel);
            } catch (Exception e) {
                log.warn("AI suggestion generation failed, falling back to rule-based", e);
            }
        }
        return generateWithRules(runId);
    }

    private List<Suggestion> generateWithAi(UUID runId, ChatModel chatModel) throws Exception {
        log.info("Generating AI suggestions for run: {}", runId);

        var allArtifacts = artifactRepository.findByRunId(runId);
        var feedbackEntries = new ArrayList<String>();
        for (var artifact : allArtifacts) {
            var avgRating = feedbackRepository.avgRatingByArtifactId(artifact.getId());
            if (avgRating != null) {
                feedbackEntries.add(artifact.getType() + " (rating: " + avgRating + ")");
            }
        }

        String artifactContext = allArtifacts.isEmpty()
            ? "No artifacts"
            : allArtifacts.size() + " artifacts (" + String.join(", ", allArtifacts.stream().map(Artifact::getType).distinct().toList()) + ")";
        String feedbackContext = feedbackEntries.isEmpty()
            ? "No feedback yet"
            : String.join("; ", feedbackEntries);

        String prompt = AiPromptTemplates.SUGGEST_IMPROVEMENTS
            .replace("{streamName}", runId.toString())
            .replace("{artifactContext}", artifactContext)
            .replace("{feedbackContext}", feedbackContext);

        ChatResponse aiResponse = chatModel.call(new Prompt(prompt));
        String response = aiResponse.getResult().getOutput().getText();

        var suggestions = new ArrayList<Suggestion>();
        JsonNode root = objectMapper.readTree(response);
        JsonNode suggestionNodes = root.get("suggestions");
        if (suggestionNodes != null && suggestionNodes.isArray()) {
            for (var node : suggestionNodes) {
                String type = node.has("type") ? node.get("type").asText("IMPROVEMENT") : "IMPROVEMENT";
                String reason = node.has("reason") ? node.get("reason").asText("") : "";
                var contentNode = objectMapper.createObjectNode();
                contentNode.put("reason", reason);
                contentNode.put("source", "ai/" + aiProvider);
                double score = node.has("relevance_score") ? node.get("relevance_score").asDouble(0.5) : 0.5;
                suggestions.add(new Suggestion(runId, null, type, contentNode.toString(), score));
            }
        }

        log.info("AI generated {} suggestions for run {}", suggestions.size(), runId);
        return suggestionRepository.saveAll(suggestions);
    }

    private List<Suggestion> generateWithRules(UUID runId) {
        log.info("Generating rule-based suggestions for run: {}", runId);
        var suggestions = new ArrayList<Suggestion>();

        var allArtifacts = artifactRepository.findByRunId(runId);
        for (var artifact : allArtifacts) {
            var avgRating = feedbackRepository.avgRatingByArtifactId(artifact.getId());
            if (avgRating != null && avgRating >= 4.0) {
                suggestions.add(new Suggestion(
                    runId, null, "ARTIFACT",
                    "{\"reason\":\"High-rated artifact type\",\"type\":\"" + artifact.getType() + "\",\"avgRating\":" + avgRating + "}",
                    avgRating / 5.0
                ));
            }
        }

        log.info("Generated {} suggestions for run {}", suggestions.size(), runId);
        return suggestionRepository.saveAll(suggestions);
    }
}
