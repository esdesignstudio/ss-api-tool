<script setup lang="ts">
import type { ApiDetail, KeyValue, PostResponseRule, SendResponse } from '../composables/useApiState'
import { METHOD_COLORS } from '../composables/useApiState'

const props = defineProps<{
    api: ApiDetail
    sending: boolean
    response: SendResponse | null
    dirty: boolean
}>()
const emit = defineEmits<{
    update: [patch: Partial<ApiDetail>]
    send: []
    save: []
}>()

const tab = ref<'params' | 'headers' | 'body' | 'auth' | 'post'>('params')

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const methodItems = methods.map(m => ({ value: m, label: m }))

const bodyTypeItems = [
    { value: 'none', label: 'none' },
    { value: 'raw', label: 'raw / text' },
    { value: 'json', label: 'JSON' },
    { value: 'form-data', label: 'form-data' },
    { value: 'x-www-form-urlencoded', label: 'x-www-form-urlencoded' }
]

const headersCount = computed(() => props.api.headers.filter(h => h.enabled && h.key).length)
const queryCount = computed(() => props.api.query.filter(h => h.enabled && h.key).length)
const bodyDot = computed(() => props.api.body_type !== 'none')
const ruleCount = computed(() => props.api.post_response_rules.filter(r => r.enabled).length)
const authDot = computed(() => props.api.auth.type !== 'inherit' && props.api.auth.type !== 'none')

const bodyText = computed({
    get: () => typeof props.api.body === 'string' ? props.api.body : '',
    set: v => emit('update', { body: v })
})
const bodyKv = computed({
    get: () => Array.isArray(props.api.body) ? props.api.body : [],
    set: v => emit('update', { body: v })
})

const formatJson = () => {
    if (props.api.body_type !== 'json' || typeof props.api.body !== 'string') return
    try {
        const parsed = JSON.parse(props.api.body)
        emit('update', { body: JSON.stringify(parsed, null, 2) })
    } catch { /* noop */ }
}

// post-response rules
const updateRule = (idx: number, patch: Partial<PostResponseRule>) => {
    const arr = [...props.api.post_response_rules]
    arr[idx] = { ...arr[idx]!, ...patch }
    emit('update', { post_response_rules: arr })
}
const addRule = () => {
    const arr = [...props.api.post_response_rules, {
        id: Math.random().toString(36).slice(2, 10),
        source: 'body' as const,
        path: '',
        target: '',
        scope: 'environment' as const,
        enabled: true
    }]
    emit('update', { post_response_rules: arr })
}
const removeRule = (idx: number) => {
    const arr = [...props.api.post_response_rules]
    arr.splice(idx, 1)
    emit('update', { post_response_rules: arr })
}

const statusColor = computed(() => {
    if (!props.response) return ''
    const s = props.response.status
    if (s >= 200 && s < 300) return 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
    if (s >= 300 && s < 400) return 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
    if (s >= 400 && s < 500) return 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
    if (s >= 500) return 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
    return 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
})

const responseTab = ref<'body' | 'headers' | 'vars'>('body')

const prettyBody = computed(() => {
    if (!props.response) return ''
    const ct = props.response.content_type
    if (ct.includes('json')) {
        try { return JSON.stringify(JSON.parse(props.response.body), null, 2) } catch { return props.response.body }
    }
    return props.response.body
})

const formatSize = (n: number) => {
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
    return `${(n / 1024 / 1024).toFixed(2)} MB`
}
</script>

