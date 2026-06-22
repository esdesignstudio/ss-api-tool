<script setup lang="ts">
definePageMeta({ layout: 'auth', auth: false })

useHead({ title: '登入' })

const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

const router = useRouter()
const toast = useToast()

const onSubmit = async () => {
    if (loading.value) return
    error.value = ''
    loading.value = true
    try {
        await $fetch('/api/auth/login', {
            method: 'POST',
            body: { username: username.value, password: password.value }
        })
        toast.add({ title: '登入成功', color: 'success' })
        await router.push('/')
    } catch (e: unknown) {
        const err = e as { data?: { statusMessage?: string }, statusMessage?: string }
        error.value = err?.data?.statusMessage || err?.statusMessage || '登入失敗'
    } finally {
        loading.value = false
    }
}
</script>

<template>
    <div class="w-[22rem] max-w-full">
        <div class="mb-6 text-center">
            <div class="inline-flex items-center gap-2 text-[var(--text)] text-lg font-semibold">
                <UIcon
                    name="i-lucide-zap"
                    class="size-6 text-[var(--brand-600)]"
                />
                SS API Tool
            </div>
            <p class="mt-2 text-sm text-[var(--text-3)]">
                請輸入共用帳號密碼登入
            </p>
        </div>

        <form
            class="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-lg)] shadow-[var(--shadow-sm)] p-6 flex flex-col gap-4"
            @submit.prevent="onSubmit"
        >
            <UFormField
                label="帳號"
                name="username"
                required
            >
                <UInput
                    v-model="username"
                    placeholder="username"
                    autocomplete="username"
                    autofocus
                    class="w-full"
                />
            </UFormField>

            <UFormField
                label="密碼"
                name="password"
                required
            >
                <UInput
                    v-model="password"
                    type="password"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    class="w-full"
                />
            </UFormField>

            <p
                v-if="error"
                class="text-sm text-[var(--rose-fg)]"
            >
                {{ error }}
            </p>

            <UButton
                type="submit"
                color="primary"
                size="md"
                :loading="loading"
                block
            >
                登入
            </UButton>
        </form>
    </div>
</template>
