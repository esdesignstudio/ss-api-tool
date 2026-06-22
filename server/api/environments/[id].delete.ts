import { useDb } from '../../db/client'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    useDb().prepare('DELETE FROM environments WHERE id = ?').run(id)
    return { ok: true }
})
