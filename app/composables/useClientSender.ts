import type {
    ApiDetail,
    AuthConfig,
    KeyValue,
    PostResponseRule,
    SendResponse,
    TreeData
} from './useApiState'

const VAR_RE = /\{\{\s*([\w-]+)\s*\}\}/g

export const resolveStr = (s: string | undefined | null, vars: Record<string, string>): string => {
    if (!s) return s || ''
    return s.replace(VAR_RE, (_, key: string) => (key in vars ? vars[key]! : `{{${key}}}`))
}

export const buildVarsFromTree = (tree: TreeData): Record<string, string> => {
    const map: Record<string, string> = {}
    for (const v of tree.project_vars) if (v.enabled) map[v.key] = v.value
    const env = tree.environments.find(e => e.is_active)
    if (env) for (const v of env.vars) if (v.enabled) map[v.key] = v.value
    return map
}

export const resolveAuthInheritance = (api: ApiDetail, tree: TreeData): AuthConfig => {
    if (api.auth?.type !== 'inherit') return api.auth
    // 往上找 folder
    let cur: string | null = api.folder_id
    while (cur) {
        const f = tree.folders.find(x => x.id === cur)
        if (!f) break
        if (f.auth?.type && f.auth.type !== 'inherit') return f.auth
        cur = f.parent_id
    }
    const def = tree.project.default_auth
    if (def?.type && def.type !== 'inherit') return def
    return { type: 'none' }
}

const applyAuth = (
    auth: AuthConfig,
    headers: Headers,
    query: URLSearchParams,
    vars: Record<string, string>
) => {
    if (auth.type === 'bearer') {
        const t = resolveStr(auth.token, vars)
        if (t) headers.set('Authorization', `Bearer ${t}`)
    } else if (auth.type === 'basic') {
        const u = resolveStr(auth.username, vars)
        const p = resolveStr(auth.password, vars)
        headers.set('Authorization', `Basic ${btoa(`${u}:${p}`)}`)
    } else if (auth.type === 'apikey') {
        const k = resolveStr(auth.key, vars)
        const v = resolveStr(auth.value, vars)
        if (!k) return
        if (auth.in === 'header') headers.set(k, v)
        else query.append(k, v)
    }
}

// 簡易 JSONPath：支援 a.b.c / a[0].b / *
const extractPath = (data: unknown, path: string): unknown => {
    if (!path) return data
    const tokens: Array<string | number> = []
    let i = 0
    let buf = ''
    const flush = () => { if (buf) { tokens.push(buf); buf = '' } }
    while (i < path.length) {
        const c = path[i]!
        if (c === '.') { flush(); i++; continue }
        if (c === '[') {
            flush()
            const end = path.indexOf(']', i)
            if (end === -1) return undefined
            const idx = path.slice(i + 1, end).trim()
            tokens.push(/^\d+$/.test(idx) ? Number(idx) : idx)
            i = end + 1
            continue
        }
        buf += c
        i++
    }
    flush()
    let cur: unknown = data
    for (const tk of tokens) {
        if (cur == null) return undefined
        if (tk === '*' && Array.isArray(cur)) return cur
        cur = (cur as Record<string | number, unknown>)[tk as string | number]
    }
    return cur
}

