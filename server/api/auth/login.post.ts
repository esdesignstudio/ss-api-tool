import { COOKIE_NAME, signToken } from '../../utils/jwt'

export default defineEventHandler(async (event) => {
    const { username, password } = await readBody<{ username?: string, password?: string }>(event) || {}
    const config = useRuntimeConfig()

    if (!username || !password || username !== config.authUser || password !== config.authPass) {
        throw createError({ statusCode: 401, statusMessage: '帳號或密碼錯誤' })
    }

    const token = await signToken({ u: username })
    setCookie(event, COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7
    })
    return { ok: true }
})
