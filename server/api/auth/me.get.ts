export default defineEventHandler((event) => {
    return { ok: true, user: event.context.auth?.u || null }
})
