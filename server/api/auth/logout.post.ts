import { COOKIE_NAME } from '../../utils/jwt'

export default defineEventHandler((event) => {
    deleteCookie(event, COOKIE_NAME, { path: '/' })
    return { ok: true }
})
