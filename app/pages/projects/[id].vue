<script setup lang="ts">
import type { ApiDetail, SendResponse, TreeData } from '../../composables/useApiState'
import { sendInBrowser } from '../../composables/useClientSender'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const projectId = computed(() => route.params.id as string)

const { data: tree, refresh: refreshTree } = await useFetch<TreeData>(
    () => `/api/projects/${projectId.value}/tree`,
    { default: () => null as unknown as TreeData }
)

if (!tree.value) {
    throw createError({ statusCode: 404, statusMessage: '專案不存在' })
}

useHead({ title: () => tree.value?.project.name || '專案' })

const selectedApiId = ref<string | null>(null)
const currentApi = ref<ApiDetail | null>(null)
const originalApi = ref<ApiDetail | null>(null)
const sending = ref(false)
const response = ref<SendResponse | null>(null)

const sendModeKey = computed(() => `ssapi:sendMode:${projectId.value}`)
const sendMode = ref<'proxy' | 'browser'>('proxy')
onMounted(() => {
    const v = localStorage.getItem(sendModeKey.value)
    if (v === 'browser' || v === 'proxy') sendMode.value = v
})
watch(sendMode, (v) => {
    if (typeof window !== 'undefined') localStorage.setItem(sendModeKey.value, v)
})
const sendModeItems = [
    { value: 'proxy', label: 'Proxy (server)' },
    { value: 'browser', label: 'Browser' }
]

const dirty = computed(() => {
    if (!currentApi.value || !originalApi.value) return false
    return JSON.stringify(currentApi.value) !== JSON.stringify(originalApi.value)
})

const loadApi = async (id: string) => {
    if (dirty.value && currentApi.value) {
        if (!confirm('目前有未儲存的變更，確定切換？')) return
    }
    selectedApiId.value = id
    response.value = null
    const detail = await $fetch<ApiDetail>(`/api/apis/${id}`)
    currentApi.value = detail
    originalApi.value = JSON.parse(JSON.stringify(detail))
}

// 自動選第一個 API
watchEffect(() => {
    if (!selectedApiId.value && tree.value?.apis.length) {
        loadApi(tree.value.apis[0]!.id)
    }
})

const updateApi = (patch: Partial<ApiDetail>) => {
    if (!currentApi.value) return
    currentApi.value = { ...currentApi.value, ...patch }
}

const stripTransient = (body: ApiDetail['body']) => {
    if (!Array.isArray(body)) return body
    return body.map((kv) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { _file, _fileName, ...rest } = kv
        return rest
    })
}

const saveApi = async () => {
    if (!currentApi.value) return
    const { id, project_id, ...payload } = currentApi.value
    payload.body = stripTransient(payload.body)
    await $fetch(`/api/apis/${id}`, { method: 'PATCH', body: payload })
    originalApi.value = JSON.parse(JSON.stringify({ ...currentApi.value, body: payload.body }))
    toast.add({ title: '已儲存', color: 'success' })
    await refreshTree()
}

const sendRequest = async () => {
    if (!currentApi.value || !tree.value) return
    sending.value = true
    response.value = null
    try {
        let r: SendResponse
        if (sendMode.value === 'browser') {
            r = await sendInBrowser(currentApi.value, tree.value, projectId.value)
        } else {
            r = await $fetch<SendResponse>('/api/send', {
                method: 'POST',
                body: {
                    api_id: currentApi.value.id,
                    project_id: currentApi.value.project_id,
                    method: currentApi.value.method,
                    url: currentApi.value.url,
                    headers: currentApi.value.headers,
                    query: currentApi.value.query,
                    body_type: currentApi.value.body_type,
                    body: currentApi.value.body,
                    auth: currentApi.value.auth,
                    post_response_rules: currentApi.value.post_response_rules
                }
            })
        }
        response.value = r
        if (r.applied_vars.some(v => v.ok)) {
            await refreshTree()
        }
    } catch (e: unknown) {
        const err = e as { data?: { statusMessage?: string }, message?: string }
        toast.add({ title: '送出失敗', description: err?.data?.statusMessage || err?.message, color: 'error' })
    } finally {
        sending.value = false
    }
}

