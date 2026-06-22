export type AuthConfig =
    | { type: 'none' }
    | { type: 'inherit' }
    | { type: 'bearer', token: string }
    | { type: 'basic', username: string, password: string }
    | { type: 'apikey', key: string, value: string, in: 'header' | 'query' }

export type KeyValue = {
    key: string
    value: string
    enabled: boolean
    description?: string
}

export type BodyType = 'none' | 'raw' | 'json' | 'form-data' | 'x-www-form-urlencoded'

export type PostResponseRule = {
    id: string
    source: 'body' | 'header' | 'cookie'
    path: string
    target: string
    scope: 'environment' | 'project'
    enabled: boolean
}

export type ProjectRow = {
    id: string
    name: string
    description: string | null
    default_auth_json: string | null
    created_at: number
    updated_at: number
}

export type FolderRow = {
    id: string
    project_id: string
    parent_id: string | null
    name: string
    sort: number
    auth_json: string | null
    created_at: number
    updated_at: number
}

export type ApiRow = {
    id: string
    project_id: string
    folder_id: string | null
    name: string
    method: string
    url: string
    headers_json: string
    query_json: string
    body_type: string
    body_json: string | null
    auth_json: string | null
    post_response_rules_json: string
    sort: number
    created_at: number
    updated_at: number
}

export type EnvironmentRow = {
    id: string
    project_id: string
    name: string
    is_active: number
    created_at: number
    updated_at: number
}

export type EnvVarRow = {
    id: string
    environment_id: string
    key: string
    value: string
    enabled: number
    secret: number
}

export type ShareTokenRow = {
    id: string
    token: string
    scope: 'project' | 'folder' | 'api'
    project_id: string
    target_id: string
    name: string | null
    created_at: number
    revoked_at: number | null
}

export type ProjectVarRow = {
    id: string
    project_id: string
    key: string
    value: string
    enabled: number
    secret: number
}
