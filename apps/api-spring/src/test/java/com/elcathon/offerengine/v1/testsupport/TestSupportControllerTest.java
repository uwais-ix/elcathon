package com.elcathon.offerengine.v1.testsupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.elcathon.offerengine.v1.application.AiRuntimeCatalog;
import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.integration.LiveGenerationException;
import com.elcathon.offerengine.v1.integration.TestLiveGenerationClient;
import java.lang.reflect.Method;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;

class TestSupportControllerTest {
    @Test
    void liveOutputFaultEndpointInvalidatesOnlyTheNextProviderResponse() throws Exception {
        TestLiveGenerationClient liveClient = new TestLiveGenerationClient();
        TestSupportController controller = controller(liveClient);

        controller.invalidLiveOutput(Map.of("times", 2));

        assertThatThrownBy(() -> liveClient.generate("invalid"))
            .isInstanceOf(LiveGenerationException.class);
        assertThatThrownBy(() -> liveClient.generate("still invalid"))
            .isInstanceOf(LiveGenerationException.class);
        assertThat(liveClient.generate("valid").content()).contains("valid");

        Method endpoint = TestSupportController.class.getMethod("invalidLiveOutput", Map.class);
        assertThat(endpoint.getAnnotation(PostMapping.class).value()).containsExactly("/live-output-faults");
    }

    @Test
    void resetClearsPendingLiveOutputFault() {
        TestLiveGenerationClient liveClient = new TestLiveGenerationClient();
        OfferWorkflowService workflow = mock(OfferWorkflowService.class);
        AiRuntimeCatalog runtimes = mock(AiRuntimeCatalog.class);
        TestSupportController controller = new TestSupportController(workflow, mock(ExecutionControl.class),
            mock(TimeSource.class), mock(RetrievalInvariantProbe.class), liveClient, runtimes);
        liveClient.invalidNext(2);

        controller.reset(Map.of());

        assertThat(liveClient.generate("valid after reset").content()).contains("valid after reset");
        verify(workflow).resetForE2e(null);
        verify(runtimes).resetTestOverride();
    }

    @Test
    void runtimeDefaultEndpointDelegatesOnlyToTheTestCatalog() throws Exception {
        AiRuntimeCatalog catalog = mock(AiRuntimeCatalog.class);
        when(catalog.options()).thenReturn(java.util.List.of(Map.of("provider", "test-provider",
            "model", "test-model")));
        TestSupportController controller = new TestSupportController(mock(OfferWorkflowService.class),
            mock(ExecutionControl.class), mock(TimeSource.class), mock(RetrievalInvariantProbe.class),
            new TestLiveGenerationClient(), catalog);

        assertThat(controller.overrideRuntimeDefault(Map.of("provider", "test-provider", "model", "test-model")))
            .containsEntry("provider", "test-provider").containsEntry("model", "test-model");
        verify(catalog).overrideForTest("test-provider", "test-model");
        Method endpoint = TestSupportController.class.getMethod("overrideRuntimeDefault", Map.class);
        assertThat(endpoint.getAnnotation(PutMapping.class).value()).containsExactly("/runtime-default");
    }

    private TestSupportController controller(TestLiveGenerationClient liveClient) {
        return new TestSupportController(mock(OfferWorkflowService.class), mock(ExecutionControl.class),
            mock(TimeSource.class), mock(RetrievalInvariantProbe.class), liveClient,
            mock(AiRuntimeCatalog.class));
    }

}
