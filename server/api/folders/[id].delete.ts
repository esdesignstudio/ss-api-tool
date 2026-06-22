import { useDb } from '../../db/client'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    useDb().prepare('DELETE FROM folders WHERE id = ?').run(id)
    return { ok: true }
})
