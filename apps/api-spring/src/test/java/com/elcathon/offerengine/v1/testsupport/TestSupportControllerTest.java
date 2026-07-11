package com.elcathon.offerengine.v1.testsupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.elcathon.offerengine.v1.application.OfferWorkflowService;
import com.elcathon.offerengine.v1.common.TimeSource;
import com.elcathon.offerengine.v1.integration.LiveGenerationException;
import com.elcathon.offerengine.v1.integration.TestLiveGenerationClient;
import java.lang.reflect.Method;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.PostMapping;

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
        TestSupportController controller = new TestSupportController(workflow, mock(ExecutionControl.class),
            mock(TimeSource.class), mock(RetrievalInvariantProbe.class), liveClient);
        liveClient.invalidNext(2);

        controller.reset(Map.of());

        assertThat(liveClient.generate("valid after reset").content()).contains("valid after reset");
        verify(workflow).resetForE2e(null);
    }

    private TestSupportController controller(TestLiveGenerationClient liveClient) {
        return new TestSupportController(mock(OfferWorkflowService.class), mock(ExecutionControl.class),
            mock(TimeSource.class), mock(RetrievalInvariantProbe.class), liveClient);
    }
}
