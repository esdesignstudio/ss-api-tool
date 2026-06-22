<script setup lang="ts">
import { METHOD_COLORS } from '../composables/useApiState'

type Node =
    | { kind: 'folder', id: string, name: string, children: Node[] }
    | { kind: 'api', id: string, name: string, method: string }

const props = defineProps<{
    node: Node
    depth: number
    collapsed: Record<string, boolean>
    renamingId: string | null
    renameValue: string
    selectedApiId: string | null
}>()
const emit = defineEmits<{
    toggle: [id: string]
    selectApi: [id: string]
    createFolder: [parentId: string | null]
    createApi: [folderId: string | null]
    startRename: [n: Node]
    commitRename: [n: Node]
    updateRenameValue: [v: string]
    deleteFolder: [id: string]
    deleteApi: [id: string]
    shareMcp: [scope: 'folder' | 'api', id: string, name: string]
}>()

const pad = computed(() => `${(props.depth * 12) + 8}px`)
const isCollapsed = computed(() => props.node.kind === 'folder' && props.collapsed[props.node.id])

const menuItems = computed(() => {
    if (props.node.kind === 'folder') {
        return [
            [
                { label: '新增 API', icon: 'i-lucide-plus', onSelect: () => emit('createApi', props.node.id) },
                { label: '新增子資料夾', icon: 'i-lucide-folder-plus', onSelect: () => emit('createFolder', props.node.id) }
            ],
            [
                { label: '複製 MCP 連結', icon: 'i-lucide-link', onSelect: () => emit('shareMcp', 'folder', props.node.id, props.node.name) }
            ],
            [
                { label: '重新命名', icon: 'i-lucide-pencil', onSelect: () => emit('startRename', props.node) },
                { label: '刪除', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => emit('deleteFolder', props.node.id) }
            ]
        ]
    }
    return [[
        { label: '複製 MCP 連結', icon: 'i-lucide-link', onSelect: () => emit('shareMcp', 'api', props.node.id, props.node.name) }
    ], [
        { label: '重新命名', icon: 'i-lucide-pencil', onSelect: () => emit('startRename', props.node) },
        { label: '刪除', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => emit('deleteApi', props.node.id) }
    ]]
})
</script>

<template>
    <div>
        <div
            class="group flex items-center gap-1.5 pr-2 py-1 hover:bg-[var(--surface-3)] cursor-pointer"
            :class="node.kind === 'api' && selectedApiId === node.id ? 'bg-[var(--brand-50)] text-[var(--brand-700)]' : 'text-[var(--text)]'"
            :style="{ paddingLeft: pad }"
            @click="node.kind === 'folder' ? emit('toggle', node.id) : emit('selectApi', node.id)"
            @dblclick.stop="emit('startRename', node)"
        >
            <template v-if="node.kind === 'folder'">
                <UIcon
                    :name="isCollapsed ? 'i-lucide-chevron-right' : 'i-lucide-chevron-down'"
                    class="size-3.5 text-[var(--text-3)] flex-shrink-0"
                />
                <UIcon
                    name="i-lucide-folder"
                    class="size-3.5 text-[var(--text-3)] flex-shrink-0"
                />
            </template>
            <template v-else>
                <span class="w-3.5" />
                <span
                    class="text-[10px] font-mono font-bold w-9 text-right flex-shrink-0"
                    :class="METHOD_COLORS[node.method] || 'text-stone-500'"
                >{{ node.method }}</span>
            </template>

            <input
                v-if="renamingId === node.id"
                :id="`rn-${node.id}`"
                :value="renameValue"
                class="flex-1 min-w-0 bg-[var(--surface)] border border-[var(--brand-300)] rounded px-1 py-0 text-sm outline-none"
                @click.stop
                @input="emit('updateRenameValue', ($event.target as HTMLInputElement).value)"
                @keydown.enter="emit('commitRename', node)"
                @keydown.escape="emit('updateRenameValue', node.name); emit('commitRename', node)"
                @blur="emit('commitRename', node)"
            >
            <span
                v-else
                class="flex-1 min-w-0 truncate text-sm"
            >{{ node.name }}</span>

            <UDropdownMenu :items="menuItems">
                <button
                    class="opacity-0 group-hover:opacity-100 size-5 inline-flex items-center justify-center rounded hover:bg-[var(--surface)] text-[var(--text-3)]"
                    @click.stop
                >
                    <UIcon
                        name="i-lucide-more-horizontal"
                        class="size-3.5"
                    />
                </button>
            </UDropdownMenu>
        </div>

        <template v-if="node.kind === 'folder' && !isCollapsed">
            <TreeNode
                v-for="child in node.children"
                :key="`${child.kind}-${child.id}`"
                :node="child"
                :depth="depth + 1"
                :collapsed="collapsed"
                :renaming-id="renamingId"
                :rename-value="renameValue"
                :selected-api-id="selectedApiId"
                @toggle="(id) => emit('toggle', id)"
                @select-api="(id) => emit('selectApi', id)"
                @create-folder="(id) => emit('createFolder', id)"
                @create-api="(id) => emit('createApi', id)"
                @start-rename="(n) => emit('startRename', n)"
                @commit-rename="(n) => emit('commitRename', n)"
                @update-rename-value="(v) => emit('updateRenameValue', v)"
                @delete-folder="(id) => emit('deleteFolder', id)"
                @delete-api="(id) => emit('deleteApi', id)"
                @share-mcp="(scope, id, name) => emit('shareMcp', scope, id, name)"
            />
        </template>
    </div>
</template>