// Tree actions
const createFolder = async (parentId: string | null) => {
    const name = prompt('資料夾名稱')
    if (!name?.trim()) return
    await $fetch('/api/folders', { method: 'POST', body: { project_id: projectId.value, parent_id: parentId, name } })
    await refreshTree()
}
const createApi = async (folderId: string | null) => {
    const a = await $fetch<{ id: string }>('/api/apis', { method: 'POST', body: { project_id: projectId.value, folder_id: folderId, name: 'New Request' } })
    await refreshTree()
    await loadApi(a.id)
}
const renameFolder = async (id: string, name: string) => {
    await $fetch(`/api/folders/${id}`, { method: 'PATCH', body: { name } })
    await refreshTree()
}
const renameApi = async (id: string, name: string) => {
    await $fetch(`/api/apis/${id}`, { method: 'PATCH', body: { name } })
    if (currentApi.value?.id === id) currentApi.value.name = name
    if (originalApi.value?.id === id) originalApi.value.name = name
    await refreshTree()
}
const deleteFolder = async (id: string) => {
    if (!confirm('確定刪除這個資料夾？底下所有 API 都會一併刪除。')) return
    await $fetch(`/api/folders/${id}`, { method: 'DELETE' })
    await refreshTree()
}
const deleteApi = async (id: string) => {
    if (!confirm('確定刪除這個 API？')) return
    await $fetch(`/api/apis/${id}`, { method: 'DELETE' })
    if (selectedApiId.value === id) {
        selectedApiId.value = null
        currentApi.value = null
        originalApi.value = null
    }
    await refreshTree()
}

// Env actions
const switchEnv = async (envId: string) => {
    await $fetch(`/api/environments/${envId}/activate`, { method: 'POST' })
    await refreshTree()
}
const showEnvManager = ref(false)
const renamingEnvId = ref<string | null>(null)
const renamingEnvName = ref('')
const newEnvName = ref('')

const addEnv = async () => {
    if (!newEnvName.value.trim()) return
    await $fetch('/api/environments', { method: 'POST', body: { project_id: projectId.value, name: newEnvName.value.trim() } })
    newEnvName.value = ''
    await refreshTree()
}
const startRenameEnv = (id: string, name: string) => {
    renamingEnvId.value = id
    renamingEnvName.value = name
}
const commitRenameEnv = async () => {
    if (!renamingEnvId.value || !renamingEnvName.value.trim()) {
        renamingEnvId.value = null; return
    }
    await $fetch(`/api/environments/${renamingEnvId.value}`, { method: 'PATCH', body: { name: renamingEnvName.value.trim() } })
    renamingEnvId.value = null
    await refreshTree()
}
const deleteEnv = async (id: string) => {
    if (!confirm('刪除這個 environment？')) return
    await $fetch(`/api/environments/${id}`, { method: 'DELETE' })
    await refreshTree()
}

// Vars save
const saveEnvVars = async (envId: string, vars: Array<{ key: string, value: string, enabled: boolean, secret: boolean }>) => {
    await $fetch(`/api/environments/${envId}/vars`, { method: 'PUT', body: { vars } })
    toast.add({ title: '變數已更新', color: 'success' })
    await refreshTree()
}
const saveProjectVars = async (vars: Array<{ key: string, value: string, enabled: boolean, secret: boolean }>) => {
    await $fetch(`/api/projects/${projectId.value}/vars`, { method: 'PUT', body: { vars } })
    toast.add({ title: '變數已更新', color: 'success' })
    await refreshTree()
}

// Import / Export
const exportCollection = () => {
    window.open(`/api/projects/${projectId.value}/export`, '_blank')
}

