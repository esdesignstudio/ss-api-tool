import { useDb } from '../../db/client'
import type { ShareTokenRow } from '../../utils/types'

export default defineEventHandler((event) => {
    const projectId = getQuery(event).project_id as string
    if (!projectId) throw createError({ statusCode: 400, statusMessage: 'project_id 必填' })
    const rows = useDb().prepare<[string], ShareTokenRow>(
        'SELECT * FROM share_tokens WHERE project_id = ? ORDER BY created_at DESC'
    ).all(projectId)
    return rows
})
