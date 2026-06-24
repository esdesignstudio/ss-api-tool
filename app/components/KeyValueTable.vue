<script setup lang="ts">
import type { KeyValue } from '../composables/useApiState'

const props = defineProps<{
    modelValue: KeyValue[]
    showDescription?: boolean
    showFileType?: boolean
    keyPlaceholder?: string
    valuePlaceholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [v: KeyValue[]] }>()

const rows = computed<KeyValue[]>(() => {
    const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    return arr
})

const display = computed(() => [...rows.value, { key: '', value: '', enabled: true, description: '', _new: true } as KeyValue & { _new?: boolean }])

const update = (idx: number, patch: Partial<KeyValue>) => {
    const arr = [...rows.value]
    const isNew = idx >= arr.length
    if (isNew) {
        arr.push({ key: '', value: '', enabled: true, description: '', ...patch })
    } else {
        arr[idx] = { ...arr[idx]!, ...patch }
    }
    // 移除 key 與 value 都空白的尾列（保留中間空白）
    while (arr.length && !arr[arr.length - 1]!.key && !arr[arr.length - 1]!.value) arr.pop()
    emit('update:modelValue', arr)
}

const remove = (idx: number) => {
    const arr = [...rows.value]
    arr.splice(idx, 1)
    emit('update:modelValue', arr)
}

const onFilePick = (idx: number, ev: Event) => {
    const f = (ev.target as HTMLInputElement).files?.[0] || null
    update(idx, { _file: f, _fileName: f?.name || '', value: f?.name || '' })
}
</script>

<template>
    <div class="border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <table class="w-full text-sm">
            <thead class="bg-[var(--surface-2)] text-[var(--text-3)] text-xs">
                <tr>
                    <th class="w-8 px-2 py-1.5" />
                    <th class="text-left px-2 py-1.5 font-medium">
                        Key
                    </th>
                    <th
                        v-if="showFileType"
                        class="text-left px-2 py-1.5 font-medium w-20"
                    >
                        Type
                    </th>
                    <th class="text-left px-2 py-1.5 font-medium">
                        Value
                    </th>
                    <th
                        v-if="showDescription"
                        class="text-left px-2 py-1.5 font-medium"
                    >
                        Description
                    </th>
                    <th class="w-8 px-2 py-1.5" />
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="(row, idx) in display"
                    :key="idx"
                    class="border-t border-[var(--border)]"
                >
                    <td class="px-2 py-1 align-middle">
                        <input
                            type="checkbox"
                            :checked="row.enabled"
                            :disabled="!!(row as any)._new"
                            class="accent-[var(--brand-600)]"
                            @change="update(idx, { enabled: ($event.target as HTMLInputElement).checked })"
                        >
                    </td>
                    <td class="px-1 py-0.5 align-middle">
                        <input
                            :value="row.key"
                            :placeholder="keyPlaceholder || 'key'"
                            class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)] placeholder:text-[var(--text-4)]"
                            @input="update(idx, { key: ($event.target as HTMLInputElement).value })"
                        >
                    </td>
                    <td
                        v-if="showFileType"
                        class="px-1 py-0.5 align-middle"
                    >
                        <select
                            :value="row.type || 'text'"
                            :disabled="!!(row as any)._new"
                            class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text-2)] text-xs"
                            @change="update(idx, { type: ($event.target as HTMLSelectElement).value as 'text' | 'file', _file: null, _fileName: '', value: '' })"
                        >
                            <option value="text">
                                Text
                            </option>
                            <option value="file">
                                File
                            </option>
                        </select>
                    </td>
                    <td class="px-1 py-0.5 align-middle">
                        <label
                            v-if="row.type === 'file' && !(row as any)._new"
                            class="flex items-center gap-2 px-2 py-1 cursor-pointer"
                        >
                            <input
                                type="file"
                                class="hidden"
                                @change="onFilePick(idx, $event)"
                            >
                            <UIcon
                                name="i-lucide-paperclip"
                                class="size-3.5 text-[var(--text-3)] flex-shrink-0"
                            />
                            <span
                                v-if="row._fileName || row.value"
                                class="text-xs text-[var(--text)] truncate"
                            >{{ row._fileName || row.value }}</span>
                            <span
                                v-else
                                class="text-xs text-[var(--text-4)]"
                            >Select file…</span>
                        </label>
                        <input
                            v-else
                            :value="row.value"
                            :placeholder="valuePlaceholder || 'value'"
                            class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)] placeholder:text-[var(--text-4)] font-mono text-xs"
                            @input="update(idx, { value: ($event.target as HTMLInputElement).value })"
                        >
                    </td>
                    <td
                        v-if="showDescription"
                        class="px-1 py-0.5 align-middle"
                    >
                        <input
                            :value="row.description || ''"
                            placeholder="description"
                            class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text-3)] placeholder:text-[var(--text-4)] text-xs"
                            @input="update(idx, { description: ($event.target as HTMLInputElement).value })"
                        >
                    </td>
                    <td class="px-2 py-1 align-middle text-right">
                        <button
                            v-if="!(row as any)._new"
                            class="text-[var(--text-4)] hover:text-[var(--rose-fg)]"
                            @click="remove(idx)"
                        >
                            <UIcon
                                name="i-lucide-x"
                                class="size-3.5"
                            />
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
