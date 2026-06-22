<script setup lang="ts">
const route = useRoute()
const router = useRouter()

const onLogout = async () => {
    await $fetch('/api/auth/logout', { method: 'POST' })
    await router.push('/login')
}

const isProjectPage = computed(() => route.path.startsWith('/projects/'))
</script>

<template>
    <header class="h-[3.0625rem] flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 flex-shrink-0">
        <NuxtLink
            to="/"
            class="flex items-center gap-2 text-[var(--text)] font-semibold tracking-tight"
        >
            <UIcon
                name="i-lucide-zap"
                class="size-5 text-[var(--brand-600)]"
            />
            <span>SS API Tool</span>
        </NuxtLink>

        <div class="flex-1" />

        <UButton
            v-if="isProjectPage"
            to="/"
            variant="ghost"
            color="neutral"
            size="sm"
            icon="i-lucide-folder"
        >
            專案列表
        </UButton>

        <UColorModeButton />

        <UButton
            variant="ghost"
            color="neutral"
            size="sm"
            icon="i-lucide-log-out"
            @click="onLogout"
        >
            登出
        </UButton>
    </header>
</template>
