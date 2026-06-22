import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const body = await readBody<{
        project_id: string
        folder_id?: string | null
        name?: string
        method?: string
        url?: string
    }>(event)
    if (!body?.project_id) throw createError({ statusCode: 400, statusMessage: 'project_id 必填' })

    const db = useDb()
    const id = nanoid(12)
    const now = Date.now()
    const maxSort = db.prepare<[string, string | null], { m: number | null }>(
        'SELECT MAX(sort) as m FROM apis WHERE project_id = ? AND folder_id IS ?'
    ).get(body.project_id, body.folder_id || null)
    const sort = (maxSort?.m ?? -1) + 1

    db.prepare(
        `INSERT INTO apis
        (id, project_id, folder_id, name, method, url, headers_json, query_json, body_type, body_json, auth_json, post_response_rules_json, sort, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', 'none', NULL, NULL, '[]', ?, ?, ?)`
    ).run(id, body.project_id, body.folder_id || null, body.name?.trim() || 'New Request', body.method || 'GET', body.url || '', sort, now, now)

    return { id, folder_id: body.folder_id || null, name: body.name?.trim() || 'New Request', method: body.method || 'GET', url: body.url || '', sort, updated_at: now }
})
