package com.elcathon.offerengine.v1.application;

import com.elcathon.offerengine.v1.identity.Actor;
import java.util.UUID;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
public class StreamStudioWorker {
    private final StreamStudioService studio;

    public StreamStudioWorker(@Lazy StreamStudioService studio) {
        this.studio = studio;
    }

    @Async
    public void design(UUID proposalId, Actor actor, UUID correlationId) {
        if (!studio.markProposalRunning(proposalId)) {
            return;
        }
        try {
            studio.completeProposal(proposalId, actor, correlationId);
        } catch (RuntimeException persistenceFailure) {
            studio.failProposalAfterPersistenceError(proposalId, actor, correlationId);
        }
    }
}
