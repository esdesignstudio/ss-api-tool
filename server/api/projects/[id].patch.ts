import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id')!
    const body = await readBody<{ name?: string, description?: string | null, default_auth?: unknown }>(event) || {}
    const db = useDb()
    const fields: string[] = []
    const values: unknown[] = []
    if (typeof body.name === 'string') { fields.push('name = ?'); values.push(body.name.trim()) }
    if (body.description !== undefined) { fields.push('description = ?'); values.push(body.description) }
    if (body.default_auth !== undefined) { fields.push('default_auth_json = ?'); values.push(JSON.stringify(body.default_auth)) }
    if (!fields.length) return { ok: true }
    fields.push('updated_at = ?'); values.push(Date.now())
    values.push(id)
    db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return { ok: true }
})
