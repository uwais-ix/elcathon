ALTER TABLE og_stream_versions
    ADD COLUMN draft_revision BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN copied_from_version_id UUID REFERENCES og_stream_versions(id);

CREATE TABLE og_template_versions (
    id UUID PRIMARY KEY,
    stream_version_id UUID NOT NULL REFERENCES og_stream_versions(id),
    template_key VARCHAR(100) NOT NULL,
    name VARCHAR(200) NOT NULL,
    purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('INPUT', 'OUTPUT', 'REFERENCE')),
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('DOCX', 'XLSX')),
    status VARCHAR(30) NOT NULL CHECK (status IN ('READY', 'NEEDS_ATTENTION')),
    object_key VARCHAR(700) NOT NULL,
    media_type VARCHAR(200) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
    sha256 CHAR(64) NOT NULL,
    analysis_hash CHAR(64) NOT NULL,
    analyzer_version VARCHAR(100) NOT NULL,
    created_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (stream_version_id, template_key, sha256)
);

CREATE INDEX idx_og_template_stream ON og_template_versions(stream_version_id, created_at);

CREATE TABLE og_stream_version_template_refs (
    id UUID PRIMARY KEY,
    stream_version_id UUID NOT NULL REFERENCES og_stream_versions(id),
    template_version_id UUID NOT NULL REFERENCES og_template_versions(id),
    purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('INPUT', 'OUTPUT', 'REFERENCE')),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (stream_version_id, template_version_id)
);

CREATE INDEX idx_og_stream_template_ref_template
    ON og_stream_version_template_refs(template_version_id, stream_version_id);

CREATE TABLE og_stream_configuration_proposals (
    id UUID PRIMARY KEY,
    stream_version_id UUID NOT NULL REFERENCES og_stream_versions(id),
    base_draft_revision BIGINT NOT NULL CHECK (base_draft_revision >= 0),
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('LIVE', 'REPLAY')),
    status VARCHAR(30) NOT NULL CHECK (status IN ('PENDING', 'RUNNING', 'READY_FOR_REVIEW', 'FAILED')),
    runtime_hash CHAR(64) NOT NULL,
    input_hash CHAR(64) NOT NULL,
    output_hash CHAR(64),
    created_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_og_stream_proposal_version
    ON og_stream_configuration_proposals(stream_version_id, created_at, id);

CREATE TABLE og_stream_configuration_proposal_inputs (
    id UUID PRIMARY KEY,
    proposal_id UUID NOT NULL REFERENCES og_stream_configuration_proposals(id),
    template_version_id UUID NOT NULL REFERENCES og_template_versions(id),
    ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
    template_sha256 CHAR(64) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (proposal_id, ordinal),
    UNIQUE (proposal_id, template_version_id)
);

CREATE TABLE og_stream_configuration_decisions (
    id UUID PRIMARY KEY,
    proposal_id UUID NOT NULL UNIQUE REFERENCES og_stream_configuration_proposals(id),
    stream_version_id UUID NOT NULL REFERENCES og_stream_versions(id),
    outcome VARCHAR(20) NOT NULL CHECK (outcome IN ('APPLIED', 'DISMISSED')),
    expected_draft_revision BIGINT NOT NULL CHECK (expected_draft_revision >= 0),
    resulting_draft_revision BIGINT,
    decided_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION og_reject_template_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'template versions are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_template_version_immutable
    BEFORE UPDATE OR DELETE ON og_template_versions
    FOR EACH ROW EXECUTE FUNCTION og_reject_template_change();

CREATE OR REPLACE FUNCTION og_guard_stream_template_ref() RETURNS trigger AS $$
DECLARE
    owning_status VARCHAR(20);
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        SELECT status INTO owning_status FROM og_stream_versions WHERE id = OLD.stream_version_id;
        IF owning_status <> 'DRAFT' THEN
            RAISE EXCEPTION 'published stream template references are immutable';
        END IF;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT status INTO owning_status FROM og_stream_versions WHERE id = NEW.stream_version_id;
        IF owning_status <> 'DRAFT' THEN
            RAISE EXCEPTION 'published stream template references are immutable';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_stream_template_ref_guard
    BEFORE INSERT OR UPDATE OR DELETE ON og_stream_version_template_refs
    FOR EACH ROW EXECUTE FUNCTION og_guard_stream_template_ref();

CREATE OR REPLACE FUNCTION og_guard_configuration_proposal() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'configuration proposals cannot be deleted';
    END IF;
    IF OLD.status IN ('READY_FOR_REVIEW', 'FAILED') THEN
        RAISE EXCEPTION 'terminal configuration proposals are immutable';
    END IF;
    IF NEW.stream_version_id IS DISTINCT FROM OLD.stream_version_id
            OR NEW.base_draft_revision IS DISTINCT FROM OLD.base_draft_revision
            OR NEW.mode IS DISTINCT FROM OLD.mode
            OR NEW.runtime_hash IS DISTINCT FROM OLD.runtime_hash
            OR NEW.input_hash IS DISTINCT FROM OLD.input_hash
            OR NEW.created_by IS DISTINCT FROM OLD.created_by
            OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'configuration proposal input identity is immutable';
    END IF;
    IF OLD.status = 'PENDING' AND NEW.status NOT IN ('RUNNING', 'FAILED') THEN
        RAISE EXCEPTION 'illegal configuration proposal transition';
    END IF;
    IF OLD.status = 'RUNNING' AND NEW.status NOT IN ('READY_FOR_REVIEW', 'FAILED') THEN
        RAISE EXCEPTION 'illegal configuration proposal completion';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_configuration_proposal_guard
    BEFORE UPDATE OR DELETE ON og_stream_configuration_proposals
    FOR EACH ROW EXECUTE FUNCTION og_guard_configuration_proposal();

CREATE TRIGGER trg_og_configuration_decision_immutable
    BEFORE UPDATE OR DELETE ON og_stream_configuration_decisions
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();

CREATE TRIGGER trg_og_configuration_proposal_input_immutable
    BEFORE UPDATE OR DELETE ON og_stream_configuration_proposal_inputs
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
