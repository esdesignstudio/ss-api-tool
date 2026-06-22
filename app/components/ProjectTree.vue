<script setup lang="ts">
import type { TreeData } from '../composables/useApiState'
import { METHOD_COLORS } from '../composables/useApiState'

const props = defineProps<{
    tree: TreeData
    selectedApiId: string | null
}>()
const emit = defineEmits<{
    selectApi: [id: string]
    createFolder: [parentId: string | null]
    createApi: [folderId: string | null]
    renameFolder: [id: string, name: string]
    renameApi: [id: string, name: string]
    deleteFolder: [id: string]
    deleteApi: [id: string]
    shareMcp: [scope: 'folder' | 'api', id: string, name: string]
}>()

type Node =
    | { kind: 'folder', id: string, name: string, children: Node[] }
    | { kind: 'api', id: string, name: string, method: string }

const tree = computed<Node[]>(() => {
    const folderMap = new Map<string, Node & { kind: 'folder' }>()
    for (const f of props.tree.folders) {
        folderMap.set(f.id, { kind: 'folder', id: f.id, name: f.name, children: [] })
    }
    const roots: Node[] = []
    for (const f of [...props.tree.folders].sort((a, b) => a.sort - b.sort)) {
        const node = folderMap.get(f.id)!
        if (f.parent_id && folderMap.has(f.parent_id)) folderMap.get(f.parent_id)!.children.push(node)
        else roots.push(node)
    }
    for (const a of [...props.tree.apis].sort((a, b) => a.sort - b.sort)) {
        const node: Node = { kind: 'api', id: a.id, name: a.name, method: a.method }
        if (a.folder_id && folderMap.has(a.folder_id)) folderMap.get(a.folder_id)!.children.push(node)
        else roots.push(node)
    }
    return roots
})

const collapsed = ref<Record<string, boolean>>({})
const initialised = ref(false)
watchEffect(() => {
    if (initialised.value) return
    if (!props.tree.folders.length) return
    const next: Record<string, boolean> = {}
    for (const f of props.tree.folders) next[f.id] = true
    collapsed.value = next
    initialised.value = true
})
const toggle = (id: string) => { collapsed.value = { ...collapsed.value, [id]: !collapsed.value[id] } }

const renamingId = ref<string | null>(null)
const renameValue = ref('')
const startRename = (n: Node) => {
    renamingId.value = n.id
    renameValue.value = n.name
    nextTick(() => {
        const el = document.getElementById(`rn-${n.id}`) as HTMLInputElement | null
        el?.focus(); el?.select()
    })
}
const commitRename = (n: Node) => {
    const newName = renameValue.value.trim()
    renamingId.value = null
    if (!newName || newName === n.name) return
    if (n.kind === 'folder') emit('renameFolder', n.id, newName)
    else emit('renameApi', n.id, newName)
}
</script>

<template>
    <div class="text-sm select-none h-full flex flex-col min-h-0">
        <div class="flex items-center justify-between px-3 py-2 border-b border-[var(--border)] flex-shrink-0">
            <span class="font-medium text-[var(--text-2)] text-xs uppercase tracking-wider">Collection</span>
            <div class="flex items-center gap-1">
                <button
                    class="size-6 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)] text-[var(--text-3)]"
                    title="New folder"
                    @click="emit('createFolder', null)"
                >
                    <UIcon
                        name="i-lucide-folder-plus"
                        class="size-4"
                    />
                </button>
                <button
                    class="size-6 inline-flex items-center justify-center rounded hover:bg-[var(--surface-3)] text-[var(--text-3)]"
                    title="New request"
                    @click="emit('createApi', null)"
                >
                    <UIcon
                        name="i-lucide-plus"
                        class="size-4"
                    />
                </button>
            </div>
        </div>

        <div class="py-1.5 overflow-y-auto flex-1 min-h-0">
            <TreeNode
                v-for="node in tree"
                :key="`${node.kind}-${node.id}`"
                :node="node"
                :depth="0"
                :collapsed="collapsed"
                :renaming-id="renamingId"
                :rename-value="renameValue"
                :selected-api-id="selectedApiId"
                @toggle="toggle"
                @select-api="(id) => emit('selectApi', id)"
                @create-folder="(id) => emit('createFolder', id)"
                @create-api="(id) => emit('createApi', id)"
                @start-rename="startRename"
                @commit-rename="commitRename"
                @update-rename-value="(v) => renameValue = v"
                @delete-folder="(id) => emit('deleteFolder', id)"
                @delete-api="(id) => emit('deleteApi', id)"
                @share-mcp="(scope, id, name) => emit('shareMcp', scope, id, name)"
            />
        </div>
    </div>
</template>
