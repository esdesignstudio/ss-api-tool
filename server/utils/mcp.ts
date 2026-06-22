import { useDb } from '../db/client'
import { sendRequest, type SendInput } from './sender'
import { loadVarsForProject } from './resolver'
import type {
    ApiRow,
    AuthConfig,
    FolderRow,
    KeyValue,
    PostResponseRule,
    ShareTokenRow
} from './types'

const PROTOCOL_VERSION = '2025-06-18'
const SERVER_INFO = { name: 'ss-api-tool', version: '0.1.0' }

const sanitize = (s: string) => s.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'request'

export const resolveTokenScope = (token: string): ShareTokenRow | null => {
    const row = useDb().prepare<[string], ShareTokenRow>(
        'SELECT * FROM share_tokens WHERE token = ? AND revoked_at IS NULL'
    ).get(token)
    return row || null
}

const collectApiIds = (scope: ShareTokenRow): string[] => {
    const db = useDb()
    if (scope.scope === 'api') return [scope.target_id]
    if (scope.scope === 'project') {
        return db.prepare<[string], { id: string }>(
            'SELECT id FROM apis WHERE project_id = ? ORDER BY sort'
        ).all(scope.project_id).map(r => r.id)
    }
    // folder: recurse children folders
    const allFolders = db.prepare<[string], FolderRow>(
        'SELECT * FROM folders WHERE project_id = ?'
    ).all(scope.project_id)
    const childMap = new Map<string | null, string[]>()
    for (const f of allFolders) {
        const arr = childMap.get(f.parent_id) || []
        arr.push(f.id)
        childMap.set(f.parent_id, arr)
    }
    const folderIds = new Set<string>([scope.target_id])
    const queue = [scope.target_id]
    while (queue.length) {
        const cur = queue.shift()!
        for (const c of (childMap.get(cur) || [])) {
            if (!folderIds.has(c)) { folderIds.add(c); queue.push(c) }
        }
    }
    const placeholders = Array.from(folderIds).map(() => '?').join(',')
    return db.prepare<string[], { id: string }>(
        `SELECT id FROM apis WHERE folder_id IN (${placeholders}) ORDER BY sort`
    ).all(...Array.from(folderIds)).map(r => r.id)
}

const apiToTool = (api: ApiRow, pathPrefix: string) => {
    const headers: KeyValue[] = JSON.parse(api.headers_json)
    const query: KeyValue[] = JSON.parse(api.query_json)
    const auth: AuthConfig | null = api.auth_json ? JSON.parse(api.auth_json) : null
    const allText = [api.url, ...headers.map(h => `${h.key}=${h.value}`), ...query.map(q => `${q.key}=${q.value}`)].join(' ')
    if (auth?.type === 'bearer') allText.concat(' ' + auth.token)
    const varsUsed = Array.from(new Set([...allText.matchAll(/\{\{\s*([\w-]+)\s*\}\}/g)].map(m => m[1]!)))

    const name = sanitize(`${pathPrefix}${pathPrefix ? '_' : ''}${api.name}`)
    const description = `${api.method} ${api.url}${varsUsed.length ? `\nVariables used: ${varsUsed.join(', ')}` : ''}\n\n` +
        '所有 body / headers / auth 都會延用此 API 在 ss-api-tool 內的設定。可選擇覆寫 body / headers / vars。'

    return {
        name,
        description,
        inputSchema: {
            type: 'object',
            properties: {
                vars: {
                    type: 'object',
                    description: '覆寫 / 補上 URL 與 headers / body 中 {{var}} 的值。' + (varsUsed.length ? ` 偵測到的變數：${varsUsed.join(', ')}` : ''),
                    additionalProperties: { type: 'string' }
                },
                body: {
                    type: 'string',
                    description: '覆寫 request body（JSON body_type 請傳 JSON 字串；raw 傳純文字；form 類型本工具版本暫不支援動態覆寫）'
                },
                headers: {
                    type: 'object',
                    description: '額外追加或覆寫 headers',
                    additionalProperties: { type: 'string' }
                }
            },
            additionalProperties: false
        }
    }
}

const getFolderPath = (folderId: string | null, folders: Map<string, FolderRow>): string => {
    if (!folderId) return ''
    const parts: string[] = []
    let cur: string | null = folderId
    while (cur) {
        const f = folders.get(cur)
        if (!f) break
        parts.unshift(f.name)
        cur = f.parent_id
    }
    return parts.join('/')
}

