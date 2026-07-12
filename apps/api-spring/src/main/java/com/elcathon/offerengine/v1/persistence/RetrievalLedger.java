package com.elcathon.offerengine.v1.persistence;

import com.elcathon.offerengine.v1.common.Hashes;
import com.pgvector.PGvector;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RetrievalLedger {
    public static final int DIMENSIONS = 64;
    public static final String MODEL_KEY = "elcathon-hash-embedding-v1";
    private static final RetrievalConfiguration ACTIVE_CONFIGURATION = new RetrievalConfiguration(
        "HASHED_TOKEN_COSINE_V1", "COSINE", "EXACT_SOURCE_SCOPE", 12, MODEL_KEY, DIMENSIONS);
    private static final Map<String, RetrievalConfiguration> SUPPORTED_CONFIGURATIONS = Map.of(
        ACTIVE_CONFIGURATION.algorithmKey(), ACTIVE_CONFIGURATION);

    private final NamedParameterJdbcTemplate jdbc;
    private final LedgerRepository ledger;
    private final boolean postgres;

    public RetrievalLedger(NamedParameterJdbcTemplate jdbc, LedgerRepository ledger, DataSource dataSource) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        try (var connection = dataSource.getConnection()) {
            this.postgres = connection.getMetaData().getDatabaseProductName()
                .toLowerCase(Locale.ROOT).contains("postgres");
        } catch (Exception exception) {
            throw new IllegalStateException("Cannot identify the retrieval database", exception);
        }
    }

    public void storeSourceChunks(UUID offerId, UUID sourceVersionId, String sourceSha256,
                                  List<ChunkInput> chunks, Instant createdAt) {
        String sql = "INSERT INTO og_source_chunks (id, offer_id, source_version_id, ordinal, chunk_hash, "
            + "embedding_model_key, embedding, payload, created_at) VALUES (:id, :offerId, :sourceVersionId, "
            + ":ordinal, :chunkHash, :modelKey, :embedding, :payload, :createdAt)";
        for (ChunkInput chunk : chunks) {
            float[] embedding = embed(chunk.text());
            Map<String, Object> payload = map("id", chunk.id().toString(), "offerId", offerId.toString(),
                "sourceVersionId", sourceVersionId.toString(), "sourceSha256", sourceSha256,
                "ordinal", chunk.ordinal(), "text", chunk.text(), "locator", chunk.locator(),
                "chunkHash", chunk.chunkHash(), "embeddingModelKey", MODEL_KEY);
            MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("id", chunk.id()).addValue("offerId", offerId)
                .addValue("sourceVersionId", sourceVersionId).addValue("ordinal", chunk.ordinal())
                .addValue("chunkHash", chunk.chunkHash()).addValue("modelKey", MODEL_KEY)
                .addValue("embedding", postgres ? new PGvector(embedding) : vectorLiteral(embedding))
                .addValue("payload", ledger.json(payload))
                .addValue("createdAt", OffsetDateTime.ofInstant(createdAt, ZoneOffset.UTC));
            jdbc.update(sql, parameters);
        }
    }

    public Snapshot createSnapshot(UUID offerId, UUID generationPolicyVersionId, List<UUID> sourceVersionIds,
                                   String query, Instant createdAt) {
        if (sourceVersionIds == null || sourceVersionIds.isEmpty()) {
            throw new IllegalArgumentException("Retrieval requires at least one source version");
        }
        List<UUID> eligibleSourceVersionIds = sourceVersionIds.stream().filter(Objects::nonNull)
            .distinct().sorted().toList();
        if (eligibleSourceVersionIds.isEmpty()
            || !sourceVersionScopeMatches(offerId, eligibleSourceVersionIds)) {
            throw new IllegalArgumentException("Retrieval source versions must belong to the offer");
        }
        float[] queryEmbedding = embed(query);
        List<RetrievedChunk> chunks = postgres
            ? postgresCandidates(eligibleSourceVersionIds, queryEmbedding)
            : inMemoryCandidates(eligibleSourceVersionIds, queryEmbedding);
        if (chunks.isEmpty()) {
            throw new IllegalStateException("No indexed source chunks are eligible for retrieval");
        }
        UUID snapshotId = UUID.randomUUID();
        String queryHash = Hashes.sha256(query);
        List<String> eligibleSourceVersionKeys = eligibleSourceVersionIds.stream().map(UUID::toString).toList();
        String inputHash = Hashes.canonicalHash(eligibleSourceVersionKeys);
        List<Map<String, Object>> items = new ArrayList<>();
        for (int index = 0; index < chunks.size(); index++) {
            RetrievedChunk chunk = chunks.get(index);
            UUID itemId = itemId(snapshotId, chunk.id());
            items.add(itemPayload(itemId, chunk, index + 1));
        }
        Map<String, Object> configuration = ACTIVE_CONFIGURATION.payload();
        String snapshotHash = snapshotHash(generationPolicyVersionId, eligibleSourceVersionKeys, queryHash,
            inputHash, configuration, items);
        Instant persistedCreatedAt = createdAt.truncatedTo(ChronoUnit.MICROS);
        Map<String, Object> payload = map("id", snapshotId.toString(), "offerId", offerId.toString(),
            "generationPolicyVersionId", generationPolicyVersionId.toString(), "queryHash", queryHash,
            "inputHash", inputHash, "snapshotHash", snapshotHash, "embeddingModelKey", MODEL_KEY,
            "sourceVersionIds", eligibleSourceVersionKeys, "configuration", configuration,
            "items", items, "createdAt", persistedCreatedAt.toString());
        OffsetDateTime storedCreatedAt = OffsetDateTime.ofInstant(persistedCreatedAt, ZoneOffset.UTC);
        ledger.insert("og_retrieval_snapshots", snapshotId, map("offer_id", offerId,
            "generation_policy_version_id", generationPolicyVersionId, "query_hash", queryHash,
            "input_hash", inputHash, "snapshot_hash", snapshotHash, "embedding_model_key", MODEL_KEY,
            "created_at", storedCreatedAt), payload);
        for (int index = 0; index < chunks.size(); index++) {
            RetrievedChunk chunk = chunks.get(index);
            int rank = index + 1;
            Map<String, Object> item = items.get(index);
            UUID itemId = UUID.fromString(String.valueOf(item.get("id")));
            ledger.insert("og_retrieval_snapshot_items", itemId, map("retrieval_snapshot_id", snapshotId,
                "offer_id", offerId, "source_chunk_id", chunk.id(), "rank", rank, "similarity", chunk.similarity(),
                "created_at", storedCreatedAt), item);
        }
        return new Snapshot(snapshotId, snapshotHash, payload, List.copyOf(chunks));
    }

    public List<RetrievedChunk> loadSnapshot(UUID snapshotId) {
        return readSnapshot(snapshotId, null, null).chunks();
    }

    public Snapshot loadSnapshotEvidence(UUID snapshotId) {
        return readSnapshot(snapshotId, null, null);
    }

    public Snapshot loadSnapshotEvidence(UUID snapshotId, UUID expectedOfferId,
                                         UUID expectedGenerationPolicyVersionId) {
        Objects.requireNonNull(expectedOfferId, "expectedOfferId");
        Objects.requireNonNull(expectedGenerationPolicyVersionId, "expectedGenerationPolicyVersionId");
        return readSnapshot(snapshotId, expectedOfferId, expectedGenerationPolicyVersionId);
    }

    private Snapshot readSnapshot(UUID snapshotId, UUID expectedOfferId,
                                  UUID expectedGenerationPolicyVersionId) {
        Map<String, Object> snapshotRow = ledger.requiredRow(
            "SELECT * FROM og_retrieval_snapshots WHERE id=:id", Map.of("id", snapshotId),
            "RETRIEVAL_SNAPSHOT_NOT_FOUND", "The pinned retrieval snapshot does not exist.");
        Map<String, Object> snapshot = ledger.payload(snapshotRow);
        requireIntegrity(snapshotId.equals(ledger.uuid(snapshotRow, "id")), "snapshot row identity");
        requireIntegrity(snapshotId.toString().equals(String.valueOf(snapshot.get("id"))),
            "snapshot payload identity");
        UUID offerId = ledger.uuid(snapshotRow, "offer_id");
        UUID generationPolicyVersionId = ledger.uuid(snapshotRow, "generation_policy_version_id");
        String queryHash = String.valueOf(snapshotRow.get("query_hash"));
        String inputHash = String.valueOf(snapshotRow.get("input_hash"));
        String storedSnapshotHash = String.valueOf(snapshotRow.get("snapshot_hash"));
        requireIntegrity(expectedOfferId == null || expectedOfferId.equals(offerId), "snapshot offer identity");
        requireIntegrity(expectedGenerationPolicyVersionId == null
            || expectedGenerationPolicyVersionId.equals(generationPolicyVersionId),
            "generation policy identity");
        requireIntegrity(offerId.toString().equals(String.valueOf(snapshot.get("offerId"))),
            "snapshot offer identity");
        requireIntegrity(generationPolicyVersionId.toString()
            .equals(String.valueOf(snapshot.get("generationPolicyVersionId"))), "generation policy identity");
        requireIntegrity(queryHash.equals(String.valueOf(snapshot.get("queryHash"))), "query hash");
        requireIntegrity(inputHash.equals(String.valueOf(snapshot.get("inputHash"))), "input hash");
        List<String> sourceVersionKeys = requiredStringList(snapshot.get("sourceVersionIds"), "source versions");
        List<UUID> sourceVersionIds = parseSourceVersionIds(sourceVersionKeys);
        List<String> canonicalSourceVersionKeys = sourceVersionIds.stream().distinct().sorted()
            .map(UUID::toString).toList();
        requireIntegrity(sourceVersionKeys.equals(canonicalSourceVersionKeys), "source version ordering");
        requireIntegrity(inputHash.equals(Hashes.canonicalHash(canonicalSourceVersionKeys)), "source input hash");
        requireIntegrity(sourceVersionScopeMatches(offerId, sourceVersionIds), "source offer scope");
        Map<String, Object> storedConfiguration = requiredMap(snapshot.get("configuration"), "configuration");
        RetrievalConfiguration supportedConfiguration = supportedConfiguration(
            SUPPORTED_CONFIGURATIONS, storedConfiguration);
        requireIntegrity(supportedConfiguration.embeddingModelKey()
            .equals(String.valueOf(snapshotRow.get("embedding_model_key")))
            && supportedConfiguration.embeddingModelKey()
                .equals(String.valueOf(snapshot.get("embeddingModelKey"))), "embedding model");
        requireIntegrity(Instant.parse(String.valueOf(snapshot.get("createdAt")))
            .equals(ledger.instant(snapshotRow, "created_at")), "snapshot timestamp");

        List<Map<String, Object>> itemRows = ledger.rows(
            "SELECT * FROM og_retrieval_snapshot_items WHERE retrieval_snapshot_id=:id ORDER BY rank, id",
            Map.of("id", snapshotId));
        requireIntegrity(!itemRows.isEmpty(), "snapshot items");
        List<Map<String, Object>> items = new ArrayList<>();
        List<RetrievedChunk> chunks = new ArrayList<>();
        for (Map<String, Object> itemRow : itemRows) {
            UUID itemId = ledger.uuid(itemRow, "id");
            UUID sourceChunkId = ledger.uuid(itemRow, "source_chunk_id");
            int rank = ((Number) itemRow.get("rank")).intValue();
            double similarity = ((Number) itemRow.get("similarity")).doubleValue();
            Map<String, Object> item = ledger.payload(itemRow);
            requireIntegrity(snapshotId.equals(ledger.uuid(itemRow, "retrieval_snapshot_id"))
                && offerId.equals(ledger.uuid(itemRow, "offer_id")), "snapshot item offer scope");
            Map<String, Object> sourceRow = ledger.requiredRow("SELECT * FROM og_source_chunks WHERE id=:id",
                Map.of("id", sourceChunkId), "SOURCE_CHUNK_NOT_FOUND",
                "A chunk pinned by the retrieval snapshot does not exist.");
            Map<String, Object> source = ledger.payload(sourceRow);
            RetrievedChunk chunk = retrievedChunk(source, similarity);
            requireIntegrity(sourceChunkId.equals(chunk.id()) && sourceChunkId.equals(ledger.uuid(sourceRow, "id")),
                "source chunk identity");
            requireIntegrity(offerId.equals(ledger.uuid(sourceRow, "offer_id"))
                && offerId.toString().equals(String.valueOf(source.get("offerId"))), "source chunk offer scope");
            requireIntegrity(sourceVersionIds.contains(chunk.sourceVersionId())
                && chunk.sourceVersionId().equals(ledger.uuid(sourceRow, "source_version_id")),
                "source version identity");
            requireIntegrity(supportedConfiguration.embeddingModelKey().equals(chunk.embeddingModelKey())
                && supportedConfiguration.embeddingModelKey()
                    .equals(String.valueOf(sourceRow.get("embedding_model_key"))), "source embedding model");
            requireIntegrity(chunk.chunkHash().equals(String.valueOf(sourceRow.get("chunk_hash")))
                && chunk.chunkHash().equals(Hashes.sha256(chunk.text())), "source chunk hash");
            Map<String, Object> expectedItem = itemPayload(itemId, chunk, rank);
            requireIntegrity(Hashes.canonicalHash(expectedItem).equals(Hashes.canonicalHash(item)),
                "snapshot item " + itemId);
            items.add(item);
            chunks.add(chunk);
        }
        requireIntegrity(Hashes.canonicalHash(items)
            .equals(Hashes.canonicalHash(snapshot.get("items"))), "snapshot item projection");
        String expectedSnapshotHash = snapshotHash(generationPolicyVersionId, canonicalSourceVersionKeys,
            queryHash, inputHash, storedConfiguration, items);
        requireIntegrity(expectedSnapshotHash.equals(storedSnapshotHash)
            && expectedSnapshotHash.equals(String.valueOf(snapshot.get("snapshotHash"))), "snapshot hash");
        return new Snapshot(snapshotId, storedSnapshotHash, Map.copyOf(snapshot), List.copyOf(chunks));
    }

    public Map<String, Object> diagnostics() {
        long chunks = count("og_source_chunks");
        long snapshots = count("og_retrieval_snapshots");
        long items = count("og_retrieval_snapshot_items");
        boolean vectorEnabled = postgres && Boolean.TRUE.equals(jdbc.getJdbcTemplate().queryForObject(
            "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector')", Boolean.class));
        return map("database", postgres ? "PostgreSQL" : "H2", "pgvectorEnabled", vectorEnabled,
            "sourceChunks", chunks, "retrievalSnapshots", snapshots, "retrievalItems", items,
            "embeddingModelKey", MODEL_KEY, "embeddingDimensions", DIMENSIONS);
    }

    static float[] embed(String value) {
        float[] embedding = new float[DIMENSIONS];
        String normalized = value.toLowerCase(Locale.ROOT).strip();
        String[] tokens = normalized.split("[^a-z0-9]+");
        for (String token : tokens) {
            if (token.isBlank()) {
                continue;
            }
            byte[] digest = digest(token);
            int index = Byte.toUnsignedInt(digest[0]) % DIMENSIONS;
            float sign = (digest[1] & 1) == 0 ? 1.0f : -1.0f;
            embedding[index] += sign;
        }
        double norm = 0;
        for (float coordinate : embedding) {
            norm += coordinate * coordinate;
        }
        if (norm == 0) {
            embedding[0] = 1.0f;
            return embedding;
        }
        float divisor = (float) Math.sqrt(norm);
        for (int index = 0; index < embedding.length; index++) {
            embedding[index] /= divisor;
        }
        return embedding;
    }

    private List<RetrievedChunk> postgresCandidates(List<UUID> sourceVersionIds, float[] queryEmbedding) {
        MapSqlParameterSource parameters = new MapSqlParameterSource()
            .addValue("sourceVersionIds", sourceVersionIds)
            .addValue("modelKey", ACTIVE_CONFIGURATION.embeddingModelKey())
            .addValue("embedding", new PGvector(queryEmbedding))
            .addValue("limit", ACTIVE_CONFIGURATION.maxResults());
        return jdbc.query("WITH eligible AS MATERIALIZED ("
                + "SELECT payload, embedding, ordinal, id FROM og_source_chunks "
                + "WHERE source_version_id IN (:sourceVersionIds) AND embedding_model_key=:modelKey) "
                + "SELECT payload, 1 - (embedding <=> :embedding) AS similarity FROM eligible "
                + "ORDER BY embedding <=> :embedding, ordinal, id LIMIT :limit", parameters,
            (resultSet, rowNumber) -> retrievedChunk(ledger.parseJson(resultSet.getString("payload")),
                resultSet.getDouble("similarity")));
    }

    private List<RetrievedChunk> inMemoryCandidates(List<UUID> sourceVersionIds, float[] queryEmbedding) {
        return ledger.rows("SELECT * FROM og_source_chunks WHERE source_version_id IN (:sourceVersionIds) "
                + "AND embedding_model_key=:modelKey", Map.of("sourceVersionIds", sourceVersionIds,
                    "modelKey", ACTIVE_CONFIGURATION.embeddingModelKey())).stream()
            .map(row -> retrievedChunk(ledger.payload(row), cosine(queryEmbedding,
                parseVector(String.valueOf(row.get("embedding"))))))
            .sorted(Comparator.comparingDouble(RetrievedChunk::similarity).reversed()
                .thenComparingInt(RetrievedChunk::ordinal).thenComparing(RetrievedChunk::id))
            .limit(ACTIVE_CONFIGURATION.maxResults()).toList();
    }

    private RetrievedChunk retrievedChunk(Map<String, Object> payload) {
        double similarity = payload.get("similarity") instanceof Number number ? number.doubleValue() : 0;
        return retrievedChunk(payload, similarity);
    }

    private RetrievedChunk retrievedChunk(Map<String, Object> payload, double similarity) {
        @SuppressWarnings("unchecked")
        Map<String, Object> locator = (Map<String, Object>) payload.get("locator");
        return new RetrievedChunk(UUID.fromString(String.valueOf(payload.get("id"))),
            UUID.fromString(String.valueOf(payload.get("sourceVersionId"))),
            String.valueOf(payload.get("sourceSha256")), ((Number) payload.get("ordinal")).intValue(),
            String.valueOf(payload.get("text")), Map.copyOf(locator), String.valueOf(payload.get("chunkHash")),
            String.valueOf(payload.get("embeddingModelKey")), Math.max(-1, Math.min(1, similarity)));
    }

    private Map<String, Object> itemPayload(UUID itemId, RetrievedChunk chunk, int rank) {
        return map("id", itemId.toString(), "sourceChunkId", chunk.id().toString(),
            "sourceVersionId", chunk.sourceVersionId().toString(), "sourceSha256", chunk.sourceSha256(),
            "ordinal", chunk.ordinal(), "rank", rank, "similarity", chunk.similarity(),
            "selectionReason", "COSINE_SIMILARITY", "text", chunk.text(), "excerpt", excerpt(chunk.text()),
            "locator", chunk.locator(), "chunkHash", chunk.chunkHash());
    }

    private static UUID itemId(UUID snapshotId, UUID sourceChunkId) {
        return UUID.nameUUIDFromBytes((snapshotId + ":" + sourceChunkId).getBytes(StandardCharsets.UTF_8));
    }

    private static String snapshotHash(UUID generationPolicyVersionId, List<String> sourceVersionIds,
                                       String queryHash, String inputHash,
                                       Map<String, Object> configuration, List<Map<String, Object>> items) {
        List<Map<String, Object>> evidenceItems = items.stream().map(item -> {
            Map<String, Object> evidence = new LinkedHashMap<>(item);
            evidence.remove("id");
            return evidence;
        }).toList();
        return Hashes.canonicalHash(map("generationPolicyVersionId", generationPolicyVersionId.toString(),
            "sourceVersionIds", sourceVersionIds, "queryHash", queryHash, "inputHash", inputHash,
            "configuration", configuration, "items", evidenceItems));
    }

    private boolean sourceVersionScopeMatches(UUID offerId, List<UUID> sourceVersionIds) {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM og_source_versions "
                + "WHERE offer_id=:offerId AND id IN (:sourceVersionIds)",
            Map.of("offerId", offerId, "sourceVersionIds", sourceVersionIds), Long.class);
        return count != null && count == sourceVersionIds.stream().distinct().count();
    }

    private static List<UUID> parseSourceVersionIds(List<String> values) {
        try {
            return values.stream().map(UUID::fromString).toList();
        } catch (IllegalArgumentException exception) {
            throw new RetrievalIntegrityException(
                "Retrieval snapshot integrity check failed: source version identity");
        }
    }

    private static List<String> requiredStringList(Object value, String field) {
        if (!(value instanceof List<?> entries) || entries.isEmpty()
            || entries.stream().anyMatch(entry -> !(entry instanceof String))) {
            throw new RetrievalIntegrityException("Retrieval snapshot integrity check failed: " + field);
        }
        return entries.stream().map(String.class::cast).toList();
    }

    static RetrievalConfiguration supportedConfiguration(Map<String, RetrievalConfiguration> supported,
                                                          Map<String, Object> stored) {
        RetrievalConfiguration configuration = supported.get(String.valueOf(stored.get("algorithmKey")));
        requireIntegrity(configuration != null
            && Hashes.canonicalHash(configuration.payload()).equals(Hashes.canonicalHash(stored)),
            "retrieval configuration");
        return configuration;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> requiredMap(Object value, String field) {
        if (value instanceof Map<?, ?> entries) {
            return (Map<String, Object>) entries;
        }
        throw new RetrievalIntegrityException("Retrieval snapshot integrity check failed: " + field);
    }

    private static void requireIntegrity(boolean valid, String field) {
        if (!valid) {
            throw new RetrievalIntegrityException("Retrieval snapshot integrity check failed: " + field);
        }
    }

    private long count(String table) {
        Long value = jdbc.getJdbcTemplate().queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
        return value == null ? 0 : value;
    }

    private static double cosine(float[] left, float[] right) {
        double result = 0;
        for (int index = 0; index < left.length; index++) {
            result += left[index] * right[index];
        }
        return Math.max(-1, Math.min(1, result));
    }

    private static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private static String vectorLiteral(float[] embedding) {
        StringBuilder value = new StringBuilder("[");
        for (int index = 0; index < embedding.length; index++) {
            if (index > 0) {
                value.append(',');
            }
            value.append(embedding[index]);
        }
        return value.append(']').toString();
    }

    private static float[] parseVector(String value) {
        String[] values = value.substring(1, value.length() - 1).split(",");
        float[] result = new float[values.length];
        for (int index = 0; index < values.length; index++) {
            result[index] = Float.parseFloat(values[index]);
        }
        return result;
    }

    private static String excerpt(String value) {
        return value.length() > 500 ? value.substring(0, 500) : value;
    }

    private static Map<String, Object> map(Object... entries) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int index = 0; index < entries.length; index += 2) {
            result.put(String.valueOf(entries[index]), entries[index + 1]);
        }
        return result;
    }

    public record ChunkInput(UUID id, int ordinal, String text, Map<String, Object> locator, String chunkHash) {
    }

    public record RetrievedChunk(UUID id, UUID sourceVersionId, String sourceSha256, int ordinal, String text,
                                 Map<String, Object> locator, String chunkHash, String embeddingModelKey,
                                 double similarity) {
    }

    public record Snapshot(UUID id, String snapshotHash, Map<String, Object> payload,
                           List<RetrievedChunk> chunks) {
    }

    record RetrievalConfiguration(String algorithmKey, String distanceMetric, String searchMode,
                                  int maxResults, String embeddingModelKey, int embeddingDimensions) {
        Map<String, Object> payload() {
            return map("algorithmKey", algorithmKey, "distanceMetric", distanceMetric,
                "searchMode", searchMode, "maxResults", maxResults, "embeddingModelKey", embeddingModelKey,
                "embeddingDimensions", embeddingDimensions);
        }
    }

    public static final class RetrievalIntegrityException extends IllegalStateException {
        public RetrievalIntegrityException(String message) {
            super(Objects.requireNonNull(message));
        }
    }
}
