import { nanoid } from 'nanoid'
import type { AuthConfig, KeyValue } from './types'

type PostmanItem = {
    name?: string
    item?: PostmanItem[]
    request?: PostmanRequest
    event?: Array<{ listen: string, script?: { exec?: string[] } }>
}

type PostmanRequest = {
    method?: string
    header?: Array<{ key: string, value: string, disabled?: boolean, description?: string }>
    body?: {
        mode?: string
        raw?: string
        options?: { raw?: { language?: string } }
        formdata?: Array<{ key: string, value?: string, disabled?: boolean, type?: string }>
        urlencoded?: Array<{ key: string, value?: string, disabled?: boolean }>
    }
    url?: string | {
        raw?: string
        host?: string[]
        path?: string[]
        query?: Array<{ key: string, value?: string, disabled?: boolean, description?: string }>
    }
    auth?: {
        type?: string
        bearer?: Array<{ key: string, value: string }>
        basic?: Array<{ key: string, value: string }>
        apikey?: Array<{ key: string, value: string }>
    }
}

type PostmanCollection = {
    info?: { name?: string, description?: string }
    item?: PostmanItem[]
    variable?: Array<{ key: string, value?: string }>
    auth?: PostmanRequest['auth']
}

export type ParsedFolder = { id: string, parent_id: string | null, name: string, sort: number, auth_json: string | null }
export type ParsedApi = {
    id: string
    folder_id: string | null
    name: string
    method: string
    url: string
    headers: KeyValue[]
    query: KeyValue[]
    body_type: string
    body: string | KeyValue[] | null
    auth: AuthConfig | null
    sort: number
    scripts_skipped: boolean
}

const parseAuthBlock = (auth?: PostmanRequest['auth']): AuthConfig | null => {
    if (!auth?.type) return null
    const pick = (arr: Array<{ key: string, value: string }> | undefined, k: string) =>
        arr?.find(x => x.key === k)?.value || ''
    if (auth.type === 'bearer') return { type: 'bearer', token: pick(auth.bearer, 'token') }
    if (auth.type === 'basic') return {
        type: 'basic',
        username: pick(auth.basic, 'username'),
        password: pick(auth.basic, 'password')
    }
    if (auth.type === 'apikey') {
        const inAt = (pick(auth.apikey, 'in') || 'header') as 'header' | 'query'
        return {
            type: 'apikey',
            key: pick(auth.apikey, 'key'),
            value: pick(auth.apikey, 'value'),
            in: inAt
        }
    }
    if (auth.type === 'noauth') return { type: 'none' }
    return null
}

const urlToString = (u: PostmanRequest['url']): string => {
    if (!u) return ''
    if (typeof u === 'string') return u
    if (u.raw) return u.raw
    const host = (u.host || []).join('.')
    const path = (u.path || []).join('/')
    return `${host}${path ? '/' + path : ''}`
}

const urlToQuery = (u: PostmanRequest['url']): KeyValue[] => {
    if (!u || typeof u === 'string') return []
    return (u.query || []).map(q => ({
        key: q.key,
        value: q.value || '',
        enabled: !q.disabled,
        description: q.description
    }))
}

const bodyToInternal = (body: PostmanRequest['body']): { body_type: string, body: string | KeyValue[] | null } => {
    if (!body?.mode) return { body_type: 'none', body: null }
    if (body.mode === 'raw') {
        const isJson = body.options?.raw?.language === 'json'
        return { body_type: isJson ? 'json' : 'raw', body: body.raw || '' }
    }
    if (body.mode === 'urlencoded') {
        return {
            body_type: 'x-www-form-urlencoded',
            body: (body.urlencoded || []).map(x => ({ key: x.key, value: x.value || '', enabled: !x.disabled }))
        }
    }
    if (body.mode === 'formdata') {
        return {
            body_type: 'form-data',
            body: (body.formdata || []).map(x => ({ key: x.key, value: x.value || '', enabled: !x.disabled }))
        }
    }
    return { body_type: 'none', body: null }
}

export const parsePostmanCollection = (col: PostmanCollection): {
    name: string
    description: string | null
    default_auth: AuthConfig
    folders: ParsedFolder[]
    apis: ParsedApi[]
    vars: Array<{ key: string, value: string }>
    skipped_scripts: number
} => {
    const folders: ParsedFolder[] = []
    const apis: ParsedApi[] = []
    let skipped = 0

    let folderSort = 0
    let apiSort = 0
    const walk = (items: PostmanItem[] | undefined, parentId: string | null) => {
        if (!items) return
        for (const it of items) {
            const hasReq = !!it.request
            if (hasReq) {
                const r = it.request!
                const hasScript = Array.isArray(it.event) && it.event.some(e => (e.script?.exec || []).join('').trim().length > 0)
                if (hasScript) skipped++
                const url = urlToString(r.url)
                const query = urlToQuery(r.url)
                const headers: KeyValue[] = (r.header || []).map(h => ({
                    key: h.key,
                    value: h.value,
                    enabled: !h.disabled,
                    description: h.description
                }))
                const { body_type, body } = bodyToInternal(r.body)
                const auth = parseAuthBlock(r.auth)
                apis.push({
                    id: nanoid(12),
                    folder_id: parentId,
                    name: it.name || 'Request',
                    method: (r.method || 'GET').toUpperCase(),
                    url,
                    headers,
                    query,
                    body_type,
                    body,
                    auth,
                    sort: apiSort++,
                    scripts_skipped: hasScript
                })
            } else if (it.item) {
                const fid = nanoid(12)
                folders.push({
                    id: fid,
                    parent_id: parentId,
                    name: it.name || 'Folder',
                    sort: folderSort++,
                    auth_json: null
                })
                walk(it.item, fid)
            }
        }
    }
    walk(col.item, null)

    return {
        name: col.info?.name?.trim() || 'Imported',
        description: col.info?.description || null,
        default_auth: parseAuthBlock(col.auth) || { type: 'none' },
        folders,
        apis,
        vars: (col.variable || []).map(v => ({ key: v.key, value: v.value || '' })),
        skipped_scripts: skipped
    }
}

