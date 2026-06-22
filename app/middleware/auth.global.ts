export default defineNuxtRouteMiddleware(async (to) => {
    if (to.meta.auth === false || to.path === '/login') return

    try {
        await $fetch('/api/auth/me')
    } catch {
        return navigateTo('/login')
    }
})
