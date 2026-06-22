import { useDb } from '../../db/client'
import type { ProjectRow } from '../../utils/types'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    const db = useDb()
    const row = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    if (!row) throw createError({ statusCode: 404, statusMessage: '找不到專案' })
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        default_auth: row.default_auth_json ? JSON.parse(row.default_auth_json) : { type: 'none' },
        created_at: row.created_at,
        updated_at: row.updated_at
    }
})
