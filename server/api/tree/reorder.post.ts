import { useDb } from '../../db/client'

type Item = { kind: 'folder' | 'api', id: string, parent_id: string | null, sort: number }

export default defineEventHandler(async (event) => {
    const body = await readBody<{ items: Item[] }>(event)
    if (!Array.isArray(body?.items)) return { ok: true }
    const db = useDb()
    const now = Date.now()
    const updFolder = db.prepare('UPDATE folders SET parent_id = ?, sort = ?, updated_at = ? WHERE id = ?')
    const updApi = db.prepare('UPDATE apis SET folder_id = ?, sort = ?, updated_at = ? WHERE id = ?')
    const tx = db.transaction((items: Item[]) => {
        for (const it of items) {
            if (it.kind === 'folder') updFolder.run(it.parent_id, it.sort, now, it.id)
            else updApi.run(it.parent_id, it.sort, now, it.id)
        }
    })
    tx(body.items)
    return { ok: true }
})
