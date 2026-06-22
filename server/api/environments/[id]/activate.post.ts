import { useDb } from '../../../db/client'
import type { EnvironmentRow } from '../../../utils/types'

export default defineEventHandler((event) => {
    const id = getRouterParam(event, 'id')!
    const db = useDb()
    const env = db.prepare<[string], EnvironmentRow>('SELECT * FROM environments WHERE id = ?').get(id)
    if (!env) throw createError({ statusCode: 404, statusMessage: '找不到環境' })
    const tx = db.transaction(() => {
        db.prepare('UPDATE environments SET is_active = 0 WHERE project_id = ?').run(env.project_id)
        db.prepare('UPDATE environments SET is_active = 1 WHERE id = ?').run(id)
    })
    tx()
    return { ok: true }
})
