import { useDb } from '../../db/client'
import type { ApiRow } from '../../utils/types'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    const row = useDb().prepare<[string], ApiRow>('SELECT * FROM apis WHERE id = ?').get(id)
    if (!row) throw createError({ statusCode: 404, statusMessage: '找不到 API' })
    return {
        id: row.id,
        project_id: row.project_id,
        folder_id: row.folder_id,
        name: row.name,
        method: row.method,
        url: row.url,
        headers: JSON.parse(row.headers_json),
        query: JSON.parse(row.query_json),
        body_type: row.body_type,
        body: row.body_json ? JSON.parse(row.body_json) : null,
        auth: row.auth_json ? JSON.parse(row.auth_json) : { type: 'inherit' },
        post_response_rules: JSON.parse(row.post_response_rules_json)
    }
})
