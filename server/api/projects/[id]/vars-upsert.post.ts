import { nanoid } from 'nanoid'
import { useDb } from '../../../db/client'

type Item = { key: string, value: string }

export default defineEventHandler(async (event) => {
    const projectId = getRouterParam(event, 'id')!
    const body = await readBody<{ vars: Item[] }>(event)
    if (!Array.isArray(body?.vars)) throw createError({ statusCode: 400, statusMessage: 'vars 必填' })
    const db = useDb()
    const stmt = db.prepare(`
        INSERT INTO project_vars (id, project_id, key, value, enabled, secret)
        VALUES (?, ?, ?, ?, 1, 0)
        ON CONFLICT(project_id, key) DO UPDATE SET value = excluded.value
    `)
    const tx = db.transaction((items: Item[]) => {
        for (const v of items) {
            if (!v.key?.trim()) continue
            stmt.run(nanoid(12), projectId, v.key, v.value || '')
        }
    })
    tx(body.vars)
    return { ok: true }
})
