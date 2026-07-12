package com.elcathon.offerengine.v1.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;

class RetrievalLedgerTest {
    @Test
    void deterministicEmbeddingIsNormalizedAndCaseInsensitive() {
        float[] first = RetrievalLedger.embed("Preventive maintenance response");
        float[] repeated = RetrievalLedger.embed("  PREVENTIVE maintenance response  ");

        assertThat(first).containsExactly(repeated);
        assertThat(first).hasSize(RetrievalLedger.DIMENSIONS);
        double norm = 0;
        for (float coordinate : first) {
            norm += coordinate * coordinate;
        }
        assertThat(Math.sqrt(norm)).isCloseTo(1.0, within(0.000_001));
    }

    @Test
    void emptyInputStillProducesAValidUnitVector() {
        float[] embedding = RetrievalLedger.embed("---");

        assertThat(embedding[0]).isEqualTo(1.0f);
        assertThat(embedding).containsOnly(0.0f, 1.0f);
    }

    @Test
    void historicalConfigurationResolutionDoesNotDependOnTheActiveEntry() {
        RetrievalLedger.RetrievalConfiguration active = new RetrievalLedger.RetrievalConfiguration(
            "HASHED_TOKEN_COSINE_V2", "COSINE", "EXACT_SOURCE_SCOPE", 20, "model-v2", 64);
        RetrievalLedger.RetrievalConfiguration historical = new RetrievalLedger.RetrievalConfiguration(
            "HASHED_TOKEN_COSINE_V1", "COSINE", "EXACT_SOURCE_SCOPE", 12, "model-v1", 64);

        RetrievalLedger.RetrievalConfiguration resolved = RetrievalLedger.supportedConfiguration(
            Map.of(active.algorithmKey(), active, historical.algorithmKey(), historical), historical.payload());

        assertThat(resolved).isEqualTo(historical);
        assertThat(resolved).isNotEqualTo(active);
    }

    private static org.assertj.core.data.Offset<Double> within(double value) {
        return org.assertj.core.data.Offset.offset(value);
    }
}
