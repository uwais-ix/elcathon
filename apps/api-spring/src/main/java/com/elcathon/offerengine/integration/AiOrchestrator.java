package com.elcathon.offerengine.integration;

import com.elcathon.offerengine.skill.AiSkillService;
import com.elcathon.offerengine.skill.FixtureSkillService;
import com.elcathon.offerengine.skill.SkillService;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class AiOrchestrator {

    private final Map<String, SkillService> providers = new LinkedHashMap<>();
    private final FixtureSkillService fixtureSkillService;

    public AiOrchestrator(Optional<AiSkillService> aiSkillService,
                          FixtureSkillService fixtureSkillService) {
        this.fixtureSkillService = fixtureSkillService;
        aiSkillService.ifPresent(s -> {
            providers.put("ollama", s);
            providers.put("openai", s);
        });
        providers.put("fixture", fixtureSkillService);
        log.info("AiOrchestrator initialized with providers: {}", providers.keySet());
    }

    public SkillService getProvider(String name) {
        return providers.getOrDefault(name, fixtureSkillService);
    }

    public <T> T withAi(String provider, Function<SkillService, T> fn, T fallback) {
        try {
            return fn.apply(getProvider(provider));
        } catch (Exception e) {
            log.warn("AI provider {} failed, falling back", provider, e);
            return fallback;
        }
    }

    public <T> T withAnyAi(Function<SkillService, T> fn, T fallback) {
        for (var entry : providers.entrySet()) {
            if ("fixture".equals(entry.getKey())) continue;
            try {
                return fn.apply(entry.getValue());
            } catch (Exception e) {
                log.warn("AI provider {} failed, trying next", entry.getKey(), e);
            }
        }
        return fn.apply(fixtureSkillService);
    }
}