// MCP share tokens
type ShareToken = {
    id: string
    token: string
    scope: 'project' | 'folder' | 'api'
    target_id: string
    name: string | null
    created_at: number
    revoked_at: number | null
}

const showTokens = ref(false)
const tokens = ref<ShareToken[]>([])
const refreshTokens = async () => {
    tokens.value = await $fetch<ShareToken[]>('/api/share-tokens', { query: { project_id: projectId.value } })
}

const mcpBaseUrl = computed(() => (typeof window !== 'undefined' ? window.location.origin : '') + '/mcp/')

const buildMcpUrl = (token: string) => mcpBaseUrl.value + token

const copyToClipboard = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        toast.add({ title: 'MCP 連結已複製', description: text, color: 'success' })
    } catch {
        toast.add({ title: '無法寫入剪貼簿', description: text, color: 'warning' })
    }
}

const createAndCopyToken = async (scope: 'project' | 'folder' | 'api', targetId: string, name: string) => {
    const t = await $fetch<ShareToken>('/api/share-tokens', {
        method: 'POST',
        body: { scope, target_id: targetId, project_id: projectId.value, name }
    })
    await copyToClipboard(buildMcpUrl(t.token))
    await refreshTokens()
}

const onShareMcp = (scope: 'folder' | 'api', id: string, name: string) => createAndCopyToken(scope, id, name)
const shareProjectMcp = () => createAndCopyToken('project', projectId.value, tree.value!.project.name)

const revokeToken = async (id: string) => {
    if (!confirm('撤銷後此連結立即失效')) return
    await $fetch(`/api/share-tokens/${id}`, { method: 'DELETE' })
    await refreshTokens()
}

const scopeLabel = (t: ShareToken) => {
    if (t.scope === 'project') return '專案'
    if (t.scope === 'folder') return '資料夾'
    return 'API'
}

const openTokenManager = async () => {
    await refreshTokens()
    showTokens.value = true
}

const envItems = computed(() => tree.value?.environments.map(e => ({ value: e.id, label: e.name })) || [])
const activeEnvId = computed(() => tree.value?.environments.find(e => e.is_active)?.id || '')

const onSelectEnv = (id: string) => {
    if (id && id !== activeEnvId.value) switchEnv(id)
}

// Sidebar resize
const sidebarWidth = ref(280)
const rightWidth = ref(300)
</script>

