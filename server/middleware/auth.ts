import { COOKIE_NAME, verifyToken } from '../utils/jwt'

const PUBLIC_PATHS = new Set([
    '/api/auth/login'
])

export default defineEventHandler(async (event) => {
    const url = event.path || event.node.req.url || ''
    if (!url.startsWith('/api/')) return
    if (PUBLIC_PATHS.has(url.split('?')[0]!)) return

    const token = getCookie(event, COOKIE_NAME)
    if (!token) {
        throw createError({ statusCode: 401, statusMessage: '未登入' })
    }
    const payload = await verifyToken(token)
    if (!payload) {
        throw createError({ statusCode: 401, statusMessage: '登入逾期' })
    }
    event.context.auth = payload
})
