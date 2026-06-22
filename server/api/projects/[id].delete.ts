import { useDb } from '../../db/client'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    const db = useDb()
    db.prepare('DELETE FROM projects WHERE id = ?').run(id)
    return { ok: true }
})
