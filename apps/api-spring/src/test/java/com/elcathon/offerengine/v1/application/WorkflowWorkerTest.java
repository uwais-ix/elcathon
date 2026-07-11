package com.elcathon.offerengine.v1.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.elcathon.offerengine.v1.identity.Actor;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

class WorkflowWorkerTest {
    private static final Actor ACTOR = new Actor(UUID.randomUUID(), "worker.test", "Worker Test",
        Set.of("AUTHOR"));

    @Test
    void duplicateDeliveriesStopWhenThePersistedClaimIsAlreadyOwned() {
        OfferWorkflowService workflow = mock(OfferWorkflowService.class);
        WorkflowWorker worker = new WorkflowWorker(workflow);
        UUID id = UUID.randomUUID();
        UUID correlationId = UUID.randomUUID();
        byte[] bytes = {1};

        worker.processSource(id, bytes, "text/plain", ACTOR, correlationId);
        worker.generate(id, ACTOR, correlationId, "READY_TO_GENERATE", null, List.of());
        worker.evaluateGates(id, ACTOR, correlationId);
        worker.export(id, ACTOR, correlationId);

        verify(workflow, never()).completeSourceProcessing(any(), any(), any(), any(), any());
        verify(workflow, never()).completeGeneration(any(), any(), any(), any(), any(), any());
        verify(workflow, never()).completeGateEvaluation(any(), any(), any());
        verify(workflow, never()).completeExport(any(), any(), any());
    }

    @Test
    void claimedDeliveriesRunEachExternalWorkflowExactlyOnce() {
        OfferWorkflowService workflow = mock(OfferWorkflowService.class);
        WorkflowWorker worker = new WorkflowWorker(workflow);
        UUID id = UUID.randomUUID();
        UUID correlationId = UUID.randomUUID();
        byte[] bytes = {1};
        when(workflow.markSourceProcessing(id)).thenReturn(true);
        when(workflow.markGenerationRunning(id)).thenReturn(true);
        when(workflow.markGateEvaluationRunning(id)).thenReturn(true);
        when(workflow.markExportRunning(id)).thenReturn(true);

        worker.processSource(id, bytes, "text/plain", ACTOR, correlationId);
        worker.generate(id, ACTOR, correlationId, "READY_TO_GENERATE", null, List.of());
        worker.evaluateGates(id, ACTOR, correlationId);
        worker.export(id, ACTOR, correlationId);

        verify(workflow).completeSourceProcessing(id, bytes, "text/plain", ACTOR, correlationId);
        verify(workflow).completeGeneration(id, ACTOR, correlationId, "READY_TO_GENERATE", null, List.of());
        verify(workflow).completeGateEvaluation(id, ACTOR, correlationId);
        verify(workflow).completeExport(id, ACTOR, correlationId);
    }

    @Test
    void persistenceErrorsAreRoutedToFreshTerminalRecoveryTransactions() {
        OfferWorkflowService workflow = mock(OfferWorkflowService.class);
        WorkflowWorker worker = new WorkflowWorker(workflow);
        UUID id = UUID.randomUUID();
        UUID correlationId = UUID.randomUUID();
        byte[] bytes = {1};
        when(workflow.markSourceProcessing(id)).thenReturn(true);
        when(workflow.markGenerationRunning(id)).thenReturn(true);
        when(workflow.markGateEvaluationRunning(id)).thenReturn(true);
        when(workflow.markExportRunning(id)).thenReturn(true);
        DataIntegrityViolationException failure = new DataIntegrityViolationException("injected");
        doThrow(failure).when(workflow).completeSourceProcessing(id, bytes, "text/plain", ACTOR, correlationId);
        doThrow(failure).when(workflow).completeGeneration(id, ACTOR, correlationId,
            "READY_TO_GENERATE", null, List.of());
        doThrow(failure).when(workflow).completeGateEvaluation(id, ACTOR, correlationId);
        doThrow(failure).when(workflow).completeExport(id, ACTOR, correlationId);

        worker.processSource(id, bytes, "text/plain", ACTOR, correlationId);
        worker.generate(id, ACTOR, correlationId, "READY_TO_GENERATE", null, List.of());
        worker.evaluateGates(id, ACTOR, correlationId);
        worker.export(id, ACTOR, correlationId);

        verify(workflow).failSourceAfterPersistenceError(id, ACTOR, correlationId);
        verify(workflow).failGenerationAfterPersistenceError(id, ACTOR, correlationId, "READY_TO_GENERATE");
        verify(workflow).failGateAfterPersistenceError(id, ACTOR, correlationId);
        verify(workflow).failExportAfterPersistenceError(id, ACTOR, correlationId);

        for (String method : List.of("failSourceAfterPersistenceError", "failGenerationAfterPersistenceError",
                "failGateAfterPersistenceError", "failExportAfterPersistenceError")) {
            Transactional transaction = java.util.Arrays.stream(OfferWorkflowService.class.getMethods())
                .filter(candidate -> candidate.getName().equals(method))
                .findFirst().orElseThrow().getAnnotation(Transactional.class);
            assertThat(transaction.propagation()).isEqualTo(Propagation.REQUIRES_NEW);
        }
    }
}
