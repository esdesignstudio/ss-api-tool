import { useDb } from '../../db/client'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    useDb().prepare('UPDATE share_tokens SET revoked_at = ? WHERE id = ?').run(Date.now(), id)
    return { ok: true }
})
