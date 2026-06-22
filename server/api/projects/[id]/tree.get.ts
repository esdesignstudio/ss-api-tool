import { useDb } from '../../../db/client'
import type {
    ApiRow,
    EnvVarRow,
    EnvironmentRow,
    FolderRow,
    ProjectRow,
    ProjectVarRow
} from '../../../utils/types'

export default defineEventHandler((event) => {
    const projectId = getRouterParam(event, 'id')!
    const db = useDb()

    const project = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(projectId)
    if (!project) throw createError({ statusCode: 404, statusMessage: '找不到專案' })

    const folders = db.prepare<[string], FolderRow>(
        'SELECT * FROM folders WHERE project_id = ? ORDER BY sort'
    ).all(projectId)

    const apis = db.prepare<[string], ApiRow>(
        'SELECT id, project_id, folder_id, name, method, url, sort, updated_at FROM apis WHERE project_id = ? ORDER BY sort'
    ).all(projectId)

    const environments = db.prepare<[string], EnvironmentRow>(
        'SELECT * FROM environments WHERE project_id = ? ORDER BY created_at'
    ).all(projectId)

    const envVars = environments.length
        ? db.prepare<string[], EnvVarRow>(
            `SELECT * FROM env_vars WHERE environment_id IN (${environments.map(() => '?').join(',')})`
        ).all(...environments.map(e => e.id))
        : []

    const projectVars = db.prepare<[string], ProjectVarRow>(
        'SELECT * FROM project_vars WHERE project_id = ?'
    ).all(projectId)

    return {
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
            sort: f.sort,
            auth: f.auth_json ? JSON.parse(f.auth_json) : { type: 'inherit' }
        })),
        apis: apis.map(a => ({
            id: a.id,
            folder_id: a.folder_id,
            name: a.name,
            method: a.method,
            url: a.url,
            sort: a.sort,
            updated_at: a.updated_at
        })),
        environments: environments.map(e => ({
            id: e.id,
            name: e.name,
            is_active: !!e.is_active,
            vars: envVars
                .filter(v => v.environment_id === e.id)
                .map(v => ({ id: v.id, key: v.key, value: v.value, enabled: !!v.enabled, secret: !!v.secret }))
        })),
        project_vars: projectVars.map(v => ({
            id: v.id,
            key: v.key,
            value: v.value,
            enabled: !!v.enabled,
            secret: !!v.secret
        }))
    }
})
