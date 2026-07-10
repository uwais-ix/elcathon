package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.identity.Actor;
import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
public class WorkflowWorker {
    private final OfferWorkflowService workflow;

    public WorkflowWorker(@Lazy OfferWorkflowService workflow) {
        this.workflow = workflow;
    }

    @Async
    public void processSource(UUID sourceId, byte[] bytes, String mediaType, Actor actor, UUID correlationId) {
        workflow.markSourceProcessing(sourceId);
        workflow.completeSourceProcessing(sourceId, bytes, mediaType, actor, correlationId);
    }

    @Async
    public void generate(UUID attemptId, Actor actor, UUID correlationId, String previousState,
                         UUID requestedReplayPackage, List<UUID> feedbackIds) {
        workflow.markGenerationRunning(attemptId);
        workflow.completeGeneration(attemptId, actor, correlationId, previousState, requestedReplayPackage,
            feedbackIds);
    }

    @Async
    public void evaluateGates(UUID attemptId, Actor actor, UUID correlationId) {
        workflow.markGateEvaluationRunning(attemptId);
        workflow.completeGateEvaluation(attemptId, actor, correlationId);
    }

    @Async
    public void export(UUID attemptId, Actor actor, UUID correlationId) {
        workflow.markExportRunning(attemptId);
        workflow.completeExport(attemptId, actor, correlationId);
    }
}
