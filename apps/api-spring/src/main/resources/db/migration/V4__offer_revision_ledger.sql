-- Canonical offer-generation ledger. Legacy V1-V3 tables remain read-only migration history.
CREATE TABLE og_users (
    id UUID PRIMARY KEY,
    subject VARCHAR(200) NOT NULL UNIQUE,
    display_name VARCHAR(200) NOT NULL,
    email VARCHAR(320),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_role_assignments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES og_users(id),
    role VARCHAR(30) NOT NULL CHECK (role IN ('AUTHOR', 'REVIEWER', 'APPROVER', 'ADMIN')),
    scope_type VARCHAR(30) NOT NULL DEFAULT 'GLOBAL',
    scope_id UUID,
    revoked_at TIMESTAMP WITH TIME ZONE,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_og_active_role_assignment
    ON og_role_assignments(user_id, role, scope_type, COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'::uuid))
    WHERE revoked_at IS NULL;

CREATE TABLE og_stream_versions (
    id UUID PRIMARY KEY,
    stream_key VARCHAR(100) NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    predecessor_id UUID REFERENCES og_stream_versions(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'RETIRED')),
    definition_hash CHAR(64),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (stream_key, version_number)
);

CREATE TABLE og_offers (
    id UUID PRIMARY KEY,
    stream_version_id UUID NOT NULL REFERENCES og_stream_versions(id),
    state VARCHAR(40) NOT NULL,
    active_revision_id UUID,
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_source_versions (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    source_resource_id UUID NOT NULL,
    replaces_version_id UUID REFERENCES og_source_versions(id),
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    input_definition_key VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL,
    object_key VARCHAR(700) NOT NULL,
    sha256 CHAR(64) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (source_resource_id, version_number)
);

CREATE INDEX idx_og_sources_offer ON og_source_versions(offer_id, created_at);

CREATE TABLE og_generation_attempts (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    base_revision_id UUID,
    mode VARCHAR(10) NOT NULL CHECK (mode IN ('LIVE', 'REPLAY')),
    status VARCHAR(20) NOT NULL,
    resulting_revision_id UUID,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_revisions (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    parent_revision_id UUID REFERENCES og_revisions(id),
    generation_attempt_id UUID REFERENCES og_generation_attempts(id),
    revision_number INTEGER NOT NULL CHECK (revision_number > 0),
    status VARCHAR(20) NOT NULL,
    created_by UUID NOT NULL REFERENCES og_users(id),
    promoted_by UUID REFERENCES og_users(id),
    content_hash CHAR(64) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (offer_id, revision_number)
);

ALTER TABLE og_offers
    ADD CONSTRAINT fk_og_offer_active_revision FOREIGN KEY (active_revision_id) REFERENCES og_revisions(id);
ALTER TABLE og_generation_attempts
    ADD CONSTRAINT fk_og_attempt_base_revision FOREIGN KEY (base_revision_id) REFERENCES og_revisions(id);
ALTER TABLE og_generation_attempts
    ADD CONSTRAINT fk_og_attempt_result_revision FOREIGN KEY (resulting_revision_id) REFERENCES og_revisions(id);

CREATE TABLE og_feedback (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    revision_id UUID NOT NULL REFERENCES og_revisions(id),
    created_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_revision_decisions (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    candidate_revision_id UUID NOT NULL REFERENCES og_revisions(id),
    decided_by UUID NOT NULL REFERENCES og_users(id),
    outcome VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_gate_attempts (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    revision_id UUID NOT NULL REFERENCES og_revisions(id),
    status VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_gate_results (
    id UUID PRIMARY KEY,
    gate_attempt_id UUID NOT NULL REFERENCES og_gate_attempts(id),
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    severity VARCHAR(20) NOT NULL,
    outcome VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_gate_acknowledgements (
    id UUID PRIMARY KEY,
    gate_result_id UUID NOT NULL REFERENCES og_gate_results(id),
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    acknowledged_by UUID NOT NULL REFERENCES og_users(id),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (gate_result_id)
);

CREATE TABLE og_approval_decisions (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    revision_id UUID NOT NULL REFERENCES og_revisions(id),
    gate_attempt_id UUID NOT NULL REFERENCES og_gate_attempts(id),
    decided_by UUID NOT NULL REFERENCES og_users(id),
    outcome VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_export_attempts (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    revision_id UUID NOT NULL REFERENCES og_revisions(id),
    approval_decision_id UUID NOT NULL REFERENCES og_approval_decisions(id),
    status VARCHAR(20) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE og_export_assets (
    id UUID PRIMARY KEY,
    export_attempt_id UUID NOT NULL REFERENCES og_export_attempts(id),
    offer_id UUID NOT NULL REFERENCES og_offers(id),
    kind VARCHAR(40) NOT NULL,
    status VARCHAR(20) NOT NULL,
    object_key VARCHAR(700),
    sha256 CHAR(64),
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (export_attempt_id, kind)
);

CREATE TABLE og_command_receipts (
    id UUID PRIMARY KEY,
    actor_id UUID NOT NULL REFERENCES og_users(id),
    idempotency_key VARCHAR(200) NOT NULL,
    operation VARCHAR(100) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    response_status INTEGER NOT NULL,
    response_payload TEXT NOT NULL,
    correlation_id UUID NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (actor_id, idempotency_key)
);

CREATE TABLE og_audit_chain (
    singleton_id SMALLINT PRIMARY KEY CHECK (singleton_id = 1),
    head_hash CHAR(64)
);

INSERT INTO og_audit_chain (singleton_id, head_hash) VALUES (1, NULL);

CREATE TABLE og_audit_events (
    id UUID PRIMARY KEY,
    sequence_number BIGSERIAL NOT NULL UNIQUE,
    offer_id UUID,
    actor_id UUID,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    correlation_id UUID NOT NULL,
    outcome VARCHAR(20) NOT NULL,
    previous_event_hash CHAR(64),
    event_hash CHAR(64) NOT NULL,
    payload TEXT NOT NULL,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_og_audit_offer ON og_audit_events(offer_id, sequence_number);
CREATE INDEX idx_og_audit_entity ON og_audit_events(entity_type, entity_id, sequence_number);

CREATE OR REPLACE FUNCTION og_reject_immutable_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'immutable offer-ledger evidence cannot be changed';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_revisions_immutable BEFORE UPDATE OR DELETE ON og_revisions
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_feedback_immutable BEFORE UPDATE OR DELETE ON og_feedback
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_revision_decisions_immutable BEFORE UPDATE OR DELETE ON og_revision_decisions
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_gate_ack_immutable BEFORE UPDATE OR DELETE ON og_gate_acknowledgements
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_approvals_immutable BEFORE UPDATE OR DELETE ON og_approval_decisions
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_audit_immutable BEFORE UPDATE OR DELETE ON og_audit_events
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_gate_results_immutable BEFORE UPDATE OR DELETE ON og_gate_results
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();
CREATE TRIGGER trg_og_command_receipts_immutable BEFORE UPDATE OR DELETE ON og_command_receipts
    FOR EACH ROW EXECUTE FUNCTION og_reject_immutable_change();

CREATE OR REPLACE FUNCTION og_guard_terminal_attempt() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'offer-ledger attempts cannot be deleted';
    END IF;
    IF OLD.status IN ('SUCCEEDED', 'FAILED', 'CANCELLED', 'AVAILABLE') THEN
        RAISE EXCEPTION 'terminal offer-ledger evidence cannot be changed';
    END IF;
    IF OLD.status = 'PENDING' AND NEW.status NOT IN ('RUNNING', 'PROCESSING', 'FAILED', 'AVAILABLE') THEN
        RAISE EXCEPTION 'illegal attempt transition from PENDING to %', NEW.status;
    END IF;
    IF OLD.status IN ('RUNNING', 'PROCESSING') AND NEW.status NOT IN ('SUCCEEDED', 'FAILED', 'CANCELLED', 'AVAILABLE') THEN
        RAISE EXCEPTION 'illegal terminal transition from % to %', OLD.status, NEW.status;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_sources_terminal BEFORE UPDATE OR DELETE ON og_source_versions
    FOR EACH ROW EXECUTE FUNCTION og_guard_terminal_attempt();
CREATE TRIGGER trg_og_generation_terminal BEFORE UPDATE OR DELETE ON og_generation_attempts
    FOR EACH ROW EXECUTE FUNCTION og_guard_terminal_attempt();
CREATE TRIGGER trg_og_gate_attempt_terminal BEFORE UPDATE OR DELETE ON og_gate_attempts
    FOR EACH ROW EXECUTE FUNCTION og_guard_terminal_attempt();
CREATE TRIGGER trg_og_export_attempt_terminal BEFORE UPDATE OR DELETE ON og_export_attempts
    FOR EACH ROW EXECUTE FUNCTION og_guard_terminal_attempt();
CREATE TRIGGER trg_og_export_asset_terminal BEFORE UPDATE OR DELETE ON og_export_assets
    FOR EACH ROW EXECUTE FUNCTION og_guard_terminal_attempt();

CREATE OR REPLACE FUNCTION og_guard_published_stream() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'stream versions cannot be deleted';
    END IF;
    IF OLD.status = 'RETIRED' THEN
        RAISE EXCEPTION 'retired stream versions are immutable';
    END IF;
    IF OLD.status = 'PUBLISHED' THEN
        IF NEW.status = 'RETIRED'
           AND OLD.stream_key = NEW.stream_key
           AND OLD.version_number = NEW.version_number
           AND OLD.definition_hash = NEW.definition_hash
           AND (OLD.payload::jsonb - 'status' - 'retiredAt') =
               (NEW.payload::jsonb - 'status' - 'retiredAt') THEN
            RETURN NEW;
        END IF;
        RAISE EXCEPTION 'published stream definitions are immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_og_stream_version_immutable BEFORE UPDATE OR DELETE ON og_stream_versions
    FOR EACH ROW EXECUTE FUNCTION og_guard_published_stream();

-- Stable local identities used only through the local/e2e X-Test-Actor boundary.
INSERT INTO og_users (id, subject, display_name, email, payload) VALUES
('00000000-0000-0000-0000-000000000101', 'author.alex', 'Alex Author', 'author@elcathon.local', '{}'),
('00000000-0000-0000-0000-000000000102', 'reviewer.riley', 'Riley Reviewer', 'reviewer@elcathon.local', '{}'),
('00000000-0000-0000-0000-000000000103', 'approver.morgan', 'Morgan Approver', 'approver@elcathon.local', '{}'),
('00000000-0000-0000-0000-000000000104', 'admin.sam', 'Sam Admin', 'admin@elcathon.local', '{}'),
('00000000-0000-0000-0000-000000000105', 'multi.taylor', 'Taylor Multi-role', 'multi@elcathon.local', '{}');

INSERT INTO og_role_assignments (id, user_id, role, scope_type, payload) VALUES
('00000000-0000-0000-0001-000000000101', '00000000-0000-0000-0000-000000000101', 'AUTHOR', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000102', '00000000-0000-0000-0000-000000000102', 'REVIEWER', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000103', '00000000-0000-0000-0000-000000000103', 'APPROVER', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000104', '00000000-0000-0000-0000-000000000104', 'ADMIN', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000105', '00000000-0000-0000-0000-000000000105', 'AUTHOR', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000106', '00000000-0000-0000-0000-000000000105', 'APPROVER', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000107', '00000000-0000-0000-0000-000000000105', 'REVIEWER', 'GLOBAL', '{}'),
('00000000-0000-0000-0001-000000000108', '00000000-0000-0000-0000-000000000105', 'ADMIN', 'GLOBAL', '{}');

INSERT INTO og_stream_versions
    (id, stream_key, version_number, status, definition_hash, payload)
VALUES (
    '10000000-0000-0000-0000-000000000001',
    'light_maintenance_response',
    1,
    'PUBLISHED',
    '0d2a175cacee882b46b6ed82c9104cfab2f0f88a8a856e4e791a05d32a297ebb',
    '{"id":"10000000-0000-0000-0000-000000000001","streamKey":"light_maintenance_response","name":"Light maintenance response","description":"Governed maintenance offer","versionNumber":1,"predecessorId":null,"status":"PUBLISHED","definitionHash":"0d2a175cacee882b46b6ed82c9104cfab2f0f88a8a856e4e791a05d32a297ebb","generationPolicyVersionId":"10000000-0000-0000-0000-000000000011","replayPackageVersionId":"10000000-0000-0000-0000-000000000012","inputs":[{"key":"requirements","name":"Customer requirements","required":true,"acceptedMediaTypes":["text/plain","text/markdown","application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],"maxSizeBytes":26214400}],"deliverables":[{"key":"web_offer","kind":"WEB_OFFER","required":true,"templateVersionId":null},{"key":"offer_docx","kind":"DOCX","required":true,"templateVersionId":"10000000-0000-0000-0000-000000000013"},{"key":"pricing_xlsx","kind":"XLSX","required":true,"templateVersionId":"10000000-0000-0000-0000-000000000014"},{"key":"traceability_manifest","kind":"TRACEABILITY_MANIFEST","required":true,"templateVersionId":null}],"gates":[{"key":"source_grounding","name":"Source grounding","severity":"BLOCKING","ruleType":"NO_UNSUPPORTED_CONTENT","ruleConfig":{}},{"key":"review_acknowledgement","name":"Review acknowledgement","severity":"ADVISORY","ruleType":"REVIEW_REQUIRED","ruleConfig":{}}],"publishedAt":"2026-07-10T00:00:00Z","retiredAt":null}'
);
