DROP ALL OBJECTS;

CREATE TABLE og_users (
  id UUID PRIMARY KEY, subject VARCHAR(200) UNIQUE NOT NULL, display_name VARCHAR(200) NOT NULL,
  email VARCHAR(320), active BOOLEAN NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_role_assignments (
  id UUID PRIMARY KEY, user_id UUID NOT NULL, role VARCHAR(30) NOT NULL, scope_type VARCHAR(30) NOT NULL,
  scope_id UUID, revoked_at TIMESTAMP WITH TIME ZONE, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_stream_versions (
  id UUID PRIMARY KEY, stream_key VARCHAR(100) NOT NULL, version_number INTEGER NOT NULL,
  predecessor_id UUID, status VARCHAR(20) NOT NULL, definition_hash CHAR(64),
  draft_revision BIGINT DEFAULT 0 NOT NULL, copied_from_version_id UUID,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(stream_key, version_number)
);
CREATE TABLE og_template_versions (
  id UUID PRIMARY KEY, stream_version_id UUID NOT NULL, template_key VARCHAR(100) NOT NULL,
  name VARCHAR(200) NOT NULL, purpose VARCHAR(20) NOT NULL, kind VARCHAR(10) NOT NULL,
  status VARCHAR(30) NOT NULL CHECK (status IN ('READY', 'NEEDS_ATTENTION')),
  object_key VARCHAR(700) NOT NULL, media_type VARCHAR(200) NOT NULL,
  size_bytes BIGINT NOT NULL, sha256 CHAR(64) NOT NULL, analysis_hash CHAR(64) NOT NULL,
  analyzer_version VARCHAR(100) NOT NULL, created_by UUID NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_stream_version_template_refs (
  id UUID PRIMARY KEY, stream_version_id UUID NOT NULL, template_version_id UUID NOT NULL,
  purpose VARCHAR(20) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(stream_version_id, template_version_id)
);
CREATE TABLE og_stream_configuration_proposals (
  id UUID PRIMARY KEY, stream_version_id UUID NOT NULL, base_draft_revision BIGINT NOT NULL,
  mode VARCHAR(10) NOT NULL, status VARCHAR(30) NOT NULL, runtime_hash CHAR(64) NOT NULL,
  input_hash CHAR(64) NOT NULL, output_hash CHAR(64), created_by UUID NOT NULL,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_stream_configuration_proposal_inputs (
  id UUID PRIMARY KEY, proposal_id UUID NOT NULL, template_version_id UUID NOT NULL,
  ordinal INTEGER NOT NULL, template_sha256 CHAR(64) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(proposal_id, ordinal), UNIQUE(proposal_id, template_version_id)
);
CREATE TABLE og_stream_configuration_decisions (
  id UUID PRIMARY KEY, proposal_id UUID UNIQUE NOT NULL, stream_version_id UUID NOT NULL,
  outcome VARCHAR(20) NOT NULL, expected_draft_revision BIGINT NOT NULL, resulting_draft_revision BIGINT,
  decided_by UUID NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_offers (
  id UUID PRIMARY KEY, stream_version_id UUID NOT NULL, state VARCHAR(40) NOT NULL, active_revision_id UUID,
  lock_version BIGINT NOT NULL, created_by UUID NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_source_versions (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, source_resource_id UUID NOT NULL, replaces_version_id UUID,
  version_number INTEGER NOT NULL, input_definition_key VARCHAR(100) NOT NULL, status VARCHAR(20) NOT NULL,
  object_key VARCHAR(700) NOT NULL, sha256 CHAR(64) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(id, offer_id)
);
CREATE TABLE og_source_chunks (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, source_version_id UUID NOT NULL, ordinal INTEGER NOT NULL,
  chunk_hash CHAR(64) NOT NULL, embedding_model_key VARCHAR(200) NOT NULL,
  embedding VARCHAR(1000000) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(id, offer_id), UNIQUE(source_version_id, ordinal, embedding_model_key),
  FOREIGN KEY(source_version_id, offer_id) REFERENCES og_source_versions(id, offer_id)
);
CREATE TABLE og_retrieval_snapshots (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, generation_policy_version_id UUID NOT NULL,
  query_hash CHAR(64) NOT NULL,
  input_hash CHAR(64) NOT NULL, snapshot_hash CHAR(64) NOT NULL, embedding_model_key VARCHAR(200) NOT NULL,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(id, offer_id)
);
CREATE TABLE og_retrieval_snapshot_items (
  id UUID PRIMARY KEY, retrieval_snapshot_id UUID NOT NULL, offer_id UUID NOT NULL, source_chunk_id UUID NOT NULL,
  rank INTEGER NOT NULL, similarity DOUBLE PRECISION NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(retrieval_snapshot_id, rank), UNIQUE(retrieval_snapshot_id, source_chunk_id),
  FOREIGN KEY(retrieval_snapshot_id, offer_id) REFERENCES og_retrieval_snapshots(id, offer_id),
  FOREIGN KEY(source_chunk_id, offer_id) REFERENCES og_source_chunks(id, offer_id)
);
CREATE TABLE og_generation_attempts (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, base_revision_id UUID, mode VARCHAR(10) NOT NULL,
  status VARCHAR(20) NOT NULL, resulting_revision_id UUID, retrieval_snapshot_id UUID,
  payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY(retrieval_snapshot_id, offer_id) REFERENCES og_retrieval_snapshots(id, offer_id)
);
CREATE TABLE og_revisions (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, parent_revision_id UUID, generation_attempt_id UUID,
  revision_number INTEGER NOT NULL, status VARCHAR(20) NOT NULL, created_by UUID NOT NULL, promoted_by UUID,
  content_hash CHAR(64) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_feedback (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, revision_id UUID NOT NULL, created_by UUID NOT NULL,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_revision_decisions (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, candidate_revision_id UUID NOT NULL, decided_by UUID NOT NULL,
  outcome VARCHAR(20) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_gate_attempts (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, revision_id UUID NOT NULL, status VARCHAR(20) NOT NULL,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_gate_results (
  id UUID PRIMARY KEY, gate_attempt_id UUID NOT NULL, offer_id UUID NOT NULL, severity VARCHAR(20) NOT NULL,
  outcome VARCHAR(20) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_gate_acknowledgements (
  id UUID PRIMARY KEY, gate_result_id UUID UNIQUE NOT NULL, offer_id UUID NOT NULL, acknowledged_by UUID NOT NULL,
  payload VARCHAR(1000000) NOT NULL, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_approval_decisions (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, revision_id UUID NOT NULL, gate_attempt_id UUID NOT NULL,
  decided_by UUID NOT NULL, outcome VARCHAR(20) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_export_attempts (
  id UUID PRIMARY KEY, offer_id UUID NOT NULL, revision_id UUID NOT NULL, approval_decision_id UUID NOT NULL,
  status VARCHAR(20) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_export_assets (
  id UUID PRIMARY KEY, export_attempt_id UUID NOT NULL, offer_id UUID NOT NULL, kind VARCHAR(40) NOT NULL,
  status VARCHAR(20) NOT NULL, object_key VARCHAR(700), sha256 CHAR(64), payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE og_command_receipts (
  id UUID PRIMARY KEY, actor_id UUID NOT NULL, idempotency_key VARCHAR(200) NOT NULL, operation VARCHAR(100) NOT NULL,
  request_hash CHAR(64) NOT NULL, response_status INTEGER NOT NULL, response_payload VARCHAR(1000000) NOT NULL,
  correlation_id UUID NOT NULL, payload VARCHAR(1000000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE(actor_id, idempotency_key)
);
CREATE TABLE og_audit_chain (
  singleton_id SMALLINT PRIMARY KEY, head_hash CHAR(64)
);
INSERT INTO og_audit_chain (singleton_id, head_hash) VALUES (1, NULL);
CREATE TABLE og_audit_events (
  id UUID PRIMARY KEY, sequence_number BIGINT GENERATED BY DEFAULT AS IDENTITY UNIQUE NOT NULL,
  offer_id UUID, actor_id UUID, action VARCHAR(100) NOT NULL, entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NOT NULL, correlation_id UUID NOT NULL, outcome VARCHAR(20) NOT NULL,
  previous_event_hash CHAR(64), event_hash CHAR(64) NOT NULL, payload VARCHAR(1000000) NOT NULL,
  occurred_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
