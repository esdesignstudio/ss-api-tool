import { useDb } from '../../db/client'
import type { ProjectRow } from '../../utils/types'

export default defineEventHandler(() => {
    const db = useDb()
    const rows = db.prepare<[], ProjectRow>('SELECT * FROM projects ORDER BY updated_at DESC').all()
    return rows.map(r => ({
        id: r.id,
        name: r.name,
        description: r.description,
        updated_at: r.updated_at,
        created_at: r.created_at
    }))
})
