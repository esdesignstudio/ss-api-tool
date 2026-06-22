// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    modules: ['@nuxt/ui'],

    ssr: false,

    devtools: { enabled: true },

    app: {
        rootId: '__ssapi',
        pageTransition: { name: 'page', mode: 'out-in' },
        head: {
            title: 'SS API Tool',
            link: [
                { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
            ]
        }
    },

    css: ['~/assets/css/main.css'],

    runtimeConfig: {
        authUser: process.env.AUTH_USER || 'admin',
        authPass: process.env.AUTH_PASS || 'admin',
        jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
        dbPath: process.env.DB_PATH || './data/app.db'
    },

    devServer: {
        port: Number(process.env.PORT || 3000)
    },

    nitro: {
        experimental: { tasks: false }
    },

    compatibilityDate: '2025-01-15',

    icon: {
        provider: 'none',
        fallbackToApi: false,
        serverBundle: false,
        clientBundle: {
            scan: {
                globInclude: ['app/**/*.{vue,jsx,tsx,ts,mjs,js}'],
                globExclude: ['node_modules', 'dist', '.nuxt', '.output']
            },
            includeCustomCollections: true,
            icons: [
                'lucide:loader-circle',
                'lucide:chevrons-left',
                'lucide:chevrons-right'
            ]
        }
    }
})
