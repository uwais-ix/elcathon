package com.elcathon.offerengine.skill;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class SkillServiceFactory {

    private final FixtureSkillService fixtureService;
    private final AiSkillService aiService;
    private final String provider;

    public SkillServiceFactory(FixtureSkillService fixtureService,
                               AiSkillService aiService,
                               @Value("${spring.ai.provider:fixture}") String provider) {
        this.fixtureService = fixtureService;
        this.aiService = aiService;
        this.provider = provider;
        log.info("SkillServiceFactory initialized with provider: {}", provider);
    }

    public SkillService getService() {
        return switch (provider) {
            case "ollama", "openai" -> {
                log.debug("Active skill provider: {}", provider);
                yield aiService;
            }
            default -> {
                log.debug("Active skill provider: fixture");
                yield fixtureService;
            }
        };
    }
}
