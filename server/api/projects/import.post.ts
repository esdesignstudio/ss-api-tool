import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'
import { parsePostmanCollection } from '../../utils/postman'

export default defineEventHandler(async (event) => {
    const body = await readBody<{ json: unknown }>(event)
    if (!body?.json || typeof body.json !== 'object') {
        throw createError({ statusCode: 400, statusMessage: 'json 必填' })
    }

    // Postman 匯出有時是陣列包著；自動取第一筆
    const raw = Array.isArray(body.json) ? body.json[0] : body.json
    if (!raw || typeof raw !== 'object' || !('info' in raw)) {
        throw createError({ statusCode: 400, statusMessage: '不是合法的 Postman Collection JSON' })
    }

    const parsed = parsePostmanCollection(raw as Parameters<typeof parsePostmanCollection>[0])
    const db = useDb()
    const projectId = nanoid(12)
    const now = Date.now()

    const tx = db.transaction(() => {
        db.prepare(
            'INSERT INTO projects (id, name, description, default_auth_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(projectId, parsed.name, parsed.description, JSON.stringify(parsed.default_auth), now, now)

        const envId = nanoid(12)
        db.prepare(
            'INSERT INTO environments (id, project_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)'
        ).run(envId, projectId, 'Default', now, now)

        const insertVar = db.prepare(
            'INSERT INTO project_vars (id, project_id, key, value, enabled, secret) VALUES (?, ?, ?, ?, 1, 0)'
        )
        for (const v of parsed.vars) insertVar.run(nanoid(12), projectId, v.key, v.value)

        const insertFolder = db.prepare(
            'INSERT INTO folders (id, project_id, parent_id, name, sort, auth_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)'
        )
        for (const f of parsed.folders) insertFolder.run(f.id, projectId, f.parent_id, f.name, f.sort, now, now)

        const insertApi = db.prepare(
            `INSERT INTO apis
            (id, project_id, folder_id, name, method, url, headers_json, query_json, body_type, body_json, auth_json, post_response_rules_json, sort, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?)`
        )
        for (const a of parsed.apis) {
            insertApi.run(
                a.id,
                projectId,
                a.folder_id,
                a.name,
                a.method,
                a.url,
                JSON.stringify(a.headers),
                JSON.stringify(a.query),
                a.body_type,
                a.body === null ? null : JSON.stringify(a.body),
                a.auth ? JSON.stringify(a.auth) : null,
                a.sort,
                now,
                now
            )
        }
    })
    tx()

    return {
        id: projectId,
        name: parsed.name,
        description: parsed.description,
        updated_at: now,
        created_at: now,
        skipped_scripts: parsed.skipped_scripts
    }
})
