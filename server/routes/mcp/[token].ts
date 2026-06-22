import { handleMcpRequest, resolveTokenScope, type JsonRpcRequest } from '../../utils/mcp'

export default defineEventHandler(async (event) => {
    const token = getRouterParam(event, 'token')!
    const scope = resolveTokenScope(token)
    if (!scope) {
        throw createError({ statusCode: 404, statusMessage: 'invalid or revoked token' })
    }

    const method = event.node.req.method?.toUpperCase()
    if (method === 'GET') {
        // Some MCP HTTP clients open SSE/GET to confirm connectivity
        return {
            server: 'ss-api-tool',
            scope: scope.scope,
            project_id: scope.project_id,
            target_id: scope.target_id,
            hint: 'POST JSON-RPC 2.0 messages to this URL.'
        }
    }
    if (method !== 'POST') {
        throw createError({ statusCode: 405, statusMessage: 'method not allowed' })
    }

    const body = await readBody<JsonRpcRequest | JsonRpcRequest[]>(event)
    if (Array.isArray(body)) {
        const responses = []
        for (const m of body) {
            const r = await handleMcpRequest(scope, m)
            if (r) responses.push(r)
        }
        if (!responses.length) {
            setResponseStatus(event, 204)
            return ''
        }
        return responses
    }
    const r = await handleMcpRequest(scope, body)
    if (!r) {
        setResponseStatus(event, 204)
        return ''
    }
    return r
})
