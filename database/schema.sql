PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS route_plans (
    stops_json TEXT NOT NULL,
    language TEXT NOT NULL CHECK (language IN ('zh', 'en')),
    selections INTEGER NOT NULL DEFAULT 1 CHECK (selections >= 1),
    last_selected_at TEXT NOT NULL,
    PRIMARY KEY (stops_json, language)
);

CREATE TABLE IF NOT EXISTS evidence_events (
    id INTEGER PRIMARY KEY,
    created_at TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('model','cache','policy','local','busy','unavailable')),
    action TEXT NOT NULL,
    fact_ids_json TEXT NOT NULL,
    source_ids_json TEXT NOT NULL,
    elapsed_ms INTEGER NOT NULL CHECK (elapsed_ms >= 0)
);
CREATE INDEX IF NOT EXISTS evidence_mode_idx ON evidence_events(mode);
