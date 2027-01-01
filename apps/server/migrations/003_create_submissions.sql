CREATE TABLE submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    published_version_id UUID NOT NULL REFERENCES published_versions(id) ON DELETE RESTRICT,
    request_id UUID NOT NULL,
    answers JSONB NOT NULL CHECK (jsonb_typeof(answers) = 'object'),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (published_version_id, request_id)
);
