package com.elcathon.offerengine.v1.testsupport;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("e2e")
final class RetrievalInvariantProbe {
    private final DataSource dataSource;

    RetrievalInvariantProbe(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    Map<String, Boolean> verify(UUID attemptId) {
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            UUID offerId = offerId(connection, attemptId);
            boolean missingSnapshotRejected = rejects(connection, "require a retrieval snapshot", () -> {
                try (var statement = connection.prepareStatement(
                        "INSERT INTO og_generation_attempts (id, offer_id, mode, status, payload) "
                            + "VALUES (?, ?, 'REPLAY', 'PENDING', '{}')")) {
                    statement.setObject(1, UUID.randomUUID());
                    statement.setObject(2, offerId);
                    statement.executeUpdate();
                }
            });
            boolean snapshotMutationRejected = rejects(connection, "snapshots are immutable", () -> {
                try (var statement = connection.prepareStatement(
                        "UPDATE og_generation_attempts SET retrieval_snapshot_id=NULL WHERE id=?")) {
                    statement.setObject(1, attemptId);
                    statement.executeUpdate();
                }
            });
            boolean snapshotProjectionMutationRejected = rejects(connection,
                "projection must match the immutable snapshot", () -> {
                    try (var statement = connection.prepareStatement(
                            "UPDATE og_generation_attempts SET payload=jsonb_set(payload::jsonb, "
                                + "'{retrievalSnapshotId}', to_jsonb(?::text))::text WHERE id=?")) {
                        statement.setObject(1, UUID.randomUUID());
                        statement.setObject(2, attemptId);
                        statement.executeUpdate();
                    }
                });
            Map<String, Boolean> result = new LinkedHashMap<>();
            result.put("missingSnapshotRejected", missingSnapshotRejected);
            result.put("snapshotMutationRejected", snapshotMutationRejected);
            result.put("snapshotProjectionMutationRejected", snapshotProjectionMutationRejected);
            return result;
        } catch (SQLException exception) {
            throw new IllegalStateException("Cannot verify retrieval persistence invariants", exception);
        }
    }

    private UUID offerId(Connection connection, UUID attemptId) throws SQLException {
        try (var statement = connection.prepareStatement(
                "SELECT offer_id FROM og_generation_attempts WHERE id=?")) {
            statement.setObject(1, attemptId);
            try (var result = statement.executeQuery()) {
                if (!result.next()) {
                    throw new IllegalArgumentException("Unknown generation attempt: " + attemptId);
                }
                return result.getObject(1, UUID.class);
            }
        }
    }

    private boolean rejects(Connection connection, String expectedMessage, SqlAction action) throws SQLException {
        try {
            action.run();
            connection.rollback();
            return false;
        } catch (SQLException exception) {
            boolean expected = exception.getMessage() != null && exception.getMessage().contains(expectedMessage);
            connection.rollback();
            return expected;
        }
    }

    @FunctionalInterface
    private interface SqlAction {
        void run() throws SQLException;
    }
}