export const sendInBrowser = async (
    api: ApiDetail,
    tree: TreeData,
    projectId: string
): Promise<SendResponse> => {
    const vars = buildVarsFromTree(tree)
    const auth = resolveAuthInheritance(api, tree)

    let url = resolveStr(api.url, vars)
    const q = new URLSearchParams()
    for (const kv of (api.query || [])) {
        if (!kv.enabled || !kv.key) continue
        q.append(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
    }
    const headers = new Headers()
    for (const kv of (api.headers || [])) {
        if (!kv.enabled || !kv.key) continue
        headers.set(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
    }
    applyAuth(auth, headers, q, vars)

    // 偵測未解析變數
    const unresolved = Array.from(new Set([...url.matchAll(VAR_RE)].map(m => m[1]!)))
    if (unresolved.length) {
        throw new Error(`URL 含未定義的變數：${unresolved.map(v => '{{' + v + '}}').join(', ')}`)
    }

    let bodyInit: BodyInit | undefined
    const bt = api.body_type || 'none'
    if (bt === 'raw' || bt === 'json') {
        const s = typeof api.body === 'string' ? resolveStr(api.body, vars) : ''
        bodyInit = s
        if (bt === 'json' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    } else if (bt === 'x-www-form-urlencoded') {
        const form = new URLSearchParams()
        for (const kv of (Array.isArray(api.body) ? api.body : [])) {
            if (!kv.enabled || !kv.key) continue
            form.append(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
        }
        bodyInit = form
    } else if (bt === 'form-data') {
        const fd = new FormData()
        for (const kv of (Array.isArray(api.body) ? api.body : [])) {
            if (!kv.enabled || !kv.key) continue
            const k = resolveStr(kv.key, vars)
            if (kv.type === 'file') {
                if (kv._file instanceof File) fd.append(k, kv._file, kv._file.name)
                // 沒選檔案就略過
            } else {
                fd.append(k, resolveStr(kv.value || '', vars))
            }
        }
        bodyInit = fd
    }

    try {
        const u = new URL(url)
        q.forEach((v, k) => u.searchParams.append(k, v))
        url = u.toString()
    } catch {
        const qs = q.toString()
        if (qs) url += (url.includes('?') ? '&' : '?') + qs
    }

    const t0 = performance.now()
    let status = 0
    let statusText = ''
    const respHeaders: Record<string, string> = {}
    let respText = ''
    let errorMsg: string | null = null

    try {
        const r = await fetch(url, {
            method: (api.method || 'GET').toUpperCase(),
            headers,
            body: ['GET', 'HEAD'].includes((api.method || 'GET').toUpperCase()) ? undefined : bodyInit,
            credentials: 'include',
            redirect: 'manual'
        })
        status = r.status
        statusText = r.statusText
        r.headers.forEach((v, k) => { respHeaders[k] = v })
        respText = await r.text()
    } catch (e) {
        errorMsg = e instanceof Error ? e.message : String(e)
        if (errorMsg.includes('Failed to fetch') || errorMsg.toLowerCase().includes('cors')) {
            errorMsg = `${errorMsg}\n\n(可能是 CORS / 對方拒絕 / 連線失敗。Browser 模式下目標 server 需允許此 origin。)`
        }
    }
    const durationMs = Math.round(performance.now() - t0)

    // Post-Response 處理
    const appliedVars: SendResponse['applied_vars'] = []
    if (status && api.post_response_rules?.length) {
        let jsonBody: unknown = null
        try { jsonBody = JSON.parse(respText) } catch { /* ignore */ }

        const envUpserts: Array<{ key: string, value: string }> = []
        const projUpserts: Array<{ key: string, value: string }> = []
        const activeEnv = tree.environments.find(e => e.is_active)

        for (const rule of api.post_response_rules as PostResponseRule[]) {
            if (!rule.enabled || !rule.target?.trim()) continue
            let val: unknown
            if (rule.source === 'body') val = extractPath(jsonBody, rule.path)
            else if (rule.source === 'header') {
                const k = Object.keys(respHeaders).find(h => h.toLowerCase() === rule.path.toLowerCase())
                val = k ? respHeaders[k] : undefined
            } else if (rule.source === 'cookie') {
                appliedVars.push({ target: rule.target, value: '', scope: rule.scope, ok: false, error: 'Browser 模式無法直接讀取 Set-Cookie（CORS 限制）' })
                continue
            }
            if (val === undefined || val === null) {
                appliedVars.push({ target: rule.target, value: '', scope: rule.scope, ok: false, error: '找不到值' })
                continue
            }
            const strVal = typeof val === 'string' ? val : JSON.stringify(val)
            if (rule.scope === 'environment') {
                if (!activeEnv) {
                    appliedVars.push({ target: rule.target, value: strVal, scope: rule.scope, ok: false, error: '無啟用環境' })
                    continue
                }
                envUpserts.push({ key: rule.target, value: strVal })
            } else {
                projUpserts.push({ key: rule.target, value: strVal })
            }
            appliedVars.push({ target: rule.target, value: strVal, scope: rule.scope, ok: true })
        }

        if (envUpserts.length && activeEnv) {
            await $fetch(`/api/environments/${activeEnv.id}/vars-upsert`, { method: 'POST', body: { vars: envUpserts } })
        }
        if (projUpserts.length) {
            await $fetch(`/api/projects/${projectId}/vars-upsert`, { method: 'POST', body: { vars: projUpserts } })
        }
    }

    return {
        status,
        status_text: statusText,
        headers: respHeaders,
        body: respText,
        content_type: respHeaders['content-type'] || '',
        duration_ms: durationMs,
        size_bytes: new Blob([respText || '']).size,
        applied_vars: appliedVars,
        error: errorMsg,
        final_url: url
    }
}
