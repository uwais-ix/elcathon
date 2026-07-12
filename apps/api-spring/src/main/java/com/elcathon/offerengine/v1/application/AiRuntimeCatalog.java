package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.elcathon.offerengine.v1.common.Hashes;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public final class AiRuntimeCatalog {
    public static final String DEFAULT_KEY = "spring-profile-default";
    private static final int MIN_OUTPUT_TOKENS = 256;
    private static final int MAX_OUTPUT_TOKENS = 8192;
    private static final int MIN_TIMEOUT_SECONDS = 1;
    private static final int MAX_TIMEOUT_SECONDS = 600;

    private final String provider;
    private final String model;
    private final String profileLabel;
    private final boolean testOverrideAllowed;
    private volatile RuntimeOverride runtimeOverride;

    public AiRuntimeCatalog(@Value("${app.ai.live.provider:ollama}") String provider,
                            @Value("${app.ai.live.model:llama3.2}") String model,
                            Environment environment) {
        this.provider = requireValue(provider, "provider");
        this.model = requireValue(model, "model");
        String[] profiles = environment.getActiveProfiles();
        this.profileLabel = profiles.length == 0 ? "default" : String.join(",", profiles);
        this.testOverrideAllowed = java.util.Arrays.stream(profiles)
            .anyMatch(profile -> Set.of("test", "e2e").contains(profile));
    }

    public List<Map<String, Object>> options() {
        return List.of(option());
    }

    public Map<String, Object> resolve(Object requested) {
        Map<String, Object> request = requested instanceof Map<?, ?> map ? stringMap(map) : Map.of();
        Set<String> allowedSelection = Set.of("presetKey", "presetVersion", "displayName", "provider", "model",
            "parameters", "adapterVersion", "configurationHash");
        if (!allowedSelection.containsAll(request.keySet())) {
            throw invalid("AI_PARAMETER_INVALID", "The AI runtime selection contains an unsupported property.");
        }
        String presetKey = text(request.getOrDefault("presetKey", DEFAULT_KEY));
        if (!DEFAULT_KEY.equals(presetKey)) {
            throw invalid("AI_RUNTIME_NOT_AVAILABLE", "The selected AI runtime is not available.");
        }
        Map<String, Object> parameters = parameters(request.get("parameters"), true);
        RuntimeOverride runtime = currentRuntime();
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("presetKey", DEFAULT_KEY);
        snapshot.put("presetVersion", 1);
        snapshot.put("displayName", "Application default (" + profileLabel + ")");
        snapshot.put("provider", runtime.provider());
        snapshot.put("model", runtime.model());
        snapshot.put("parameters", parameters);
        snapshot.put("adapterVersion", "spring-profile-v1");
        snapshot.put("configurationHash", Hashes.canonicalHash(snapshot));
        return snapshot;
    }

    /**
     * Verifies and copies a runtime already pinned into an immutable published definition. This deliberately
     * does not consult the current Spring profile: a later profile/model change must not reinterpret history.
     */
    public Map<String, Object> pinned(Object value) {
        if (!(value instanceof Map<?, ?> raw)) {
            throw invalid("AI_RUNTIME_SNAPSHOT_INVALID", "The pinned AI runtime snapshot is missing.");
        }
        Map<String, Object> snapshot = stringMap(raw);
        Set<String> allowed = Set.of("presetKey", "presetVersion", "displayName", "provider", "model",
            "parameters", "adapterVersion", "configurationHash");
        if (!allowed.containsAll(snapshot.keySet()) || !DEFAULT_KEY.equals(text(snapshot.get("presetKey")))
                || integer(snapshot.get("presetVersion"), "presetVersion") != 1
                || blank(snapshot.get("displayName")) || blank(snapshot.get("provider"))
                || blank(snapshot.get("model")) || !"spring-profile-v1".equals(snapshot.get("adapterVersion"))) {
            throw invalid("AI_RUNTIME_SNAPSHOT_INVALID", "The pinned AI runtime snapshot is invalid.");
        }
        Map<String, Object> parameters = parameters(snapshot.get("parameters"), false);
        String expectedHash = text(snapshot.get("configurationHash"));
        Map<String, Object> hashInput = new LinkedHashMap<>(snapshot);
        hashInput.put("parameters", parameters);
        hashInput.remove("configurationHash");
        if (!expectedHash.equals(Hashes.canonicalHash(hashInput))) {
            throw invalid("AI_RUNTIME_INTEGRITY_FAILED", "The pinned AI runtime snapshot failed verification.");
        }
        hashInput.put("configurationHash", expectedHash);
        return hashInput;
    }

    private Map<String, Object> parameters(Object value, boolean defaultsAllowed) {
        Map<String, Object> requested = value instanceof Map<?, ?> map ? stringMap(map) : Map.of();
        if (!Set.of("temperature", "maxTokens", "timeoutSeconds").containsAll(requested.keySet())) {
            throw invalid("AI_PARAMETER_INVALID", "The AI runtime contains an unsupported parameter.");
        }
        Object temperatureValue = defaultsAllowed ? requested.getOrDefault("temperature", 0.2d)
            : requested.get("temperature");
        Object tokensValue = defaultsAllowed ? requested.getOrDefault("maxTokens", 2048)
            : requested.get("maxTokens");
        Object timeoutValue = defaultsAllowed ? requested.getOrDefault("timeoutSeconds", 120)
            : requested.get("timeoutSeconds");
        if (temperatureValue == null || tokensValue == null || timeoutValue == null) {
            throw invalid("AI_RUNTIME_SNAPSHOT_INVALID", "The pinned AI runtime parameters are incomplete.");
        }
        double temperature = decimal(temperatureValue, "temperature");
        int maximumTokens = integer(tokensValue, "maxTokens");
        int timeoutSeconds = integer(timeoutValue, "timeoutSeconds");
        if (!Double.isFinite(temperature) || temperature < 0 || temperature > 2) {
            throw invalid("AI_PARAMETER_OUT_OF_RANGE", "Temperature must be between 0 and 2.");
        }
        if (maximumTokens < MIN_OUTPUT_TOKENS || maximumTokens > MAX_OUTPUT_TOKENS) {
            throw invalid("AI_PARAMETER_OUT_OF_RANGE",
                "Maximum output tokens must be between 256 and 8192.");
        }
        if (timeoutSeconds < MIN_TIMEOUT_SECONDS || timeoutSeconds > MAX_TIMEOUT_SECONDS) {
            throw invalid("AI_PARAMETER_OUT_OF_RANGE", "Timeout must be between 1 and 600 seconds.");
        }
        return Map.of("temperature", temperature, "maxTokens", maximumTokens,
            "timeoutSeconds", timeoutSeconds);
    }

    private Map<String, Object> option() {
        RuntimeOverride runtime = currentRuntime();
        return Map.ofEntries(
            Map.entry("presetKey", DEFAULT_KEY),
            Map.entry("presetVersion", 1),
            Map.entry("displayName", "Application default (" + profileLabel + ")"),
            Map.entry("provider", runtime.provider()),
            Map.entry("model", runtime.model()),
            Map.entry("adapterVersion", "spring-profile-v1"),
            Map.entry("default", true),
            Map.entry("available", true),
            Map.entry("parameterDefinitions", List.of(
                parameter("temperature", "Creativity", "NUMBER", 0.2, 0, 2),
                parameter("maxTokens", "Maximum response length", "INTEGER", 2048,
                    MIN_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS),
                parameter("timeoutSeconds", "Timeout", "INTEGER", 120,
                    MIN_TIMEOUT_SECONDS, MAX_TIMEOUT_SECONDS)))
        );
    }

    private Map<String, Object> parameter(String key, String displayName, String valueType,
                                          Number defaultValue, Number minimum, Number maximum) {
        return Map.of("key", key, "displayName", displayName, "valueType", valueType, "required", false,
            "defaultValue", defaultValue, "minimum", minimum, "maximum", maximum);
    }

    public void overrideForTest(String provider, String model) {
        if (!testOverrideAllowed) {
            throw new IllegalStateException("AI runtime overrides are available only in test profiles");
        }
        runtimeOverride = new RuntimeOverride(requireValue(provider, "provider"), requireValue(model, "model"));
    }

    public void resetTestOverride() {
        if (testOverrideAllowed) {
            runtimeOverride = null;
        }
    }

    private RuntimeOverride currentRuntime() {
        RuntimeOverride current = runtimeOverride;
        return current == null ? new RuntimeOverride(provider, model) : current;
    }

    private ApiProblemException invalid(String code, String message) {
        return new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, code, message);
    }

    private static String requireValue(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("AI runtime " + name + " is required");
        }
        return value;
    }

    private static String text(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private static boolean blank(Object value) {
        return value == null || String.valueOf(value).isBlank();
    }

    private static double decimal(Object value, String field) {
        if (value instanceof Number number) {
            return number.doubleValue();
        }
        try {
            return Double.parseDouble(text(value));
        } catch (NumberFormatException exception) {
            throw new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, "AI_PARAMETER_INVALID",
                field + " must be numeric.");
        }
    }

    private static int integer(Object value, String field) {
        try {
            return new BigDecimal(text(value)).intValueExact();
        } catch (ArithmeticException | NumberFormatException exception) {
            throw new ApiProblemException(HttpStatus.UNPROCESSABLE_ENTITY, "AI_PARAMETER_INVALID",
                field + " must be an integer.");
        }
    }

    private static Map<String, Object> stringMap(Map<?, ?> value) {
        Map<String, Object> result = new LinkedHashMap<>();
        value.forEach((key, item) -> result.put(String.valueOf(key), item));
        return result;
    }

    private record RuntimeOverride(String provider, String model) {
    }
}
