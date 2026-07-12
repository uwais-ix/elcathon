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
        if (workflow.markSourceProcessing(sourceId)) {
            try {
                workflow.completeSourceProcessing(sourceId, bytes, mediaType, actor, correlationId);
            } catch (RuntimeException persistenceFailure) {
                workflow.failSourceAfterPersistenceError(sourceId, actor, correlationId);
            }
        }
    }

    @Async
    public void generate(UUID attemptId, Actor actor, UUID correlationId, String previousState,
                         UUID requestedReplayPackage, List<UUID> feedbackIds) {
        if (workflow.markGenerationRunning(attemptId)) {
            try {
                workflow.completeGeneration(attemptId, actor, correlationId, previousState, requestedReplayPackage,
                    feedbackIds);
            } catch (RuntimeException persistenceFailure) {
                workflow.failGenerationAfterPersistenceError(attemptId, actor, correlationId, previousState);
            }
        }
    }

    @Async
    public void evaluateGates(UUID attemptId, Actor actor, UUID correlationId) {
        if (workflow.markGateEvaluationRunning(attemptId)) {
            try {
                workflow.completeGateEvaluation(attemptId, actor, correlationId);
            } catch (RuntimeException persistenceFailure) {
                workflow.failGateAfterPersistenceError(attemptId, actor, correlationId);
            }
        }
    }

    @Async
    public void export(UUID attemptId, Actor actor, UUID correlationId) {
        if (workflow.markExportRunning(attemptId)) {
            try {
                workflow.completeExport(attemptId, actor, correlationId);
            } catch (RuntimeException persistenceFailure) {
                workflow.failExportAfterPersistenceError(attemptId, actor, correlationId);
            }
        }
    }
}
