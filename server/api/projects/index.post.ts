import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const body = await readBody<{ name?: string, description?: string | null }>(event) || {}
    const name = (body.name || '').trim()
    if (!name) throw createError({ statusCode: 400, statusMessage: '名稱不可空' })

    const db = useDb()
    const id = nanoid(12)
    const now = Date.now()
    db.prepare(
        'INSERT INTO projects (id, name, description, default_auth_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, name, body.description || null, JSON.stringify({ type: 'none' }), now, now)

    // 預設建一個 environment
    const envId = nanoid(12)
    db.prepare(
        'INSERT INTO environments (id, project_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)'
    ).run(envId, id, 'Default', now, now)

    return { id, name, description: body.description || null, updated_at: now, created_at: now }
})
