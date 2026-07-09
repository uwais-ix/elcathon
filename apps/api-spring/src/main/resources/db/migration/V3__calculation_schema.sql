CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE calculation_graphs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    stream_key VARCHAR(100),
    nodes_json TEXT,
    connections_json TEXT,
    version INTEGER DEFAULT 1,
    status VARCHAR(20) DEFAULT 'DRAFT',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE calculation_nodes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    graph_id UUID NOT NULL REFERENCES calculation_graphs(id),
    node_type VARCHAR(50) NOT NULL,
    label VARCHAR(255),
    pos_x DOUBLE PRECISION,
    pos_y DOUBLE PRECISION,
    config TEXT,
    input_mapping TEXT
);

CREATE INDEX idx_calculation_nodes_graph_id ON calculation_nodes(graph_id);

CREATE TABLE calculation_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id UUID NOT NULL REFERENCES stream_runs(id),
    graph_id UUID NOT NULL REFERENCES calculation_graphs(id),
    node_id UUID NOT NULL REFERENCES calculation_nodes(id),
    result_value TEXT,
    status VARCHAR(20) DEFAULT 'PENDING',
    duration DOUBLE PRECISION,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_calculation_results_run_id ON calculation_results(run_id);
CREATE INDEX idx_calculation_results_graph_id ON calculation_results(graph_id);
