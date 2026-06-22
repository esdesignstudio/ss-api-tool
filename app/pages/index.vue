<script setup lang="ts">
useHead({ title: '專案列表' })

type Project = {
    id: string
    name: string
    description: string | null
    updated_at: number
}

const { data, refresh } = await useFetch<Project[]>('/api/projects', { default: () => [] })

const showCreate = ref(false)
const newName = ref('')
const newDesc = ref('')
const creating = ref(false)
const toast = useToast()
const router = useRouter()

const onCreate = async () => {
    if (!newName.value.trim()) return
    creating.value = true
    try {
        const p = await $fetch<Project>('/api/projects', {
            method: 'POST',
            body: { name: newName.value.trim(), description: newDesc.value.trim() || null }
        })
        toast.add({ title: '已建立專案', color: 'success' })
        newName.value = ''
        newDesc.value = ''
        showCreate.value = false
        await refresh()
        await router.push(`/projects/${p.id}`)
    } finally {
        creating.value = false
    }
}

const onDelete = async (p: Project) => {
    if (!confirm(`確定刪除「${p.name}」？所有 folder / api / environment 都會一併刪除。`)) return
    await $fetch(`/api/projects/${p.id}`, { method: 'DELETE' })
    toast.add({ title: '已刪除', color: 'success' })
    await refresh()
}

const onImport = async (event: Event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    try {
        const text = await file.text()
        const json = JSON.parse(text)
        const p = await $fetch<Project>('/api/projects/import', {
            method: 'POST',
            body: { json }
        })
        toast.add({ title: '匯入完成', color: 'success' })
        await refresh()
        await router.push(`/projects/${p.id}`)
    } catch (e: unknown) {
        const err = e as { data?: { statusMessage?: string } }
        toast.add({ title: '匯入失敗', description: err?.data?.statusMessage || String(e), color: 'error' })
    } finally {
        input.value = ''
    }
}

const formatDate = (ts: number) => new Date(ts).toLocaleString()
</script>

<template>
    <div class="mx-auto max-w-[64rem] w-full px-6 py-8">
        <div class="flex items-center justify-between mb-6">
            <div>
                <h1 class="text-xl font-semibold text-[var(--text)]">
                    專案
                </h1>
                <p class="text-sm text-[var(--text-3)] mt-1">
                    管理 API 測試專案，從零建立或匯入 Postman collection
                </p>
            </div>
            <div class="flex gap-2">
                <label>
                    <input
                        type="file"
                        accept="application/json"
                        class="hidden"
                        @change="onImport"
                    >
                    <UButton
                        as="span"
                        variant="outline"
                        color="neutral"
                        icon="i-lucide-upload"
                    >
                        匯入 Postman
                    </UButton>
                </label>
                <UButton
                    color="primary"
                    icon="i-lucide-plus"
                    @click="showCreate = true"
                >
                    新增專案
                </UButton>
            </div>
        </div>

        <div
            v-if="!data?.length"
            class="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-2)] bg-[var(--surface)] p-12 text-center"
        >
            <UIcon
                name="i-lucide-folder-open"
                class="size-10 text-[var(--text-4)] mx-auto"
            />
            <p class="mt-3 text-[var(--text-2)]">
                還沒有任何專案
            </p>
            <p class="text-sm text-[var(--text-3)] mt-1">
                點上方按鈕新增，或從 Postman JSON 匯入
            </p>
        </div>

        <div
            v-else
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
        >
            <NuxtLink
                v-for="p in data"
                :key="p.id"
                :to="`/projects/${p.id}`"
                class="group block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] transition hover:border-[var(--border-2)] hover:shadow-[var(--shadow-md)]"
            >
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-[var(--text)] font-medium truncate">
                            {{ p.name }}
                        </div>
                        <div
                            v-if="p.description"
                            class="text-sm text-[var(--text-3)] mt-1 line-clamp-2"
                        >
                            {{ p.description }}
                        </div>
                    </div>
                    <UButton
                        variant="ghost"
                        color="neutral"
                        size="xs"
                        icon="i-lucide-trash-2"
                        class="opacity-0 group-hover:opacity-100"
                        @click.prevent="onDelete(p)"
                    />
                </div>
                <div class="mt-3 text-xs text-[var(--text-4)]">
                    更新於 {{ formatDate(p.updated_at) }}
                </div>
            </NuxtLink>
        </div>

        <UModal v-model:open="showCreate">
            <template #content>
                <div class="p-5">
                    <h2 class="text-lg font-semibold text-[var(--text)] mb-4">
                        新增專案
                    </h2>
                    <div class="flex flex-col gap-3">
                        <UFormField
                            label="名稱"
                            required
                        >
                            <UInput
                                v-model="newName"
                                placeholder="My Project"
                                class="w-full"
                                autofocus
                                @keydown.enter="onCreate"
                            />
                        </UFormField>
                        <UFormField label="描述">
                            <UTextarea
                                v-model="newDesc"
                                placeholder="（選填）"
                                :rows="3"
                                class="w-full"
                            />
                        </UFormField>
                    </div>
                    <div class="flex justify-end gap-2 mt-5">
                        <UButton
                            variant="ghost"
                            color="neutral"
                            @click="showCreate = false"
                        >
                            取消
                        </UButton>
                        <UButton
                            color="primary"
                            :loading="creating"
                            @click="onCreate"
                        >
                            建立
                        </UButton>
                    </div>
                </div>
            </template>
        </UModal>
    </div>
</template>
