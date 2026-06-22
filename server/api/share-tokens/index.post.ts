import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const body = await readBody<{
        scope: 'project' | 'folder' | 'api'
        project_id: string
        target_id: string
        name?: string
    }>(event)
    if (!body?.scope || !body?.project_id || !body?.target_id) {
        throw createError({ statusCode: 400, statusMessage: 'scope / project_id / target_id 必填' })
    }
    const db = useDb()
    const id = nanoid(12)
    const token = nanoid(32)
    db.prepare(
        'INSERT INTO share_tokens (id, token, scope, project_id, target_id, name, created_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)'
    ).run(id, token, body.scope, body.project_id, body.target_id, body.name || null, Date.now())
    return { id, token, scope: body.scope, target_id: body.target_id, name: body.name || null }
})
