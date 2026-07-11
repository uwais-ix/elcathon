CREATE EXTENSION IF NOT EXISTS vector;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM og_generation_attempts WHERE status IN ('PENDING', 'RUNNING')) THEN
        RAISE EXCEPTION 'V5 retrieval migration requires generation attempts to be drained';
    END IF;
END;
$$;

ALTER TABLE og_source_versions
    ADD CONSTRAINT uq_og_source_versions_id_offer UNIQUE (id, offer_id);

CREATE TABLE og_source_chunks (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    source_version_id UUID NOT NULL,
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    chunk_hash CHAR(64) NOT NULL,
    embedding_model_key VARCHAR(200) NOT NULL,
    embedding vector(64) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (id, offer_id),
    UNIQUE (source_version_id, ordinal, embedding_model_key),
    CONSTRAINT fk_og_source_chunks_version_offer
        FOREIGN KEY (source_version_id, offer_id) REFERENCES og_source_versions(id, offer_id)
);

CREATE INDEX idx_og_source_chunks_version ON og_source_chunks(source_version_id, ordinal);
CREATE INDEX idx_og_source_chunks_offer ON og_source_chunks(offer_id, source_version_id);
CREATE INDEX idx_og_source_chunks_embedding
    ON og_source_chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE og_retrieval_snapshots (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    generation_policy_version_id UUID NOT NULL,
    query_hash CHAR(64) NOT NULL,
    input_hash CHAR(64) NOT NULL,
    snapshot_hash CHAR(64) NOT NULL,
    embedding_model_key VARCHAR(200) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (id, offer_id)
);

CREATE TABLE og_retrieval_snapshot_items (
    id UUID PRIMARY KEY,
    retrieval_snapshot_id UUID NOT NULL,
    offer_id UUID NOT NULL,
    source_chunk_id UUID NOT NULL,
    rank INTEGER NOT NULL CHECK (rank > 0),
    similarity DOUBLE PRECISION NOT NULL CHECK (similarity >= -1 AND similarity <= 1),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (retrieval_snapshot_id, rank),
    UNIQUE (retrieval_snapshot_id, source_chunk_id),
    CONSTRAINT fk_og_retrieval_items_snapshot_offer
        FOREIGN KEY (retrieval_snapshot_id, offer_id) REFERENCES og_retrieval_snapshots(id, offer_id),
    CONSTRAINT fk_og_retrieval_items_chunk_offer
        FOREIGN KEY (source_chunk_id, offer_id) REFERENCES og_source_chunks(id, offer_id)
);

ALTER TABLE og_generation_attempts
    ADD COLUMN retrieval_snapshot_id UUID,
    ADD CONSTRAINT fk_og_generation_attempt_snapshot_offer
        FOREIGN KEY (retrieval_snapshot_id, offer_id) REFERENCES og_retrieval_snapshots(id, offer_id);

CREATE OR REPLACE FUNCTION og_guard_generation_retrieval_snapshot() RETURNS trigger AS $$
DECLARE
    pinned_snapshot JSONB;
BEGIN
    IF TG_OP = 'INSERT' AND NEW.retrieval_snapshot_id IS NULL THEN
        RAISE EXCEPTION 'new generation attempts require a retrieval snapshot';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.retrieval_snapshot_id IS DISTINCT FROM OLD.retrieval_snapshot_id THEN
        RAISE EXCEPTION 'generation attempt retrieval snapshots are immutable';
    END IF;
    IF NEW.retrieval_snapshot_id IS NOT NULL THEN
        SELECT payload::jsonb INTO pinned_snapshot
        FROM og_retrieval_snapshots
        WHERE id = NEW.retrieval_snapshot_id AND offer_id = NEW.offer_id;
        IF (NEW.payload::jsonb ->> 'retrievalSnapshotId') IS DISTINCT FROM NEW.retrieval_snapshot_id::text
            OR (NEW.payload::jsonb -> 'retrievalSnapshot') IS DISTINCT FROM pinned_snapshot
            OR (NEW.payload::jsonb ->> 'generationPolicyVersionId')
                IS DISTINCT FROM (pinned_snapshot ->> 'generationPolicyVersionId')
            OR (NEW.payload::jsonb ->> 'offerId') IS DISTINCT FROM NEW.offer_id::text THEN
            RAISE EXCEPTION 'generation attempt retrieval snapshot projection must match the immutable snapshot';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_generation_attempt_retrieval_snapshot
    BEFORE INSERT OR UPDATE ON og_generation_attempts
    FOR EACH ROW EXECUTE FUNCTION og_guard_generation_retrieval_snapshot();

CREATE INDEX idx_og_retrieval_offer ON og_retrieval_snapshots(offer_id, created_at);
CREATE INDEX idx_og_retrieval_items_snapshot
    ON og_retrieval_snapshot_items(retrieval_snapshot_id, rank);

CREATE TRIGGER trg_og_source_chunks_immutable BEFORE UPDATE OR DELETE ON og_source_chunks
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_retrieval_snapshots_immutable BEFORE UPDATE OR DELETE ON og_retrieval_snapshots
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_retrieval_items_immutable BEFORE UPDATE OR DELETE ON og_retrieval_snapshot_items
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
