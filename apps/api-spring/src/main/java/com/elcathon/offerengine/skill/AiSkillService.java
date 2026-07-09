package com.elcathon.offerengine.skill;

import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.Gate;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.GateRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class AiSkillService implements SkillService {

    private final ObjectProvider<ChatModel> chatModelProvider;
    private final StreamRepository streamRepository;
    private final ArtifactRepository artifactRepository;
    private final GateRepository gateRepository;
    private final FixtureSkillService fixtureSkillService;
    private final ObjectMapper objectMapper;
    private final String activeProvider;
    private final boolean fallbackToFixture;

    public AiSkillService(ObjectProvider<ChatModel> chatModelProvider,
                          StreamRepository streamRepository,
                          ArtifactRepository artifactRepository,
                          GateRepository gateRepository,
                          FixtureSkillService fixtureSkillService,
                          ObjectMapper objectMapper,
                          @Value("${spring.ai.provider:fixture}") String activeProvider,
                          @Value("${spring.ai.fallback-to-fixture:true}") boolean fallbackToFixture) {
        this.chatModelProvider = chatModelProvider;
        this.streamRepository = streamRepository;
        this.artifactRepository = artifactRepository;
        this.gateRepository = gateRepository;
        this.fixtureSkillService = fixtureSkillService;
        this.objectMapper = objectMapper;
        this.activeProvider = activeProvider;
        this.fallbackToFixture = fallbackToFixture;
    }

    @Override
    public void generateArtifacts(StreamRun run) {
        var chatModel = chatModelProvider.getIfAvailable();
        if (chatModel == null || "fixture".equals(activeProvider)) {
            log.info("AI not available (provider={}), delegating to fixture", activeProvider);
            fixtureSkillService.generateArtifacts(run);
            return;
        }

        try {
            var streamOpt = streamRepository.findByKey(run.getStreamKey());
            if (streamOpt.isEmpty()) {
                log.warn("Stream not found for key {}, falling back to fixture", run.getStreamKey());
                fixtureSkillService.generateArtifacts(run);
                return;
            }

            var stream = streamOpt.get();
            var domainName = stream.getDomain() != null ? stream.getDomain().getName() : "unknown";

            var existingArtifacts = artifactRepository.findByRunId(run.getId());
            String artifactContext = existingArtifacts.isEmpty()
                ? "No previous artifacts"
                : existingArtifacts.size() + " existing artifacts found";

            String prompt = AiPromptTemplates.GENERATE_ARTIFACTS
                .replace("{streamName}", stream.getName())
                .replace("{domainName}", domainName)
                .replace("{artifactContext}", artifactContext)
                .replace("{feedbackContext}", "No feedback yet");

            log.info("Calling AI to generate artifacts for run {} using provider {}", run.getId(), activeProvider);
            ChatResponse aiResponse = chatModel.call(new Prompt(prompt));
            String response = aiResponse.getResult().getOutput().getText();

            var artifacts = parseArtifacts(response, run);
            artifactRepository.saveAll(artifacts);

            createDefaultGates(run);

            log.info("AI generated {} artifacts for run {} using provider {}",
                artifacts.size(), run.getId(), activeProvider);
        } catch (Exception e) {
            log.error("AI generation failed for run {}, falling back to fixture", run.getId(), e);
            if (fallbackToFixture) {
                fixtureSkillService.generateArtifacts(run);
            }
        }
    }

    @Override
    public String analyzeDocument(String content, String streamKey) {
        var chatModel = chatModelProvider.getIfAvailable();
        if (chatModel == null || "fixture".equals(activeProvider)) {
            log.info("AI not available for analysis, returning fixture analysis");
            return fixtureSkillService.analyzeDocument(content, streamKey);
        }

        try {
            var streamOpt = streamRepository.findByKey(streamKey);
            String streamName = streamOpt.map(Stream::getName).orElse(streamKey);
            String domainName = streamOpt.flatMap(s -> java.util.Optional.ofNullable(s.getDomain()))
                .map(d -> d.getName()).orElse("unknown");

            String prompt = AiPromptTemplates.ANALYZE_DOCUMENT
                .replace("{streamName}", streamName)
                .replace("{domainName}", domainName)
                .replace("{documentContent}", content);

            log.info("Calling AI to analyze document for stream {} using provider {}", streamKey, activeProvider);
            ChatResponse aiResponse = chatModel.call(new Prompt(prompt));
            return aiResponse.getResult().getOutput().getText();
        } catch (Exception e) {
            log.error("AI analysis failed for stream {}, falling back to fixture", streamKey, e);
            if (fallbackToFixture) {
                return fixtureSkillService.analyzeDocument(content, streamKey);
            }
            return "{\"error\": \"AI analysis failed and fallback is disabled\"}";
        }
    }

    private List<Artifact> parseArtifacts(String json, StreamRun run) throws Exception {
        var artifacts = new ArrayList<Artifact>();
        JsonNode root = objectMapper.readTree(json);
        JsonNode artifactNodes = root.get("artifacts");
        if (artifactNodes != null && artifactNodes.isArray()) {
            for (var node : artifactNodes) {
                String type = node.has("type") ? node.get("type").asText("requirement") : "requirement";
                String content = node.has("content") ? node.get("content").asText("{}") : "{}";
                String sourceTrace = node.has("source_trace")
                    ? node.get("source_trace").asText("ai/" + activeProvider + "/generated")
                    : "ai/" + activeProvider + "/generated";
                double confidence = node.has("confidence") ? node.get("confidence").asDouble(0.5) : 0.5;
                artifacts.add(new Artifact(type, content, sourceTrace, confidence, run));
            }
        }
        return artifacts;
    }

    private void createDefaultGates(StreamRun run) {
        var gates = List.of(
            new Gate("quality", "pending", run.getId()),
            new Gate("compliance", "pending", run.getId()),
            new Gate("approval", "pending", run.getId())
        );
        gateRepository.saveAll(gates);
    }
}
