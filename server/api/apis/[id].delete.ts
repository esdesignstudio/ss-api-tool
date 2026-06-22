import { useDb } from '../../db/client'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    useDb().prepare('DELETE FROM apis WHERE id = ?').run(id)
    return { ok: true }
})
