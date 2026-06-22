import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id')!
    const body = await readBody<{ name?: string, auth?: unknown, parent_id?: string | null }>(event) || {}
    const db = useDb()
    const fields: string[] = []
    const values: unknown[] = []
    if (typeof body.name === 'string') { fields.push('name = ?'); values.push(body.name.trim()) }
    if (body.auth !== undefined) { fields.push('auth_json = ?'); values.push(body.auth ? JSON.stringify(body.auth) : null) }
    if (body.parent_id !== undefined) { fields.push('parent_id = ?'); values.push(body.parent_id) }
    if (!fields.length) return { ok: true }
    fields.push('updated_at = ?'); values.push(Date.now())
    values.push(id)
    db.prepare(`UPDATE folders SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return { ok: true }
})
