import { nanoid } from 'nanoid'
import { useDb } from '../../../db/client'

type Var = { id?: string, key: string, value: string, enabled: boolean, secret?: boolean }

export default defineEventHandler(async (event) => {
    const projectId = getRouterParam(event, 'id')!
    const body = await readBody<{ vars: Var[] }>(event)
    if (!Array.isArray(body?.vars)) throw createError({ statusCode: 400, statusMessage: 'vars 必填' })
    const db = useDb()
    const tx = db.transaction((vars: Var[]) => {
        db.prepare('DELETE FROM project_vars WHERE project_id = ?').run(projectId)
        const ins = db.prepare(
            'INSERT INTO project_vars (id, project_id, key, value, enabled, secret) VALUES (?, ?, ?, ?, ?, ?)'
        )
        for (const v of vars) {
            if (!v.key?.trim()) continue
            ins.run(v.id || nanoid(12), projectId, v.key, v.value || '', v.enabled ? 1 : 0, v.secret ? 1 : 0)
        }
    })
    tx(body.vars)
    return { ok: true }
})
