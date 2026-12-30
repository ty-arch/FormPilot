create table drafts (
    id text primary key check(trim(id) <> ''),
    title varchar(100) not null check(trim(title) <> ''),
    config jsonb not null check(jsonb_typeof(config) = 'object'),
    version integer not null default 1 check(version > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
