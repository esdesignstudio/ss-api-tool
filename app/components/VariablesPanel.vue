<script setup lang="ts">
import type { TreeData } from '../composables/useApiState'

const props = defineProps<{
    tree: TreeData
}>()
const emit = defineEmits<{
    saveEnvVars: [envId: string, vars: Array<{ key: string, value: string, enabled: boolean, secret: boolean }>]
    saveProjectVars: [vars: Array<{ key: string, value: string, enabled: boolean, secret: boolean }>]
}>()

const activeEnv = computed(() => props.tree.environments.find(e => e.is_active) || props.tree.environments[0])

const showSecrets = ref(false)

type EditRow = { key: string, value: string, enabled: boolean, secret: boolean, _new?: boolean }

const envRows = ref<EditRow[]>([])
const projRows = ref<EditRow[]>([])

watch(activeEnv, (e) => {
    envRows.value = e ? e.vars.map(v => ({ key: v.key, value: v.value, enabled: v.enabled, secret: v.secret })) : []
}, { immediate: true })

watch(() => props.tree.project_vars, (v) => {
    projRows.value = v.map(x => ({ key: x.key, value: x.value, enabled: x.enabled, secret: x.secret }))
}, { immediate: true })

const display = (rows: EditRow[]) => [...rows, { key: '', value: '', enabled: true, secret: false, _new: true } as EditRow]

const updEnv = (idx: number, patch: Partial<EditRow>) => {
    const arr = [...envRows.value]
    if (idx >= arr.length) arr.push({ key: '', value: '', enabled: true, secret: false, ...patch })
    else arr[idx] = { ...arr[idx]!, ...patch }
    while (arr.length && !arr[arr.length - 1]!.key && !arr[arr.length - 1]!.value) arr.pop()
    envRows.value = arr
}
const updProj = (idx: number, patch: Partial<EditRow>) => {
    const arr = [...projRows.value]
    if (idx >= arr.length) arr.push({ key: '', value: '', enabled: true, secret: false, ...patch })
    else arr[idx] = { ...arr[idx]!, ...patch }
    while (arr.length && !arr[arr.length - 1]!.key && !arr[arr.length - 1]!.value) arr.pop()
    projRows.value = arr
}
const removeEnv = (idx: number) => { envRows.value = envRows.value.filter((_, i) => i !== idx) }
const removeProj = (idx: number) => { projRows.value = projRows.value.filter((_, i) => i !== idx) }

const saveEnv = () => {
    if (!activeEnv.value) return
    emit('saveEnvVars', activeEnv.value.id, envRows.value)
}
const saveProj = () => emit('saveProjectVars', projRows.value)

const mask = (v: string, secret: boolean) => (secret && !showSecrets.value && v ? '••••' : v)
</script>

<template>
    <div class="h-full flex flex-col overflow-hidden">
        <div class="flex items-center justify-between px-3 py-2 border-b border-[var(--border)] flex-shrink-0">
            <span class="font-medium text-[var(--text-2)] text-xs uppercase tracking-wider">Variables</span>
            <button
                class="text-[var(--text-3)] hover:text-[var(--text)] size-6 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)]"
                :title="showSecrets ? '隱藏 secret' : '顯示 secret'"
                @click="showSecrets = !showSecrets"
            >
                <UIcon
                    :name="showSecrets ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                    class="size-3.5"
                />
            </button>
        </div>

        <div class="flex-1 overflow-y-auto">
            <div class="px-3 py-3">
                <div class="flex items-center justify-between mb-2">
                    <div class="text-xs font-semibold text-[var(--text-2)]">
                        Environment: <span class="text-[var(--brand-700)]">{{ activeEnv?.name || '—' }}</span>
                    </div>
                    <button
                        class="text-xs text-[var(--brand-700)] hover:underline"
                        @click="saveEnv"
                    >
                        儲存
                    </button>
                </div>
                <table class="w-full text-xs">
                    <tbody>
                        <tr
                            v-for="(row, idx) in display(envRows)"
                            :key="`env-${idx}`"
                            class="border-t border-[var(--border)]"
                        >
                            <td class="w-6 py-0.5">
                                <input
                                    type="checkbox"
                                    :checked="row.enabled"
                                    :disabled="!!(row as any)._new"
                                    class="accent-[var(--brand-600)]"
                                    @change="updEnv(idx, { enabled: ($event.target as HTMLInputElement).checked })"
                                >
                            </td>
                            <td class="py-0.5">
                                <input
                                    :value="row.key"
                                    placeholder="key"
                                    class="w-full bg-transparent px-1 py-0.5 outline-none text-[var(--text)] placeholder:text-[var(--text-4)]"
                                    @input="updEnv(idx, { key: ($event.target as HTMLInputElement).value })"
                                >
                            </td>
                            <td class="py-0.5">
                                <input
                                    :type="row.secret && !showSecrets ? 'password' : 'text'"
                                    :value="row.value"
                                    placeholder="value"
                                    class="w-full bg-transparent px-1 py-0.5 outline-none text-[var(--text-2)] font-mono placeholder:text-[var(--text-4)]"
                                    @input="updEnv(idx, { value: ($event.target as HTMLInputElement).value })"
                                >
                            </td>
                            <td class="w-5 py-0.5 text-right">
                                <button
                                    v-if="!(row as any)._new"
                                    class="text-[var(--text-4)] hover:text-[var(--rose-fg)]"
                                    @click="removeEnv(idx)"
                                >
                                    <UIcon
                                        name="i-lucide-x"
                                        class="size-3"
                                    />
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="px-3 py-3 border-t border-[var(--border)]">
                <div class="flex items-center justify-between mb-2">
                    <div class="text-xs font-semibold text-[var(--text-2)]">
                        Project variables
                    </div>
                    <button
                        class="text-xs text-[var(--brand-700)] hover:underline"
                        @click="saveProj"
                    >
                        儲存
                    </button>
                </div>
                <table class="w-full text-xs">
                    <tbody>
                        <tr
                            v-for="(row, idx) in display(projRows)"
                            :key="`proj-${idx}`"
                            class="border-t border-[var(--border)]"
                        >
                            <td class="w-6 py-0.5">
                                <input
                                    type="checkbox"
                                    :checked="row.enabled"
                                    :disabled="!!(row as any)._new"
                                    class="accent-[var(--brand-600)]"
                                    @change="updProj(idx, { enabled: ($event.target as HTMLInputElement).checked })"
                                >
                            </td>
                            <td class="py-0.5">
                                <input
                                    :value="row.key"
                                    placeholder="key"
                                    class="w-full bg-transparent px-1 py-0.5 outline-none text-[var(--text)] placeholder:text-[var(--text-4)]"
                                    @input="updProj(idx, { key: ($event.target as HTMLInputElement).value })"
                                >
                            </td>
                            <td class="py-0.5">
                                <input
                                    :type="row.secret && !showSecrets ? 'password' : 'text'"
                                    :value="row.value"
                                    placeholder="value"
                                    class="w-full bg-transparent px-1 py-0.5 outline-none text-[var(--text-2)] font-mono placeholder:text-[var(--text-4)]"
                                    @input="updProj(idx, { value: ($event.target as HTMLInputElement).value })"
                                >
                            </td>
                            <td class="w-5 py-0.5 text-right">
                                <button
                                    v-if="!(row as any)._new"
                                    class="text-[var(--text-4)] hover:text-[var(--rose-fg)]"
                                    @click="removeProj(idx)"
                                >
                                    <UIcon
                                        name="i-lucide-x"
                                        class="size-3"
                                    />
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</template>
