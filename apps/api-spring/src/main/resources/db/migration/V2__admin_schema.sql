CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255),
    role VARCHAR(50) NOT NULL DEFAULT 'VIEWER',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE stream_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stream_id UUID REFERENCES streams(id),
    version INTEGER NOT NULL,
    config TEXT,
    changelog TEXT,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255),
    user_id UUID,
    details TEXT,
    ip_address VARCHAR(50)
);

CREATE TABLE feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id UUID REFERENCES stream_runs(id),
    artifact_id UUID REFERENCES artifacts(id),
    user_id UUID,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE suggestions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id UUID REFERENCES stream_runs(id),
    user_id UUID,
    type VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    relevance_score DOUBLE PRECISION DEFAULT 0.0,
    accepted BOOLEAN DEFAULT FALSE,
    dismissed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE training_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    skill_id VARCHAR(100) NOT NULL,
    version INTEGER DEFAULT 1,
    input_data TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    submitted_by UUID,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stream_versions_stream_id ON stream_versions(stream_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_feedback_run_id ON feedback(run_id);
CREATE INDEX idx_feedback_artifact_id ON feedback(artifact_id);
CREATE INDEX idx_suggestions_run_id ON suggestions(run_id);
CREATE INDEX idx_training_data_skill_id ON training_data(skill_id);

INSERT INTO users (id, username, email, role, status) VALUES (uuid_generate_v4(), 'admin', 'admin@elcathon.local', 'ADMIN', 'ACTIVE');
INSERT INTO users (id, username, email, role, status) VALUES (uuid_generate_v4(), 'streamadmin', 'streamadmin@elcathon.local', 'STREAM_ADMIN', 'ACTIVE');
INSERT INTO users (id, username, email, role, status) VALUES (uuid_generate_v4(), 'viewer', 'viewer@elcathon.local', 'VIEWER', 'ACTIVE');
