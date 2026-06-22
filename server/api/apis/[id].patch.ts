import { useDb } from '../../db/client'

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id')!
    const body = await readBody<Record<string, unknown>>(event) || {}
    const db = useDb()
    const fields: string[] = []
    const values: unknown[] = []

    const setStr = (col: string, v: unknown) => { fields.push(`${col} = ?`); values.push(v) }
    const setJson = (col: string, v: unknown) => { fields.push(`${col} = ?`); values.push(v === null || v === undefined ? null : JSON.stringify(v)) }

    if (typeof body.name === 'string') setStr('name', body.name.trim())
    if (typeof body.method === 'string') setStr('method', body.method)
    if (typeof body.url === 'string') setStr('url', body.url)
    if (Array.isArray(body.headers)) setStr('headers_json', JSON.stringify(body.headers))
    if (Array.isArray(body.query)) setStr('query_json', JSON.stringify(body.query))
    if (typeof body.body_type === 'string') setStr('body_type', body.body_type)
    if (body.body !== undefined) setJson('body_json', body.body)
    if (body.auth !== undefined) setJson('auth_json', body.auth)
    if (Array.isArray(body.post_response_rules)) setStr('post_response_rules_json', JSON.stringify(body.post_response_rules))
    if (body.folder_id !== undefined) setStr('folder_id', body.folder_id)

    if (!fields.length) return { ok: true }
    fields.push('updated_at = ?'); values.push(Date.now())
    values.push(id)
    db.prepare(`UPDATE apis SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return { ok: true }
})
