import { useDb } from '../../../db/client'
import { buildPostmanCollection } from '../../../utils/postman'
import type { ApiRow, FolderRow, ProjectRow, ProjectVarRow } from '../../../utils/types'

export default defineEventHandler((event) => {
    const projectId = getRouterParam(event, 'id')!
    const db = useDb()
    const project = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(projectId)
    if (!project) throw createError({ statusCode: 404, statusMessage: '找不到專案' })

    const folders = db.prepare<[string], FolderRow>('SELECT * FROM folders WHERE project_id = ? ORDER BY sort').all(projectId)
    const apis = db.prepare<[string], ApiRow>('SELECT * FROM apis WHERE project_id = ? ORDER BY sort').all(projectId)
    const projectVars = db.prepare<[string], ProjectVarRow>('SELECT * FROM project_vars WHERE project_id = ?').all(projectId)

    const collection = buildPostmanCollection({
        project: {
            id: project.id,
            name: project.name,
            description: project.description,
            default_auth: project.default_auth_json ? JSON.parse(project.default_auth_json) : { type: 'none' }
        },
        folders: folders.map(f => ({
            id: f.id,
            parent_id: f.parent_id,
            name: f.name,
            auth: f.auth_json ? JSON.parse(f.auth_json) : { type: 'inherit' },
            sort: f.sort
        })),
        apis: apis.map(a => ({
            id: a.id,
            folder_id: a.folder_id,
            name: a.name,
            method: a.method,
            url: a.url,
            headers: JSON.parse(a.headers_json),
            query: JSON.parse(a.query_json),
            body_type: a.body_type,
            body: a.body_json ? JSON.parse(a.body_json) : null,
            auth: a.auth_json ? JSON.parse(a.auth_json) : { type: 'inherit' },
            sort: a.sort
        })),
        project_vars: projectVars.map(v => ({ key: v.key, value: v.value }))
    })
    setHeader(event, 'Content-Type', 'application/json')
    setHeader(event, 'Content-Disposition', `attachment; filename="${project.name.replace(/[^\w-]+/g, '_')}.postman_collection.json"`)
    return collection
})