<template>
    <div class="h-full flex flex-col overflow-hidden">
        <!-- Header: name + save -->
        <div class="flex items-center gap-2 px-4 py-2 border-b border-[var(--border)] flex-shrink-0">
            <input
                :value="api.name"
                class="text-base font-medium bg-transparent outline-none text-[var(--text)] flex-1 min-w-0"
                @input="emit('update', { name: ($event.target as HTMLInputElement).value })"
            >
            <span
                v-if="dirty"
                class="text-xs text-[var(--amber-fg)]"
            >未儲存</span>
            <UButton
                size="xs"
                variant="outline"
                color="neutral"
                icon="i-lucide-save"
                :disabled="!dirty"
                @click="emit('save')"
            >
                Save
            </UButton>
        </div>

        <!-- Method + URL + Send -->
        <div class="flex items-stretch gap-2 px-4 py-3 border-b border-[var(--border)] flex-shrink-0">
            <USelect
                :model-value="api.method"
                :items="methodItems"
                class="w-28 font-mono font-bold"
                :ui="{ base: METHOD_COLORS[api.method] || '' }"
                @update:model-value="emit('update', { method: $event })"
            />
            <UInput
                :model-value="api.url"
                placeholder="https://api.example.com/path  ·  {{baseUrl}}/users"
                class="flex-1 font-mono"
                @update:model-value="emit('update', { url: $event })"
                @keydown.enter="emit('send')"
            />
            <UButton
                color="primary"
                :loading="sending"
                icon="i-lucide-send-horizontal"
                @click="emit('send')"
            >
                Send
            </UButton>
        </div>

        <!-- Tabs -->
        <div class="flex items-center gap-1 px-4 border-b border-[var(--border)] flex-shrink-0">
            <button
                v-for="t in [
                    { id: 'params', label: 'Params', count: queryCount },
                    { id: 'headers', label: 'Headers', count: headersCount },
                    { id: 'body', label: 'Body', dot: bodyDot },
                    { id: 'auth', label: 'Auth', dot: authDot },
                    { id: 'post', label: 'Post-Response', count: ruleCount }
                ]"
                :key="t.id"
                class="px-3 py-2 text-sm flex items-center gap-1.5"
                :class="tab === t.id ? 'text-[var(--text)] border-b-2 border-[var(--brand-600)] -mb-px' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'"
                @click="tab = t.id as any"
            >
                {{ t.label }}
                <span
                    v-if="t.count"
                    class="text-xs text-[var(--text-3)]"
                >{{ t.count }}</span>
                <span
                    v-else-if="t.dot"
                    class="size-1.5 rounded-full bg-[var(--brand-500)]"
                />
            </button>
        </div>

        <!-- Tab contents -->
        <div class="flex-1 overflow-y-auto px-4 py-3 min-h-0">
            <KeyValueTable
                v-if="tab === 'params'"
                :model-value="api.query"
                show-description
                @update:model-value="emit('update', { query: $event })"
            />
            <KeyValueTable
                v-else-if="tab === 'headers'"
                :model-value="api.headers"
                show-description
                @update:model-value="emit('update', { headers: $event })"
            />
            <div
                v-else-if="tab === 'body'"
                class="space-y-3"
            >
                <div class="flex items-center gap-3">
                    <USelect
                        :model-value="api.body_type"
                        :items="bodyTypeItems"
                        class="w-56"
                        @update:model-value="emit('update', { body_type: $event, body: ($event === 'form-data' || $event === 'x-www-form-urlencoded') ? [] : ($event === 'none' ? null : '') })"
                    />
                    <UButton
                        v-if="api.body_type === 'json'"
                        size="xs"
                        variant="ghost"
                        color="neutral"
                        icon="i-lucide-braces"
                        @click="formatJson"
                    >
                        Format
                    </UButton>
                </div>
                <p
                    v-if="api.body_type === 'none'"
                    class="text-sm text-[var(--text-3)]"
                >
                    This request does not have a body
                </p>
                <textarea
                    v-else-if="api.body_type === 'raw' || api.body_type === 'json'"
                    v-model="bodyText"
                    class="w-full min-h-[300px] font-mono text-sm bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] p-3 outline-none focus:border-[var(--brand-300)]"
                    spellcheck="false"
                />
                <KeyValueTable
                    v-else
                    :model-value="bodyKv"
                    :show-file-type="api.body_type === 'form-data'"
                    @update:model-value="emit('update', { body: $event })"
                />
                <p
                    v-if="api.body_type === 'form-data' && bodyKv.some(b => b.type === 'file')"
                    class="text-xs text-[var(--amber-fg)] flex items-center gap-1.5"
                >
                    <UIcon
                        name="i-lucide-info"
                        class="size-3.5"
                    />
                    檔案僅在 Browser 模式 Send 才會實際上傳；Proxy 模式會送出空欄位。
                </p>
            </div>
            <AuthEditor
                v-else-if="tab === 'auth'"
                :model-value="api.auth"
                allow-inherit
                @update:model-value="emit('update', { auth: $event })"
            />
            <div
                v-else-if="tab === 'post'"
                class="space-y-3"
            >
                <p class="text-xs text-[var(--text-3)]">
                    收到回應後，自動把指定欄位的值寫進變數。例如登入回應中的 token 寫到 <code class="px-1 py-0.5 rounded bg-[var(--surface-3)] font-mono text-[var(--text-2)]">jwtToken</code>。
                </p>
                <div class="border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
                    <table class="w-full text-sm">
                        <thead class="bg-[var(--surface-2)] text-[var(--text-3)] text-xs">
                            <tr>
                                <th class="w-8 px-2 py-1.5" />
                                <th class="text-left px-2 py-1.5 font-medium">
                                    來源
                                </th>
                                <th class="text-left px-2 py-1.5 font-medium">
                                    路徑 / 欄位
                                </th>
                                <th class="text-left px-2 py-1.5 font-medium">
                                    存到變數
                                </th>
                                <th class="text-left px-2 py-1.5 font-medium">
                                    範圍
                                </th>
                                <th class="w-8 px-2 py-1.5" />
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="(rule, idx) in api.post_response_rules"
                                :key="rule.id"
                                class="border-t border-[var(--border)]"
                            >
                                <td class="px-2 py-1 align-middle">
                                    <input
                                        type="checkbox"
                                        :checked="rule.enabled"
                                        class="accent-[var(--brand-600)]"
                                        @change="updateRule(idx, { enabled: ($event.target as HTMLInputElement).checked })"
                                    >
                                </td>
                                <td class="px-1 py-0.5">
                                    <select
                                        :value="rule.source"
                                        class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)]"
                                        @change="updateRule(idx, { source: ($event.target as HTMLSelectElement).value as any })"
                                    >
                                        <option value="body">
                                            Body
                                        </option>
                                        <option value="header">
                                            Header
                                        </option>
                                        <option value="cookie">
                                            Cookie
                                        </option>
                                    </select>
                                </td>
                                <td class="px-1 py-0.5">
                                    <input
                                        :value="rule.path"
                                        :placeholder="rule.source === 'body' ? 'data.token' : 'X-User-Id'"
                                        class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)] font-mono text-xs placeholder:text-[var(--text-4)]"
                                        @input="updateRule(idx, { path: ($event.target as HTMLInputElement).value })"
                                    >
                                </td>
                                <td class="px-1 py-0.5">
                                    <input
                                        :value="rule.target"
                                        placeholder="jwtToken"
                                        class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)] font-mono text-xs placeholder:text-[var(--text-4)]"
                                        @input="updateRule(idx, { target: ($event.target as HTMLInputElement).value })"
                                    >
                                </td>
                                <td class="px-1 py-0.5">
                                    <select
                                        :value="rule.scope"
                                        class="w-full bg-transparent px-2 py-1 outline-none text-[var(--text)]"
                                        @change="updateRule(idx, { scope: ($event.target as HTMLSelectElement).value as any })"
                                    >
                                        <option value="environment">
                                            Environment
                                        </option>
                                        <option value="project">
                                            Project
                                        </option>
                                    </select>
                                </td>
                                <td class="px-2 py-1 text-right">
                                    <button
                                        class="text-[var(--text-4)] hover:text-[var(--rose-fg)]"
                                        @click="removeRule(idx)"
                                    >
                                        <UIcon
                                            name="i-lucide-x"
                                            class="size-3.5"
                                        />
                                    </button>
                                </td>
                            </tr>
                            <tr v-if="!api.post_response_rules.length">
                                <td
                                    colspan="6"
                                    class="text-center text-xs text-[var(--text-4)] py-4"
                                >
                                    尚未設定任何規則
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <UButton
                    size="xs"
                    variant="ghost"
                    color="primary"
                    icon="i-lucide-plus"
                    @click="addRule"
                >
                    新增規則
                </UButton>
            </div>
        </div>

        <!-- Response -->
        <div
            v-if="response || sending"
            class="border-t border-[var(--border)] bg-[var(--surface)] flex-shrink-0 flex flex-col"
            style="max-height: 45%"
        >
            <div class="flex items-center gap-3 px-4 py-2 border-b border-[var(--border)] text-xs flex-shrink-0">
                <span class="text-[var(--text-3)] uppercase tracking-wider font-medium">Response</span>
                <template v-if="response && !sending">
                    <span
                        class="px-2 py-0.5 rounded text-xs font-semibold"
                        :class="statusColor"
                    >
                        {{ response.status }} {{ response.status_text }}
                    </span>
                    <span class="text-[var(--text-3)]">{{ response.duration_ms }} ms</span>
                    <span class="text-[var(--text-3)]">{{ formatSize(response.size_bytes) }}</span>
                    <span
                        v-if="response.applied_vars.length"
                        class="text-[var(--text-3)]"
                    >· {{ response.applied_vars.filter(v => v.ok).length }}/{{ response.applied_vars.length }} 變數已套用</span>
                </template>
                <span
                    v-else
                    class="text-[var(--text-3)]"
                >Sending…</span>

                <div class="flex-1" />
                <div class="flex items-center gap-1">
                    <button
                        v-for="t in [
                            { id: 'body', label: 'Body' },
                            { id: 'headers', label: 'Headers' },
                            { id: 'vars', label: 'Variables' }
                        ]"
                        :key="t.id"
                        class="px-2 py-1 rounded text-xs"
                        :class="responseTab === t.id ? 'bg-[var(--surface-3)] text-[var(--text)]' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'"
                        @click="responseTab = t.id as any"
                    >
                        {{ t.label }}
                    </button>
                </div>
            </div>
            <div class="flex-1 overflow-y-auto min-h-0">
                <pre
                    v-if="response && responseTab === 'body'"
                    class="font-mono text-xs p-4 whitespace-pre-wrap break-all text-[var(--text)]"
                >{{ response.error ? response.error : prettyBody }}</pre>
                <table
                    v-else-if="response && responseTab === 'headers'"
                    class="w-full text-xs"
                >
                    <tbody>
                        <tr
                            v-for="(v, k) in response.headers"
                            :key="k"
                            class="border-b border-[var(--border)]"
                        >
                            <td class="px-4 py-1.5 font-medium text-[var(--text-2)] w-1/3 align-top">
                                {{ k }}
                            </td>
                            <td class="px-4 py-1.5 font-mono text-[var(--text)] break-all">
                                {{ v }}
                            </td>
                        </tr>
                    </tbody>
                </table>
                <div
                    v-else-if="response && responseTab === 'vars'"
                    class="p-4"
                >
                    <div
                        v-if="!response.applied_vars.length"
                        class="text-xs text-[var(--text-3)]"
                    >
                        此 API 沒有設定 Post-Response 規則
                    </div>
                    <table
                        v-else
                        class="w-full text-xs"
                    >
                        <thead class="text-[var(--text-3)]">
                            <tr>
                                <th class="text-left py-1.5 font-medium">
                                    變數
                                </th>
                                <th class="text-left py-1.5 font-medium">
                                    值
                                </th>
                                <th class="text-left py-1.5 font-medium">
                                    範圍
                                </th>
                                <th class="text-left py-1.5 font-medium">
                                    狀態
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="v in response.applied_vars"
                                :key="v.target"
                                class="border-t border-[var(--border)]"
                            >
                                <td class="py-1.5 font-mono text-[var(--text)]">
                                    {{ v.target }}
                                </td>
                                <td class="py-1.5 font-mono text-[var(--text-2)] truncate max-w-xs">
                                    {{ v.value || '—' }}
                                </td>
                                <td class="py-1.5 text-[var(--text-3)]">
                                    {{ v.scope }}
                                </td>
                                <td class="py-1.5">
                                    <span
                                        v-if="v.ok"
                                        class="text-emerald-600"
                                    >✓ 已寫入</span>
                                    <span
                                        v-else
                                        class="text-amber-600"
                                    >✗ {{ v.error }}</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</template>