export const listToolsForScope = (scope: ShareTokenRow) => {
    const db = useDb()
    const apiIds = collectApiIds(scope)
    if (!apiIds.length) return [] as ReturnType<typeof apiToTool>[]
    const placeholders = apiIds.map(() => '?').join(',')
    const apis = db.prepare<string[], ApiRow>(
        `SELECT * FROM apis WHERE id IN (${placeholders})`
    ).all(...apiIds)
    const folders = db.prepare<[string], FolderRow>(
        'SELECT * FROM folders WHERE project_id = ?'
    ).all(scope.project_id)
    const folderMap = new Map(folders.map(f => [f.id, f]))
    const usedNames = new Set<string>()
    const tools: ReturnType<typeof apiToTool>[] = []
    for (const api of apis) {
        const folderPath = scope.scope === 'api' ? '' : getFolderPath(api.folder_id, folderMap)
        let tool = apiToTool(api, folderPath)
        let n = 1
        while (usedNames.has(tool.name)) {
            tool = { ...tool, name: `${tool.name}_${++n}` }
        }
        usedNames.add(tool.name)
        ;(tool as { _api_id?: string })._api_id = api.id
        tools.push(tool)
    }
    return tools
}

export const callTool = async (scope: ShareTokenRow, toolName: string, args: Record<string, unknown>) => {
    const tools = listToolsForScope(scope)
    const target = tools.find(t => t.name === toolName) as (ReturnType<typeof apiToTool> & { _api_id?: string }) | undefined
    if (!target?._api_id) throw new Error(`未知工具: ${toolName}`)

    const db = useDb()
    const api = db.prepare<[string], ApiRow>('SELECT * FROM apis WHERE id = ?').get(target._api_id)!

    const baseHeaders: KeyValue[] = JSON.parse(api.headers_json)
    const baseQuery: KeyValue[] = JSON.parse(api.query_json)
    const baseAuth: AuthConfig = api.auth_json ? JSON.parse(api.auth_json) : { type: 'inherit' }
    const rules: PostResponseRule[] = JSON.parse(api.post_response_rules_json)
    let body: string | KeyValue[] | null = api.body_json ? JSON.parse(api.body_json) : null

    // Apply overrides
    const overrideHeaders = (args.headers || {}) as Record<string, string>
    const mergedHeaders = [...baseHeaders]
    for (const [k, v] of Object.entries(overrideHeaders)) {
        const idx = mergedHeaders.findIndex(h => h.key.toLowerCase() === k.toLowerCase())
        if (idx >= 0) mergedHeaders[idx] = { ...mergedHeaders[idx]!, value: v, enabled: true }
        else mergedHeaders.push({ key: k, value: v, enabled: true })
    }

    if (typeof args.body === 'string' && (api.body_type === 'raw' || api.body_type === 'json')) {
        body = args.body
    }

    const input: SendInput = {
        api_id: api.id,
        project_id: api.project_id,
        method: api.method,
        url: api.url,
        headers: mergedHeaders,
        query: baseQuery,
        body_type: api.body_type,
        body,
        auth: baseAuth,
        post_response_rules: rules
    }

    const result = await sendRequest(input, { var_overrides: (args.vars || {}) as Record<string, string> })

    let preview = result.body || ''
    if (preview.length > 8000) preview = preview.slice(0, 8000) + '\n…（output truncated）'

    const summary = [
        `HTTP ${result.status} ${result.status_text}`,
        `${result.duration_ms} ms · ${result.size_bytes} bytes`,
        `URL: ${result.final_url}`,
        result.error ? `Error: ${result.error}` : '',
        result.applied_vars.length ? `Variables written: ${result.applied_vars.filter(v => v.ok).map(v => v.target).join(', ') || '（無）'}` : '',
        '',
        preview
    ].filter(Boolean).join('\n')

    return {
        content: [{ type: 'text', text: summary }],
        isError: !!result.error || result.status >= 400
    }
}

export type JsonRpcRequest = { jsonrpc: '2.0', id?: string | number | null, method: string, params?: unknown }
export type JsonRpcResponse = { jsonrpc: '2.0', id: string | number | null, result?: unknown, error?: { code: number, message: string, data?: unknown } }

export const handleMcpRequest = async (scope: ShareTokenRow, req: JsonRpcRequest): Promise<JsonRpcResponse | null> => {
    const id = req.id ?? null
    // notifications (no id) — do not respond
    if (req.id === undefined || req.id === null) {
        return null
    }
    try {
        if (req.method === 'initialize') {
            return {
                jsonrpc: '2.0', id,
                result: {
                    protocolVersion: PROTOCOL_VERSION,
                    capabilities: { tools: {} },
                    serverInfo: SERVER_INFO,
                    instructions: `已連線到 ss-api-tool。Scope: ${scope.scope}, 共 ${listToolsForScope(scope).length} 支 API 可用。`
                }
            }
        }
        if (req.method === 'tools/list') {
            const tools = listToolsForScope(scope).map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
            return { jsonrpc: '2.0', id, result: { tools } }
        }
        if (req.method === 'tools/call') {
            const params = (req.params || {}) as { name?: string, arguments?: Record<string, unknown> }
            if (!params.name) {
                return { jsonrpc: '2.0', id, error: { code: -32602, message: 'missing name' } }
            }
            const result = await callTool(scope, params.name, params.arguments || {})
            return { jsonrpc: '2.0', id, result }
        }
        if (req.method === 'ping') {
            return { jsonrpc: '2.0', id, result: {} }
        }
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${req.method}` } }
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        return { jsonrpc: '2.0', id, error: { code: -32603, message: msg } }
    }
}