// ---- Export ----

const authToPostman = (a: AuthConfig | null | undefined): PostmanRequest['auth'] | undefined => {
    if (!a || a.type === 'none' || a.type === 'inherit') return undefined
    if (a.type === 'bearer') return { type: 'bearer', bearer: [{ key: 'token', value: a.token }] }
    if (a.type === 'basic') return {
        type: 'basic',
        basic: [
            { key: 'username', value: a.username },
            { key: 'password', value: a.password }
        ]
    }
    if (a.type === 'apikey') return {
        type: 'apikey',
        apikey: [
            { key: 'key', value: a.key },
            { key: 'value', value: a.value },
            { key: 'in', value: a.in }
        ]
    }
    return undefined
}

const urlFromString = (raw: string) => {
    try {
        const u = new URL(raw.replace(/\{\{(\w+)\}\}/g, 'http://__var_$1__.local'))
        const host = u.hostname.startsWith('__var_') ? raw.split('://')[1]?.split('/')[0]?.split(':')[0] : u.host
        return {
            raw,
            host: host ? host.split('.') : [],
            path: u.pathname.split('/').filter(Boolean)
        }
    } catch {
        return { raw, host: [], path: [] }
    }
}

export const buildPostmanCollection = (data: {
    project: { id: string, name: string, description: string | null, default_auth: AuthConfig }
    folders: Array<{ id: string, parent_id: string | null, name: string, auth: AuthConfig, sort: number }>
    apis: Array<{
        id: string
        folder_id: string | null
        name: string
        method: string
        url: string
        headers: KeyValue[]
        query: KeyValue[]
        body_type: string
        body: string | KeyValue[] | null
        auth: AuthConfig
        sort: number
    }>
    project_vars: Array<{ key: string, value: string }>
}) => {
    const folderMap = new Map<string, PostmanItem>()
    const rootItems: PostmanItem[] = []

    const sortedFolders = [...data.folders].sort((a, b) => a.sort - b.sort)
    for (const f of sortedFolders) {
        folderMap.set(f.id, { name: f.name, item: [] })
    }
    for (const f of sortedFolders) {
        const node = folderMap.get(f.id)!
        if (f.parent_id) {
            const parent = folderMap.get(f.parent_id)
            if (parent) parent.item!.push(node)
            else rootItems.push(node)
        } else {
            rootItems.push(node)
        }
    }

    const apiToItem = (a: typeof data.apis[number]): PostmanItem => {
        const urlObj = urlFromString(a.url)
        const query = a.query.map(q => ({ key: q.key, value: q.value, disabled: !q.enabled }))
        let body: PostmanRequest['body'] | undefined
        if (a.body_type === 'raw' || a.body_type === 'json') {
            body = {
                mode: 'raw',
                raw: typeof a.body === 'string' ? a.body : '',
                options: a.body_type === 'json' ? { raw: { language: 'json' } } : undefined
            }
        } else if (a.body_type === 'x-www-form-urlencoded') {
            body = { mode: 'urlencoded', urlencoded: (Array.isArray(a.body) ? a.body : []).map(x => ({ key: x.key, value: x.value, disabled: !x.enabled })) }
        } else if (a.body_type === 'form-data') {
            body = { mode: 'formdata', formdata: (Array.isArray(a.body) ? a.body : []).map(x => ({ key: x.key, value: x.value, disabled: !x.enabled, type: 'text' })) }
        }
        return {
            name: a.name,
            request: {
                method: a.method,
                header: a.headers.map(h => ({ key: h.key, value: h.value, disabled: !h.enabled })),
                body,
                url: { ...urlObj, query },
                auth: authToPostman(a.auth)
            }
        }
    }

    const sortedApis = [...data.apis].sort((a, b) => a.sort - b.sort)
    for (const a of sortedApis) {
        const item = apiToItem(a)
        if (a.folder_id && folderMap.has(a.folder_id)) folderMap.get(a.folder_id)!.item!.push(item)
        else rootItems.push(item)
    }

    return {
        info: {
            _postman_id: data.project.id,
            name: data.project.name,
            description: data.project.description || undefined,
            schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
        },
        item: rootItems,
        variable: data.project_vars.map(v => ({ key: v.key, value: v.value })),
        auth: authToPostman(data.project.default_auth)
    }
}