<template>
    <div
        v-if="tree"
        class="flex h-full w-full"
    >
        <!-- Left: tree -->
        <aside
            class="border-r border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden flex-shrink-0"
            :style="{ width: sidebarWidth + 'px' }"
        >
            <ProjectTree
                :tree="tree"
                :selected-api-id="selectedApiId"
                @select-api="loadApi"
                @create-folder="createFolder"
                @create-api="createApi"
                @rename-folder="renameFolder"
                @rename-api="renameApi"
                @delete-folder="deleteFolder"
                @delete-api="deleteApi"
                @share-mcp="onShareMcp"
            />
        </aside>

        <!-- Center: editor + response -->
        <section class="flex-1 min-w-0 flex flex-col overflow-hidden bg-[var(--surface)]">
            <!-- Toolbar -->
            <div class="flex items-center gap-2 px-4 py-2 border-b border-[var(--border)] flex-shrink-0">
                <span class="text-[var(--text-2)] font-medium">{{ tree.project.name }}</span>
                <span class="text-[var(--text-4)]">/</span>
                <div class="flex items-center gap-2">
                    <span class="text-xs text-[var(--text-3)]">Env</span>
                    <USelect
                        :model-value="activeEnvId"
                        :items="envItems"
                        size="xs"
                        class="w-32"
                        @update:model-value="onSelectEnv"
                    />
                    <UButton
                        size="xs"
                        variant="ghost"
                        color="neutral"
                        icon="i-lucide-settings"
                        @click="showEnvManager = true"
                    />
                </div>

                <div class="flex items-center gap-2 ml-2">
                    <span class="text-xs text-[var(--text-3)]">Send via</span>
                    <USelect
                        v-model="sendMode"
                        :items="sendModeItems"
                        size="xs"
                        class="w-36"
                    />
                    <span
                        v-if="sendMode === 'browser'"
                        class="text-[10px] text-[var(--amber-fg)]"
                        title="Browser 模式直接由瀏覽器發送，可打到 localhost / 內網，但需對方允許 CORS。Set-Cookie 後處理無法生效。"
                    >
                        <UIcon
                            name="i-lucide-info"
                            class="size-3.5 inline"
                        />
                    </span>
                </div>
                <div class="flex-1" />
                <UButton
                    size="xs"
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-share-2"
                    @click="openTokenManager"
                >
                    MCP
                </UButton>
                <UButton
                    size="xs"
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-download"
                    @click="exportCollection"
                >
                    Export
                </UButton>
            </div>

            <ApiEditor
                v-if="currentApi"
                :api="currentApi"
                :sending="sending"
                :response="response"
                :dirty="dirty"
                @update="updateApi"
                @send="sendRequest"
                @save="saveApi"
            />
            <div
                v-else
                class="flex-1 flex flex-col items-center justify-center text-[var(--text-3)]"
            >
                <UIcon
                    name="i-lucide-mouse-pointer-click"
                    class="size-10 text-[var(--text-4)]"
                />
                <p class="mt-3">
                    從左側選擇 API，或建立新的
                </p>
                <div class="mt-4 flex gap-2">
                    <UButton
                        size="sm"
                        color="primary"
                        variant="outline"
                        icon="i-lucide-plus"
                        @click="createApi(null)"
                    >
                        新增 API
                    </UButton>
                    <UButton
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        icon="i-lucide-folder-plus"
                        @click="createFolder(null)"
                    >
                        新增資料夾
                    </UButton>
                </div>
            </div>
        </section>

        <!-- Right: variables -->
        <aside
            class="border-l border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden flex-shrink-0"
            :style="{ width: rightWidth + 'px' }"
        >
            <VariablesPanel
                :tree="tree"
                @save-env-vars="saveEnvVars"
                @save-project-vars="saveProjectVars"
            />
        </aside>

        <!-- Env Manager Modal -->
        <UModal v-model:open="showEnvManager">
            <template #content>
                <div class="p-5">
                    <h2 class="text-lg font-semibold text-[var(--text)] mb-4">
                        管理 Environments
                    </h2>
                    <div class="space-y-2 mb-4">
                        <div
                            v-for="e in tree.environments"
                            :key="e.id"
                            class="flex items-center gap-2 px-3 py-2 border border-[var(--border)] rounded-[var(--radius)]"
                        >
                            <UIcon
                                v-if="e.is_active"
                                name="i-lucide-check-circle"
                                class="size-4 text-emerald-600"
                            />
                            <UIcon
                                v-else
                                name="i-lucide-circle"
                                class="size-4 text-[var(--text-4)]"
                            />
                            <input
                                v-if="renamingEnvId === e.id"
                                v-model="renamingEnvName"
                                class="flex-1 bg-transparent px-1 py-0.5 outline-none border border-[var(--brand-300)] rounded text-sm"
                                autofocus
                                @keydown.enter="commitRenameEnv"
                                @blur="commitRenameEnv"
                            >
                            <button
                                v-else
                                class="flex-1 text-left text-sm text-[var(--text)]"
                                @click="switchEnv(e.id)"
                            >
                                {{ e.name }}
                                <span
                                    v-if="e.is_active"
                                    class="text-xs text-emerald-600 ml-2"
                                >active</span>
                            </button>
                            <button
                                class="size-7 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)] text-[var(--text-3)]"
                                @click="startRenameEnv(e.id, e.name)"
                            >
                                <UIcon
                                    name="i-lucide-pencil"
                                    class="size-3.5"
                                />
                            </button>
                            <button
                                class="size-7 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)] text-[var(--text-3)] hover:text-[var(--rose-fg)]"
                                @click="deleteEnv(e.id)"
                            >
                                <UIcon
                                    name="i-lucide-trash-2"
                                    class="size-3.5"
                                />
                            </button>
                        </div>
                    </div>
                    <div class="flex gap-2">
                        <UInput
                            v-model="newEnvName"
                            placeholder="新環境名稱（例：dev / staging）"
                            class="flex-1"
                            @keydown.enter="addEnv"
                        />
                        <UButton
                            color="primary"
                            icon="i-lucide-plus"
                            @click="addEnv"
                        >
                            新增
                        </UButton>
                    </div>
                </div>
            </template>
        </UModal>

        <!-- MCP Tokens Modal -->
        <UModal v-model:open="showTokens">
            <template #content>
                <div class="p-5 max-h-[80vh] flex flex-col">
                    <div class="flex items-start justify-between mb-4">
                        <div>
                            <h2 class="text-lg font-semibold text-[var(--text)]">
                                MCP 分享連結
                            </h2>
                            <p class="text-xs text-[var(--text-3)] mt-1">
                                把連結貼到支援 MCP 的 AI client (Claude Desktop / Cursor 等)，AI 即可呼叫此範圍的 API。
                            </p>
                        </div>
                        <UButton
                            size="xs"
                            color="primary"
                            icon="i-lucide-plus"
                            @click="shareProjectMcp"
                        >
                            產生整個專案的連結
                        </UButton>
                    </div>

                    <p class="text-xs text-[var(--text-4)] mb-3">
                        在左側 tree 對 folder / api 按右鍵也能產 scope 較小的連結
                    </p>

                    <div class="flex-1 overflow-y-auto -mx-5 px-5">
                        <div
                            v-if="!tokens.length"
                            class="text-center py-8 text-sm text-[var(--text-3)]"
                        >
                            尚未產生任何連結
                        </div>
                        <div
                            v-for="t in tokens"
                            :key="t.id"
                            class="border border-[var(--border)] rounded-[var(--radius)] p-3 mb-2"
                            :class="t.revoked_at ? 'opacity-50' : ''"
                        >
                            <div class="flex items-center gap-2 mb-1.5">
                                <span class="text-xs px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-2)] font-medium">
                                    {{ scopeLabel(t) }}
                                </span>
                                <span class="text-sm text-[var(--text)] font-medium">{{ t.name || t.target_id }}</span>
                                <span
                                    v-if="t.revoked_at"
                                    class="text-xs text-[var(--rose-fg)] ml-1"
                                >已撤銷</span>
                                <div class="flex-1" />
                                <button
                                    v-if="!t.revoked_at"
                                    class="text-[var(--text-3)] hover:text-[var(--rose-fg)] size-7 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)]"
                                    title="撤銷"
                                    @click="revokeToken(t.id)"
                                >
                                    <UIcon
                                        name="i-lucide-trash-2"
                                        class="size-3.5"
                                    />
                                </button>
                            </div>
                            <div class="flex items-center gap-2">
                                <code class="flex-1 min-w-0 truncate text-xs font-mono px-2 py-1.5 rounded bg-[var(--surface-2)] text-[var(--text-2)]">
                                    {{ buildMcpUrl(t.token) }}
                                </code>
                                <UButton
                                    v-if="!t.revoked_at"
                                    size="xs"
                                    variant="outline"
                                    color="neutral"
                                    icon="i-lucide-copy"
                                    @click="copyToClipboard(buildMcpUrl(t.token))"
                                >
                                    複製
                                </UButton>
                            </div>
                        </div>
                    </div>
                </div>
            </template>
        </UModal>
    </div>
</template>
