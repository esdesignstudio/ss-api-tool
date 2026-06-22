import type Database from 'better-sqlite3'

const MIGRATIONS: Array<{ id: number, sql: string }> = [
    {
        id: 1,
        sql: `
            CREATE TABLE IF NOT EXISTS projects (
                id           TEXT PRIMARY KEY,
                name         TEXT NOT NULL,
                description  TEXT,
                default_auth_json TEXT,
                created_at   INTEGER NOT NULL,
                updated_at   INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS folders (
                id           TEXT PRIMARY KEY,
                project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                parent_id    TEXT REFERENCES folders(id) ON DELETE CASCADE,
                name         TEXT NOT NULL,
                sort         INTEGER NOT NULL DEFAULT 0,
                auth_json    TEXT,
                created_at   INTEGER NOT NULL,
                updated_at   INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_folders_project ON folders(project_id, parent_id, sort);

            CREATE TABLE IF NOT EXISTS apis (
                id           TEXT PRIMARY KEY,
                project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                folder_id    TEXT REFERENCES folders(id) ON DELETE CASCADE,
                name         TEXT NOT NULL,
                method       TEXT NOT NULL,
                url          TEXT NOT NULL,
                headers_json TEXT NOT NULL DEFAULT '[]',
                query_json   TEXT NOT NULL DEFAULT '[]',
                body_type    TEXT NOT NULL DEFAULT 'none',
                body_json    TEXT,
                auth_json    TEXT,
                post_response_rules_json TEXT NOT NULL DEFAULT '[]',
                sort         INTEGER NOT NULL DEFAULT 0,
                created_at   INTEGER NOT NULL,
                updated_at   INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_apis_project ON apis(project_id, folder_id, sort);

            CREATE TABLE IF NOT EXISTS environments (
                id           TEXT PRIMARY KEY,
                project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                name         TEXT NOT NULL,
                is_active    INTEGER NOT NULL DEFAULT 0,
                created_at   INTEGER NOT NULL,
                updated_at   INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_env_project ON environments(project_id);

            CREATE TABLE IF NOT EXISTS env_vars (
                id              TEXT PRIMARY KEY,
                environment_id  TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
                key             TEXT NOT NULL,
                value           TEXT NOT NULL DEFAULT '',
                enabled         INTEGER NOT NULL DEFAULT 1,
                secret          INTEGER NOT NULL DEFAULT 0
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_env_vars_unique ON env_vars(environment_id, key);

            CREATE TABLE IF NOT EXISTS project_vars (
                id           TEXT PRIMARY KEY,
                project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                key          TEXT NOT NULL,
                value        TEXT NOT NULL DEFAULT '',
                enabled      INTEGER NOT NULL DEFAULT 1,
                secret       INTEGER NOT NULL DEFAULT 0
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_project_vars_unique ON project_vars(project_id, key);
        `
    },
    {
        id: 2,
        sql: `
            CREATE TABLE IF NOT EXISTS share_tokens (
                id           TEXT PRIMARY KEY,
                token        TEXT NOT NULL UNIQUE,
                scope        TEXT NOT NULL,           -- 'project' | 'folder' | 'api'
                project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                target_id    TEXT NOT NULL,
                name         TEXT,
                created_at   INTEGER NOT NULL,
                revoked_at   INTEGER
            );
            CREATE INDEX IF NOT EXISTS idx_share_tokens_project ON share_tokens(project_id);
            CREATE INDEX IF NOT EXISTS idx_share_tokens_token ON share_tokens(token);
        `
    }
]

export const migrate = (db: Database.Database) => {
    db.exec(`CREATE TABLE IF NOT EXISTS _migrations (id INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)`)
    const applied = new Set(
        db.prepare<[], { id: number }>('SELECT id FROM _migrations').all().map(r => r.id)
    )
    const insert = db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)')
    for (const m of MIGRATIONS) {
        if (applied.has(m.id)) continue
        db.exec('BEGIN')
        try {
            db.exec(m.sql)
            insert.run(m.id, Date.now())
            db.exec('COMMIT')
        } catch (e) {
            db.exec('ROLLBACK')
            throw e
        }
    }
}
