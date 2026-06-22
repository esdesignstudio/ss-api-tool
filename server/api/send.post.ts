import { nanoid } from 'nanoid'
import { useDb } from '../db/client'
import { extractPath } from '../utils/jsonpath'
import { loadVarsForProject, resolveAuth, resolveStr } from '../utils/resolver'
import type { AuthConfig, KeyValue, PostResponseRule } from '../utils/types'

type SendInput = {
    api_id: string
    project_id: string
    // editor 當前狀態（可能未存）
    method: string
    url: string
    headers: KeyValue[]
    query: KeyValue[]
    body_type: string
    body: string | KeyValue[] | null
    auth: AuthConfig
    post_response_rules: PostResponseRule[]
}

const applyAuth = (auth: AuthConfig, headers: Record<string, string>, query: URLSearchParams, vars: Record<string, string>) => {
    if (auth.type === 'bearer') {
        const t = resolveStr(auth.token, vars)
        if (t) headers['Authorization'] = `Bearer ${t}`
    } else if (auth.type === 'basic') {
        const u = resolveStr(auth.username, vars)
        const p = resolveStr(auth.password, vars)
        headers['Authorization'] = `Basic ${Buffer.from(`${u}:${p}`).toString('base64')}`
    } else if (auth.type === 'apikey') {
        const k = resolveStr(auth.key, vars)
        const v = resolveStr(auth.value, vars)
        if (!k) return
        if (auth.in === 'header') headers[k] = v
        else query.append(k, v)
    }
}

const parseSetCookie = (raw: string | string[] | undefined): Record<string, string> => {
    const out: Record<string, string> = {}
    if (!raw) return out
    const arr = Array.isArray(raw) ? raw : raw.split(/,(?=\s*\w+=)/)
    for (const line of arr) {
        const m = /^\s*([^=;]+)=([^;]*)/.exec(line)
        if (m) out[m[1]!.trim()] = m[2]!.trim()
    }
    return out
}

