import { useDb } from '../db/client'
import type { AuthConfig, EnvVarRow, EnvironmentRow, FolderRow, ProjectRow, ProjectVarRow } from './types'

export const loadVarsForProject = (projectId: string): Record<string, string> => {
    const db = useDb()
    const map: Record<string, string> = {}

    const projectVars = db.prepare<[string], ProjectVarRow>(
        'SELECT * FROM project_vars WHERE project_id = ? AND enabled = 1'
    ).all(projectId)
    for (const v of projectVars) map[v.key] = v.value

    const env = db.prepare<[string], EnvironmentRow>(
        'SELECT * FROM environments WHERE project_id = ? AND is_active = 1'
    ).get(projectId)
    if (env) {
        const envVars = db.prepare<[string], EnvVarRow>(
            'SELECT * FROM env_vars WHERE environment_id = ? AND enabled = 1'
        ).all(env.id)
        for (const v of envVars) map[v.key] = v.value
    }
    return map
}

const VAR_RE = /\{\{\s*([\w-]+)\s*\}\}/g

export const resolveStr = (s: string, vars: Record<string, string>): string => {
    if (!s) return s
    return s.replace(VAR_RE, (_, key: string) => (key in vars ? vars[key]! : `{{${key}}}`))
}

export const resolveAuth = (apiId: string, projectId: string): AuthConfig => {
    const db = useDb()
    const api = db.prepare<[string], { folder_id: string | null, auth_json: string | null }>(
        'SELECT folder_id, auth_json FROM apis WHERE id = ?'
    ).get(apiId)
    if (!api) return { type: 'none' }

    const apiAuth = api.auth_json ? JSON.parse(api.auth_json) as AuthConfig : { type: 'inherit' } as AuthConfig
    if (apiAuth.type !== 'inherit') return apiAuth

    let cur: string | null = api.folder_id
    const stmt = db.prepare<[string], FolderRow>('SELECT * FROM folders WHERE id = ?')
    while (cur) {
        const f = stmt.get(cur)
        if (!f) break
        const fAuth = f.auth_json ? JSON.parse(f.auth_json) as AuthConfig : { type: 'inherit' } as AuthConfig
        if (fAuth.type !== 'inherit') return fAuth
        cur = f.parent_id
    }

    const proj = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(projectId)
    if (proj?.default_auth_json) {
        const pAuth = JSON.parse(proj.default_auth_json) as AuthConfig
        if (pAuth.type !== 'inherit') return pAuth
    }
    return { type: 'none' }
}
