package com.elcathon.offerengine.v1.persistence;

import com.elcathon.offerengine.v1.common.ApiProblemException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LedgerRepository {
    private static final Set<String> TABLES = Set.of(
        "og_users", "og_role_assignments", "og_stream_versions", "og_offers",
        "og_source_versions", "og_source_chunks", "og_retrieval_snapshots",
        "og_retrieval_snapshot_items", "og_generation_attempts", "og_revisions", "og_feedback",
        "og_revision_decisions", "og_gate_attempts", "og_gate_results",
        "og_gate_acknowledgements", "og_approval_decisions", "og_export_attempts",
        "og_export_assets", "og_command_receipts", "og_audit_events", "og_template_versions",
        "og_stream_version_template_refs", "og_stream_configuration_proposals",
        "og_stream_configuration_proposal_inputs", "og_stream_configuration_decisions");

    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public LedgerRepository(NamedParameterJdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    public Optional<Map<String, Object>> row(String sql, Map<String, ?> parameters) {
        List<Map<String, Object>> rows = rows(sql, parameters);
        return rows.stream().findFirst();
    }

    public Map<String, Object> requiredRow(String sql, Map<String, ?> parameters, String code, String detail) {
        return row(sql, parameters).orElseThrow(() -> new ApiProblemException(HttpStatus.NOT_FOUND, code, detail));
    }

    public List<Map<String, Object>> rows(String sql, Map<String, ?> parameters) {
        return jdbc.query(sql, jdbcParameters(parameters), (resultSet, index) -> {
            var metadata = resultSet.getMetaData();
            Map<String, Object> row = new LinkedHashMap<>();
            for (int column = 1; column <= metadata.getColumnCount(); column++) {
                row.put(metadata.getColumnLabel(column).toLowerCase(), resultSet.getObject(column));
            }
            return row;
        });
    }

    public Map<String, Object> payload(Map<String, Object> row) {
        Object raw = row.get("payload");
        if (raw == null) {
            return new LinkedHashMap<>();
        }
        try {
            return objectMapper.readValue(String.valueOf(raw), new TypeReference<LinkedHashMap<String, Object>>() { });
        } catch (Exception exception) {
            throw new IllegalStateException("Stored ledger payload is invalid", exception);
        }
    }

    public String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Payload cannot be serialized", exception);
        }
    }

    public Map<String, Object> parseJson(String value) {
        try {
            return objectMapper.readValue(value, new TypeReference<LinkedHashMap<String, Object>>() { });
        } catch (Exception exception) {
            throw new IllegalStateException("Stored JSON is invalid", exception);
        }
    }

    public void insert(String table, UUID id, Map<String, ?> columns, Map<String, Object> payload) {
        requireTable(table);
        MapSqlParameterSource parameters = new MapSqlParameterSource().addValue("id", id);
        List<String> names = new ArrayList<>();
        List<String> values = new ArrayList<>();
        names.add("id");
        values.add(":id");
        columns.forEach((name, value) -> {
            requireIdentifier(name);
            names.add(name);
            values.add(":" + name);
            parameters.addValue(name, jdbcValue(value));
        });
        names.add("payload");
        values.add(":payload");
        parameters.addValue("payload", json(payload));
        jdbc.update("INSERT INTO " + table + " (" + String.join(",", names) + ") VALUES ("
            + String.join(",", values) + ")", parameters);
    }

    public void update(String table, UUID id, Map<String, ?> columns, Map<String, Object> payload) {
        requireTable(table);
        MapSqlParameterSource parameters = new MapSqlParameterSource().addValue("id", id)
            .addValue("payload", json(payload));
        List<String> assignments = new ArrayList<>();
        columns.forEach((name, value) -> {
            requireIdentifier(name);
            assignments.add(name + "=:" + name);
            parameters.addValue(name, jdbcValue(value));
        });
        assignments.add("payload=:payload");
        int changed = jdbc.update("UPDATE " + table + " SET " + String.join(",", assignments)
            + " WHERE id=:id", parameters);
        if (changed != 1) {
            throw new IllegalStateException("Expected one ledger row to be updated in " + table);
        }
    }

    public int execute(String sql, Map<String, ?> parameters) {
        return jdbc.update(sql, jdbcParameters(parameters));
    }

    public void reset() {
        String product;
        try (var connection = jdbc.getJdbcTemplate().getDataSource().getConnection()) {
            product = connection.getMetaData().getDatabaseProductName();
        } catch (Exception exception) {
            throw new IllegalStateException("Cannot identify database for reset", exception);
        }
        String tables = String.join(",", List.of("og_audit_events", "og_command_receipts",
            "og_stream_configuration_decisions", "og_stream_configuration_proposal_inputs",
            "og_stream_configuration_proposals", "og_stream_version_template_refs", "og_template_versions",
            "og_export_assets",
            "og_export_attempts", "og_approval_decisions", "og_gate_acknowledgements", "og_gate_results",
            "og_gate_attempts", "og_revision_decisions", "og_feedback", "og_revisions",
            "og_generation_attempts", "og_retrieval_snapshot_items", "og_retrieval_snapshots",
            "og_source_chunks", "og_source_versions", "og_offers", "og_role_assignments", "og_users",
            "og_stream_versions"));
        if (product.toLowerCase().contains("postgres")) {
            jdbc.getJdbcTemplate().execute("TRUNCATE TABLE " + tables + " CASCADE");
            jdbc.getJdbcTemplate().execute("UPDATE og_audit_chain SET head_hash=NULL WHERE singleton_id=1");
            return;
        }
        jdbc.getJdbcTemplate().execute("SET REFERENTIAL_INTEGRITY FALSE");
        for (String table : tables.split(",")) {
            jdbc.getJdbcTemplate().execute("DELETE FROM " + table);
        }
        jdbc.getJdbcTemplate().execute("SET REFERENTIAL_INTEGRITY TRUE");
        jdbc.getJdbcTemplate().execute("UPDATE og_audit_chain SET head_hash=NULL WHERE singleton_id=1");
    }

    public long count(String table, String whereColumn, Object value) {
        requireTable(table);
        requireIdentifier(whereColumn);
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE " + whereColumn + "=:value",
            Map.of("value", value), Long.class);
        return count == null ? 0 : count;
    }

    public UUID uuid(Map<String, Object> row, String column) {
        Object value = row.get(column);
        return value instanceof UUID id ? id : UUID.fromString(String.valueOf(value));
    }

    public Instant instant(Map<String, Object> row, String column) {
        Object value = row.get(column);
        if (value instanceof java.sql.Timestamp timestamp) {
            return timestamp.toInstant();
        }
        if (value instanceof java.time.OffsetDateTime offsetDateTime) {
            return offsetDateTime.toInstant();
        }
        return Instant.parse(String.valueOf(value));
    }

    private void requireTable(String table) {
        if (!TABLES.contains(table)) {
            throw new IllegalArgumentException("Unknown ledger table: " + table);
        }
    }

    private void requireIdentifier(String identifier) {
        if (!identifier.matches("[a-z][a-z0-9_]*")) {
            throw new IllegalArgumentException("Invalid SQL identifier: " + identifier);
        }
    }

    private MapSqlParameterSource jdbcParameters(Map<String, ?> values) {
        MapSqlParameterSource parameters = new MapSqlParameterSource();
        values.forEach((name, value) -> parameters.addValue(name, jdbcValue(value)));
        return parameters;
    }

    private Object jdbcValue(Object value) {
        if (value instanceof Instant instant) {
            return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
        }
        return value;
    }
}
