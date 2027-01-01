CREATE TABLE published_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id TEXT NOT NULL REFERENCES drafts(id) ON DELETE RESTRICT,

    -- version 按表单独立编号，draft_version 记录发布时的草稿版本。
    version INTEGER NOT NULL CHECK (version > 0),
    draft_version INTEGER NOT NULL CHECK (draft_version > 0),

    -- 保留发布时的标题和配置，后续编辑草稿不会改变历史内容。
    title VARCHAR(100) NOT NULL CHECK (title ~ '[^[:space:]]'),
    config JSONB NOT NULL CHECK (jsonb_typeof(config) = 'object'),
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT published_versions_form_version_key UNIQUE (form_id, version),
    CONSTRAINT published_versions_form_draft_version_key UNIQUE (form_id, draft_version)
);
