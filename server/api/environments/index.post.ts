import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const body = await readBody<{ project_id: string, name: string }>(event)
    if (!body?.project_id || !body?.name?.trim()) {
        throw createError({ statusCode: 400, statusMessage: 'project_id 與 name 必填' })
    }
    const db = useDb()
    const id = nanoid(12)
    const now = Date.now()
    db.prepare(
        'INSERT INTO environments (id, project_id, name, is_active, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)'
    ).run(id, body.project_id, body.name.trim(), now, now)
    return { id, name: body.name.trim(), is_active: false, vars: [] }
})
