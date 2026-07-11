package com.elcathon.offerengine.v1.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class AiRuntimeCatalogTest {
    @Test
    void pinnedSnapshotIsNotReinterpretedByALaterSpringProfile() {
        AiRuntimeCatalog originalCatalog = new AiRuntimeCatalog("ollama", "model-v1",
            new MockEnvironment().withProperty("spring.profiles.active", "original"));
        Map<String, Object> pinned = originalCatalog.resolve(Map.of("parameters", Map.of(
            "temperature", 0.4, "maxTokens", 1024, "timeoutSeconds", 45)));

        AiRuntimeCatalog changedCatalog = new AiRuntimeCatalog("different-provider", "model-v2",
            new MockEnvironment().withProperty("spring.profiles.active", "changed"));

        assertThat(changedCatalog.pinned(pinned)).isEqualTo(pinned);
        assertThat(changedCatalog.resolve(pinned)).satisfies(resolved -> {
            assertThat(resolved.get("provider")).isEqualTo("different-provider");
            assertThat(resolved.get("model")).isEqualTo("model-v2");
            assertThat(resolved.get("configurationHash")).isNotEqualTo(pinned.get("configurationHash"));
        });
    }

    @Test
    void pinnedSnapshotRejectsAnyPostPublicationMutation() {
        AiRuntimeCatalog catalog = new AiRuntimeCatalog("ollama", "model-v1", new MockEnvironment());
        Map<String, Object> pinned = catalog.resolve(null);
        Map<String, Object> tampered = new LinkedHashMap<>(pinned);
        tampered.put("model", "model-v2");

        assertThatThrownBy(() -> catalog.pinned(tampered))
            .isInstanceOfSatisfying(ApiProblemException.class,
                problem -> assertThat(problem.code()).isEqualTo("AI_RUNTIME_INTEGRITY_FAILED"));
    }

    @Test
    void testOverrideReplacesAndResetsProviderModelAsOneRuntimeSelection() {
        AiRuntimeCatalog catalog = new AiRuntimeCatalog("base-provider", "base-model",
            new MockEnvironment().withProperty("spring.profiles.active", "test"));

        catalog.overrideForTest("override-provider", "override-model");
        assertThat(catalog.resolve(null)).containsEntry("provider", "override-provider")
            .containsEntry("model", "override-model");

        catalog.resetTestOverride();
        assertThat(catalog.resolve(null)).containsEntry("provider", "base-provider")
            .containsEntry("model", "base-model");
    }

    @Test
    void rejectsRuntimeOverridesOutsideTestsAndNonIntegralOrNonFiniteParameters() {
        AiRuntimeCatalog catalog = new AiRuntimeCatalog("ollama", "model-v1", new MockEnvironment());

        assertThatThrownBy(() -> catalog.overrideForTest("other", "model-v2"))
            .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> catalog.resolve(Map.of("parameters", Map.of("maxTokens", 512.5))))
            .isInstanceOfSatisfying(ApiProblemException.class,
                problem -> assertThat(problem.code()).isEqualTo("AI_PARAMETER_INVALID"));
        assertThatThrownBy(() -> catalog.resolve(Map.of("parameters", Map.of("temperature", Double.NaN))))
            .isInstanceOfSatisfying(ApiProblemException.class,
                problem -> assertThat(problem.code()).isEqualTo("AI_PARAMETER_OUT_OF_RANGE"));
    }

    @Test
    void rejectsEveryUnsupportedSelectionAndPinnedSnapshotShape() {
        AiRuntimeCatalog catalog = new AiRuntimeCatalog("ollama", "model-v1", new MockEnvironment());
        assertProblem(() -> catalog.resolve(Map.of("baseUrl", "https://forbidden.test")),
            "AI_PARAMETER_INVALID");
        assertProblem(() -> catalog.resolve(Map.of("presetKey", "unknown")), "AI_RUNTIME_NOT_AVAILABLE");
        assertProblem(() -> catalog.pinned(null), "AI_RUNTIME_SNAPSHOT_INVALID");

        Map<String, Object> valid = catalog.resolve(null);
        for (Consumer<Map<String, Object>> mutation : java.util.List.<Consumer<Map<String, Object>>>of(
                value -> value.put("presetKey", "unknown"),
                value -> value.put("presetVersion", 2),
                value -> value.put("displayName", ""),
                value -> value.put("provider", ""),
                value -> value.put("model", ""),
                value -> value.put("adapterVersion", "unknown"),
                value -> value.put("unsupported", true))) {
            Map<String, Object> invalid = new LinkedHashMap<>(valid);
            mutation.accept(invalid);
            assertProblem(() -> catalog.pinned(invalid), "AI_RUNTIME_SNAPSHOT_INVALID");
        }

        Map<String, Object> incomplete = new LinkedHashMap<>(valid);
        incomplete.put("parameters", Map.of("temperature", 0.2, "maxTokens", 2048));
        assertProblem(() -> catalog.pinned(incomplete), "AI_RUNTIME_SNAPSHOT_INVALID");
    }

    @Test
    void validatesParameterNamesRangesAndStringNumbers() {
        AiRuntimeCatalog catalog = new AiRuntimeCatalog("ollama", "model-v1", new MockEnvironment());
        assertProblem(() -> catalog.resolve(Map.of("parameters", Map.of("seed", 1))), "AI_PARAMETER_INVALID");
        assertProblem(() -> catalog.resolve(Map.of("parameters", Map.of("maxTokens", 9_000))),
            "AI_PARAMETER_OUT_OF_RANGE");
        assertProblem(() -> catalog.resolve(Map.of("parameters", Map.of("timeoutSeconds", 0))),
            "AI_PARAMETER_OUT_OF_RANGE");
        assertProblem(() -> catalog.resolve(Map.of("parameters", Map.of("temperature", "not-a-number"))),
            "AI_PARAMETER_INVALID");
        assertThat(catalog.resolve(Map.of("parameters", Map.of("temperature", "0.5", "maxTokens", "1024",
            "timeoutSeconds", "30")))).extractingByKey("parameters").isEqualTo(Map.of(
                "temperature", 0.5, "maxTokens", 1024, "timeoutSeconds", 30));
        assertThatThrownBy(() -> new AiRuntimeCatalog("", "model", new MockEnvironment()))
            .isInstanceOf(IllegalArgumentException.class);
    }

    private void assertProblem(Runnable action, String code) {
        assertThatThrownBy(action::run).isInstanceOfSatisfying(ApiProblemException.class,
            problem -> assertThat(problem.code()).isEqualTo(code));
    }
}
