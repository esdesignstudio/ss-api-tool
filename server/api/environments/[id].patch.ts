import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id')!
    const body = await readBody<{ name?: string }>(event) || {}
    const db = useDb()
    if (typeof body.name === 'string') {
        db.prepare('UPDATE environments SET name = ?, updated_at = ? WHERE id = ?').run(body.name.trim(), Date.now(), id)
    }
    return { ok: true }
})
