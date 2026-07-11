package com.elcathon.offerengine.v1.integration;

import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile({"test", "e2e"})
public final class TestLiveGenerationClient implements LiveGenerationClient {
    private static final Pattern SOURCE_CHUNK_ID = Pattern.compile(
        "\\\"sourceChunkId\\\":\\\"([0-9a-fA-F-]{36})\\\"");
    private static final String UNOWNED_CHUNK_ID = "90000000-0000-0000-0000-000000000099";
    private final AtomicInteger invalidRemaining = new AtomicInteger();
    private final AtomicInteger invalidConfigurationRemaining = new AtomicInteger();
    private final AtomicReference<String> lastConfigurationPrompt = new AtomicReference<>();
    private final AtomicReference<OfferEvidenceMode> nextOfferEvidence =
        new AtomicReference<>(OfferEvidenceMode.NONE);
    private volatile ConfigurationBarrier configurationBarrier;

    @Override
    public LiveResult generate(String prompt) {
        return generate(prompt, Map.of());
    }

    @Override
    public LiveResult generate(String prompt, Map<String, Object> runtime) {
        String provider = runtime.get("provider") instanceof String value ? value : "test-live";
        String model = runtime.get("model") instanceof String value ? value : "test-model";
        if (invalidRemaining.getAndUpdate(current -> Math.max(0, current - 1)) > 0) {
            return new LiveResult(provider, model, " ", 12, 20);
        }
        if (prompt.startsWith("STREAM_CONFIGURATION_JSON")) {
            lastConfigurationPrompt.set(prompt);
            awaitConfigurationBarrier();
            if (invalidConfigurationRemaining.getAndUpdate(current -> Math.max(0, current - 1)) > 0) {
                return new LiveResult(provider, model,
                    "{\"schemaVersion\":2,\"groups\":{\"canonicalFields\":[{\"key\":\"bad_field\","
                        + "\"label\":\"Bad field\",\"type\":\"TEXT\",\"required\":true}],"
                        + "\"webView\":{\"key\":\"offer\",\"name\":\"Offer\",\"sections\":[]},"
                        + "\"generationRuntime\":{\"presetKey\":\"spring-profile-default\","
                        + "\"parameters\":{}}}},\"warnings\":[]}", 12, 20);
            }
            return new LiveResult(provider, model,
                "{\"schemaVersion\":2,\"groups\":{\"canonicalFields\":[{\"key\":\"executive_summary\","
                    + "\"label\":\"Executive summary\",\"dataType\":\"TEXT\",\"required\":true,"
                    + "\"sourcePolicy\":\"SOURCE_REQUIRED\","
                    + "\"description\":\"Generated from the configuration brief\"}],"
                    + "\"webView\":{\"key\":\"offer\",\"name\":\"Offer\",\"sections\":[{"
                    + "\"key\":\"summary\",\"title\":\"Executive summary\","
                    + "\"componentType\":\"RICH_TEXT\",\"fieldKeys\":[\"executive_summary\"],"
                    + "\"displayOrder\":0}]},\"generationRuntime\":{\"presetKey\":"
                    + "\"spring-profile-default\",\"parameters\":{}}},\"warnings\":[]}",
                12, 20);
        }
        if (prompt.startsWith("OFFER_FIELD_VALUES_JSON")) {
            OfferEvidenceMode evidenceMode = nextOfferEvidence.getAndSet(OfferEvidenceMode.NONE);
            int start = prompt.indexOf("Fields=") + "Fields=".length();
            int end = prompt.indexOf(';', start);
            StringBuilder fields = new StringBuilder();
            StringBuilder evidence = new StringBuilder();
            Matcher sourceChunk = SOURCE_CHUNK_ID.matcher(prompt);
            String evidenceChunkId = evidenceMode == OfferEvidenceMode.OWNED && sourceChunk.find()
                ? sourceChunk.group(1) : evidenceMode == OfferEvidenceMode.UNOWNED ? UNOWNED_CHUNK_ID : null;
            for (String definition : prompt.substring(start, end).split(",")) {
                String[] parts = definition.split(":");
                if (parts.length < 2) {
                    continue;
                }
                if (!fields.isEmpty()) {
                    fields.append(',');
                }
                fields.append('\"').append(parts[0]).append("\":").append(switch (parts[1]) {
                    case "NUMBER", "CURRENCY", "PERCENT" -> "42";
                    case "BOOLEAN" -> "true";
                    case "DATE" -> "\"2026-07-11\"";
                    case "LIST" -> "[\"Generated item\"]";
                    case "TABLE" -> "[{\"label\":\"Generated row\"}]";
                    default -> "\"Live generated " + parts[0] + "\"";
                });
                if (evidenceChunkId != null) {
                    if (!evidence.isEmpty()) {
                        evidence.append(',');
                    }
                    evidence.append('"').append(parts[0]).append("\":[\"")
                        .append(evidenceChunkId).append("\"]");
                }
            }
            String evidenceJson = evidence.isEmpty() ? "" : ",\"evidence\":{" + evidence + "}";
            return new LiveResult(provider, model, "{\"fields\":{" + fields + "}" + evidenceJson + "}",
                12, 20);
        }
        return new LiveResult(provider, model, "Live generated response for " + prompt, 12, 20);
    }

    public void invalidNext(int times) {
        if (times < 1) {
            throw new IllegalArgumentException("times must be positive");
        }
        invalidRemaining.set(times);
    }

    public void invalidConfigurationNext(int times) {
        if (times < 1) {
            throw new IllegalArgumentException("times must be positive");
        }
        invalidConfigurationRemaining.set(times);
    }

    public void groundedEvidenceNext() {
        nextOfferEvidence.set(OfferEvidenceMode.OWNED);
    }

    public void unownedEvidenceNext() {
        nextOfferEvidence.set(OfferEvidenceMode.UNOWNED);
    }

    public void reset() {
        releaseConfiguration();
        invalidRemaining.set(0);
        invalidConfigurationRemaining.set(0);
        lastConfigurationPrompt.set(null);
        nextOfferEvidence.set(OfferEvidenceMode.NONE);
    }

    public void blockConfiguration() {
        configurationBarrier = new ConfigurationBarrier(new CountDownLatch(1), new CountDownLatch(1));
    }

    public boolean awaitConfiguration(int timeoutSeconds) throws InterruptedException {
        ConfigurationBarrier barrier = configurationBarrier;
        return barrier != null && barrier.entered().await(timeoutSeconds, TimeUnit.SECONDS);
    }

    public void releaseConfiguration() {
        ConfigurationBarrier barrier = configurationBarrier;
        configurationBarrier = null;
        if (barrier != null) {
            barrier.release().countDown();
        }
    }

    public String lastConfigurationPrompt() {
        return lastConfigurationPrompt.get();
    }

    private void awaitConfigurationBarrier() {
        ConfigurationBarrier barrier = configurationBarrier;
        if (barrier == null) {
            return;
        }
        barrier.entered().countDown();
        try {
            if (!barrier.release().await(10, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Timed out waiting to release the test configuration barrier");
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for the test configuration barrier", exception);
        }
    }

    private record ConfigurationBarrier(CountDownLatch entered, CountDownLatch release) {
    }

    private enum OfferEvidenceMode {
        NONE,
        OWNED,
        UNOWNED
    }
}