export default defineEventHandler(async (event) => {
    const input = await readBody<SendInput>(event)
    if (!input?.url) throw createError({ statusCode: 400, statusMessage: 'url 必填' })

    const vars = loadVarsForProject(input.project_id)
    const finalAuth: AuthConfig = input.auth?.type === 'inherit'
        ? resolveAuth(input.api_id, input.project_id)
        : input.auth

    // Build url + query
    let url = resolveStr(input.url, vars)
    const q = new URLSearchParams()
    for (const kv of (input.query || [])) {
        if (!kv.enabled || !kv.key) continue
        q.append(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
    }

    const headers: Record<string, string> = {}
    for (const kv of (input.headers || [])) {
        if (!kv.enabled || !kv.key) continue
        headers[resolveStr(kv.key, vars)] = resolveStr(kv.value || '', vars)
    }

    applyAuth(finalAuth, headers, q, vars)

    // Body
    let bodyInit: BodyInit | undefined
    const bt = input.body_type || 'none'
    if (bt === 'raw' || bt === 'json') {
        const s = typeof input.body === 'string' ? resolveStr(input.body, vars) : ''
        bodyInit = s
        if (bt === 'json' && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
    } else if (bt === 'x-www-form-urlencoded') {
        const form = new URLSearchParams()
        for (const kv of (Array.isArray(input.body) ? input.body : [])) {
            if (!kv.enabled || !kv.key) continue
            form.append(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
        }
        bodyInit = form
    } else if (bt === 'form-data') {
        const fd = new FormData()
        for (const kv of (Array.isArray(input.body) ? input.body : [])) {
            if (!kv.enabled || !kv.key) continue
            fd.append(resolveStr(kv.key, vars), resolveStr(kv.value || '', vars))
        }
        bodyInit = fd
    }

    // 偵測未解析的 {{var}}
    const unresolved = Array.from(new Set([...url.matchAll(/\{\{\s*([\w-]+)\s*\}\}/g)].map(m => m[1]!)))
    if (unresolved.length) {
        throw createError({
            statusCode: 400,
            statusMessage: `URL 含未定義的變數：${unresolved.map(v => '{{' + v + '}}').join(', ')}。請在右側 Variables 面板新增，或切換到含此變數的 Environment。`
        })
    }

    // Compose URL
    try {
        const u = new URL(url)
        q.forEach((v, k) => u.searchParams.append(k, v))
        url = u.toString()
    } catch {
        // 不是合法 URL 也送出去；附加 query
        const qs = q.toString()
        if (qs) url += (url.includes('?') ? '&' : '?') + qs
    }

    const t0 = Date.now()
    let status = 0
    let statusText = ''
    let respHeaders: Record<string, string> = {}
    let respText = ''
    let setCookieRaw: string[] = []
    let errorMsg: string | null = null

    try {
        const r = await fetch(url, {
            method: (input.method || 'GET').toUpperCase(),
            headers,
            body: ['GET', 'HEAD'].includes((input.method || 'GET').toUpperCase()) ? undefined : bodyInit,
            redirect: 'manual'
        })
        status = r.status
        statusText = r.statusText
        r.headers.forEach((v, k) => { respHeaders[k] = v })
        // node fetch: raw set-cookie 收進 raw array
        const sc = r.headers.getSetCookie?.() || []
        setCookieRaw = Array.isArray(sc) ? sc : [sc as unknown as string]
        respText = await r.text()
    } catch (e) {
        errorMsg = e instanceof Error ? e.message : String(e)
    }
    const durationMs = Date.now() - t0

    // Post-response 變數提取
    const appliedVars: Array<{ target: string, value: string, scope: string, ok: boolean, error?: string }> = []
    if (status && Array.isArray(input.post_response_rules) && input.post_response_rules.length) {
        let jsonBody: unknown = null
        try { jsonBody = JSON.parse(respText) } catch { /* not json */ }
        const cookies = parseSetCookie(setCookieRaw)
        const db = useDb()
        const activeEnv = db.prepare<[string], { id: string }>(
            'SELECT id FROM environments WHERE project_id = ? AND is_active = 1'
        ).get(input.project_id)

        const upsertEnv = db.prepare(`
            INSERT INTO env_vars (id, environment_id, key, value, enabled, secret)
            VALUES (?, ?, ?, ?, 1, 0)
            ON CONFLICT(environment_id, key) DO UPDATE SET value = excluded.value
        `)
        const upsertProj = db.prepare(`
            INSERT INTO project_vars (id, project_id, key, value, enabled, secret)
            VALUES (?, ?, ?, ?, 1, 0)
            ON CONFLICT(project_id, key) DO UPDATE SET value = excluded.value
        `)

        for (const rule of input.post_response_rules) {
            if (!rule.enabled || !rule.target?.trim()) continue
            let val: unknown
            if (rule.source === 'body') val = extractPath(jsonBody, rule.path)
            else if (rule.source === 'header') {
                const k = Object.keys(respHeaders).find(h => h.toLowerCase() === rule.path.toLowerCase())
                val = k ? respHeaders[k] : undefined
            } else if (rule.source === 'cookie') {
                val = cookies[rule.path]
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
                upsertEnv.run(nanoid(12), activeEnv.id, rule.target, strVal)
            } else {
                upsertProj.run(nanoid(12), input.project_id, rule.target, strVal)
            }
            appliedVars.push({ target: rule.target, value: strVal, scope: rule.scope, ok: true })
        }
    }

    return {
        status,
        status_text: statusText,
        headers: respHeaders,
        body: respText,
        content_type: respHeaders['content-type'] || '',
        duration_ms: durationMs,
        size_bytes: Buffer.byteLength(respText || '', 'utf8'),
        applied_vars: appliedVars,
        error: errorMsg,
        final_url: url
    }
})
