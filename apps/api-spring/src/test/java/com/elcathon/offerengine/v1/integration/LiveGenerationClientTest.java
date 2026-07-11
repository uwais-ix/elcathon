package com.elcathon.offerengine.v1.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

class LiveGenerationClientTest {
    @Test
    void validatesEveryProviderOutputField() {
        assertInvalid(() -> new LiveGenerationClient.LiveResult(null, "model", "content", 1, 1));
        assertInvalid(() -> new LiveGenerationClient.LiveResult("provider", " ", "content", 1, 1));
        assertInvalid(() -> new LiveGenerationClient.LiveResult("provider", "model", "\t", 1, 1));
        assertInvalid(() -> new LiveGenerationClient.LiveResult("provider", "model", "content", -1, 1));
        assertInvalid(() -> new LiveGenerationClient.LiveResult("provider", "model", "content", 1, -1));
    }

    @Test
    void testClientFailsOnlyTheRequestedNextResponse() {
        TestLiveGenerationClient client = new TestLiveGenerationClient();

        client.invalidNext(1);
        assertThatThrownBy(() -> client.generate("first"))
            .isInstanceOfSatisfying(LiveGenerationException.class,
                exception -> {
                    assertThat(exception.code()).isEqualTo("LIVE_PROVIDER_INVALID_OUTPUT");
                    assertThat(exception.getMessage()).isEqualTo("Invalid live provider content.");
                });

        assertThat(client.generate("second").content()).contains("second");
    }

    @Test
    void resetClearsThePendingInvalidResponse() {
        TestLiveGenerationClient client = new TestLiveGenerationClient();

        client.invalidNext(1);
        client.reset();

        assertThat(client.generate("after reset").content()).contains("after reset");
    }

    private void assertInvalid(ThrowingCallable construction) {
        assertThatThrownBy(construction)
            .isInstanceOfSatisfying(LiveGenerationException.class, exception -> {
                assertThat(exception.code()).isEqualTo("LIVE_PROVIDER_INVALID_OUTPUT");
                assertThat(exception.getMessage()).isEqualTo("Invalid live provider content.");
            });
    }
}
