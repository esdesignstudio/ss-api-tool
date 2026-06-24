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
    type?: 'text' | 'file'
    // _file 不會持久化；換 API 或 reload 就消失（Postman 行為相同）
    _file?: File | null
    _fileName?: string
}

export type PostResponseRule = {
    id: string
    source: 'body' | 'header' | 'cookie'
    path: string
    target: string
    scope: 'environment' | 'project'
    enabled: boolean
}

export type ApiDetail = {
    id: string
    project_id: string
    folder_id: string | null
    name: string
    method: string
    url: string
    headers: KeyValue[]
    query: KeyValue[]
    body_type: 'none' | 'raw' | 'json' | 'form-data' | 'x-www-form-urlencoded'
    body: string | KeyValue[] | null
    auth: AuthConfig
    post_response_rules: PostResponseRule[]
}

export type SendResponse = {
    status: number
    status_text: string
    headers: Record<string, string>
    body: string
    content_type: string
    duration_ms: number
    size_bytes: number
    applied_vars: Array<{ target: string, value: string, scope: string, ok: boolean, error?: string }>
    error: string | null
    final_url: string
}

export type TreeData = {
    project: {
        id: string
        name: string
        description: string | null
        default_auth: AuthConfig
    }
    folders: Array<{
        id: string
        parent_id: string | null
        name: string
        sort: number
        auth: AuthConfig
    }>
    apis: Array<{
        id: string
        folder_id: string | null
        name: string
        method: string
        url: string
        sort: number
        updated_at: number
    }>
    environments: Array<{
        id: string
        name: string
        is_active: boolean
        vars: Array<{ id: string, key: string, value: string, enabled: boolean, secret: boolean }>
    }>
    project_vars: Array<{ id: string, key: string, value: string, enabled: boolean, secret: boolean }>
}

export const METHOD_COLORS: Record<string, string> = {
    GET: 'text-emerald-600 dark:text-emerald-400',
    POST: 'text-amber-600 dark:text-amber-400',
    PUT: 'text-blue-600 dark:text-blue-400',
    PATCH: 'text-violet-600 dark:text-violet-400',
    DELETE: 'text-rose-600 dark:text-rose-400',
    HEAD: 'text-stone-500',
    OPTIONS: 'text-stone-500'
}
