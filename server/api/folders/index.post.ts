import { nanoid } from 'nanoid'
import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const body = await readBody<{ project_id: string, parent_id?: string | null, name: string }>(event)
    if (!body?.project_id || !body?.name?.trim()) {
        throw createError({ statusCode: 400, statusMessage: 'project_id 與 name 必填' })
    }
    const db = useDb()
    const id = nanoid(12)
    const now = Date.now()
    const maxSort = db.prepare<[string, string | null], { m: number | null }>(
        'SELECT MAX(sort) as m FROM folders WHERE project_id = ? AND parent_id IS ?'
    ).get(body.project_id, body.parent_id || null)
    const sort = (maxSort?.m ?? -1) + 1
    db.prepare(
        'INSERT INTO folders (id, project_id, parent_id, name, sort, auth_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)'
    ).run(id, body.project_id, body.parent_id || null, body.name.trim(), sort, now, now)
    return { id, parent_id: body.parent_id || null, name: body.name.trim(), sort, auth: { type: 'inherit' } }
})
