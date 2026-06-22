// Simple dotted-path extractor supporting a.b.c, a[0].b, *.id
export const extractPath = (data: unknown, path: string): unknown => {
    if (!path) return data
    const tokens: Array<string | number> = []
    let i = 0
    let buf = ''
    const flush = () => {
        if (buf) { tokens.push(buf); buf = '' }
    }
    while (i < path.length) {
        const c = path[i]!
        if (c === '.') { flush(); i++; continue }
        if (c === '[') {
            flush()
            const end = path.indexOf(']', i)
            if (end === -1) return undefined
            const idx = path.slice(i + 1, end).trim()
            tokens.push(/^\d+$/.test(idx) ? Number(idx) : idx)
            i = end + 1
            continue
        }
        buf += c
        i++
    }
    flush()

    let cur: unknown = data
    for (const tk of tokens) {
        if (cur == null) return undefined
        if (tk === '*' && Array.isArray(cur)) return cur
        cur = (cur as Record<string | number, unknown>)[tk as string | number]
    }
    return cur
}
